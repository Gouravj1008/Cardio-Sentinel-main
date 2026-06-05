import argparse
import json
import os
from typing import Dict, List

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier
from sklearn.exceptions import ConvergenceWarning
from sklearn.impute import SimpleImputer
from sklearn.metrics import classification_report
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, brier_score_loss, f1_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
import warnings

warnings.filterwarnings("ignore", category=ConvergenceWarning)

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

COLUMN_ALIASES: Dict[str, List[str]] = {
    "heartRate": ["heartRate", "heart_rate", "hr"],
    "systolic": ["systolic", "sys", "bp_systolic"],
    "diastolic": ["diastolic", "dia", "bp_diastolic"],
    "oxygenSaturation": ["oxygenSaturation", "spo2", "oxygen_level"],
    "bmi": ["bmi"],
    "age": ["age"],
    "cholesterol": ["cholesterol", "total_cholesterol"],
    "bloodSugar": ["bloodSugar", "blood_glucose", "glucose"],
    "smoking": ["smoking", "is_smoker"],
    "familyHistory": ["familyHistory", "family_history"],
    "activityLevel": ["activityLevel", "activity_level"],
}


def resolve_column(df: pd.DataFrame, canonical: str) -> pd.Series:
    for alias in COLUMN_ALIASES.get(canonical, [canonical]):
        if alias in df.columns:
            return df[alias]
    return pd.Series([None] * len(df), index=df.index)


def normalize_binary(series: pd.Series) -> pd.Series:
    mapping = {
        "yes": 1,
        "true": 1,
        "1": 1,
        "current": 1,
        "high": 1,
        "no": 0,
        "false": 0,
        "0": 0,
        "never": 0,
        "low": 0,
    }
    return (
        series.astype(str)
        .str.strip()
        .str.lower()
        .map(mapping)
        .fillna(pd.to_numeric(series, errors="coerce"))
        .fillna(0)
    )


def normalize_activity(series: pd.Series) -> pd.Series:
    mapping = {
        "sedentary": 0,
        "low": 0,
        "light": 1,
        "moderate": 2,
        "active": 3,
        "high": 3,
    }
    return (
        series.astype(str)
        .str.strip()
        .str.lower()
        .map(mapping)
        .fillna(pd.to_numeric(series, errors="coerce"))
        .fillna(1)
    )


def build_feature_frame(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame(index=df.index)
    for name in FEATURE_COLUMNS:
        s = resolve_column(df, name)
        if name in {"smoking", "familyHistory"}:
            out[name] = normalize_binary(s)
        elif name == "activityLevel":
            out[name] = normalize_activity(s)
        else:
            out[name] = pd.to_numeric(s, errors="coerce")
    return out


def generate_synthetic_dataset(n_rows: int, out_path: str, target: str) -> pd.DataFrame:
    rng = np.random.default_rng(42)

    df = pd.DataFrame(
        {
            "heartRate": rng.normal(78, 14, n_rows).clip(45, 150).round(0),
            "systolic": rng.normal(126, 18, n_rows).clip(90, 210).round(0),
            "diastolic": rng.normal(80, 12, n_rows).clip(50, 130).round(0),
            "oxygenSaturation": rng.normal(97, 2, n_rows).clip(85, 100).round(1),
            "bmi": rng.normal(27, 5, n_rows).clip(16, 45).round(1),
            "age": rng.integers(30, 85, n_rows),
            "cholesterol": rng.normal(205, 40, n_rows).clip(120, 360).round(0),
            "bloodSugar": rng.normal(106, 28, n_rows).clip(65, 260).round(0),
            "smoking": rng.choice([0, 1], size=n_rows, p=[0.7, 0.3]),
            "familyHistory": rng.choice([0, 1], size=n_rows, p=[0.6, 0.4]),
            "activityLevel": rng.choice([0, 1, 2, 3], size=n_rows, p=[0.25, 0.35, 0.3, 0.1]),
        }
    )

    # Generate target with a clinically-inspired weighted risk function.
    linear_score = (
        0.020 * (df["heartRate"] - 70)
        + 0.030 * (df["systolic"] - 120)
        + 0.025 * (df["diastolic"] - 80)
        + 0.110 * (30 - df["oxygenSaturation"]).clip(lower=0)
        + 0.040 * (df["bmi"] - 25)
        + 0.030 * (df["age"] - 45)
        + 0.020 * (df["cholesterol"] - 180)
        + 0.030 * (df["bloodSugar"] - 95)
        + 0.800 * df["smoking"]
        + 0.650 * df["familyHistory"]
        - 0.280 * df["activityLevel"]
        + rng.normal(0, 0.9, n_rows)
    )

    prob = 1.0 / (1.0 + np.exp(-(linear_score / 15.0)))
    df[target] = (prob >= 0.50).astype(int)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    df.to_csv(out_path, index=False)
    return df


def build_estimators():
    logistic = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
            ("model", LogisticRegression(max_iter=3000, class_weight="balanced")),
        ]
    )
    logistic_grid = {
        "model__C": [0.1, 0.5, 1.0, 2.0, 5.0],
        "model__solver": ["lbfgs", "liblinear"],
    }

    forest = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            (
                "model",
                RandomForestClassifier(
                    random_state=42,
                    class_weight="balanced",
                ),
            ),
        ]
    )
    forest_grid = {
        "model__n_estimators": [120, 240, 360],
        "model__max_depth": [None, 4, 6, 8],
        "model__min_samples_split": [2, 4, 8],
        "model__min_samples_leaf": [1, 2, 4],
    }

    return [
        ("logistic", logistic, logistic_grid),
        ("random_forest", forest, forest_grid),
    ]


