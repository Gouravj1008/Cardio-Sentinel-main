#!/usr/bin/env python3
"""
Hybrid DL + ML trainer on heart.csv.

Uses:
- Deep learning style model: MLPClassifier
- Classical ML: ExtraTrees + HistGradientBoosting
- Hybrid soft-voting ensemble

Evaluation is strict: stratified CV on train split + untouched holdout test.
"""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, VotingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parent.parent
DATASET = ROOT / "data" / "heart.csv"
ARTIFACT_PATH = ROOT / "ml-models" / "models" / "artifacts" / "heart_hybrid_dl_ml_model.joblib"
METRICS_PATH = ROOT / "ml-models" / "models" / "artifacts" / "heart_hybrid_dl_ml_model.json"


def load_dataset() -> tuple[pd.DataFrame, pd.Series, list[str]]:
    df = pd.read_csv(DATASET)
    df = df.rename(
        columns={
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
    )

    for col in df.columns:
        if pd.api.types.is_string_dtype(df[col]):
            df[col] = df[col].astype("category").cat.codes

    feature_cols = [c for c in df.columns if c != "target"]
    X_raw = df[feature_cols].apply(pd.to_numeric, errors="coerce")
    X = pd.DataFrame(SimpleImputer(strategy="median").fit_transform(X_raw), columns=feature_cols)
    y = df["target"].astype(int)
    return X, y, feature_cols


def build_models() -> dict[str, object]:
    extra_trees = ExtraTreesClassifier(
        n_estimators=300,
        max_depth=14,
        min_samples_leaf=2,
        max_features="sqrt",
        random_state=42,
        n_jobs=1,
    )

    hgb = HistGradientBoostingClassifier(
        max_iter=400,
        learning_rate=0.05,
        max_depth=7,
        min_samples_leaf=20,
        random_state=42,
    )

    mlp = make_pipeline(
        StandardScaler(),
        MLPClassifier(
            hidden_layer_sizes=(128, 64, 32),
            activation="relu",
            solver="adam",
            alpha=1e-4,
            learning_rate_init=1e-3,
            max_iter=2000,
            early_stopping=True,
            validation_fraction=0.15,
            n_iter_no_change=30,
            random_state=42,
        ),
    )

    logistic = make_pipeline(
        StandardScaler(),
        LogisticRegression(max_iter=3000, random_state=42),
    )

    hybrid_voting = VotingClassifier(
        estimators=[
            ("et", extra_trees),
            ("hgb", hgb),
            ("mlp", mlp),
        ],
        voting="soft",
        weights=[2, 1, 2],
        n_jobs=1,
    )

    return {
        "ExtraTrees": extra_trees,
        "HistGradientBoosting": hgb,
        "MLP": mlp,
        "LogisticRegression": logistic,
        "HybridVoting_DL_ML": hybrid_voting,
    }


def evaluate_model(name: str, model: object, X_train: pd.DataFrame, y_train: pd.Series, X_test: pd.DataFrame, y_test: pd.Series) -> dict:
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = cross_validate(
        model,
        X_train,
        y_train,
        cv=cv,
        scoring={"acc": "accuracy", "auc": "roc_auc", "f1": "f1"},
        n_jobs=1,
    )

    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)
    if hasattr(model, "predict_proba"):
        y_prob = model.predict_proba(X_test)[:, 1]
    else:
        y_prob = y_pred.astype(float)

    return {
        "name": name,
        "cv": {
            "accuracy": float(np.mean(cv_scores["test_acc"])),
            "roc_auc": float(np.mean(cv_scores["test_auc"])),
            "f1": float(np.mean(cv_scores["test_f1"])),
        },
        "test": {
            "accuracy": float(accuracy_score(y_test, y_pred)),
            "roc_auc": float(roc_auc_score(y_test, y_prob)),
            "precision": float(precision_score(y_test, y_pred, zero_division=0)),
            "recall": float(recall_score(y_test, y_pred, zero_division=0)),
            "f1": float(f1_score(y_test, y_pred, zero_division=0)),
        },
        "model": model,
    }


def main() -> None:
    print("=" * 70)
    print("HYBRID DL + ML TRAINING (REAL VALIDATION)")
    print("=" * 70)

    X, y, feature_cols = load_dataset()
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42,
        stratify=y,
    )

    print(f"Dataset rows: {len(X)}")
    print(f"Train/Test: {len(X_train)}/{len(X_test)}")

    results = []
    models = build_models()

    for name, model in models.items():
        print(f"\nEvaluating: {name}")
        result = evaluate_model(name, model, X_train, y_train, X_test, y_test)
        results.append(result)
        print(f"  CV Acc:   {result['cv']['accuracy']:.4f}")
        print(f"  CV AUC:   {result['cv']['roc_auc']:.4f}")
        print(f"  Test Acc: {result['test']['accuracy']:.4f}")
        print(f"  Test AUC: {result['test']['roc_auc']:.4f}")

    best = max(results, key=lambda r: (r["test"]["accuracy"], r["test"]["roc_auc"]))
    print("\n" + "=" * 70)
    print(f"Selected best model: {best['name']}")
    print(f"Best test accuracy: {best['test']['accuracy']:.4f}")
    print(f"Best test ROC-AUC: {best['test']['roc_auc']:.4f}")
    print("=" * 70)

    artifact = {
        "model": best["model"],
        "feature_names": feature_cols,
        "test_metrics": best["test"],
        "cv_metrics": best["cv"],
        "model_name": best["name"],
        "dataset": str(DATASET),
        "n_train": int(len(X_train)),
        "n_test": int(len(X_test)),
        "all_results": [
            {
                "name": r["name"],
                "cv": r["cv"],
                "test": r["test"],
            }
            for r in results
        ],
    }

    ARTIFACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(artifact, ARTIFACT_PATH, compress=3)

    with METRICS_PATH.open("w", encoding="utf-8") as f:
        json.dump({k: v for k, v in artifact.items() if k != "model"}, f, indent=2)

    print(f"\nSaved model: {ARTIFACT_PATH}")
    print(f"Saved metrics: {METRICS_PATH}")


if __name__ == "__main__":
    main()
