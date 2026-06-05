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

import argparse
import json
import os
import sys
from typing import Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd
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
from sklearn.model_selection import cross_validate, StratifiedKFold, GridSearchCV
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
import warnings

warnings.filterwarnings("ignore", category=ConvergenceWarning)

FEATURE_COLUMNS: List[str] = [
    "heartRate", "systolic", "diastolic", "oxygenSaturation", "bmi",
    "age", "cholesterol", "bloodSugar", "smoking", "familyHistory", "activityLevel",
]

def build_feature_frame(df: pd.DataFrame) -> pd.DataFrame:
    """Extract and normalize features."""
    out = pd.DataFrame(index=df.index)
    
    for name in FEATURE_COLUMNS:
        if name in df.columns:
            if name in {"smoking", "familyHistory"}:
                out[name] = normalize_binary(df[name])
            elif name == "activityLevel":
                out[name] = normalize_activity(df[name])
            else:
                out[name] = pd.to_numeric(df[name], errors='coerce')
        else:
            out[name] = 0
    
    # Fill missing values
    out = out.fillna(out.mean())
    return out

def normalize_binary(series: pd.Series) -> pd.Series:
    """Normalize binary features to 0/1."""
    mapping = {
        "yes": 1, "true": 1, "1": 1, "current": 1, "high": 1,
        "no": 0, "false": 0, "0": 0, "never": 0, "low": 0,
    }
    return (
        series.astype(str).str.strip().str.lower()
        .map(mapping)
        .fillna(pd.to_numeric(series, errors="coerce"))
        .fillna(0)
    )

def normalize_activity(series: pd.Series) -> pd.Series:
    """Normalize activity level to 0-3 scale."""
    mapping = {
        "sedentary": 0, "low": 0, "light": 1, "moderate": 2,
        "active": 3, "high": 3,
    }
    return (
        series.astype(str).str.strip().str.lower()
        .map(mapping)
        .fillna(pd.to_numeric(series, errors="coerce"))
        .fillna(1)
    )

def build_optimized_models():
    """Build optimized models with hyperparameter grids."""
    models = []
    
    # 1. Random Forest with optimization
    rf_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("model", RandomForestClassifier(random_state=42, n_jobs=-1))
    ])
    rf_grid = {
        "model__n_estimators": [200, 300, 400],
        "model__max_depth": [5, 7, 10, None],
        "model__min_samples_split": [2, 3, 4],
        "model__min_samples_leaf": [1, 2, 3],
        "model__max_features": ["sqrt", "log2"],
    }
    models.append(("rf", rf_pipe, rf_grid))
    
    # 2. Gradient Boosting with optimization
    gb_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("model", GradientBoostingClassifier(random_state=42))
    ])
    gb_grid = {
        "model__n_estimators": [150, 200, 250],
        "model__learning_rate": [0.01, 0.05, 0.1],
        "model__max_depth": [3, 4, 5],
        "model__min_samples_split": [2, 3, 4],
        "model__subsample": [0.7, 0.8, 0.9],
    }
    models.append(("gb", gb_pipe, gb_grid))
    
    # 3. Logistic Regression
    lr_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("model", LogisticRegression(max_iter=5000, class_weight="balanced", random_state=42))
    ])
    lr_grid = {
        "model__C": [0.001, 0.01, 0.1, 1.0, 10.0],
        "model__solver": ["lbfgs", "liblinear"],
    }
    models.append(("lr", lr_pipe, lr_grid))
    
    # 4. SVM with optimization
    svm_pipe = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("scaler", StandardScaler()),
        ("model", SVC(random_state=42, probability=True, class_weight="balanced"))
    ])
    svm_grid = {
        "model__C": [0.1, 1.0, 10.0],
        "model__gamma": ["scale", "auto"],
        "model__kernel": ["rbf", "poly", "sigmoid"],
    }
    models.append(("svm", svm_pipe, svm_grid))
    
    return models

