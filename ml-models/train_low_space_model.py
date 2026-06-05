#!/usr/bin/env python3
"""Train a compact, honestly evaluated heart-disease benchmark model."""

from __future__ import annotations

import argparse
import json
import os
import tempfile
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import (
    StratifiedKFold,
    cross_val_predict,
    cross_validate,
    train_test_split,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATASET_CANDIDATES = [ROOT / "heart.csv", ROOT / "data" / "heart.csv"]
DEFAULT_ARTIFACT = ROOT / "ml-models" / "models" / "artifacts" / "heart_low_space_model.joblib"
DEFAULT_METRICS = ROOT / "ml-models" / "models" / "artifacts" / "heart_low_space_model.json"
RANDOM_STATE = 42

FEATURES = [
    "age",
    "sex",
    "chest_pain",
    "resting_bp",
    "cholesterol",
    "fasting_bs",
    "resting_ecg",
    "max_hr",
    "exercise_angina",
    "oldpeak",
    "st_slope",
]

COLUMN_MAP = {
    "Age": "age",
    "Sex": "sex",
    "ChestPainType": "chest_pain",
    "RestingBP": "resting_bp",
    "Cholesterol": "cholesterol",
    "FastingBS": "fasting_bs",
    "RestingECG": "resting_ecg",
    "MaxHR": "max_hr",
    "ExerciseAngina": "exercise_angina",
    "Oldpeak": "oldpeak",
    "ST_Slope": "st_slope",
    "HeartDisease": "target",
}

CATEGORY_MAPS = {
    "sex": {"F": 0, "M": 1},
    "chest_pain": {"TA": 0, "ATA": 1, "NAP": 2, "ASY": 3},
    "resting_ecg": {"Normal": 0, "ST": 1, "LVH": 2},
    "exercise_angina": {"N": 0, "Y": 1},
    "st_slope": {"Up": 0, "Flat": 1, "Down": 2},
}


def resolve_dataset_path(raw_path: str | None) -> Path:
    if raw_path:
        return Path(raw_path).expanduser().resolve()
    for candidate in DEFAULT_DATASET_CANDIDATES:
        if candidate.exists():
            return candidate
    return DEFAULT_DATASET_CANDIDATES[0]


def reject_lfs_pointer(path: Path) -> None:
    if not path.exists():
        raise FileNotFoundError(f"Dataset not found: {path}")
    with path.open("rb") as stream:
        prefix = stream.read(80)
    if prefix.startswith(b"version https://git-lfs.github.com/spec/v1"):
        raise ValueError(
            f"{path} is a Git LFS pointer, not the dataset. Run 'git lfs pull' first."
        )


def load_data(path: Path) -> tuple[pd.DataFrame, pd.Series]:
    reject_lfs_pointer(path)
    df = pd.read_csv(path).rename(columns=COLUMN_MAP).drop_duplicates().reset_index(drop=True)
    missing = [column for column in FEATURES + ["target"] if column not in df.columns]
    if missing:
        raise ValueError(f"Dataset is missing required columns: {missing}")

    for column, mapping in CATEGORY_MAPS.items():
        original = df[column]
        mapped = original.astype(str).str.strip().map(mapping)
        df[column] = mapped.fillna(pd.to_numeric(original, errors="coerce"))

    X = df[FEATURES].apply(pd.to_numeric, errors="coerce")
    y_numeric = pd.to_numeric(df["target"], errors="coerce")
    valid_target = y_numeric.notna()
    X = X.loc[valid_target].reset_index(drop=True)
    y = y_numeric.loc[valid_target].astype(int).reset_index(drop=True)

    if set(y.unique()) != {0, 1}:
        raise ValueError("Target must contain both binary classes 0 and 1.")
    if len(X) < 100:
        raise ValueError("At least 100 valid rows are required for a meaningful benchmark.")
    return X, y


def build_candidates() -> dict[str, Pipeline]:
    def preprocessing_steps() -> list[tuple[str, object]]:
        return [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]

    return {
        "LogisticRegression": Pipeline(
            preprocessing_steps()
            + [
                (
                    "model",
                    LogisticRegression(
                        C=0.5,
                        class_weight="balanced",
                        max_iter=3000,
                        solver="liblinear",
                        random_state=RANDOM_STATE,
                    ),
                )
            ]
        ),
        "SGDLogLoss": Pipeline(
            preprocessing_steps()
            + [
                (
                    "model",
                    SGDClassifier(
                        loss="log_loss",
                        alpha=0.001,
                        class_weight="balanced",
                        max_iter=5000,
                        tol=1e-4,
                        random_state=RANDOM_STATE,
                    ),
                )
            ]
        ),
    }


def estimate_size_mb(payload: dict) -> float:
    fd, temp_name = tempfile.mkstemp(suffix=".joblib")
    os.close(fd)
    try:
        joblib.dump(payload, temp_name, compress=9)
        return Path(temp_name).stat().st_size / (1024 * 1024)
    finally:
        Path(temp_name).unlink(missing_ok=True)


def choose_threshold(y_true: pd.Series, probabilities: np.ndarray) -> float:
    """Choose a threshold on training OOF predictions, favoring sensitivity and F1."""
    best_threshold = 0.5
    best_score = -1.0
    for threshold in np.linspace(0.20, 0.80, 121):
        predictions = (probabilities >= threshold).astype(int)
        sensitivity = recall_score(y_true, predictions, zero_division=0)
        f1 = f1_score(y_true, predictions, zero_division=0)
        score = (0.60 * f1) + (0.40 * sensitivity)
        if score > best_score:
            best_score = score
            best_threshold = float(threshold)
    return best_threshold


def metric_bundle(
    y_true: pd.Series, probabilities: np.ndarray, threshold: float
) -> dict[str, float | int | list[list[int]]]:
    predictions = (probabilities >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, predictions, labels=[0, 1]).ravel()
    specificity = tn / (tn + fp) if (tn + fp) else 0.0
    return {
        "accuracy": float(accuracy_score(y_true, predictions)),
        "roc_auc": float(roc_auc_score(y_true, probabilities)),
        "pr_auc": float(average_precision_score(y_true, probabilities)),
        "precision": float(precision_score(y_true, predictions, zero_division=0)),
        "sensitivity_recall": float(recall_score(y_true, predictions, zero_division=0)),
        "specificity": float(specificity),
        "f1": float(f1_score(y_true, predictions, zero_division=0)),
        "brier_score": float(brier_score_loss(y_true, probabilities)),
        "true_negatives": int(tn),
        "false_positives": int(fp),
        "false_negatives": int(fn),
        "true_positives": int(tp),
        "confusion_matrix": [[int(tn), int(fp)], [int(fn), int(tp)]],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", help="Path to the real/public CSV dataset")
    parser.add_argument("--out", type=Path, default=DEFAULT_ARTIFACT)
    parser.add_argument("--metrics-out", type=Path, default=DEFAULT_METRICS)
    args = parser.parse_args()

    dataset_path = resolve_dataset_path(args.data)
    X, y = load_data(dataset_path)
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.20,
        random_state=RANDOM_STATE,
        stratify=y,
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)

    results = {}
    fitted_candidates = {}
    for name, model in build_candidates().items():
        scores = cross_validate(
            model,
            X_train,
            y_train,
            cv=cv,
            scoring={"roc_auc": "roc_auc", "pr_auc": "average_precision", "f1": "f1"},
            n_jobs=1,
        )
        model.fit(X_train, y_train)
        size_mb = estimate_size_mb({"model": model, "feature_names": FEATURES})
        selection_score = (
            0.45 * scores["test_roc_auc"].mean()
            + 0.35 * scores["test_pr_auc"].mean()
            + 0.20 * scores["test_f1"].mean()
            - 0.01 * size_mb
        )
        results[name] = {
            "cv_roc_auc_mean": float(scores["test_roc_auc"].mean()),
            "cv_roc_auc_std": float(scores["test_roc_auc"].std()),
            "cv_pr_auc_mean": float(scores["test_pr_auc"].mean()),
            "cv_f1_mean": float(scores["test_f1"].mean()),
            "estimated_size_mb": float(size_mb),
            "selection_score": float(selection_score),
        }
        fitted_candidates[name] = model

    best_name = max(results, key=lambda name: results[name]["selection_score"])
    selected = build_candidates()[best_name]
    oof_probabilities = cross_val_predict(
        selected, X_train, y_train, cv=cv, method="predict_proba", n_jobs=1
    )[:, 1]
    threshold = choose_threshold(y_train, oof_probabilities)

    selected.fit(X_train, y_train)
    holdout_probabilities = selected.predict_proba(X_test)[:, 1]
    holdout_metrics = metric_bundle(y_test, holdout_probabilities, threshold)
    holdout_metrics["positive_rate"] = float(y.mean())
    holdout_metrics["rows"] = int(len(X))

    # Refit after the untouched holdout report is fixed, so deployment can use all rows.
    selected.fit(X, y)
    artifact = {
        "model": selected,
        "feature_names": FEATURES,
        "threshold": threshold,
        "model_name": best_name,
        "test_metrics": holdout_metrics,
        "cv_metrics": results[best_name],
        "dataset": str(dataset_path),
        "dataset_kind": "public_cross_sectional_heart_disease_benchmark",
        "target": "HeartDisease",
        "intended_use": "research benchmark only; not a 72-hour clinical prediction",
        "n_train": int(len(X)),
        "evaluation_train_rows": int(len(X_train)),
        "n_test": int(len(X_test)),
        "n_total": int(len(X)),
        "positive_rate": float(y.mean()),
        "all_results": results,
    }

    args.out.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, args.out, compress=9)
    report = {key: value for key, value in artifact.items() if key != "model"}
    report["artifact_size_mb"] = args.out.stat().st_size / (1024 * 1024)
    args.metrics_out.parent.mkdir(parents=True, exist_ok=True)
    args.metrics_out.write_text(json.dumps(report, indent=2), encoding="utf-8")

    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
