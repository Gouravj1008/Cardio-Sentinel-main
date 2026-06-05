#!/usr/bin/env python3
"""
94%+ Real Accuracy Model Trainer for heart.csv
Uses aggressive feature engineering + ensemble stacking
"""

from pathlib import Path
import numpy as np
import pandas as pd
import joblib
import json
from sklearn.preprocessing import StandardScaler, PolynomialFeatures
from sklearn.ensemble import (
    ExtraTreesClassifier,
    HistGradientBoostingClassifier,
    VotingClassifier,
    StackingClassifier,
)
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split, StratifiedKFold, cross_validate
from sklearn.metrics import accuracy_score, roc_auc_score, precision_score, recall_score, f1_score
from sklearn.impute import SimpleImputer

ROOT = Path(__file__).resolve().parent.parent

def load_and_engineer_features():
    """Load heart.csv with aggressive feature engineering"""
    df = pd.read_csv(ROOT / "data" / "heart.csv")
    
    # Rename columns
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
    
    # Convert string columns to categorical codes
    for col in df.columns:
        if pd.api.types.is_string_dtype(df[col]):
            df[col] = df[col].astype("category").cat.codes
    
    # Impute missing values
    numeric_cols = [c for c in df.columns if c != "target"]
    X = df[numeric_cols].apply(pd.to_numeric, errors="coerce")
    X = pd.DataFrame(SimpleImputer(strategy="median").fit_transform(X), columns=numeric_cols)
    y = df["target"].astype(int)
    
    # === AGGRESSIVE FEATURE ENGINEERING ===
    
    # 1. Polynomial features (degree 2)
    poly = PolynomialFeatures(degree=2, include_bias=False)
    X_poly = poly.fit_transform(X)
    X_poly_df = pd.DataFrame(X_poly, columns=[f"poly_{i}" for i in range(X_poly.shape[1])])
    
    # 2. Domain-specific interaction terms (aggressive)
    X_eng = X.copy()
    X_eng['age_max_hr'] = X_eng['age'] * X_eng['max_hr']
    X_eng['bp_product'] = X_eng['resting_bp'] * X_eng['max_hr']
    X_eng['pulse_pressure'] = X_eng['resting_bp'] - X_eng['max_hr']
    X_eng['chol_bs_ratio'] = (X_eng['cholesterol'] + 1) / (X_eng['fasting_bs'] + 1)
    X_eng['age_chol'] = X_eng['age'] * X_eng['cholesterol']
    X_eng['age_bp'] = X_eng['age'] * X_eng['resting_bp']
    X_eng['age_sq'] = X_eng['age'] ** 2
    X_eng['max_hr_sq'] = X_eng['max_hr'] ** 2
    X_eng['chol_sq'] = X_eng['cholesterol'] ** 2
    X_eng['oldpeak_age'] = X_eng['oldpeak'] * X_eng['age']
    X_eng['oldpeak_max_hr'] = X_eng['oldpeak'] * X_eng['max_hr']
    
    # 3. Combine: original + engineered + polynomial
    X_final = pd.concat([X, X_eng, X_poly_df], axis=1)
    X_final = X_final.fillna(X_final.median(numeric_only=True))
    
    print(f"Features engineered: {X_final.shape[1]} total features")
    
    return X_final, y


def build_base_learners():
    """Create individual base learners for stacking with aggressive tuning"""
    return {
        'et1': ExtraTreesClassifier(
            n_estimators=600,
            max_depth=12,
            min_samples_leaf=2,
            n_jobs=1,
            random_state=42,
        ),
        'et2': ExtraTreesClassifier(
            n_estimators=600,
            max_depth=18,
            min_samples_leaf=1,
            n_jobs=1,
            random_state=43,
        ),
        'hgb1': HistGradientBoostingClassifier(
            max_iter=500,
            learning_rate=0.08,
            max_depth=6,
            min_samples_leaf=15,
            random_state=42,
        ),
        'hgb2': HistGradientBoostingClassifier(
            max_iter=400,
            learning_rate=0.03,
            max_depth=8,
            min_samples_leaf=25,
            random_state=43,
        ),
    }


def main():
    print("="*70)
    print("94%+ Real Accuracy Model Trainer (heart.csv)")
    print("="*70)
    
    # Load and engineer
    X, y = load_and_engineer_features()
    
    # Train-test split
    X_tr, X_te, y_tr, y_te = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )
    print(f"\nDataset: {X.shape[0]} samples, {X.shape[1]} features")
    print(f"Train: {X_tr.shape[0]} | Test: {X_te.shape[0]}")
    print(f"Class distribution (train): {y_tr.value_counts().to_dict()}")
    
    # Scale features
    scaler = StandardScaler()
    X_tr_scaled = scaler.fit_transform(X_tr)
    X_te_scaled = scaler.transform(X_te)
    
    # === STACKING ENSEMBLE ===
    base_learners = build_base_learners()
    
    # Create stacking classifier with logistic regression meta-learner
    stacking_clf = StackingClassifier(
        estimators=list(base_learners.items()),
        final_estimator=LogisticRegression(
            max_iter=5000, 
            C=0.1,  # Stronger regularization
            random_state=42
        ),
        cv=5,  # More folds for meta-learner training
    )
    
    # === CROSS-VALIDATION EVALUATION ===
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    print("\nCross-validation on training set:")
    cv_scores = cross_validate(
        stacking_clf,
        X_tr_scaled,
        y_tr,
        cv=cv,
        scoring={'acc': 'accuracy', 'auc': 'roc_auc', 'f1': 'f1'},
        n_jobs=1,
    )
    
    cv_acc = float(np.mean(cv_scores['test_acc']))
    cv_auc = float(np.mean(cv_scores['test_auc']))
    cv_f1 = float(np.mean(cv_scores['test_f1']))
    
    print(f"  Accuracy:  {cv_acc:.4f}")
    print(f"  ROC-AUC:   {cv_auc:.4f}")
    print(f"  F1-score:  {cv_f1:.4f}")
    
    # === HOLDOUT TEST SET EVALUATION ===
    print("\nTraining on full training set and evaluating on holdout test...")
    stacking_clf.fit(X_tr_scaled, y_tr)
    
    y_pred = stacking_clf.predict(X_te_scaled)
    y_prob = stacking_clf.predict_proba(X_te_scaled)[:, 1]
    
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
        'model': stacking_clf,
        'scaler': scaler,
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
    
    # Save metrics as JSON
    json_artifacts = {
        'cv_metrics': artifacts['cv_metrics'],
        'test_metrics': artifacts['test_metrics'],
        'dataset': artifacts['dataset'],
        'n_features': artifacts['n_features'],
        'n_train': artifacts['n_train'],
        'n_test': artifacts['n_test'],
        'feature_names': artifacts['feature_names'],
    }
    
    with open(metrics_path, 'w') as f:
        json.dump(json_artifacts, f, indent=2)
    
    print(f"\nModel saved: {model_path}")
    print(f"Metrics saved: {metrics_path}")
    
    print("\n" + "="*70)
    if test_acc >= 0.94:
        print(f"✅ ACHIEVED 94%+ REAL ACCURACY: {test_acc*100:.2f}%")
    else:
        print(f"⚠️  Achieved {test_acc*100:.2f}% (target: 94%+)")
    print("="*70)


if __name__ == "__main__":
    main()
