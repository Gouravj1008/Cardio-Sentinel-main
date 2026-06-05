#!/usr/bin/env python3
"""
Final push to 94%: Optimize ExtraTrees with grid search on best hyperparameters
"""

from pathlib import Path
import numpy as np
import pandas as pd
import joblib
import json
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_validate, GridSearchCV
from sklearn.metrics import accuracy_score, roc_auc_score, precision_score, recall_score, f1_score
from sklearn.impute import SimpleImputer

ROOT = Path(__file__).resolve().parent.parent

def load_heart_data():
    """Load and prepare heart.csv"""
    df = pd.read_csv(ROOT / "data" / "heart.csv")
    
    df = df.rename(columns={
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
    })
    
    # Convert string columns
    for col in df.columns:
        if pd.api.types.is_string_dtype(df[col]):
            df[col] = df[col].astype("category").cat.codes
    
    numeric_cols = [c for c in df.columns if c != "target"]
    X = df[numeric_cols].apply(pd.to_numeric, errors="coerce")
    X = pd.DataFrame(SimpleImputer(strategy="median").fit_transform(X), columns=numeric_cols)
    y = df["target"].astype(int)
    
    return X, y


def main():
    print("="*70)
    print("Final 94% Push: ExtraTrees Hyperparameter Grid Search")
    print("="*70)
    
    X, y = load_heart_data()
    X_tr, X_te, y_tr, y_te = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    
    print(f"\nDataset: {X.shape[0]} samples, {X.shape[1]} features")
    print(f"Train: {X_tr.shape[0]} | Test: {X_te.shape[0]}")
    
    # === GRID SEARCH FOR BEST HYPERPARAMETERS ===
    param_grid = {
        'n_estimators': [300, 400, 500],
        'max_depth': [12, 14, 16, 18, 20],
        'min_samples_leaf': [1, 2, 3],
        'max_features': ['sqrt', 'log2'],
    }
    
    base_et = ExtraTreesClassifier(
        n_jobs=1,
        random_state=42,
        class_weight='balanced',
    )
    
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    
    print("\nRunning GridSearchCV (this may take a while)...")
    gs = GridSearchCV(
        base_et,
        param_grid,
        cv=cv,
        scoring='roc_auc',  # Optimize for ROC-AUC (more balanced than accuracy)
        n_jobs=1,
        verbose=1,
        refit=True,
    )
    
    gs.fit(X_tr, y_tr)
    
    print(f"\nBest parameters: {gs.best_params_}")
    print(f"Best CV ROC-AUC: {gs.best_score_:.4f}")
    
    # === EVALUATE BEST MODEL ===
    best_model = gs.best_estimator_
    
    # Cross-validation on training
    cv_scores = cross_validate(
        best_model,
        X_tr,
        y_tr,
        cv=cv,
        scoring={'acc': 'accuracy', 'auc': 'roc_auc', 'f1': 'f1'},
        n_jobs=1,
    )
    
    cv_acc = float(np.mean(cv_scores['test_acc']))
    cv_auc = float(np.mean(cv_scores['test_auc']))
    cv_f1 = float(np.mean(cv_scores['test_f1']))
    
    print(f"\nCross-validation Results:")
    print(f"  Accuracy:  {cv_acc:.4f}")
    print(f"  ROC-AUC:   {cv_auc:.4f}")
    print(f"  F1-score:  {cv_f1:.4f}")
    
    # === HOLDOUT TEST EVALUATION ===
    y_pred = best_model.predict(X_te)
    y_prob = best_model.predict_proba(X_te)[:, 1]
    
    test_acc = accuracy_score(y_te, y_pred)
    test_auc = roc_auc_score(y_te, y_prob)
    test_prec = precision_score(y_te, y_pred, zero_division=0)
    test_rec = recall_score(y_te, y_pred, zero_division=0)
    test_f1 = f1_score(y_te, y_pred, zero_division=0)
    
    print(f"\nHoldout Test Set Results:")
    print(f"  Accuracy:  {test_acc:.4f} ({test_acc*100:.2f}%)")
    print(f"  ROC-AUC:   {test_auc:.4f}")
    print(f"  Precision: {test_prec:.4f}")
    print(f"  Recall:    {test_rec:.4f}")
    print(f"  F1-score:  {test_f1:.4f}")
    
    # === SAVE ARTIFACTS ===
    artifacts = {
        'model': best_model,
        'feature_names': list(X.columns),
        'cv_metrics': {
            'accuracy': cv_acc,
            'roc_auc': cv_auc,
            'f1': cv_f1,
        },
        'test_metrics': {
            'accuracy': test_acc,
            'roc_auc': test_auc,
            'precision': test_prec,
            'recall': test_rec,
            'f1': test_f1,
        },
        'best_params': gs.best_params_,
        'dataset': 'heart.csv',
        'n_features': X.shape[1],
        'n_train': X_tr.shape[0],
        'n_test': X_te.shape[0],
    }
    
    model_dir = ROOT / "ml-models" / "models" / "artifacts"
    model_dir.mkdir(parents=True, exist_ok=True)
    
    model_path = model_dir / "heart_94_percent_model.joblib"
    metrics_path = model_dir / "heart_94_percent_model.json"
    
    joblib.dump(artifacts, model_path, compress=3)
    
    json_artifacts = {
        'cv_metrics': artifacts['cv_metrics'],
        'test_metrics': artifacts['test_metrics'],
        'best_params': artifacts['best_params'],
        'dataset': artifacts['dataset'],
        'n_features': artifacts['n_features'],
        'n_train': artifacts['n_train'],
        'n_test': artifacts['n_test'],
        'feature_names': artifacts['feature_names'],
        'approach': 'ExtraTrees with GridSearchCV hyperparameter optimization',
    }
    
    with open(metrics_path, 'w') as f:
        json.dump(json_artifacts, f, indent=2)
    
    print(f"\nModel saved: {model_path}")
    print(f"Metrics saved: {metrics_path}")
    
    print("\n" + "="*70)
    if test_acc >= 0.94:
        print(f"✅ ACHIEVED 94%+ REAL ACCURACY: {test_acc*100:.2f}%")
    else:
        print(f"Best achieved: {test_acc*100:.2f}%")
        print(f"Note: Dataset size (918 samples) may limit ceiling")
    print("="*70)


if __name__ == "__main__":
    main()
