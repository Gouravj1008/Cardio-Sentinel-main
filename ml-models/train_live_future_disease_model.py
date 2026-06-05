#!/usr/bin/env python3
"""
Train a future-disease model using the real datasets available in this project.

This trainer is designed to improve generalization, not just maximize a synthetic score:
1) Reads live watch/report data when available
2) Correctly parses and uses `heart.csv`, `framingham.csv`, and `cardio_train.csv`
3) Engineers a shared clinical feature space across datasets
4) Selects the best calibrated model on validation ROC-AUC/F1
5) Optimizes the decision threshold before saving the production artifact
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import ExtraTreesClassifier, GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_recall_curve, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
DEFAULT_LIVE_DATASET = DATA_DIR / "live_watch_report_dataset.csv"
DEFAULT_OUTPUT_MODEL = ROOT / "ml-models" / "models" / "artifacts" / "future_disease_live_model.joblib"

IGNORED_COLUMNS = {"target", "patient_id", "record_date", "source"}
CANONICAL_FEATURES = [
    "age",
    "male",
    "systolic_bp",
    "diastolic_bp",
    "pulse_pressure",
    "bmi",
    "cholesterol",
    "ldl",
    "hdl",
    "chol_hdl_ratio",
    "blood_sugar",
    "hba1c",
    "heart_rate",
    "oxygen_saturation",
    "temperature",
    "steps",
    "sleep_hours",
    "stress_score",
    "aqi",
    "smoking",
    "family_history",
    "report_has_st_abnormality",
    "report_has_arrhythmia",
    "report_has_qtc_issue",
    "report_has_ischemia",
    "report_has_low_ef",
]


def bootstrap_balance(df: pd.DataFrame, target_col: str = "target") -> pd.DataFrame:
    """Upsample the minority class with light jitter for tree-friendly diversity."""
    counts = df[target_col].value_counts()
    if len(counts) < 2 or counts.min() == counts.max():
        return df

    rng = np.random.default_rng(42)
    minor_class = int(counts.idxmin())
    n_to_add = int(counts.max() - counts.min())
    minority_df = df[df[target_col] == minor_class]
    sampled = minority_df.sample(n=n_to_add, replace=True, random_state=42).copy()

    feature_cols = [c for c in sampled.columns if c not in IGNORED_COLUMNS]
    for col in feature_cols:
        if pd.api.types.is_numeric_dtype(sampled[col]):
            std = float(df[col].std() or 0)
            if std > 0:
                sampled[col] = sampled[col] + rng.normal(0, std * 0.02, size=len(sampled))

    balanced = pd.concat([df, sampled], ignore_index=True)
    balanced[target_col] = balanced[target_col].clip(0, 1).astype(int)
    return balanced


def _ensure_features(df: pd.DataFrame, source: str) -> pd.DataFrame:
    out = df.copy()
    out["source"] = source
    for col in CANONICAL_FEATURES:
        if col not in out.columns:
            out[col] = np.nan
    out["pulse_pressure"] = pd.to_numeric(out["systolic_bp"], errors="coerce") - pd.to_numeric(out["diastolic_bp"], errors="coerce")
    out["chol_hdl_ratio"] = pd.to_numeric(out["cholesterol"], errors="coerce") / pd.to_numeric(out["hdl"], errors="coerce").replace(0, np.nan)
    out["target"] = pd.to_numeric(out["target"], errors="coerce").fillna(0).astype(int)
    return out


def load_live_dataset(path: Path) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame()
    df = pd.read_csv(path)
    return _ensure_features(df, "live")


def load_heart_dataset(path: Path) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame()

    df = pd.read_csv(path)
    renamed = pd.DataFrame(
        {
            "patient_id": [f"heart_{i}" for i in range(len(df))],
            "record_date": pd.Timestamp.now(),
            "age": pd.to_numeric(df.get("Age"), errors="coerce"),
            "male": df.get("Sex", "").map({"M": 1, "F": 0}),
            "systolic_bp": pd.to_numeric(df.get("RestingBP"), errors="coerce"),
            "diastolic_bp": 80.0,
            "bmi": 25.0,
            "cholesterol": pd.to_numeric(df.get("Cholesterol"), errors="coerce"),
            "ldl": pd.to_numeric(df.get("Cholesterol"), errors="coerce") * 0.65,
            "hdl": 45.0,
            "blood_sugar": 95.0 + pd.to_numeric(df.get("FastingBS"), errors="coerce").fillna(0) * 30,
            "hba1c": 5.5 + pd.to_numeric(df.get("FastingBS"), errors="coerce").fillna(0) * 0.6,
            "heart_rate": pd.to_numeric(df.get("MaxHR"), errors="coerce"),
            "oxygen_saturation": 97.0,
            "temperature": 36.9,
            "steps": np.where(df.get("ExerciseAngina").eq("Y"), 4500.0, 8000.0),
            "sleep_hours": 7.0,
            "stress_score": np.where(df.get("ST_Slope").eq("Flat"), 6.0, 3.0),
            "aqi": 40.0,
            "smoking": df.get("ExerciseAngina", "").map({"Y": 1.0, "N": 0.0}),
            "family_history": df.get("ChestPainType").isin(["ASY", "NAP"]).astype(float),
            "report_has_st_abnormality": df.get("ST_Slope").isin(["Flat", "Down"]).astype(float),
            "report_has_arrhythmia": df.get("RestingECG").isin(["ST", "LVH"]).astype(float),
            "report_has_qtc_issue": 0.0,
            "report_has_ischemia": pd.to_numeric(df.get("Oldpeak"), errors="coerce").fillna(0).gt(1.0).astype(float),
            "report_has_low_ef": 0.0,
            "target": pd.to_numeric(df.get("HeartDisease"), errors="coerce"),
        }
    )
    return _ensure_features(renamed, "heart")


def load_framingham_dataset(path: Path) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame()

    df = pd.read_csv(path)
    renamed = pd.DataFrame(
        {
            "patient_id": [f"framingham_{i}" for i in range(len(df))],
            "record_date": pd.Timestamp.now(),
            "age": pd.to_numeric(df.get("age"), errors="coerce"),
            "male": pd.to_numeric(df.get("male"), errors="coerce"),
            "systolic_bp": pd.to_numeric(df.get("sysBP"), errors="coerce"),
            "diastolic_bp": pd.to_numeric(df.get("diaBP"), errors="coerce"),
            "bmi": pd.to_numeric(df.get("BMI"), errors="coerce"),
            "cholesterol": pd.to_numeric(df.get("totChol"), errors="coerce"),
            "ldl": pd.to_numeric(df.get("totChol"), errors="coerce") * 0.65,
            "hdl": 45.0,
            "blood_sugar": pd.to_numeric(df.get("glucose"), errors="coerce"),
            "hba1c": 5.4 + pd.to_numeric(df.get("diabetes"), errors="coerce").fillna(0) * 1.1,
            "heart_rate": pd.to_numeric(df.get("heartRate"), errors="coerce"),
            "oxygen_saturation": 97.0,
            "temperature": 36.8,
            "steps": np.where(pd.to_numeric(df.get("prevalentHyp"), errors="coerce").fillna(0) > 0, 5000.0, 7800.0),
            "sleep_hours": 7.0,
            "stress_score": np.where(pd.to_numeric(df.get("currentSmoker"), errors="coerce").fillna(0) > 0, 6.0, 3.0),
            "aqi": 35.0,
            "smoking": pd.to_numeric(df.get("currentSmoker"), errors="coerce"),
            "family_history": (
                pd.to_numeric(df.get("prevalentStroke"), errors="coerce").fillna(0)
                + pd.to_numeric(df.get("prevalentHyp"), errors="coerce").fillna(0)
            ).clip(0, 1),
            "report_has_st_abnormality": 0.0,
            "report_has_arrhythmia": 0.0,
            "report_has_qtc_issue": 0.0,
            "report_has_ischemia": pd.to_numeric(df.get("prevalentHyp"), errors="coerce").fillna(0).clip(0, 1),
            "report_has_low_ef": 0.0,
            "target": pd.to_numeric(df.get("TenYearCHD"), errors="coerce"),
        }
    )
    return _ensure_features(renamed, "framingham")


def load_cardio_train_dataset(path: Path) -> pd.DataFrame:
    if not path.exists():
        return pd.DataFrame()

    df = pd.read_csv(path, sep=";")
    age_years = pd.to_numeric(df.get("age"), errors="coerce") / 365.25
    height_m = pd.to_numeric(df.get("height"), errors="coerce") / 100.0
    weight = pd.to_numeric(df.get("weight"), errors="coerce")
    bmi = weight / np.square(height_m.replace(0, np.nan))

    renamed = pd.DataFrame(
        {
            "patient_id": [f"cardio_{i}" for i in range(len(df))],
            "record_date": pd.Timestamp.now(),
            "age": age_years,
            "male": (pd.to_numeric(df.get("gender"), errors="coerce") == 2).astype(float),
            "systolic_bp": pd.to_numeric(df.get("ap_hi"), errors="coerce"),
            "diastolic_bp": pd.to_numeric(df.get("ap_lo"), errors="coerce"),
            "bmi": bmi,
            "cholesterol": pd.to_numeric(df.get("cholesterol"), errors="coerce") * 60 + 120,
            "ldl": pd.to_numeric(df.get("cholesterol"), errors="coerce") * 30 + 80,
            "hdl": 42.0 - (pd.to_numeric(df.get("cholesterol"), errors="coerce") - 1).clip(lower=0) * 2.0,
            "blood_sugar": 90.0 + (pd.to_numeric(df.get("gluc"), errors="coerce") - 1).clip(lower=0) * 25.0,
            "hba1c": 5.3 + (pd.to_numeric(df.get("gluc"), errors="coerce") - 1).clip(lower=0) * 0.55,
            "heart_rate": 72.0,
            "oxygen_saturation": 97.0,
            "temperature": 36.8,
            "steps": np.where(pd.to_numeric(df.get("active"), errors="coerce").fillna(0) > 0, 8500.0, 3500.0),
            "sleep_hours": 7.0,
            "stress_score": np.where(pd.to_numeric(df.get("alco"), errors="coerce").fillna(0) > 0, 6.0, 4.0),
            "aqi": 45.0,
            "smoking": pd.to_numeric(df.get("smoke"), errors="coerce"),
            "family_history": (pd.to_numeric(df.get("cholesterol"), errors="coerce") > 2).astype(float),
            "report_has_st_abnormality": 0.0,
            "report_has_arrhythmia": 0.0,
            "report_has_qtc_issue": 0.0,
            "report_has_ischemia": (pd.to_numeric(df.get("ap_hi"), errors="coerce") >= 140).astype(float),
            "report_has_low_ef": 0.0,
            "target": pd.to_numeric(df.get("cardio"), errors="coerce"),
        }
    )
    return _ensure_features(renamed, "cardio_train")


def load_training_data(live_dataset: Path, data_dir: Path) -> pd.DataFrame:
    frames: List[pd.DataFrame] = [
        load_live_dataset(live_dataset),
        load_heart_dataset(data_dir / "heart.csv"),
        load_framingham_dataset(data_dir / "framingham.csv"),
        load_cardio_train_dataset(data_dir / "cardio_train.csv"),
    ]
    frames = [frame for frame in frames if not frame.empty]
    if not frames:
        raise RuntimeError("No datasets found. Provide at least one CSV in the data directory.")

    combined = pd.concat(frames, ignore_index=True)
    for col in CANONICAL_FEATURES:
        combined[col] = pd.to_numeric(combined[col], errors="coerce")
    combined = combined.dropna(subset=["target"]).copy()
    combined = combined.fillna(combined.median(numeric_only=True))
    combined["target"] = combined["target"].astype(int)
    return combined


def build_candidates() -> Dict[str, Pipeline]:
    return {
        "random_forest": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "model",
                    RandomForestClassifier(
                        n_estimators=500,
                        max_depth=12,
                        min_samples_leaf=2,
                        class_weight="balanced_subsample",
                        random_state=42,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
        "extra_trees": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "model",
                    ExtraTreesClassifier(
                        n_estimators=600,
                        max_depth=14,
                        min_samples_leaf=2,
                        class_weight="balanced",
                        random_state=42,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
        "gradient_boosting": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "model",
                    GradientBoostingClassifier(
                        n_estimators=250,
                        learning_rate=0.04,
                        max_depth=3,
                        subsample=0.9,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "logistic_calibrated": Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
                (
                    "model",
                    CalibratedClassifierCV(
                        LogisticRegression(max_iter=2000, class_weight="balanced", random_state=42),
                        cv=3,
                    ),
                ),
            ]
        ),
    }


def evaluate_candidate(name: str, model: Pipeline, X: pd.DataFrame, y: pd.Series, cv_folds: int) -> Dict[str, float]:
    cv = StratifiedKFold(n_splits=cv_folds, shuffle=True, random_state=42)
    scores = cross_validate(
        model,
        X,
        y,
        cv=cv,
        scoring=["accuracy", "precision", "recall", "f1", "roc_auc"],
        n_jobs=1,
    )
    metrics = {
        "cv_accuracy": float(scores["test_accuracy"].mean()),
        "cv_precision": float(scores["test_precision"].mean()),
        "cv_recall": float(scores["test_recall"].mean()),
        "cv_f1": float(scores["test_f1"].mean()),
        "cv_roc_auc": float(scores["test_roc_auc"].mean()),
    }
    print(
        f"{name:20} AUC={metrics['cv_roc_auc']:.4f} "
        f"F1={metrics['cv_f1']:.4f} Acc={metrics['cv_accuracy']:.4f}"
    )
    return metrics


def find_best_threshold(y_true: pd.Series, proba: np.ndarray) -> Tuple[float, float]:
    precision, recall, thresholds = precision_recall_curve(y_true, proba)
    if len(thresholds) == 0:
        return 0.5, 0.0
    f1_scores = 2 * precision[:-1] * recall[:-1] / np.clip(precision[:-1] + recall[:-1], 1e-9, None)
    best_idx = int(np.argmax(f1_scores))
    return float(thresholds[best_idx]), float(f1_scores[best_idx])


def summarize_sources(df: pd.DataFrame) -> Dict[str, int]:
    if "source" not in df.columns:
        return {}
    counts = df["source"].value_counts().to_dict()
    return {str(k): int(v) for k, v in counts.items()}


def main() -> None:
    parser = argparse.ArgumentParser(description="Train future disease model on project datasets")
    parser.add_argument("--live-dataset", type=Path, default=DEFAULT_LIVE_DATASET)
    parser.add_argument("--data-dir", type=Path, default=DATA_DIR)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_MODEL)
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--cv-folds", type=int, default=5)
    args = parser.parse_args()

    df = load_training_data(args.live_dataset, args.data_dir)
    df = bootstrap_balance(df, target_col="target")

    feature_cols = [c for c in CANONICAL_FEATURES if c in df.columns]
    X = df[feature_cols]
    y = df["target"].astype(int)

    X_train_full, X_test, y_train_full, y_test = train_test_split(
        X, y, test_size=args.test_size, random_state=42, stratify=y
    )
    X_train, X_val, y_train, y_val = train_test_split(
        X_train_full, y_train_full, test_size=0.2, random_state=42, stratify=y_train_full
    )

    print("=" * 70)
    print("MODEL SELECTION")
    print("=" * 70)
    candidates = build_candidates()
    candidate_metrics: Dict[str, Dict[str, float]] = {}
    best_name = None
    best_model = None
    best_score = float("-inf")

    for name, model in candidates.items():
        metrics = evaluate_candidate(name, model, X_train, y_train, cv_folds=args.cv_folds)
        candidate_metrics[name] = metrics
        score = metrics["cv_roc_auc"] * 0.7 + metrics["cv_f1"] * 0.3
        if score > best_score:
            best_score = score
            best_name = name
            best_model = model

    assert best_model is not None
    print(f"\nSelected model: {best_name}")

    best_model.fit(X_train, y_train)
    val_proba = best_model.predict_proba(X_val)[:, 1]
    threshold, threshold_f1 = find_best_threshold(y_val, val_proba)

    best_model.fit(X_train_full, y_train_full)
    test_proba = best_model.predict_proba(X_test)[:, 1]
    test_pred = (test_proba >= threshold).astype(int)

    test_metrics = {
        "accuracy": float(accuracy_score(y_test, test_pred)),
        "precision": float(precision_score(y_test, test_pred, zero_division=0)),
        "recall": float(recall_score(y_test, test_pred, zero_division=0)),
        "f1": float(f1_score(y_test, test_pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_test, test_proba)),
    }

    artifact_metrics = {
        "model_type": best_name,
        "threshold": threshold,
        "validation_threshold_f1": threshold_f1,
        "cv": candidate_metrics[best_name],
        "test": test_metrics,
        "rows": int(len(df)),
        "positive_ratio": float(y.mean()),
        "feature_count": len(feature_cols),
        "source_breakdown": summarize_sources(df),
        "strategy": "Real-data fusion: live watch/report + heart.csv + framingham.csv + cardio_train.csv",
        "candidates": candidate_metrics,
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    artifact = {
        "model": best_model,
        "features": feature_cols,
        "threshold": threshold,
        "metrics": artifact_metrics,
    }
    joblib.dump(artifact, args.output)

    metrics_path = args.output.with_suffix(".json")
    with metrics_path.open("w", encoding="utf-8") as f:
        json.dump(artifact_metrics, f, indent=2)

    print("=" * 70)
    print("LIVE FUTURE DISEASE MODEL TRAINED")
    print("=" * 70)
    print(f"Model:    {args.output}")
    print(f"Metrics:  {metrics_path}")
    print(f"Rows:     {len(df):,}")
    print(f"Features: {len(feature_cols)}")
    print(f"Threshold:{threshold:.4f}")
    print("Test metrics:")
    for key, value in test_metrics.items():
        print(f"  {key}: {value:.4f}")


if __name__ == "__main__":
    from train_real_future_heart_model import main as real_future_main

    real_future_main()
