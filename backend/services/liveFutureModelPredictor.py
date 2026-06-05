#!/usr/bin/env python3
"""
Live future disease model inference bridge.

Reads feature JSON from stdin and returns prediction JSON to stdout.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd


def _resolve_model_path() -> Path:
    env_path = os.getenv("LIVE_FUTURE_MODEL_PATH")
    if env_path:
        return Path(env_path)
    return Path(__file__).resolve().parents[2] / "ml-models" / "models" / "artifacts" / "future_disease_live_model.joblib"


def _coerce_float(value: Any, default: float | None = None) -> float | None:
    try:
        if value is None:
            return default
        if isinstance(value, bool):
            return float(value)
        if isinstance(value, (int, float)):
            return float(value)
        lowered = str(value).strip().lower()
        if lowered in {"yes", "true", "current", "male", "m"}:
            return 1.0
        if lowered in {"no", "false", "never", "former", "female", "f"}:
            return 0.0
        return float(value)
    except Exception:
        return default


def _safe_float(payload: Dict[str, Any], key: str, default: float | None = None) -> float | None:
    return _coerce_float(payload.get(key, default), default)


def _build_feature_frame(payload: Dict[str, Any], feature_cols: List[str]) -> pd.DataFrame:
    row: Dict[str, float] = {}
    age = _safe_float(payload, "age")
    male = _safe_float(payload, "male")
    systolic = _safe_float(payload, "systolic_bp")
    diastolic = _safe_float(payload, "diastolic_bp")
    cholesterol = _safe_float(payload, "cholesterol")
    blood_sugar = _safe_float(payload, "blood_sugar")
    bmi = _safe_float(payload, "bmi")
    smoking = _safe_float(payload, "smoking")
    hba1c = _safe_float(payload, "hba1c")
    hdl = _safe_float(payload, "hdl")
    bp_meds = _safe_float(payload, "bp_meds", 0.0)
    current_smoker = _safe_float(payload, "current_smoker", smoking if smoking is not None else 0.0)
    cigs_per_day = _safe_float(payload, "cigs_per_day")
    if cigs_per_day is None and current_smoker is not None:
        cigs_per_day = 10.0 if current_smoker >= 1 else 0.0

    diabetes_status = str(payload.get("diabetes_status", "")).strip().lower()
    inferred_diabetes = 1.0 if diabetes_status == "yes" else 0.0
    if inferred_diabetes == 0.0 and ((blood_sugar is not None and blood_sugar >= 126) or (hba1c is not None and hba1c >= 6.5)):
        inferred_diabetes = 1.0

    prevalent_stroke = _safe_float(payload, "prevalent_stroke")
    if prevalent_stroke is None:
        prevalent_stroke = _safe_float(payload, "stroke_history", 0.0)

    prevalent_hyp = _safe_float(payload, "prevalent_hyp")
    if prevalent_hyp is None:
        has_high_bp = (
            (systolic is not None and systolic >= 140)
            or (diastolic is not None and diastolic >= 90)
            or (bp_meds is not None and bp_meds >= 1)
        )
        prevalent_hyp = 1.0 if has_high_bp else 0.0

    derived_values: Dict[str, float | None] = {
        "pulse_pressure": (systolic - diastolic) if systolic is not None and diastolic is not None else None,
        "chol_hdl_ratio": (cholesterol / hdl) if cholesterol is not None and hdl not in (None, 0) else None,
        "male": male,
        "current_smoker": current_smoker,
        "cigs_per_day": cigs_per_day,
        "bp_meds": bp_meds,
        "prevalent_stroke": prevalent_stroke,
        "prevalent_hyp": prevalent_hyp,
        "diabetes": inferred_diabetes,
        "bp_ratio": (systolic / (diastolic + 1)) if systolic is not None and diastolic is not None else None,
        "cholesterol_glucose_ratio": (
            cholesterol / (blood_sugar + 1)
        ) if cholesterol is not None and blood_sugar is not None else None,
        "bmi_age": (bmi * age) if bmi is not None and age is not None else None,
        "age_bp_interaction": (age * systolic) if age is not None and systolic is not None else None,
        "smoking_intensity": (
            current_smoker * cigs_per_day
        ) if current_smoker is not None and cigs_per_day is not None else None,
        "hypertension_severity": (
            float((systolic is not None and systolic >= 140))
            + float((diastolic is not None and diastolic >= 90))
            + (bp_meds or 0.0)
        ),
        "metabolic_risk": (
            inferred_diabetes
            + float(bmi is not None and bmi >= 30)
            + float(blood_sugar is not None and blood_sugar >= 110)
        ),
    }

    for col in feature_cols:
        if col in derived_values:
            row[col] = derived_values[col]
        else:
            row[col] = _safe_float(payload, col)

    frame = pd.DataFrame([row], columns=feature_cols)
    return frame.replace([np.inf, -np.inf], np.nan)


def main() -> int:
    try:
        raw = '' if sys.stdin.isatty() else sys.stdin.read().strip()
        payload = json.loads(raw) if raw else {}

        model_path = _resolve_model_path()
        if not model_path.exists():
            print(json.dumps({
                "success": False,
                "error": f"Model not found at {model_path}",
                "probability": 0.5,
                "prediction": 0,
                "model": "future_disease_live_model",
            }))
            return 0

        artifact = joblib.load(model_path)
        model = artifact.get("model") if isinstance(artifact, dict) else artifact
        features = artifact.get("features", []) if isinstance(artifact, dict) else []
        threshold = float(artifact.get("threshold", 0.5)) if isinstance(artifact, dict) else 0.5

        if model is None:
            raise RuntimeError("Model artifact is invalid: missing model")

        if not features:
            raise RuntimeError("Model artifact is invalid: missing features list")

        x = _build_feature_frame(payload, features)

        if hasattr(model, "predict_proba"):
            probability = float(model.predict_proba(x)[0][1])
        else:
            probability = float(model.predict(x)[0])

        prediction = int(probability >= threshold)

        if probability >= 0.7:
            risk_level = "CRITICAL"
        elif probability >= 0.5:
            risk_level = "HIGH"
        elif probability >= 0.3:
            risk_level = "MODERATE"
        else:
            risk_level = "LOW"

        print(json.dumps({
            "success": True,
            "probability": probability,
            "prediction": prediction,
            "threshold": threshold,
            "riskLevel": risk_level,
            "model": "future_disease_live_model",
            "featuresUsed": len(features),
            "modelPath": str(model_path),
        }))
        return 0
    except Exception as exc:
        print(json.dumps({
            "success": False,
            "error": str(exc),
            "probability": 0.5,
            "prediction": 0,
            "model": "future_disease_live_model",
        }))
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
