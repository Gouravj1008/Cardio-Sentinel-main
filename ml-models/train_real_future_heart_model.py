#!/usr/bin/env python3
"""
Train a future heart-disease model on real longitudinal data only.

Backbone dataset:
- Framingham Heart Study (`data/framingham.csv`)

This trainer avoids synthetic balancing and avoids proxy labels from other
datasets. It predicts the real `TenYearCHD` outcome using only features that
come from observed clinical fields or deterministic transformations of them.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Dict, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

RANDOM_STATE = 42
ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATASET = ROOT / "data" / "framingham.csv"
DEFAULT_OUTPUT = ROOT / "ml-models" / "models" / "artifacts" / "future_disease_live_model.joblib"

TARGET_COLUMN = "TenYearCHD"
FEATURE_COLUMNS = [
    "age",
    "male",
    "current_smoker",
    "cigs_per_day",
    "bp_meds",
    "prevalent_stroke",
    "prevalent_hyp",
    "diabetes",
    "cholesterol",
    "systolic_bp",
    "diastolic_bp",
    "bmi",
    "heart_rate",
    "blood_sugar",
    "pulse_pressure",
    "bp_ratio",
    "cholesterol_glucose_ratio",
    "bmi_age",
    "age_bp_interaction",
    "smoking_intensity",
    "hypertension_severity",
    "metabolic_risk",
]


def load_dataset(path: Path) -> pd.DataFrame:
    if not path.exists():
        raise FileNotFoundError(f"Framingham dataset not found at {path}")

    df = pd.read_csv(path)
    required_columns = [
        "male",
        "age",
        "currentSmoker",
        "cigsPerDay",
        "BPMeds",
        "prevalentStroke",
        "prevalentHyp",
        "diabetes",
        "totChol",
        "sysBP",
        "diaBP",
        "BMI",
        "heartRate",
        "glucose",
        TARGET_COLUMN,
    ]
    missing = [col for col in required_columns if col not in df.columns]
    if missing:
        raise ValueError(f"Framingham dataset is missing required columns: {missing}")

    for column in required_columns:
        df[column] = pd.to_numeric(df[column], errors="coerce")

    df = df.dropna(subset=[TARGET_COLUMN]).reset_index(drop=True)
    return df


def build_feature_frame(df: pd.DataFrame) -> pd.DataFrame:
    features = pd.DataFrame(
        {
            "age": df["age"],
            "male": df["male"],
            "current_smoker": df["currentSmoker"],
            "cigs_per_day": df["cigsPerDay"],
            "bp_meds": df["BPMeds"],
            "prevalent_stroke": df["prevalentStroke"],
            "prevalent_hyp": df["prevalentHyp"],
            "diabetes": df["diabetes"],
            "cholesterol": df["totChol"],
            "systolic_bp": df["sysBP"],
            "diastolic_bp": df["diaBP"],
            "bmi": df["BMI"],
            "heart_rate": df["heartRate"],
            "blood_sugar": df["glucose"],
        }
    )

    features["pulse_pressure"] = features["systolic_bp"] - features["diastolic_bp"]
    features["bp_ratio"] = features["systolic_bp"] / (features["diastolic_bp"] + 1)
    features["cholesterol_glucose_ratio"] = features["cholesterol"] / (features["blood_sugar"] + 1)
    features["bmi_age"] = features["bmi"] * features["age"]
    features["age_bp_interaction"] = features["age"] * features["systolic_bp"]
    features["smoking_intensity"] = features["current_smoker"].fillna(0) * features["cigs_per_day"].fillna(0)
    features["hypertension_severity"] = (
        (features["systolic_bp"] >= 140).astype(float)
        + (features["diastolic_bp"] >= 90).astype(float)
        + features["bp_meds"].fillna(0)
    )
    features["metabolic_risk"] = (
        features["diabetes"].fillna(0)
        + (features["bmi"] >= 30).astype(float)
        + (features["blood_sugar"] >= 110).astype(float)
    )

    return features.replace([np.inf, -np.inf], np.nan)


def build_candidates(_: float) -> Dict[str, Pipeline]:
    candidates: Dict[str, Pipeline] = {
        "logistic_regression": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "model",
                    LogisticRegression(
                        max_iter=6000,
                        class_weight="balanced",
                        C=0.6,
                        random_state=RANDOM_STATE,
                    ),
                ),
            ]
        ),
        "random_forest": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "model",
                    RandomForestClassifier(
                        n_estimators=500,
                        max_depth=8,
                        min_samples_leaf=8,
                        class_weight="balanced_subsample",
                        random_state=RANDOM_STATE,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
        "extra_trees": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                (
                    "model",
                    ExtraTreesClassifier(
                        n_estimators=600,
                        max_depth=10,
                        min_samples_leaf=6,
                        class_weight="balanced",
                        random_state=RANDOM_STATE,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
    }

    return candidates


def evaluate_candidate(name: str, estimator: Pipeline, X: pd.DataFrame, y: pd.Series, folds: int) -> Dict[str, float]:
    cv = StratifiedKFold(n_splits=folds, shuffle=True, random_state=RANDOM_STATE)
    scores = cross_validate(
        estimator,
        X,
        y,
        cv=cv,
        scoring={
            "accuracy": "accuracy",
            "precision": "precision",
            "recall": "recall",
            "f1": "f1",
            "roc_auc": "roc_auc",
            "avg_precision": "average_precision",
        },
        n_jobs=1,
    )
    metrics = {
        "cv_accuracy": float(scores["test_accuracy"].mean()),
        "cv_precision": float(scores["test_precision"].mean()),
        "cv_recall": float(scores["test_recall"].mean()),
        "cv_f1": float(scores["test_f1"].mean()),
        "cv_roc_auc": float(scores["test_roc_auc"].mean()),
        "cv_average_precision": float(scores["test_avg_precision"].mean()),
    }
    print(
        f"{name:20} "
        f"AUC={metrics['cv_roc_auc']:.4f} "
        f"AP={metrics['cv_average_precision']:.4f} "
        f"F1={metrics['cv_f1']:.4f}"
    )
    return metrics


def choose_threshold(y_true: pd.Series, probabilities: np.ndarray) -> Tuple[float, float]:
    precision, recall, thresholds = precision_recall_curve(y_true, probabilities)
    if len(thresholds) == 0:
        return 0.5, 0.0

    f1_scores = 2 * precision[:-1] * recall[:-1] / np.clip(precision[:-1] + recall[:-1], 1e-9, None)
    best_idx = int(np.argmax(f1_scores))
    return float(thresholds[best_idx]), float(f1_scores[best_idx])


def main() -> None:
    parser = argparse.ArgumentParser(description="Train a real-data future heart disease model")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--cv-folds", type=int, default=5)
    args = parser.parse_args()

    raw_df = load_dataset(args.dataset)
    X = build_feature_frame(raw_df)
    y = raw_df[TARGET_COLUMN].astype(int)

    X_train_full, X_test, y_train_full, y_test = train_test_split(
        X,
        y,
        test_size=args.test_size,
        random_state=RANDOM_STATE,
        stratify=y,
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_train_full,
        y_train_full,
        test_size=0.2,
        random_state=RANDOM_STATE,
        stratify=y_train_full,
    )

    class_counts = y_train.value_counts()
    class_ratio = float(class_counts.max() / max(class_counts.min(), 1))

    print("=" * 70)
    print("REAL FUTURE HEART-DISEASE MODEL TRAINING")
    print("=" * 70)
    print(f"Dataset: {args.dataset}")
    print(f"Rows: {len(X):,} | Positive rate: {y.mean() * 100:.2f}%")
    print(f"Features: {len(FEATURE_COLUMNS)}")
    print("\nModel selection")
    print("-" * 70)

    candidates = build_candidates(class_ratio)
    candidate_metrics: Dict[str, Dict[str, float]] = {}
    best_name = ""
    best_score = float("-inf")

    for name, estimator in candidates.items():
        metrics = evaluate_candidate(name, estimator, X_train, y_train, folds=args.cv_folds)
        estimator.fit(X_train, y_train)
        val_probabilities = estimator.predict_proba(X_val)[:, 1]
        val_threshold, val_threshold_f1 = choose_threshold(y_val, val_probabilities)
        metrics.update(
            {
                "val_roc_auc": float(roc_auc_score(y_val, val_probabilities)),
                "val_average_precision": float(average_precision_score(y_val, val_probabilities)),
                "val_threshold_f1": float(val_threshold_f1),
                "val_threshold": float(val_threshold),
            }
        )
        candidate_metrics[name] = metrics
        score = (
            metrics["val_roc_auc"] * 0.65
            + metrics["val_average_precision"] * 0.25
            + metrics["val_threshold_f1"] * 0.10
        )
        if score > best_score:
            best_name = name
            best_score = score

    best_model = build_candidates(class_ratio)[best_name]
    threshold = candidate_metrics[best_name]["val_threshold"]
    validation_f1 = candidate_metrics[best_name]["val_threshold_f1"]

    best_model.fit(X_train_full, y_train_full)
    test_probabilities = best_model.predict_proba(X_test)[:, 1]
    test_predictions = (test_probabilities >= threshold).astype(int)

    test_metrics = {
        "accuracy": float(accuracy_score(y_test, test_predictions)),
        "precision": float(precision_score(y_test, test_predictions, zero_division=0)),
        "recall": float(recall_score(y_test, test_predictions, zero_division=0)),
        "f1": float(f1_score(y_test, test_predictions, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_test, test_probabilities)),
        "average_precision": float(average_precision_score(y_test, test_probabilities)),
    }

    feature_defaults = {
        feature: (None if pd.isna(value) else float(value))
        for feature, value in X_train_full.median(numeric_only=True).items()
    }
    artifact_metrics = {
        "model_type": best_name,
        "threshold": threshold,
        "validation_threshold_f1": validation_f1,
        "cv": candidate_metrics[best_name],
        "validation": {
            "roc_auc": candidate_metrics[best_name]["val_roc_auc"],
            "average_precision": candidate_metrics[best_name]["val_average_precision"],
            "threshold_f1": candidate_metrics[best_name]["val_threshold_f1"],
        },
        "test": test_metrics,
        "rows": int(len(X)),
        "positive_ratio": float(y.mean()),
        "feature_count": len(FEATURE_COLUMNS),
        "features": FEATURE_COLUMNS,
        "source_breakdown": {"framingham": int(len(X))},
        "strategy": "Real longitudinal outcome only: Framingham TenYearCHD",
        "synthetic_data_used": False,
        "candidates": candidate_metrics,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    artifact = {
        "model": best_model,
        "features": FEATURE_COLUMNS,
        "threshold": threshold,
        "feature_defaults": feature_defaults,
        "source_dataset": str(args.dataset),
        "target": TARGET_COLUMN,
        "metrics": artifact_metrics,
    }
    joblib.dump(artifact, args.output, compress=3)

    metrics_path = args.output.with_suffix(".json")
    with metrics_path.open("w", encoding="utf-8") as handle:
        json.dump(artifact_metrics, handle, indent=2)

    print("\n" + "=" * 70)
    print("REAL FUTURE HEART-DISEASE MODEL TRAINED")
    print("=" * 70)
    print(f"Model:     {args.output}")
    print(f"Metrics:   {metrics_path}")
    print(f"Selected:  {best_name}")
    print(f"Threshold: {threshold:.4f}")
    print("Test metrics:")
    for key, value in test_metrics.items():
        print(f"  {key}: {value:.4f}")


if __name__ == "__main__":
    main()
