#!/usr/bin/env python3
"""Train according to andls555/heart-disease-prediction without test leakage."""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    cohen_kappa_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier


BACKEND_DIR = Path(__file__).resolve().parent
ROOT = BACKEND_DIR.parent
DATASET_PATH = (
    ROOT
    / "data"
    / "andls555-heart-disease"
    / "2020"
    / "heart_2020_cleaned.csv"
)
MODEL_PATH = BACKEND_DIR / "cardio_model.pkl"
METADATA_PATH = BACKEND_DIR / "cardio_model_metadata.json"

TARGET = "HeartDisease"
RANDOM_STATE = 44

EXPECTED_COLUMNS = [
    "HeartDisease",
    "BMI",
    "Smoking",
    "AlcoholDrinking",
    "Stroke",
    "PhysicalHealth",
    "MentalHealth",
    "DiffWalking",
    "Sex",
    "AgeCategory",
    "Race",
    "Diabetic",
    "PhysicalActivity",
    "GenHealth",
    "SleepTime",
    "Asthma",
    "KidneyDisease",
    "SkinCancer",
]
FEATURE_COLUMNS = [column for column in EXPECTED_COLUMNS if column != TARGET]
NUMERIC_FEATURES = [
    "BMI",
    "PhysicalHealth",
    "MentalHealth",
    "SleepTime",
]
CATEGORICAL_FEATURES = [
    column for column in FEATURE_COLUMNS if column not in NUMERIC_FEATURES
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def load_data() -> tuple[pd.DataFrame, pd.Series]:
    frame = pd.read_csv(DATASET_PATH)
    if frame.columns.tolist() != EXPECTED_COLUMNS:
        raise ValueError("Downloaded CDC dataset does not match the kernel schema.")
    if len(frame) != 319_795:
        raise ValueError(f"Expected 319,795 rows, found {len(frame):,}.")

    target = frame[TARGET].map({"No": 0, "Yes": 1})
    if target.isna().any():
        raise ValueError("HeartDisease contains labels other than Yes/No.")
    return frame[FEATURE_COLUMNS].copy(), target.astype(int)


def preprocessor() -> ColumnTransformer:
    return ColumnTransformer(
        [
            (
                "categorical",
                OneHotEncoder(handle_unknown="ignore", sparse_output=True),
                CATEGORICAL_FEATURES,
            ),
            ("numeric", StandardScaler(), NUMERIC_FEATURES),
        ]
    )


def candidates() -> dict[str, Pipeline]:
    return {
        "KNeighborsClassifier": Pipeline(
            [
                ("preprocessor", preprocessor()),
                ("model", KNeighborsClassifier(n_neighbors=5, n_jobs=-1)),
            ]
        ),
        "DecisionTreeClassifier": Pipeline(
            [
                ("preprocessor", preprocessor()),
                ("model", DecisionTreeClassifier(random_state=0)),
            ]
        ),
    }


def evaluate(
    model: Pipeline,
    X_train: pd.DataFrame,
    X_test: pd.DataFrame,
    y_train: pd.Series,
    y_test: pd.Series,
) -> dict[str, float]:
    model.fit(X_train, y_train)
    prediction = model.predict(X_test)
    probability = model.predict_proba(X_test)[:, 1]
    return {
        "accuracy": round(float(accuracy_score(y_test, prediction)), 6),
        "balanced_accuracy": round(
            float(balanced_accuracy_score(y_test, prediction)), 6
        ),
        "precision": round(
            float(precision_score(y_test, prediction, zero_division=0)), 6
        ),
        "recall": round(float(recall_score(y_test, prediction)), 6),
        "f1": round(float(f1_score(y_test, prediction)), 6),
        "cohen_kappa": round(float(cohen_kappa_score(y_test, prediction)), 6),
        "roc_auc": round(float(roc_auc_score(y_test, probability)), 6),
    }


def main() -> int:
    X, y = load_data()
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=RANDOM_STATE,
        shuffle=True,
        stratify=y,
    )

    results: dict[str, dict[str, float]] = {}
    for name, model in candidates().items():
        print(f"Training {name}...")
        results[name] = evaluate(model, X_train, X_test, y_train, y_test)
        print(json.dumps(results[name], indent=2))

    best_name = max(
        results,
        key=lambda name: (
            results[name]["f1"],
            results[name]["roc_auc"],
            results[name]["balanced_accuracy"],
        ),
    )
    best_model = candidates()[best_name]
    best_model.fit(X, y)
    joblib.dump(best_model, MODEL_PATH, compress=3)

    metadata = {
        "dataset_path": str(DATASET_PATH),
        "dataset_sha256": sha256(DATASET_PATH),
        "dataset_license": "CC0-1.0",
        "kaggle_kernel": "andls555/heart-disease-prediction",
        "kaggle_dataset": "kamilpytlak/personal-key-indicators-of-heart-disease",
        "kaggle_source_file": "heart_2020_cleaned.csv",
        "strict_real_data_only": True,
        "synthetic_dataset": False,
        "data_type": "CDC_BRFSS_2020_self_reported_survey",
        "model_path": str(MODEL_PATH),
        "feature_columns": FEATURE_COLUMNS,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "target_column": TARGET,
        "training_rows": int(len(X)),
        "target_distribution": {
            str(label): int(count)
            for label, count in y.value_counts().sort_index().items()
        },
        "test_size": 0.2,
        "split_random_state": RANDOM_STATE,
        "model_type": best_name,
        "schema": "cdc_brfss_2020_heart_indicators",
        "prediction_labels": {
            "0": "No Heart Disease Reported",
            "1": "Heart Disease Reported",
        },
        "preprocessing": (
            "kernel-equivalent one-hot encoding and standard scaling in a "
            "single train-fitted pipeline; test-set fit leakage corrected"
        ),
        "candidate_models": results,
        "accuracy": results[best_name]["accuracy"],
        "f1_score": results[best_name]["f1"],
        "roc_auc": results[best_name]["roc_auc"],
        "balanced_accuracy": results[best_name]["balanced_accuracy"],
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "limitations": [
            "The source is a self-reported CDC BRFSS survey, not a diagnostic ECG or imaging cohort.",
            "The target indicates reported heart disease and does not identify a cardiac subtype.",
            "Class prevalence is imbalanced; accuracy alone is not sufficient.",
        ],
    }
    METADATA_PATH.write_text(
        json.dumps(metadata, indent=2, allow_nan=False), encoding="utf-8"
    )
    print(f"Selected: {best_name}")
    print(f"Saved: {MODEL_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
