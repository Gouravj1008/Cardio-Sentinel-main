#!/usr/bin/env python3
"""Strict adapter for the real-data UCI heart-disease model."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import joblib
import pandas as pd


BACKEND_DIR = Path(__file__).resolve().parents[1]
MODEL_PATH = BACKEND_DIR / "cardio_model.pkl"
METADATA_PATH = BACKEND_DIR / "cardio_model_metadata.json"

class PredictionEngine:
    def __init__(self) -> None:
        self.model = joblib.load(MODEL_PATH)
        self.metadata = json.loads(METADATA_PATH.read_text(encoding="utf-8"))
        self.feature_names = self.metadata["feature_columns"]

    def prepare_features(
        self, patient_data: dict
    ) -> tuple[pd.DataFrame | None, list[str]]:
        missing = [
            name
            for name in self.feature_names
            if name not in patient_data or patient_data[name] is None
        ]
        if missing:
            return None, missing

        row = {name: patient_data[name] for name in self.feature_names}
        return pd.DataFrame([row], columns=self.feature_names), []

    def predict(self, patient_data: dict) -> dict:
        frame, missing = self.prepare_features(patient_data)
        if missing:
            return {
                "available": False,
                "diseaseName": "Prediction Unavailable",
                "missingFields": missing,
                "dataBasis": "real_cdc_brfss_survey_only",
                "message": "Complete real CDC BRFSS survey indicators are required.",
            }

        prediction = int(self.model.predict(frame)[0])
        probability = float(self.model.predict_proba(frame)[0][1])
        risk_level = (
            "CRITICAL"
            if probability >= 0.8
            else "HIGH"
            if probability >= 0.6
            else "MODERATE"
            if probability >= 0.4
            else "LOW"
        )
        labels = self.metadata.get("prediction_labels", {})
        disease_name = labels.get(
            str(prediction),
            "Heart Disease Reported"
            if prediction == 1
            else "No Heart Disease Reported",
        )

        return {
            "available": True,
            "prediction": prediction,
            "diseaseName": disease_name,
            "disease_name": disease_name,
            "probability": probability,
            "riskLevel": risk_level,
            "confidence": round(abs(probability - 0.5) * 200, 2),
            "dataBasis": "real_cdc_brfss_survey_only",
            "modelAccuracy": self.metadata.get("accuracy"),
            "modelType": self.metadata.get("model_type"),
            "recommendation": (
                "Cardiology review is recommended."
                if prediction == 1
                else "Continue routine clinical monitoring."
            ),
        }


def main() -> int:
    try:
        payload = json.loads(sys.stdin.read() or "{}")
        result = PredictionEngine().predict(payload)
        print(json.dumps(result))
        return 0
    except Exception as error:
        print(
            json.dumps(
                {
                    "available": False,
                    "diseaseName": "Prediction Unavailable",
                    "error": str(error),
                }
            )
        )
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
