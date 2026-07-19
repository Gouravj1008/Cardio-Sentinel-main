from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field


BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "cardio_model.pkl"
MODEL_METADATA_PATH = BASE_DIR / "cardio_model_metadata.json"
TRAIN_SCRIPT_PATH = BASE_DIR / "train_model.py"

APP_SCHEMA_FEATURES = [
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

UCI_SCHEMA_FEATURES = [
    "age",
    "sex",
    "cp",
    "trestbps",
    "chol",
    "fbs",
    "restecg",
    "thalach",
    "exang",
    "oldpeak",
    "slope",
    "ca",
    "thal",
]

FEATURE_INPUT_ALIASES = {
    "heartRate": ["heart_rate", "pulse", "pulse_rate"],
    "systolic": ["systolic_bp", "sbp", "trestbps"],
    "diastolic": ["diastolic_bp", "dbp"],
    "oxygenSaturation": ["spo2", "oxygen_saturation"],
    "cholesterol": ["chol", "total_cholesterol"],
    "bloodSugar": ["glucose", "fasting_blood_sugar", "fbs"],
    "familyHistory": ["family_history"],
    "activityLevel": ["activity_level"],
    "trestbps": ["systolic", "systolic_bp", "sbp"],
    "chol": ["cholesterol", "total_cholesterol"],
    "fbs": ["bloodSugar", "glucose", "fasting_blood_sugar"],
    "thalach": ["max_heart_rate", "maximum_heart_rate_achieved"],
}

ENGINEERED_FEATURES = {
    "age_oldpeak": lambda d: (d.get("age", 0) or 0) * (d.get("oldpeak", 0) or 0),
    "chol_age_ratio": lambda d: (d.get("chol", 0) or 0) / ((d.get("age", 0) or 0) + 1),
    "bp_hr_ratio": lambda d: (d.get("trestbps", 0) or 0) / ((d.get("thalach", 0) or 0) + 1),
    "high_risk_flag": lambda d: float(
        (d.get("age", 0) or 0) > 50 and (d.get("cp", 0) or 0) == 3 and (d.get("exang", 0) or 0) == 1
    ),
    "bp_chol_interaction": lambda d: (d.get("trestbps", 0) or 0) * (d.get("chol", 0) or 0) / 10000,
    "max_hr_deficit": lambda d: (220 - (d.get("age", 0) or 0)) - (d.get("thalach", 0) or 0),
}

PREDICTION_PARAMETER_CARDS = [
    {
        "id": "profile",
        "title": "Profile And Health",
        "description": "CDC BRFSS profile and general-health indicators.",
        "fields": [
            {"name": "BMI", "label": "BMI", "unit": "kg/m2", "required": True},
            {"name": "Sex", "label": "Sex", "unit": "Female/Male", "required": True},
            {"name": "AgeCategory", "label": "Age Category", "unit": "CDC category", "required": True},
            {"name": "Race", "label": "Race", "unit": "category", "required": True},
            {"name": "GenHealth", "label": "General Health", "unit": "category", "required": True},
            {"name": "Diabetic", "label": "Diabetic Status", "unit": "category", "required": True},
        ],
    },
    {
        "id": "history",
        "title": "Medical History",
        "description": "Reported diagnoses and mobility indicators.",
        "fields": [
            {"name": "Stroke", "label": "Stroke History", "unit": "Yes/No", "required": True},
            {"name": "DiffWalking", "label": "Difficulty Walking", "unit": "Yes/No", "required": True},
            {"name": "Asthma", "label": "Asthma", "unit": "Yes/No", "required": True},
            {"name": "KidneyDisease", "label": "Kidney Disease", "unit": "Yes/No", "required": True},
            {"name": "SkinCancer", "label": "Skin Cancer", "unit": "Yes/No", "required": True},
        ],
    },
    {
        "id": "lifestyle",
        "title": "Lifestyle And Wellbeing",
        "description": "Recent health days, sleep, and lifestyle indicators.",
        "fields": [
            {"name": "Smoking", "label": "Smoking", "unit": "Yes/No", "required": True},
            {"name": "AlcoholDrinking", "label": "Heavy Alcohol Drinking", "unit": "Yes/No", "required": True},
            {"name": "PhysicalActivity", "label": "Physical Activity", "unit": "Yes/No", "required": True},
            {"name": "PhysicalHealth", "label": "Poor Physical Health", "unit": "days/30", "required": True},
            {"name": "MentalHealth", "label": "Poor Mental Health", "unit": "days/30", "required": True},
            {"name": "SleepTime", "label": "Sleep Time", "unit": "hours", "required": True},
        ],
    },
]


class TrainRequest(BaseModel):
    dataset_path: str = Field(..., description="Path to the CSV dataset to train with")


class PredictionRequest(BaseModel):
    data: dict[str, Any]


class LivePredictionRequest(BaseModel):
    patient_id: str | None = None
    vitals: dict[str, Any] = Field(default_factory=dict)
    labs: dict[str, Any] = Field(default_factory=dict)
    lifestyle: dict[str, Any] = Field(default_factory=dict)
    wearable: dict[str, Any] = Field(default_factory=dict)


app = FastAPI(
    title="Cardio Sentinel ML API",
    version="1.0.0",
    description="Train a heart disease model and score incoming real-time patient data.",
)


def load_metadata() -> dict[str, Any]:
    if not MODEL_METADATA_PATH.exists():
        raise HTTPException(
            status_code=404,
            detail="Model metadata not found. Train the model first.",
        )

    return json.loads(MODEL_METADATA_PATH.read_text(encoding="utf-8"))


def load_model():
    if not MODEL_PATH.exists():
        raise HTTPException(
            status_code=404,
            detail="Model file not found. Train the model first.",
        )

    return joblib.load(MODEL_PATH)


def model_data_basis(metadata: dict[str, Any]) -> str:
    if metadata.get("synthetic_dataset"):
        return "kaggle_synthetic_training_dataset"
    if metadata.get("schema") == "cdc_brfss_2020_heart_indicators":
        return "real_cdc_brfss_survey_only"
    return "real_clinical_data_only"


def disease_name(prediction: int, metadata: dict[str, Any]) -> str:
    labels = metadata.get("prediction_labels", {})
    return labels.get(
        str(prediction),
        "Heart Disease Reported" if prediction == 1 else "No Heart Disease Reported",
    )


def resolve_feature_value(input_data: dict[str, Any], feature: str) -> tuple[Any, bool]:
    value = input_data.get(feature)
    used_real_value = feature in input_data and value is not None

    if value is None:
        for alias in FEATURE_INPUT_ALIASES.get(feature, []):
            if alias in input_data and input_data[alias] is not None:
                value = input_data[alias]
                used_real_value = True
                break

    if feature == "fbs" and value is not None:
        value = 1 if float(value) >= 120 else 0

    return value, used_real_value


def flatten_live_payload(payload: LivePredictionRequest) -> dict[str, Any]:
    merged = {}
    merged.update(payload.vitals)
    merged.update(payload.labs)
    merged.update(payload.lifestyle)
    merged.update(payload.wearable)
    return merged


def build_feature_frame(input_data: dict[str, Any], feature_columns: list[str]) -> tuple[pd.DataFrame, list[str]]:
    row = {}
    missing_fields = []

    # First resolve all raw feature values
    for feature in feature_columns:
        if feature in ENGINEERED_FEATURES:
            continue  # Handle engineered features after raw values
        value, used_direct_value = resolve_feature_value(input_data, feature)
        row[feature] = value
        if not used_direct_value:
            missing_fields.append(feature)

    # Compute engineered features from the resolved raw values
    combined = {**input_data, **{k: v for k, v in row.items() if v is not None}}
    for feature in feature_columns:
        if feature in ENGINEERED_FEATURES:
            try:
                row[feature] = float(ENGINEERED_FEATURES[feature](combined))
            except Exception:
                row[feature] = 0.0

    return pd.DataFrame([row], columns=feature_columns), missing_fields


def require_complete_real_data(input_data: dict[str, Any], feature_columns: list[str]) -> tuple[pd.DataFrame, list[str]]:
    frame, missing_fields = build_feature_frame(input_data, feature_columns)
    if missing_fields:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Prediction requires complete real data for the trained model schema.",
                "missing_fields": missing_fields,
                "required_feature_columns": feature_columns,
            },
        )

    if frame.isnull().any(axis=None):
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Prediction contains null or missing values after field mapping.",
                "required_feature_columns": feature_columns,
            },
        )

    return frame, missing_fields