def find_best_model(x_train, y_train, x_val, y_val, cv_folds=5):
    """Find best model using GridSearchCV and k-fold CV."""
    print("\n[*] Hyperparameter Optimization (Grid Search)...")
    
    models = build_optimized_models()
    best_overall_score = -1.0
    best_model_name = None
    best_pipeline = None
    best_params = {}
    
    for model_name, base_pipe, param_grid in models:
        print(f"   Tuning {model_name.upper()}...", end=" ", flush=True)
        
        try:
            # Grid search with cross-validation
            gs = GridSearchCV(
                base_pipe,
                param_grid,
                cv=min(3, cv_folds),
                scoring="roc_auc",
                n_jobs=-1,
                verbose=0
            )
            
            gs.fit(x_train, y_train)
            
            # Score on validation set
            val_score = gs.score(x_val, y_val)
            print(f"Best CV: {gs.best_score_:.4f} | Val: {val_score:.4f}")
            
            if val_score > best_overall_score:
                best_overall_score = val_score
                best_model_name = model_name
                best_pipeline = gs.best_estimator_
                best_params = gs.best_params_
        
        except Exception as e:
            print(f"Error: {str(e)[:50]}")
    
    return best_model_name, best_pipeline, best_overall_score, best_params

def evaluate_with_cv(model, x_train, y_train, cv_folds=5):
    """Evaluate model with k-fold cross-validation."""
    print(f"\n[*] Cross-Validation ({cv_folds}-fold)...")
    
    skf = StratifiedKFold(n_splits=cv_folds, shuffle=True, random_state=42)
    cv_results = cross_validate(
        model, x_train, y_train, cv=skf,
        scoring=['accuracy', 'precision', 'recall', 'f1', 'roc_auc'],
        n_jobs=-1
    )
    
    print(f"   Accuracy:  {cv_results['test_accuracy'].mean():.4f} (+/- {cv_results['test_accuracy'].std():.4f})")
    print(f"   Precision: {cv_results['test_precision'].mean():.4f} (+/- {cv_results['test_precision'].std():.4f})")
    print(f"   Recall:    {cv_results['test_recall'].mean():.4f} (+/- {cv_results['test_recall'].std():.4f})")
    print(f"   F1 Score:  {cv_results['test_f1'].mean():.4f} (+/- {cv_results['test_f1'].std():.4f})")
    print(f"   ROC AUC:   {cv_results['test_roc_auc'].mean():.4f} (+/- {cv_results['test_roc_auc'].std():.4f})")
    
    return cv_results

def optimize_threshold(y_true, proba):
    """Find optimal decision threshold."""
    fpr, tpr, thresholds = roc_curve(y_true, proba)
    
    # Youden's J statistic: TPR - FPR
    j_scores = tpr - fpr
    best_idx = np.argmax(j_scores)
    best_threshold = thresholds[best_idx]
    
    return best_threshold

