from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, roc_auc_score
from sklearn.impute import SimpleImputer
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

try:
    from xgboost import XGBClassifier
    HAS_XGB = True
except Exception:
    HAS_XGB = False


ROOT = Path(__file__).resolve().parent.parent


def benchmark_cardio_train() -> list[tuple[str, str, float, float, float, float]]:
    out = []
    df = pd.read_csv(ROOT / "data" / "cardio_train.csv", sep=";")

    height_m = (df["height"].clip(100, 250) / 100.0).replace(0, np.nan)
    df["bmi"] = (df["weight"].clip(25, 250) / (height_m ** 2)).replace([np.inf, -np.inf], np.nan)
    df["bmi"] = df["bmi"].fillna(df["bmi"].median())
    df["pulse_pressure"] = (df["ap_hi"] - df["ap_lo"]).clip(lower=0)

    features = [
        "age",
        "gender",
        "ap_hi",
        "ap_lo",
        "cholesterol",
        "gluc",
        "smoke",
        "alco",
        "active",
        "bmi",
        "pulse_pressure",
    ]
    X = df[features].fillna(df[features].median(numeric_only=True))
    y = df["cardio"].astype(int)

    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    cv = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)

    models: dict[str, object] = {
        "ExtraTrees": ExtraTreesClassifier(
            n_estimators=500,
            max_depth=20,
            min_samples_leaf=2,
            n_jobs=1,
            random_state=42,
        ),
        "HistGradientBoosting": HistGradientBoostingClassifier(
            max_iter=300,
            learning_rate=0.05,
            max_depth=8,
            min_samples_leaf=30,
            random_state=42,
        ),
    }

    for name, model in models.items():
        cv_scores = cross_validate(
            model,
            X_tr,
            y_tr,
            cv=cv,
            scoring={"acc": "accuracy", "auc": "roc_auc"},
            n_jobs=1,
        )
        model.fit(X_tr, y_tr)
        y_pred = model.predict(X_te)
        y_prob = model.predict_proba(X_te)[:, 1] if hasattr(model, "predict_proba") else y_pred.astype(float)

        out.append(
            (
                "cardio_train.csv",
                name,
                float(np.mean(cv_scores["test_acc"])),
                float(np.mean(cv_scores["test_auc"])),
                float(accuracy_score(y_te, y_pred)),
                float(roc_auc_score(y_te, y_prob)),
            )
        )

    return out


def benchmark_heart_csv() -> list[tuple[str, str, float, float, float, float]]:
    out = []
    df = pd.read_csv(ROOT / "data" / "heart.csv")
    df = df.rename(
        columns={
            "Age": "age",
            "Sex": "sex",
            "RestingBP": "resting_bp",
            "Cholesterol": "cholesterol",
            "FastingBS": "fasting_bs",
            "MaxHR": "max_hr",
            "Oldpeak": "oldpeak",
            "HeartDisease": "target",
        }
    )

    for col in df.columns:
        if pd.api.types.is_string_dtype(df[col]):
            df[col] = df[col].astype("category").cat.codes

    use_cols = [c for c in df.columns if c != "target"]
    X = df[use_cols].apply(pd.to_numeric, errors="coerce")
    X = pd.DataFrame(SimpleImputer(strategy="median").fit_transform(X), columns=use_cols)
    y = df["target"].astype(int)

    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)
    cv = StratifiedKFold(n_splits=3, shuffle=True, random_state=42)

    models: dict[str, object] = {
        "ExtraTrees": ExtraTreesClassifier(n_estimators=300, n_jobs=1, random_state=42),
        "HistGradientBoosting": HistGradientBoostingClassifier(max_iter=200, random_state=42),
    }

    for name, model in models.items():
        cv_scores = cross_validate(
            model,
            X_tr,
            y_tr,
            cv=cv,
            scoring={"acc": "accuracy", "auc": "roc_auc"},
            n_jobs=1,
        )
        model.fit(X_tr, y_tr)
        y_pred = model.predict(X_te)
        y_prob = model.predict_proba(X_te)[:, 1] if hasattr(model, "predict_proba") else y_pred.astype(float)

        out.append(
            (
                "heart.csv",
                name,
                float(np.mean(cv_scores["test_acc"])),
                float(np.mean(cv_scores["test_auc"])),
                float(accuracy_score(y_te, y_pred)),
                float(roc_auc_score(y_te, y_prob)),
            )
        )

    return out


def main() -> None:
    rows = []
    rows.extend(benchmark_cardio_train())
    rows.extend(benchmark_heart_csv())

    print(f"xgboost_available={HAS_XGB}")
    print("dataset,model,cv_acc,cv_auc,holdout_acc,holdout_auc")
    for r in rows:
        print(f"{r[0]},{r[1]},{r[2]:.4f},{r[3]:.4f},{r[4]:.4f},{r[5]:.4f}")


if __name__ == "__main__":
    main()