def extract_real_measurements(input_data: dict[str, Any], feature_columns: list[str]) -> dict[str, Any]:
    measurements = {}
    for feature in feature_columns:
        value, used_real_value = resolve_feature_value(input_data, feature)
        if used_real_value:
            measurements[feature] = value
    return measurements


def risk_label(probability: float) -> str:
    if probability >= 0.75:
        return "very_high"
    if probability >= 0.5:
        return "high"
    if probability >= 0.25:
        return "moderate"
    return "low"


def run_training(dataset_path: str) -> dict[str, Any]:
    command = [sys.executable, str(TRAIN_SCRIPT_PATH), dataset_path]
    completed = subprocess.run(
        command,
        cwd=BASE_DIR.parent,
        capture_output=True,
        text=True,
        check=False,
    )
    if completed.returncode != 0:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Training failed",
                "stdout": completed.stdout,
                "stderr": completed.stderr,
            },
        )

    metadata = load_metadata()
    return {
        "message": "Model trained successfully",
        "stdout": completed.stdout.strip(),
        "metadata": metadata,
    }


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/model-info")
def model_info() -> dict[str, Any]:
    metadata = load_metadata()
    return {
        "trained": True,
        "model_path": str(MODEL_PATH),
        "metadata": metadata,
    }


@app.get("/prediction-parameters")
def prediction_parameters() -> dict[str, Any]:
    metadata = load_metadata()
    return {
        "feature_columns": metadata["feature_columns"],
        "target_column": metadata["target_column"],
        "data_basis": model_data_basis(metadata),
        "cards": PREDICTION_PARAMETER_CARDS,
    }