def expand_param_grid(param_grid):
    keys = list(param_grid.keys())
    values = [param_grid[k] for k in keys]
    combinations = []

    def backtrack(i, current):
        if i == len(keys):
            combinations.append(dict(current))
            return
        key = keys[i]
        for v in values[i]:
            current[key] = v
            backtrack(i + 1, current)

    backtrack(0, {})
    return combinations


def score_predictions(y_true, probs, metric_name):
    preds = (probs >= 0.5).astype(int)
    if metric_name == "f1":
        return float(f1_score(y_true, preds, zero_division=0))
    if metric_name == "roc_auc":
        if len(set(y_true.tolist())) <= 1:
            return 0.0
        return float(roc_auc_score(y_true, probs))
    return float(accuracy_score(y_true, preds))


def find_best_estimator(
    x_train,
    y_train,
    x_val,
    y_val,
    scoring,
):
    best_name = None
    best_score = -1.0
    best_pipeline = None
    best_params = {}

    for name, base_pipeline, grid in build_estimators():
        combos = expand_param_grid(grid)
        for params in combos:
            candidate = Pipeline(base_pipeline.steps)
            candidate.set_params(**params)
            candidate.fit(x_train, y_train)
            probs = candidate.predict_proba(x_val)[:, 1]
            score = score_predictions(y_val, probs, scoring)

            if score > best_score:
                best_score = score
                best_name = name
                best_pipeline = candidate
                best_params = params

    return best_name, best_pipeline, best_score, best_params


def select_threshold_for_accuracy(y_true, probs):
    best_threshold = 0.5
    best_accuracy = -1.0

    for threshold in np.linspace(0.2, 0.8, 61):
        preds = (probs >= threshold).astype(int)
        acc = accuracy_score(y_true, preds)
        if acc > best_accuracy:
            best_accuracy = float(acc)
            best_threshold = float(threshold)

    return best_threshold, best_accuracy


