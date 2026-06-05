from pathlib import Path
import sys

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler


BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR.parent / "data"
DEFAULT_DATASET = DATA_DIR / "heart.csv"
FALLBACK_DATASET = DATA_DIR / "uci_heart_sample.csv"
MODEL_PATH = BASE_DIR / "cardio_sentinel_ai.joblib"

FEATURES = ["age", "sex", "trestbps", "chol", "thalach", "cp"]
TARGET = "target"
DISPLAY_NAMES = {
    "age": "Age",
    "sex": "Sex (1=Male, 0=Female)",
    "trestbps": "Resting Blood Pressure (mmHg)",
    "chol": "Cholesterol (mg/dL)",
    "thalach": "Max Heart Rate",
    "cp": "Chest Pain Type (0-3)",
}


def resolve_dataset_path() -> Path:
    if len(sys.argv) > 1:
        raw_path = Path(sys.argv[1])
        return raw_path if raw_path.is_absolute() else (Path.cwd() / raw_path).resolve()
    if DEFAULT_DATASET.exists():
        return DEFAULT_DATASET
    return FALLBACK_DATASET


def load_dataset(dataset_path: Path) -> pd.DataFrame:
    df = pd.read_csv(dataset_path)
    required = FEATURES + [TARGET]
    missing = [column for column in required if column not in df.columns]
    if missing:
        raise ValueError(f"Dataset missing required columns: {', '.join(missing)}")

    df = df[required].copy()
    for column in required:
        df[column] = pd.to_numeric(df[column], errors="coerce")

    df = df.dropna(subset=[TARGET])
    if df.empty:
        raise ValueError("Dataset has no valid target values after cleaning.")

    medians = df[FEATURES].median(numeric_only=True)
    df[FEATURES] = df[FEATURES].fillna(medians)
    df[TARGET] = df[TARGET].astype(int)
    return df


def train_models(df: pd.DataFrame) -> dict:
    X = df[FEATURES]
    y = df[TARGET]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    medians = X_train.median(numeric_only=True)
    X_train = X_train.fillna(medians)
    X_test = X_test.fillna(medians)

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    logistic_model = LogisticRegression(max_iter=400, solver="liblinear", random_state=42)
    logistic_model.fit(X_train_scaled, y_train)

    forest_model = RandomForestClassifier(
        n_estimators=40,
        max_depth=5,
        min_samples_leaf=2,
        random_state=42,
    )
    forest_model.fit(X_train, y_train)

    candidates = {
        "Logistic Regression": {
            "model": logistic_model,
            "uses_scaler": True,
            "predictions": logistic_model.predict(X_test_scaled),
            "probabilities": logistic_model.predict_proba(X_test_scaled)[:, 1],
        },
        "Random Forest": {
            "model": forest_model,
            "uses_scaler": False,
            "predictions": forest_model.predict(X_test),
            "probabilities": forest_model.predict_proba(X_test)[:, 1],
        },
    }

    results = {}
    best_name = None
    best_accuracy = -1.0

    for name, candidate in candidates.items():
        predictions = candidate["predictions"]
        results[name] = {
            "accuracy": accuracy_score(y_test, predictions),
            "precision": precision_score(y_test, predictions, zero_division=0),
            "recall": recall_score(y_test, predictions, zero_division=0),
        }
        if results[name]["accuracy"] > best_accuracy:
            best_accuracy = results[name]["accuracy"]
            best_name = name

    selected = candidates[best_name]
    bundle = {
        "model_name": best_name,
        "model": selected["model"],
        "uses_scaler": selected["uses_scaler"],
        "scaler": scaler if selected["uses_scaler"] else None,
        "features": FEATURES,
        "medians": medians.to_dict(),
        "metrics": results[best_name],
        "all_metrics": results,
        "dataset_path": str(resolve_dataset_path()),
        "training_rows": int(len(df)),
    }
    return bundle


def save_bundle(bundle: dict) -> None:
    joblib.dump(bundle, MODEL_PATH, compress=3)


def print_metrics(bundle: dict) -> None:
    print("\nCardio Sentinel AI")
    print(f"Dataset: {bundle['dataset_path']}")
    print(f"Rows used: {bundle['training_rows']}")
    print(f"Selected model: {bundle['model_name']}")
    if bundle["training_rows"] < 50:
        print("Warning: very small dataset detected. Use the full UCI heart CSV for realistic accuracy.")

    for model_name, metrics in bundle["all_metrics"].items():
        print(f"\n{model_name}")
        print(f"  Accuracy : {metrics['accuracy']:.4f}")
        print(f"  Precision: {metrics['precision']:.4f}")
        print(f"  Recall   : {metrics['recall']:.4f}")

    size_mb = MODEL_PATH.stat().st_size / (1024 * 1024)
    print(f"\nSaved model: {MODEL_PATH}")
    print(f"Model size : {size_mb:.3f} MB")


def collect_manual_input() -> pd.DataFrame:
    values = {}
    print("\nEnter patient values for prediction.")
    for feature in FEATURES:
        while True:
            raw_value = input(f"{DISPLAY_NAMES[feature]}: ").strip()
            try:
                values[feature] = float(raw_value)
                break
            except ValueError:
                print("Please enter a valid number.")
    return pd.DataFrame([values], columns=FEATURES)


def predict_manual(bundle: dict) -> None:
    sample = collect_manual_input()
    sample = sample.fillna(pd.Series(bundle["medians"]))

    if bundle["uses_scaler"]:
        sample_input = bundle["scaler"].transform(sample)
    else:
        sample_input = sample

    probability = float(bundle["model"].predict_proba(sample_input)[0][1])
    label = "High Risk" if probability >= 0.5 else "Low Risk"

    print("\nPrediction Result")
    print(f"Risk Level : {label}")
    print(f"Probability: {probability:.4f}")


def main() -> None:
    dataset_path = resolve_dataset_path()
    df = load_dataset(dataset_path)
    bundle = train_models(df)
    bundle["dataset_path"] = str(dataset_path)
    save_bundle(bundle)
    print_metrics(bundle)
    predict_manual(bundle)


if __name__ == "__main__":
    main()