@app.post("/train")
def train_model(request: TrainRequest) -> dict[str, Any]:
    return run_training(request.dataset_path)


@app.post("/predict")
def predict(request: PredictionRequest) -> dict[str, Any]:
    metadata = load_metadata()
    model = load_model()
    feature_columns = metadata["feature_columns"]

    real_measurements = extract_real_measurements(request.data, feature_columns)
    frame, missing_fields = require_complete_real_data(request.data, feature_columns)
    prediction = int(model.predict(frame)[0])
    probability = float(model.predict_proba(frame)[0][1])

    return {
        "real_measurements_used": real_measurements,
        "missing_real_measurements": missing_fields,
        "prediction": prediction,
        "disease_name": disease_name(prediction, metadata),
        "diseaseName": disease_name(prediction, metadata),
        "probability": round(probability, 4),
        "risk_level": risk_label(probability),
        "data_basis": model_data_basis(metadata),
    }


@app.post("/predict/live")
def predict_live(request: LivePredictionRequest) -> dict[str, Any]:
    metadata = load_metadata()
    model = load_model()
    feature_columns = metadata["feature_columns"]

    merged_input = flatten_live_payload(request)
    real_measurements = extract_real_measurements(merged_input, feature_columns)
    frame, missing_fields = require_complete_real_data(merged_input, feature_columns)
    prediction = int(model.predict(frame)[0])
    probability = float(model.predict_proba(frame)[0][1])

    return {
        "patient_id": request.patient_id,
        "real_measurements_used": real_measurements,
        "missing_real_measurements": missing_fields,
        "prediction": prediction,
        "disease_name": disease_name(prediction, metadata),
        "diseaseName": disease_name(prediction, metadata),
        "probability": round(probability, 4),
        "risk_level": risk_label(probability),
        "data_basis": model_data_basis(metadata),
        "note": (
            "This prediction is based only on measured or extracted real patient data "
            "that matches the trained model schema."
        ),
    }
