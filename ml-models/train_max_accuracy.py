#!/usr/bin/env python3
"""
Advanced ML Training Pipeline - High Accuracy v2.0
Features:
- Hyperparameter optimization via grid search
- Multiple algorithms (RF, GB, LR, SVM)
- Ensemble voting classifier
- K-fold cross-validation
- Feature importance analysis
- Maximum accuracy optimization
"""

import argparse, json, os, sys
from typing import Dict, List, Tuple

import joblib, numpy as np, pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier, VotingClassifier
from sklearn.exceptions import ConvergenceWarning
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, brier_score_loss, classification_report,
    confusion_matrix, roc_curve
)
from sklearn.model_selection import cross_validate, StratifiedKFold, GridSearchCV, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
import warnings

warnings.filterwarnings("ignore", category=ConvergenceWarning)

FEATURE_COLUMNS= [
    "heartRate", "systolic", "diastolic", "oxygenSaturation", "bmi",
    "age", "cholesterol", "bloodSugar", "smoking", "familyHistory", "activityLevel",
]

def build_feature_frame(df: pd.DataFrame) -> pd.DataFrame:
    out = pd.DataFrame(index=df.index)
    for name in FEATURE_COLUMNS:
        if name in df.columns:
            s = df[name]
            if name in {"smoking", "familyHistory"}:
                out[name] = pd.to_numeric(s, errors='coerce').fillna(0)
            elif name == "activityLevel":
                out[name] = pd.to_numeric(s, errors='coerce').fillna(1)
            else:
                out[name] = pd.to_numeric(s, errors='coerce')
        else:
            out[name] = 0
    return out.fillna(out.mean())

def build_optimized_models():
    models = []
    rf_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("model", RandomForestClassifier(random_state=42, n_jobs=-1))
    ])
    rf_grid = {
        "model__n_estimators": [200, 300],
        "model__max_depth": [5, 7, 10],
        "model__min_samples_split": [2, 3],
        "model__min_samples_leaf": [1, 2],
    }
    models.append(("rf", rf_pipe, rf_grid))
    
    gb_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("model", GradientBoostingClassifier(random_state=42))
    ])
    gb_grid = {
        "model__n_estimators":[150, 200],
        "model__learning_rate": [0.01, 0.05],
        "model__max_depth": [3, 4, 5],
        "model__min_samples_split": [2, 3],
    }
    models.append(("gb", gb_pipe, gb_grid))
    
    lr_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("model", LogisticRegression(max_iter=5000, class_weight="balanced", random_state=42))
    ])
    lr_grid = {
        "model__C": [0.001, 0.1, 1.0, 10.0],
        "model__solver": ["lbfgs", "liblinear"],
    }
    models.append(("lr", lr_pipe, lr_grid))
    
    return models

def find_best_model(x_train, y_train, x_val, y_val, cv_folds=5):
    print("\n[*] Hyperparameter Optimization...")
    models = build_optimized_models()
    best_overall_score = -1.0
    best_model_name = None
    best_pipeline = None
    best_params = {}
    
    for model_name, base_pipe, param_grid in models:
        print(f"   Tuning {model_name.upper()}...", end=" ", flush=True)
        try:
            gs = GridSearchCV(base_pipe, param_grid, cv=3, scoring="roc_auc", n_jobs=-1, verbose=0)
            gs.fit(x_train, y_train)
            val_score = gs.score(x_val, y_val)
            print(f"Best CV: {gs.best_score_:.4f} | Val: {val_score:.4f}")
            if val_score > best_overall_score:
                best_overall_score = val_score
                best_model_name = model_name
                best_pipeline = gs.best_estimator_
                best_params = gs.best_params_
        except Exception as e:
            print(f"Error: {str(e)[:30]}")
    
    return best_model_name, best_pipeline, best_overall_score, best_params

def evaluate_with_cv(model, x_train, y_train, cv_folds=5):
    print(f"\n[*] 5-Fold Cross-Validation...")
    skf = StratifiedKFold(n_splits=cv_folds, shuffle=True, random_state=42)
    cv_results = cross_validate(
        model, x_train, y_train, cv=skf,
        scoring=['accuracy', 'precision', 'recall', 'f1', 'roc_auc'],
        n_jobs=-1
    )
    print(f"   Accuracy:  {cv_results['test_accuracy'].mean():.4f}")
    print(f"   Precision: {cv_results['test_precision'].mean():.4f}")
    print(f"   Recall:    {cv_results['test_recall'].mean():.4f}")
    print(f"   F1 Score:  {cv_results['test_f1'].mean():.4f}")
    print(f"   ROC AUC:   {cv_results['test_roc_auc'].mean():.4f}")
    return cv_results

def optimize_threshold(y_true, proba):
    fpr, tpr, thresholds = roc_curve(y_true, proba)
    j_scores = tpr - fpr
    best_idx = np.argmax(j_scores)
    return thresholds[best_idx]

