#!/usr/bin/env python3
"""
High-accuracy cardiovascular risk model trainer.

Trains on the 70k-row cardio dataset and selects the best model using
cross-validated ROC-AUC and F1.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Dict, Tuple

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split

RANDOM_STATE = 42

DEFAULT_DATASET = Path(__file__).resolve().parent.parent / "data" / "cardio_train.csv"
DEFAULT_OUTPUT = Path(__file__).resolve().parent / "models" / "artifacts" / "high_accuracy_cardio_model.joblib"
DEFAULT_METADATA = Path(__file__).resolve().parent / "models" / "artifacts" / "high_accuracy_cardio_model.json"

TARGET_COL = "cardio"
FEATURES = [
    "age",
    "gender",
    "bmi",
    "ap_hi",
    "ap_lo",
    "cholesterol",
    "gluc",
    "smoke",
    "alco",
    "active",
]


def load_and_prepare_dataset(path: Path) -> Tuple[pd.DataFrame, pd.Series]:
    df = pd.read_csv(path, sep=";")

    required = ["age", "gender", "height", "weight", "ap_hi", "ap_lo", "cholesterol", "gluc", "smoke", "alco", "active", TARGET_COL]
    missing = [col for col in required if col not in df.columns]
    if missing:
        raise ValueError(f"Dataset is missing columns: {missing}")

    for col in required:
        df[col] = pd.to_numeric(df[col], errors="coerce")

    df = df.dropna(subset=[TARGET_COL])

    # BMI from height/weight gives better clinical signal than using raw values directly.
    height_m = (df["height"].clip(lower=100, upper=250) / 100.0).replace(0, np.nan)
    df["bmi"] = (df["weight"].clip(lower=25, upper=250) / (height_m ** 2)).replace([np.inf, -np.inf], np.nan)
    df["bmi"] = df["bmi"].fillna(df["bmi"].median())

    # Basic outlier clipping for blood pressure improves stability.
    df["ap_hi"] = df["ap_hi"].clip(lower=70, upper=240)
    df["ap_lo"] = df["ap_lo"].clip(lower=40, upper=160)

    X = df[FEATURES].copy()
    y = df[TARGET_COL].astype(int)

    X = X.fillna(X.median(numeric_only=True))
    return X, y


def get_tuned_candidates() -> Dict[str, object]:
    rf = RandomForestClassifier(
        random_state=RANDOM_STATE,
        n_estimators=500,
        max_depth=16,
        min_samples_leaf=2,
        min_samples_split=5,
        n_jobs=1,
        class_weight="balanced",
    )

    et = ExtraTreesClassifier(
        random_state=RANDOM_STATE,
        n_estimators=500,
        max_depth=20,
        min_samples_leaf=2,
        n_jobs=1,
        class_weight="balanced",
    )

    hgb = HistGradientBoostingClassifier(
        random_state=RANDOM_STATE,
        learning_rate=0.05,
        max_iter=500,
        max_depth=8,
        min_samples_leaf=40,
        l2_regularization=0.1,
    )

    return {
        "RandomForest": rf,
        "ExtraTrees": et,
        "HistGradientBoosting": hgb,
    }


def evaluate_cv(model: object, X: pd.DataFrame, y: pd.Series) -> Dict[str, float]:
    cv = StratifiedKFold(n_splits=3, shuffle=True, random_state=RANDOM_STATE)
    scores = cross_validate(
        model,
        X,
        y,
        scoring={"acc": "accuracy", "f1": "f1", "roc": "roc_auc"},
        cv=cv,
        n_jobs=1,
    )

    return {
        "cv_accuracy": float(np.mean(scores["test_acc"])),
        "cv_f1": float(np.mean(scores["test_f1"])),
        "cv_roc_auc": float(np.mean(scores["test_roc"])),
    }


def select_best_model(X: pd.DataFrame, y: pd.Series) -> Tuple[str, object, Dict[str, Dict[str, float]]]:
    candidates = get_tuned_candidates()
    results: Dict[str, Dict[str, float]] = {}

    # Keep model-selection CV responsive on very large datasets.
    if len(X) > 20000:
        sample_idx = y.groupby(y).sample(n=10000, random_state=RANDOM_STATE).index
        X_eval = X.loc[sample_idx]
        y_eval = y.loc[sample_idx]
    else:
        X_eval = X
        y_eval = y

    best_name = ""
    best_model = None
    best_score = -1.0

    for name, model in candidates.items():
        print(f"\nTraining + CV for: {name}")
        cv_metrics = evaluate_cv(model, X_eval, y_eval)
        selection_score = (0.65 * cv_metrics["cv_roc_auc"]) + (0.25 * cv_metrics["cv_f1"]) + (0.10 * cv_metrics["cv_accuracy"])

        results[name] = {
            **cv_metrics,
            "selection_score": float(selection_score),
        }

        print(f"  ROC-AUC: {cv_metrics['cv_roc_auc']:.4f}")
        print(f"  F1:      {cv_metrics['cv_f1']:.4f}")
        print(f"  Acc:     {cv_metrics['cv_accuracy']:.4f}")

        if selection_score > best_score:
            best_score = selection_score
            best_name = name
            best_model = model

    return best_name, best_model, results


def main() -> None:
    parser = argparse.ArgumentParser(description="Train high-accuracy cardio model")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--metadata", type=Path, default=DEFAULT_METADATA)
    args = parser.parse_args()

    print("=" * 70)
    print("HIGH-ACCURACY CARDIO MODEL TRAINING")
    print("=" * 70)
    print(f"Dataset: {args.dataset}")

    X, y = load_and_prepare_dataset(args.dataset)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=RANDOM_STATE
    )

    print(f"Rows: {len(X):,} | Train: {len(X_train):,} | Test: {len(X_test):,}")

    best_name, best_model, candidate_scores = select_best_model(X_train, y_train)

    print(f"\nSelected model: {best_name}")
    best_model.fit(X_train, y_train)

    y_pred = best_model.predict(X_test)
    y_prob = best_model.predict_proba(X_test)[:, 1]

    test_metrics = {
        "accuracy": float(accuracy_score(y_test, y_pred)),
        "precision": float(precision_score(y_test, y_pred, zero_division=0)),
        "recall": float(recall_score(y_test, y_pred, zero_division=0)),
        "f1": float(f1_score(y_test, y_pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_test, y_prob)),
    }

    artifact = {
        "model": best_model,
        "model_name": best_name,
        "feature_columns": FEATURES,
        "target_column": TARGET_COL,
        "candidate_cv_scores": candidate_scores,
        "test_metrics": test_metrics,
        "training_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "dataset": str(args.dataset),
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, args.output, compress=3)

    with args.metadata.open("w", encoding="utf-8") as f:
        json.dump(artifact | {"model": best_name}, f, indent=2)

    print("\nSaved artifact:", args.output)
    print("Saved metadata:", args.metadata)
    print("\nTest Metrics")
    print(f"  Accuracy:  {test_metrics['accuracy']:.4f}")
    print(f"  Precision: {test_metrics['precision']:.4f}")
    print(f"  Recall:    {test_metrics['recall']:.4f}")
    print(f"  F1-score:  {test_metrics['f1']:.4f}")
    print(f"  ROC-AUC:   {test_metrics['roc_auc']:.4f}")


if __name__ == "__main__":
    main()