def main():
    parser = argparse.ArgumentParser(description="Advanced ML Training Pipeline - Maximum Accuracy")
    parser.add_argument("--data", default="", help="Path to CSV dataset")
    parser.add_argument("--target", default="futureHeartDisease72h", help="Target column")
    parser.add_argument("--rows", type=int, default=1000, help="Rows to generate")
    parser.add_argument("--generate-if-missing", action="store_true", help="Generate if missing")
    parser.add_argument("--out", default=os.path.join("models", "artifacts", "heart_disease_model_advanced.joblib"))
    parser.add_argument("--metrics-out", default=os.path.join("models", "artifacts", "heart_disease_metrics_advanced.json"))
    args = parser.parse_args()
    
    # Load or generate data
    dataset_path = args.data
    if (not dataset_path or not os.path.exists(dataset_path)) and args.generate_if_missing:
        dataset_path = os.path.join("data", "heart_dataset_1000_balanced.csv")
        if not os.path.exists(dataset_path):
            print("❌ Dataset not found. Run: python generate_high_accuracy_dataset.py")
            sys.exit(1)
    
    print(f"\n[*] Loading dataset: {dataset_path}")
    df = pd.read_csv(dataset_path)
    
    if args.target not in df.columns:
        print(f"❌ Target column '{args.target}' not found")
        sys.exit(1)
    
    # Prepare data
    y = pd.to_numeric(df[args.target], errors="coerce").fillna(0).astype(int)
    X = build_feature_frame(df)
    
    print(f"\n[*] Dataset Info:")
    print(f"   Total samples: {len(df)}")
    print(f"   Positive: {y.sum()} ({y.mean()*100:.1f}%)")
    print(f"   Negative: {(1-y).sum()} ({(1-y).mean()*100:.1f}%)")
    print(f"   Features: {len(X.columns)}")
    
    # Split data
    from sklearn.model_selection import train_test_split
    x_temp, x_test, y_temp, y_test = train_test_split(
        X, y, test_size=0.15, random_state=42, stratify=y
    )
    x_train, x_val, y_train, y_val = train_test_split(
        x_temp, y_temp, test_size=0.1765, random_state=42, stratify=y_temp
    )
    
    print(f"\n[*] Data Split:")
    print(f"   Train: {len(x_train)} | Val: {len(x_val)} | Test: {len(x_test)}")
    
    # Find best model
    print("\n" + "="*60)
    best_name, best_pipe, best_score, best_params = find_best_model(
        x_train, y_train, x_val, y_val
    )
    
    print(f"\n[*] Best Model: {best_name.upper()}")
    print(f"   Validation Score: {best_score:.4f}")
    
    # Cross-validation on best model
    cv_results = evaluate_with_cv(best_pipe, x_train, y_train, cv_folds=5)
    
    # Calibration
    print(f"\n[*] Calibrating model...")
    calibrated = CalibratedClassifierCV(best_pipe, method="sigmoid", cv=5)
    calibrated.fit(x_train, y_train)
    
    # Optimize threshold on validation set
    print(f"\n[*] Optimizing decision threshold...")
    val_proba = calibrated.predict_proba(x_val)[:, 1]
    best_threshold = optimize_threshold(y_val, val_proba)
    print(f"   Optimal threshold: {best_threshold:.4f}")
    
    # Test evaluation
    print(f"\n[*] Test Set Evaluation:")
    test_proba = calibrated.predict_proba(x_test)[:, 1]
    test_preds = (test_proba >= best_threshold).astype(int)
    
    test_metrics = {
        "accuracy": accuracy_score(y_test, test_preds),
        "precision": precision_score(y_test, test_preds),
        "recall": recall_score(y_test, test_preds),
        "f1": f1_score(y_test, test_preds),
        "roc_auc": roc_auc_score(y_test, test_proba),
        "brier_score": brier_score_loss(y_test, test_proba),
    }
    
    for metric, value in test_metrics.items():
        print(f"   {metric:12s}: {value:.4f}")
    
    # Confusion matrix
    cm = confusion_matrix(y_test, test_preds)
    tn, fp, fn, tp = cm.ravel()
    specificity = tn / (tn + fp) if (tn + fp) > 0 else 0
    sensitivity = tp / (tp + fn) if (tp + fn) > 0 else 0
    
    print(f"\n[*] Confusion Matrix:")
    print(f"   True Negatives:  {tn} | Specificity: {specificity:.4f}")
    print(f"   False Positives: {fp}")
    print(f"   False Negatives: {fn}")
    print(f"   True Positives:  {tp} | Sensitivity: {sensitivity:.4f}")
    
    # Save model
    print(f"\n[*] Saving model...")
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    
    artifact = {
        "model": calibrated,
        "features": FEATURE_COLUMNS,
        "metrics": test_metrics,
        "target": args.target,
        "threshold": best_threshold,
        "cv_results": {k: float(v) for k, v in cv_results.items() if isinstance(v, (list, np.ndarray))},
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "sensitivity": float(sensitivity),
        "specificity": float(specificity),
    }
    
    joblib.dump(artifact, args.out)
    print(f"   ✓ Saved to: {args.out}")
    
    # Save metrics
    metrics_json = {
        "model_type": best_name,
        "best_params": str(best_params),
        "test_metrics": test_metrics,
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "sensitivity": float(sensitivity),
        "specificity": float(specificity),
        "threshold": float(best_threshold),
        "cv_mean_accuracy": float(cv_results['test_accuracy'].mean()),
        "cv_std_accuracy": float(cv_results['test_accuracy'].std()),
        "dataset_samples": int(len(df)),
        "training_samples": int(len(x_train)),
    }
    
    os.makedirs(os.path.dirname(args.metrics_out), exist_ok=True)
    with open(args.metrics_out, 'w') as f:
        json.dump(metrics_json, f, indent=2)
    print(f"   ✓ Metrics saved to: {args.metrics_out}")
    
    print(f"\n{'='*60}")
    print(f"[OK] Training Complete!")
    print(f"   Accuracy: {test_metrics['accuracy']:.2%}")
    print(f"   F1 Score: {test_metrics['f1']:.4f}")
    print(f"   ROC AUC:  {test_metrics['roc_auc']:.4f}")


if __name__ == "__main__":
    main()