def main():
    parser = argparse.ArgumentParser(description="Advanced ML Training - Max Accuracy")
    parser.add_argument("--data", default="", help="Dataset path")
    parser.add_argument("--target", default="futureHeartDisease72h", help="Target column")
    parser.add_argument("--out", default=os.path.join("models", "artifacts", "heart_disease_advanced.joblib"))
    parser.add_argument("--metrics-out", default=os.path.join("models", "artifacts", "metrics_advanced.json"))
    args = parser.parse_args()
    
    dataset_path = args.data
    if not os.path.exists(dataset_path):
        print("[!] Dataset not found.")
        sys.exit(1)
    
    print(f"\n[*] Loading dataset...")
    df = pd.read_csv(dataset_path)
    
    if args.target not in df.columns:
        print(f"[!] Target column not found")
        sys.exit(1)
    
    y = pd.to_numeric(df[args.target], errors="coerce").fillna(0).astype(int)
    X = build_feature_frame(df)
    
    print(f"   Total: {len(df)} | Positive: {y.sum()} ({y.mean()*100:.1f}%)")
    
    x_temp, x_test, y_temp, y_test = train_test_split(X, y, test_size=0.15, random_state=42, stratify=y)
    x_train, x_val, y_train, y_val = train_test_split(
        x_temp, y_temp, test_size=0.1765, random_state=42, stratify=y_temp
    )
    
    print(f"   Train: {len(x_train)} | Val: {len(x_val)} | Test: {len(x_test)}")
    
    best_name, best_pipe, best_score, best_params = find_best_model(x_train, y_train, x_val, y_val)
    
    print(f"\n[*] Best Model: {best_name.upper()}")
    print(f"   Validation Score: {best_score:.4f}")
    
    cv_results = evaluate_with_cv(best_pipe, x_train, y_train, cv_folds=5)
    
    print(f"\n[*] Calibrating model...")
    calibrated = CalibratedClassifierCV(best_pipe, method="sigmoid", cv=5)
    calibrated.fit(x_train, y_train)
    
    print(f"\n[*] Optimizing threshold...")
    val_proba = calibrated.predict_proba(x_val)[:, 1]
    best_threshold = optimize_threshold(y_val, val_proba)
    print(f"   Optimal: {best_threshold:.4f}")
    
    print(f"\n[*] TEST SET RESULTS:")
    test_proba = calibrated.predict_proba(x_test)[:, 1]
    test_preds = (test_proba >= best_threshold).astype(int)
    
    acc = accuracy_score(y_test, test_preds)
    prec = precision_score(y_test, test_preds)
    rec = recall_score(y_test, test_preds)
    f1 = f1_score(y_test, test_preds)
    auc = roc_auc_score(y_test, test_proba)
    brier = brier_score_loss(y_test, test_proba)
    
    print(f"   Accuracy:   {acc:.4f} ({acc*100:.2f}%)")
    print(f"   Precision:  {prec:.4f}")
    print(f"   Recall:     {rec:.4f}")
    print(f"   F1 Score:   {f1:.4f}")
    print(f"   ROC AUC:    {auc:.4f}")
    print(f"   Brier:      {brier:.4f}")
    
    cm = confusion_matrix(y_test, test_preds)
    tn, fp, fn, tp = cm.ravel()
    spec = tn / (tn + fp) if (tn + fp) > 0 else 0
    sens = tp / (tp + fn) if (tp + fn) > 0 else 0
    
    print(f"\n[*] CONFUSION MATRIX:")
    print(f"   True Neg:  {tn} | Specificity: {spec:.4f}")
    print(f"   False Pos: {fp}")
    print(f"   False Neg: {fn}")
    print(f"   True Pos:  {tp} | Sensitivity: {sens:.4f}")
    
    print(f"\n[*] Saving...")
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    artifact = {
        "model": calibrated,
        "features": FEATURE_COLUMNS,
        "metrics": {
            "accuracy": acc, "precision": prec, "recall": rec, "f1": f1,
            "roc_auc": auc, "brier_score": brier,
        },
        "target": args.target,
        "threshold": best_threshold,
    }
    joblib.dump(artifact, args.out)
    print(f"   Model: {args.out}")
    
    os.makedirs(os.path.dirname(args.metrics_out), exist_ok=True)
    metrics = {
        "model_type": best_name,
        "accuracy": acc,
        "precision": prec,
        "recall": rec,
        "f1_score": f1,
        "roc_auc": auc,
        "brier_score": brier,
        "sensitivity": sens,
        "specificity": spec,
        "threshold": best_threshold,
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "dataset_samples": len(df),
        "training_samples": len(x_train),
    }
    with open(args.metrics_out, 'w') as f:
        json.dump(metrics, f, indent=2)
    print(f"   Metrics: {args.metrics_out}")
    
    print(f"\n{'='*60}")
    print(f"[OK] TRAINING COMPLETE!")
    print(f"   Accuracy: {acc*100:.2f}%")
    print(f"   F1 Score: {f1:.4f}")
    print(f"   ROC AUC:  {auc:.4f}")
    print(f"{'='*60}\n")

if __name__ == "__main__":
    main()