def main():
    parser = argparse.ArgumentParser(description="Train future heart disease prediction model")
    parser.add_argument("--data", default="", help="Path to CSV dataset")
    parser.add_argument("--target", default="futureHeartDisease72h", help="Target column name")
    parser.add_argument("--horizon-hours", type=int, default=72, help="Prediction horizon in hours")
    parser.add_argument("--rows", type=int, default=100, help="Rows to generate when dataset is synthesized")
    parser.add_argument(
        "--generate-if-missing",
        action="store_true",
        help="Generate synthetic dataset if --data is not provided or missing",
    )
    parser.add_argument(
        "--generated-data-out",
        default=os.path.join("data", "heart_dataset_100.csv"),
        help="Output path for generated dataset",
    )
    parser.add_argument(
        "--out",
        default=os.path.join("models", "artifacts", "heart_disease_model.joblib"),
        help="Output joblib model path",
    )
    parser.add_argument(
        "--scoring",
        default="accuracy",
        choices=["accuracy", "f1", "roc_auc"],
        help="Optimization metric for model selection",
    )
    parser.add_argument(
        "--metrics-out",
        default=os.path.join("models", "artifacts", "heart_disease_metrics.json"),
        help="Output JSON for training/evaluation metrics",
    )
    args = parser.parse_args()

    dataset_path = args.data
    if (not dataset_path or not os.path.exists(dataset_path)) and args.generate_if_missing:
        dataset_path = args.generated_data_out
        df = generate_synthetic_dataset(args.rows, dataset_path, args.target)
    elif not dataset_path or not os.path.exists(dataset_path):
        raise ValueError("Dataset file not found. Provide --data or use --generate-if-missing.")
    else:
        df = pd.read_csv(dataset_path)

    if args.target not in df.columns:
        raise ValueError(
            f"Target column '{args.target}' not found. Available columns: {list(df.columns)}"
        )

    y = pd.to_numeric(df[args.target], errors="coerce").fillna(0).astype(int)
    X = build_feature_frame(df)

    x_temp, x_test, y_temp, y_test = train_test_split(
        X, y, test_size=0.15, random_state=42, stratify=y if y.nunique() > 1 else None
    )
    x_train, x_val, y_train, y_val = train_test_split(
        x_temp,
        y_temp,
        test_size=0.1765,  # ~15% of full set => approx 70/15/15 split
        random_state=42,
        stratify=y_temp if y_temp.nunique() > 1 else None,
    )

    best_name, base_pipeline, best_score, best_params = find_best_estimator(
        x_train, y_train, x_val, y_val, args.scoring
    )

    calibrated = CalibratedClassifierCV(base_pipeline, method="sigmoid", cv=3)
    calibrated.fit(x_train, y_train)

    val_probs = calibrated.predict_proba(x_val)[:, 1]
    decision_threshold, best_val_accuracy = select_threshold_for_accuracy(y_val, val_probs)

    probs = calibrated.predict_proba(x_test)[:, 1]
    preds = (probs >= decision_threshold).astype(int)

    metrics = {
        "roc_auc": float(roc_auc_score(y_test, probs)) if y_test.nunique() > 1 else None,
        "f1": float(f1_score(y_test, preds, zero_division=0)),
        "accuracy": float(accuracy_score(y_test, preds)),
        "brier_score": float(brier_score_loss(y_test, probs)),
        "best_model": best_name,
        "best_cv_score": best_score,
        "best_cv_metric": args.scoring,
        "threshold": decision_threshold,
        "val_accuracy_at_threshold": best_val_accuracy,
        "best_params": best_params,
        "class_report": classification_report(y_test, preds, output_dict=True, zero_division=0),
        "rows": int(len(df)),
        "positive_rate": float(y.mean()),
        "dataset_path": dataset_path,
        "horizon_hours": int(args.horizon_hours),
    }

    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    artifact = {
        "model": calibrated,
        "features": FEATURE_COLUMNS,
        "metrics": metrics,
        "target": args.target,
        "threshold": decision_threshold,
        "horizon_hours": int(args.horizon_hours),
    }
    joblib.dump(artifact, args.out)

    os.makedirs(os.path.dirname(args.metrics_out), exist_ok=True)
    with open(args.metrics_out, "w", encoding="utf-8") as fp:
        json.dump(metrics, fp, indent=2)

    print("Training complete")
    print(f"Model saved to: {args.out}")
    print(f"Metrics saved to: {args.metrics_out}")
    print(f"Metrics: {metrics}")


if __name__ == "__main__":
    main()
