from pathlib import Path
import sys
import warnings

import joblib
import pandas as pd
import json
import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import ExtraTreesClassifier, GradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, cross_validate, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVC

try:
    from xgboost import XGBClassifier
    HAS_XGBOOST = True
except ImportError:
    HAS_XGBOOST = False

try:
    from lightgbm import LGBMClassifier
    HAS_LIGHTGBM = True
except ImportError:
    HAS_LIGHTGBM = False

warnings.filterwarnings("ignore")

RANDOM_STATE = 42

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
DEFAULT_DATASET_PATH = BASE_DIR.parent / "data" / "heart_dataset_1000_balanced.csv"
DEFAULT_DATASET_CANDIDATES = [
    ROOT_DIR / "heart.csv",
    ROOT_DIR / "data" / "heart.csv",
    DEFAULT_DATASET_PATH,
]
MODEL_OUTPUT_PATH = BASE_DIR / "cardio_model.pkl"
MODEL_METADATA_PATH = BASE_DIR / "cardio_model_metadata.json"

TARGET_COLUMN = "futureHeartDisease72h"
REQUIRED_FEATURES = [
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
APP_CATEGORICAL_FEATURES = ["smoking", "familyHistory", "activityLevel"]

UCI_TARGET_COLUMN = "target"
UCI_BASE_FEATURES = [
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
UCI_ENGINEERED_FEATURES = [
    "age_oldpeak",
    "chol_age_ratio",
    "bp_hr_ratio",
    "high_risk_flag",
    "bp_chol_interaction",
    "max_hr_deficit",
]
UCI_REQUIRED_FEATURES = UCI_BASE_FEATURES + UCI_ENGINEERED_FEATURES
UCI_CATEGORICAL_FEATURES = [
    "sex",
    "cp",
    "fbs",
    "restecg",
    "exang",
    "slope",
    "ca",
    "thal",
    "high_risk_flag",
]

COLUMN_ALIASES = {
    "heartRate": ["heartrate", "heart_rate", "pulse", "pulse_rate"],
    "systolic": ["sys_bp", "systolic_bp", "sbp"],
    "diastolic": ["dia_bp", "diastolic_bp", "dbp"],
    "oxygenSaturation": ["oxygensaturation", "oxygen_saturation", "spo2"],
    "bmi": ["body_mass_index"],
    "age": ["years", "patient_age"],
    "cholesterol": ["chol", "total_cholesterol"],
    "bloodSugar": ["blood_sugar", "glucose", "fasting_blood_sugar"],
    "smoking": ["smoker", "is_smoker", "smoking_status"],
    "familyHistory": ["family_history", "familyhistory", "fhx"],
    "activityLevel": ["activity_level", "exercise_level"],
    TARGET_COLUMN: [
        "futureheartdisease72h",
        "target",
        "label",
        "heart_disease",
        "heartdisease",
        "output",
    ],
}

UCI_RAW_COLUMN_MAP = {
    "Age": "age",
    "Sex": "sex",
    "ChestPainType": "cp",
    "RestingBP": "trestbps",
    "Cholesterol": "chol",
    "FastingBS": "fbs",
    "RestingECG": "restecg",
    "MaxHR": "thalach",
    "ExerciseAngina": "exang",
    "Oldpeak": "oldpeak",
    "ST_Slope": "slope",
    "HeartDisease": "target",
}


def resolve_dataset_path() -> Path:
    if len(sys.argv) > 1:
        raw_path = Path(sys.argv[1])
        return raw_path if raw_path.is_absolute() else (Path.cwd() / raw_path).resolve()
    for candidate in DEFAULT_DATASET_CANDIDATES:
        if candidate.exists():
            return candidate
    return DEFAULT_DATASET_PATH


def normalize(name: str) -> str:
    return "".join(ch.lower() for ch in name if ch.isalnum())


def rename_columns(df: pd.DataFrame) -> pd.DataFrame:
    normalized_to_actual = {normalize(col): col for col in df.columns}
    rename_map = {}

    for canonical_name, aliases in COLUMN_ALIASES.items():
        candidates = [canonical_name, *aliases]
        for candidate in candidates:
            actual_name = normalized_to_actual.get(normalize(candidate))
            if actual_name:
                rename_map[actual_name] = canonical_name
                break

    return df.rename(columns=rename_map)


def has_app_schema(df: pd.DataFrame) -> bool:
    renamed = rename_columns(df)
    return all(col in renamed.columns for col in REQUIRED_FEATURES + [TARGET_COLUMN])


def coerce_numeric_frame(df: pd.DataFrame, columns: list[str]) -> pd.DataFrame:
    converted = df.copy()
    for col in columns:
        converted[col] = pd.to_numeric(converted[col], errors="coerce")
    return converted


def prepare_uci_dataset(raw_df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series, list[str], list[str], str]:
    df = raw_df.rename(columns=UCI_RAW_COLUMN_MAP).copy()
    missing = [col for col in UCI_BASE_FEATURES + [UCI_TARGET_COLUMN] if col not in df.columns]
    if missing:
        raise ValueError(f"Dataset is missing required UCI columns: {missing}")

    df = df.drop_duplicates().reset_index(drop=True)

    df["sex"] = df["sex"].replace({"M": 1, "F": 0})
    df["cp"] = df["cp"].replace({"TA": 0, "ATA": 1, "NAP": 2, "ASY": 3})
    df["restecg"] = df["restecg"].replace({"Normal": 0, "ST": 1, "LVH": 2})
    df["exang"] = df["exang"].replace({"N": 0, "Y": 1})
    df["slope"] = df["slope"].replace({"Up": 0, "Flat": 1, "Down": 2})

    df = coerce_numeric_frame(df, UCI_BASE_FEATURES + [UCI_TARGET_COLUMN])
    df["chol"] = df["chol"].replace(0, np.nan)
    df = df.dropna(subset=[UCI_TARGET_COLUMN]).reset_index(drop=True)

    for col in UCI_BASE_FEATURES:
        median_value = df[col].median()
        df[col] = df[col].fillna(median_value if pd.notna(median_value) else 0)

    df["age_oldpeak"] = df["age"] * df["oldpeak"]
    df["chol_age_ratio"] = df["chol"] / (df["age"] + 1)
    df["bp_hr_ratio"] = df["trestbps"] / (df["thalach"] + 1)
    df["high_risk_flag"] = ((df["age"] > 50) & (df["cp"] == 3) & (df["exang"] == 1)).astype(int)
    df["bp_chol_interaction"] = df["trestbps"] * df["chol"] / 10000
    df["max_hr_deficit"] = (220 - df["age"]) - df["thalach"]

    X = df[UCI_REQUIRED_FEATURES].copy()
    y = df[UCI_TARGET_COLUMN].astype(int)
    return X, y, UCI_REQUIRED_FEATURES, UCI_CATEGORICAL_FEATURES, UCI_TARGET_COLUMN


def prepare_app_dataset(raw_df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series, list[str], list[str], str]:
    df = rename_columns(raw_df).copy()
    missing = [col for col in REQUIRED_FEATURES + [TARGET_COLUMN] if col not in df.columns]
    if missing:
        raise ValueError(f"Dataset is missing required app columns: {missing}")

    df = df.drop_duplicates().reset_index(drop=True)
    df = coerce_numeric_frame(df, REQUIRED_FEATURES + [TARGET_COLUMN])
    df = df.dropna(subset=[TARGET_COLUMN]).reset_index(drop=True)

    for col in REQUIRED_FEATURES:
        median_value = df[col].median()
        df[col] = df[col].fillna(median_value if pd.notna(median_value) else 0)

    X = df[REQUIRED_FEATURES].copy()
    y = df[TARGET_COLUMN].astype(int)
    categorical_features = [col for col in APP_CATEGORICAL_FEATURES if col in X.columns]
    return X, y, REQUIRED_FEATURES, categorical_features, TARGET_COLUMN


def load_training_data(dataset_path: Path) -> tuple[pd.DataFrame, pd.Series, list[str], list[str], str, str]:
    raw_df = pd.read_csv(dataset_path)

    if has_uci_schema(raw_df):
        X, y, feature_columns, categorical_features, target_column = prepare_uci_dataset(raw_df)
        return X, y, feature_columns, categorical_features, target_column, "uci_heart_failure_prediction"

    if has_app_schema(raw_df):
        X, y, feature_columns, categorical_features, target_column = prepare_app_dataset(raw_df)
        return X, y, feature_columns, categorical_features, target_column, "app_future_disease"

    raise ValueError(
        "Dataset schema not recognized. Supported schemas are the Kaggle/UCI heart dataset and the app feature dataset."
    )


def make_preprocessor(
    categorical_features: list[str],
    numeric_features: list[str],
    *,
    scale_numeric: bool,
) -> ColumnTransformer:
    numeric_steps: list[tuple[str, object]] = [("imputer", SimpleImputer(strategy="median"))]
    if scale_numeric:
        numeric_steps.append(("scaler", StandardScaler()))

    transformers = []
    if categorical_features:
        transformers.append(
            (
                "categorical",
                Pipeline(
                    [
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
                    ]
                ),
                categorical_features,
            )
        )
    if numeric_features:
        transformers.append(("numeric", Pipeline(numeric_steps), numeric_features))

    return ColumnTransformer(transformers=transformers, remainder="drop")


def build_candidate_pipelines(feature_columns: list[str], categorical_features: list[str]) -> dict[str, Pipeline]:
    numeric_features = [col for col in feature_columns if col not in categorical_features]
    tree_preprocessor = make_preprocessor(categorical_features, numeric_features, scale_numeric=False)
    linear_preprocessor = make_preprocessor(categorical_features, numeric_features, scale_numeric=True)

    pipelines = {
        "LogisticRegression": Pipeline(
            [
                ("preprocessor", linear_preprocessor),
                ("model", LogisticRegression(max_iter=3000, C=1.0, solver="lbfgs")),
            ]
        ),
        "SVC": Pipeline(
            [
                ("preprocessor", linear_preprocessor),
                ("model", SVC(C=1.5, gamma="scale", probability=True, random_state=RANDOM_STATE)),
            ]
        ),
        "RandomForest": Pipeline(
            [
                ("preprocessor", tree_preprocessor),
                (
                    "model",
                    RandomForestClassifier(
                        n_estimators=600,
                        max_depth=None,
                        min_samples_leaf=2,
                        class_weight="balanced_subsample",
                        random_state=RANDOM_STATE,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
        "ExtraTrees": Pipeline(
            [
                ("preprocessor", tree_preprocessor),
                (
                    "model",
                    ExtraTreesClassifier(
                        n_estimators=700,
                        max_depth=None,
                        min_samples_leaf=1,
                        class_weight="balanced",
                        random_state=RANDOM_STATE,
                        n_jobs=1,
                    ),
                ),
            ]
        ),
    }

    if HAS_XGBOOST:
        pipelines["XGBoost"] = Pipeline(
            [
                ("preprocessor", tree_preprocessor),
                (
                    "model",
                    XGBClassifier(
                        n_estimators=250,
                        learning_rate=0.02,
                        max_depth=3,
                        subsample=0.85,
                        colsample_bytree=0.85,
                        reg_alpha=0.05,
                        reg_lambda=1.0,
                        min_child_weight=2,
                        eval_metric="logloss",
                        random_state=RANDOM_STATE,
                        n_jobs=1,
                    ),
                ),
            ]
        )

    if HAS_LIGHTGBM:
        pipelines["LightGBM"] = Pipeline(
            [
                ("preprocessor", tree_preprocessor),
                (
                    "model",
                    LGBMClassifier(
                        n_estimators=350,
                        learning_rate=0.03,
                        max_depth=5,
                        num_leaves=24,
                        subsample=0.85,
                        colsample_bytree=0.85,
                        min_child_samples=20,
                        reg_alpha=0.05,
                        reg_lambda=0.5,
                        random_state=RANDOM_STATE,
                        verbose=-1,
                        n_jobs=1,
                    ),
                ),
            ]
        )

    return pipelines


def score_candidate(
    estimator: Pipeline,
    X_train: pd.DataFrame,
    X_test: pd.DataFrame,
    y_train: pd.Series,
    y_test: pd.Series,
    cv: StratifiedKFold,
) -> dict[str, float]:
    scores = cross_validate(
        estimator,
        X_train,
        y_train,
        cv=cv,
        scoring={"acc": "accuracy", "f1": "f1", "auc": "roc_auc"},
        n_jobs=1,
    )

    estimator.fit(X_train, y_train)
    predictions = estimator.predict(X_test)
    probabilities = estimator.predict_proba(X_test)[:, 1]

    def finite_metric(value: float) -> float:
        numeric = float(value)
        return numeric if np.isfinite(numeric) else 0.0

    cv_accuracy = finite_metric(scores["test_acc"].mean())
    cv_f1 = finite_metric(scores["test_f1"].mean())
    cv_auc = finite_metric(scores["test_auc"].mean())
    selection_score = (0.55 * cv_auc) + (0.25 * cv_f1) + (0.20 * cv_accuracy)

    return {
        "cv_accuracy": round(cv_accuracy, 4),
        "cv_f1": round(cv_f1, 4),
        "cv_roc_auc": round(cv_auc, 4),
        "test_accuracy": round(float(accuracy_score(y_test, predictions)), 4),
        "test_f1": round(float(f1_score(y_test, predictions)), 4),
        "test_roc_auc": round(float(roc_auc_score(y_test, probabilities)), 4),
        "selection_score": round(selection_score, 4),
    }


def select_best_pipeline(
    X_train: pd.DataFrame,
    X_test: pd.DataFrame,
    y_train: pd.Series,
    y_test: pd.Series,
    feature_columns: list[str],
    categorical_features: list[str],
) -> tuple[str, dict[str, dict[str, float]]]:
    min_class_count = int(y_train.value_counts().min())
    cv_splits = max(3, min(5, min_class_count))
    cv = StratifiedKFold(n_splits=cv_splits, shuffle=True, random_state=RANDOM_STATE)
    candidate_pipelines = build_candidate_pipelines(feature_columns, categorical_features)

    results = {}
    best_name = ""
    best_score = float("-inf")

    for name, estimator in candidate_pipelines.items():
        print(f"\nTraining + validating: {name}")
        metrics = score_candidate(estimator, X_train, X_test, y_train, y_test, cv)
        results[name] = metrics
        print(f"  CV Accuracy: {metrics['cv_accuracy']:.4f}")
        print(f"  CV F1:       {metrics['cv_f1']:.4f}")
        print(f"  CV ROC-AUC:  {metrics['cv_roc_auc']:.4f}")
        print(f"  Test Acc:    {metrics['test_accuracy']:.4f}")
        print(f"  Test F1:     {metrics['test_f1']:.4f}")
        print(f"  Test ROC:    {metrics['test_roc_auc']:.4f}")

        if metrics["selection_score"] > best_score:
            best_name = name
            best_score = metrics["selection_score"]

    return best_name, results


def validate_columns(df: pd.DataFrame) -> None:
    if has_uci_schema(df) or has_app_schema(df):
        return
    raise ValueError(
        "Dataset schema not recognized. Supported schemas are the Kaggle/UCI heart dataset and the app feature dataset."
    )


def detect_schema(df: pd.DataFrame) -> tuple[list[str], str]:
    if has_app_schema(df):
        return REQUIRED_FEATURES, TARGET_COLUMN

    if has_uci_schema(df):
        return UCI_REQUIRED_FEATURES, UCI_TARGET_COLUMN

    validate_columns(df)
    return REQUIRED_FEATURES, TARGET_COLUMN


def has_uci_schema(df: pd.DataFrame) -> bool:
    renamed = df.rename(columns=UCI_RAW_COLUMN_MAP)
    return all(col in renamed.columns for col in UCI_BASE_FEATURES + [UCI_TARGET_COLUMN])


def build_candidate_models() -> dict[str, object]:
    return {
        "RandomForestClassifier": RandomForestClassifier(
            random_state=42,
            n_estimators=300,
            max_depth=None,
            min_samples_leaf=2,
            class_weight="balanced",
        ),
        "ExtraTreesClassifier": ExtraTreesClassifier(
            random_state=42,
            n_estimators=400,
            max_depth=None,
            min_samples_leaf=1,
            class_weight="balanced",
        ),
        "GradientBoostingClassifier": GradientBoostingClassifier(
            random_state=42,
            n_estimators=200,
            learning_rate=0.05,
            max_depth=3,
        ),
    }


def select_best_model(X: pd.DataFrame, y: pd.Series) -> tuple[str, object, dict[str, dict[str, float]]]:
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    candidate_models = build_candidate_models()
    model_scores = {}
    best_name = None
    best_model = None
    best_score = float("-inf")

    for name, model in candidate_models.items():
        accuracy = cross_val_score(model, X, y, cv=cv, scoring="accuracy").mean()
        f1 = cross_val_score(model, X, y, cv=cv, scoring="f1").mean()
        combined_score = (accuracy * 0.6) + (f1 * 0.4)
        model_scores[name] = {
            "cv_accuracy": round(float(accuracy), 4),
            "cv_f1": round(float(f1), 4),
            "selection_score": round(float(combined_score), 4),
        }
        if combined_score > best_score:
            best_name = name
            best_model = model
            best_score = combined_score

    return best_name, best_model, model_scores


def main() -> None:
    dataset_path = resolve_dataset_path()
    print("=" * 70)
    print("CARDIO SENTINEL MODEL TRAINING")
    print("=" * 70)
    print(f"Dataset: {dataset_path}")

    X, y, feature_columns, categorical_features, target_column, schema_name = load_training_data(dataset_path)
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=RANDOM_STATE,
        stratify=y,
    )

    print(f"Rows: {len(X):,} | Train: {len(X_train):,} | Test: {len(X_test):,}")
    selected_model_name, model_scores = select_best_pipeline(
        X_train,
        X_test,
        y_train,
        y_test,
        feature_columns,
        categorical_features,
    )

    model = build_candidate_pipelines(feature_columns, categorical_features)[selected_model_name]
    model.fit(X, y)

    joblib.dump(model, MODEL_OUTPUT_PATH, compress=3)
    best_metrics = model_scores[selected_model_name]
    metadata = {
        "dataset_path": str(dataset_path),
        "kaggle_kernel": "farzadnekouei/heart-disease-prediction",
        "kaggle_dataset": "arezaei81/heartcsv",
        "strict_real_data_only": schema_name == "uci_heart_failure_prediction",
        "synthetic_dataset": False,
        "model_path": str(MODEL_OUTPUT_PATH),
        "feature_columns": feature_columns,
        "categorical_features": categorical_features,
        "target_column": target_column,
        "accuracy": best_metrics["test_accuracy"],
        "f1_score": best_metrics["test_f1"],
        "roc_auc": best_metrics["test_roc_auc"],
        "training_rows": int(len(X)),
        "test_size": 0.2,
        "model_type": selected_model_name,
        "schema": schema_name,
        "prediction_labels": {
            "0": "No Heart Disease Detected",
            "1": "Heart Disease Detected"
        },
        "preprocessing": "one_hot_categorical_plus_median_imputation",
        "candidate_models": model_scores,
    }
    MODEL_METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print(f"\nModel trained and saved to: {MODEL_OUTPUT_PATH}")
    print(f"Model metadata saved to: {MODEL_METADATA_PATH}")
    print(f"Holdout accuracy: {metadata['accuracy']:.4f}")
    print(f"Holdout F1 score: {metadata['f1_score']:.4f}")
    print(f"Holdout ROC AUC: {metadata['roc_auc']:.4f}")
    print(f"Selected model: {selected_model_name}")
    print("Features used: " + ", ".join(feature_columns))
    print(f"Target used: {target_column}")


if __name__ == "__main__":
    main()
    sys.exit(0)

