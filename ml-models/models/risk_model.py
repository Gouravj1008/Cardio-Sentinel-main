import os
from typing import Dict, List

import joblib
import numpy as np

FEATURE_COLUMNS: List[str] = [
    "heartRate",
    "systolic",
    "diastolic",
    "oxygenSaturation",
    "bmi",
    "age",
    "cholesterol",
    "bloodSugar",
    "smoking",
    "familyHistory",
    "activityLevel",
]

MODEL_PATH = os.getenv(
    "HEART_DISEASE_MODEL_PATH",
    os.path.join(os.path.dirname(__file__), "artifacts", "heart_disease_model.joblib"),
)

_MODEL_CACHE = None


def _to_float(value, default=0.0):
    try:
        if value is None:
            return float(default)
        return float(value)
    except (TypeError, ValueError):
        return float(default)


def _encode_binary(value) -> float:
    if isinstance(value, bool):
        return 1.0 if value else 0.0
    if isinstance(value, (int, float)):
        return 1.0 if float(value) > 0 else 0.0

    text = str(value or "").strip().lower()
    return 1.0 if text in {"yes", "true", "1", "current", "high"} else 0.0


def _encode_activity(value) -> float:
    if isinstance(value, (int, float)):
        return _to_float(value)

    text = str(value or "").strip().lower()
    mapping = {
        "sedentary": 0.0,
        "low": 0.0,
        "light": 1.0,
        "moderate": 2.0,
        "active": 3.0,
        "high": 3.0,
    }
    return mapping.get(text, 1.0)


def _as_feature_vector(vitals: Dict) -> Dict:
    return {
        "heartRate": _to_float(vitals.get("heartRate"), 70),
        "systolic": _to_float(vitals.get("systolic"), 120),
        "diastolic": _to_float(vitals.get("diastolic"), 80),
        "oxygenSaturation": _to_float(vitals.get("oxygenSaturation"), 98),
        "bmi": _to_float(vitals.get("bmi"), 24),
        "age": _to_float(vitals.get("age"), 45),
        "cholesterol": _to_float(vitals.get("cholesterol"), 180),
        "bloodSugar": _to_float(vitals.get("bloodSugar"), 95),
        "smoking": _encode_binary(vitals.get("smoking")),
        "familyHistory": _encode_binary(vitals.get("familyHistory")),
        "activityLevel": _encode_activity(vitals.get("activityLevel")),
    }


def _load_trained_model():
    global _MODEL_CACHE
    if _MODEL_CACHE is not None:
        return _MODEL_CACHE

    if not os.path.exists(MODEL_PATH):
        _MODEL_CACHE = None
        return None

    try:
        _MODEL_CACHE = joblib.load(MODEL_PATH)
    except Exception:
        _MODEL_CACHE = None
    return _MODEL_CACHE

def calculate_cardio_risk(vitals: dict) -> dict:
    """
    Rule + score based cardio risk (WHO aligned)
    """

    risk = 0
    factors = []

    hr = vitals.get("heartRate")
    sys = vitals.get("systolic")
    dia = vitals.get("diastolic")
    spo2 = vitals.get("oxygenSaturation")
    bmi = vitals.get("bmi")

    if hr and hr > 100:
        risk += 15
        factors.append("High resting heart rate")

    if sys and dia:
        if sys > 140 or dia > 90:
            risk += 25
            factors.append("Hypertension detected")

    if spo2 and spo2 < 94:
        risk += 20
        factors.append("Low oxygen saturation")

    if bmi:
        if bmi > 30:
            risk += 15
            factors.append("Obesity risk")

    risk = min(risk, 100)

    return {
        "riskScore": risk,
        "riskFactors": factors
    }


def predict_future_heart_disease(vitals: dict) -> dict:
    """
    Predict probability of future heart disease.
    Uses trained model artifact when available, and safely falls back to
    existing rule-based risk score when no model is trained yet.
    """
    trained = _load_trained_model()
    features = _as_feature_vector(vitals)

    if trained and isinstance(trained, dict) and trained.get("model") is not None:
        model = trained["model"]
        model_features = trained.get("features", FEATURE_COLUMNS)
        threshold = float(trained.get("threshold", 0.5))
        horizon_hours = int(trained.get("horizon_hours", 72))
        vector = [features.get(name, 0.0) for name in model_features]

        prob = float(model.predict_proba([vector])[0][1])
        return {
            "probability": round(prob, 4),
            "prediction": "high" if prob >= threshold else "low",
            "source": "trained_model",
            "threshold": threshold,
            "horizonHours": horizon_hours,
        }

    # Fallback for environments where model training has not been run yet.
    rules = calculate_cardio_risk(vitals)
    prob = float(rules["riskScore"]) / 100.0
    return {
        "probability": round(prob, 4),
        "prediction": "high" if prob >= 0.5 else "low",
        "source": "rule_fallback",
        "threshold": 0.5,
        "horizonHours": 72,
    }
