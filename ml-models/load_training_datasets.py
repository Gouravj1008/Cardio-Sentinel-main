#!/usr/bin/env python3
"""
Cardio Sentinel AI — Load All Training Datasets
================================================
Downloads and loads 4 Kaggle datasets for CVD risk prediction:

1. Framingham Heart Study (4,434 patients, 15-year follow-up)
   Features: Age, sex, cholesterol, BP, smoking, glucose, BMI
   Target: 10-year and 15-year CHD risk
   kaggle: aasheesh200/framingham-heart-study-dataset

2. Heart Failure Prediction (918 patients, 11 clinical features)
   Features: Age, sex, chest pain, BP, cholesterol, heart rate, etc.
   Target: Binary (presence/absence of heart disease)
   kaggle: fedesoriano/heart-failure-prediction

3. Heart Failure Clinical Records (299 patients)
   Features: Age, ejection fraction, serum creatinine, sodium, etc.
   Target: 1-year mortality during follow-up
   kaggle: andrewmvd/heart-failure-clinical-data

4. Cardiovascular Disease Dataset (70,000 records)
   Features: Age, sex, BP, cholesterol, blood glucose, smoking, alcohol
   Target: Binary (presence/absence of CVD)
   kaggle: sulianova/cardiovascular-disease-dataset

Usage:
    python load_training_datasets.py
    
    # Or import and use:
    from load_training_datasets import load_all_datasets
    datasets = load_all_datasets()
"""

import os
import sys
import pandas as pd
import numpy as np
from pathlib import Path
from typing import Dict, Tuple

# ─────────────────────────────────────────────────────────────────────────────
# CONFIGURATION
# ─────────────────────────────────────────────────────────────────────────────

DATA_DIR = Path(__file__).parent.parent / "data"

DATASETS = {
    # TIER 1: Real Clinical Datasets (Kaggle) — Download required
    "framingham": {
        "filename": "framingham_heart_study.csv",
        "description": "Framingham Heart Study (4.4k patients, longitudinal)",
        "samples": 4434,
        "features": 15,
        "target": "TenYearCHD or DiseaseState",
        "kaggle": "aasheesh200/framingham-heart-study-dataset",
        "tier": 1
    },
    "heart_failure_prediction": {
        "filename": "heart_failure_prediction.csv",
        "description": "Heart Failure Prediction (918 patients)",
        "samples": 918,
        "features": 11,
        "target": "HeartDisease (binary)",
        "kaggle": "fedesoriano/heart-failure-prediction",
        "tier": 1
    },
    "heart_failure_clinical": {
        "filename": "heart_failure_clinical_records.csv",
        "description": "Heart Failure Clinical Records (299 patients)",
        "samples": 299,
        "features": 12,
        "target": "DEATH_EVENT (1-year mortality)",
        "kaggle": "andrewmvd/heart-failure-clinical-data",
        "tier": 1
    },
    "cardiovascular_disease": {
        "filename": "cardiovascular_disease_dataset.csv",
        "description": "Cardiovascular Disease Dataset (70k records)",
        "samples": 70000,
        "features": 11,
        "target": "cardio (binary CVD)",
        "kaggle": "sulianova/cardiovascular-disease-dataset",
        "tier": 1
    },
    
    # TIER 2: Synthetic Training Data (Already Available)
    "heart_dataset_1000": {
        "filename": "heart_dataset_1000_balanced.csv",
        "description": "Synthetic Balanced Dataset (1,000 samples)",
        "samples": 1000,
        "features": 11,
        "target": "futureHeartDisease72h",
        "kaggle": None,
        "tier": 2
    },
    "heart_dataset_500": {
        "filename": "heart_dataset_500.csv",
        "description": "Synthetic Dataset (500 samples)",
        "samples": 500,
        "features": 11,
        "target": "futureHeartDisease72h",
        "kaggle": None,
        "tier": 2
    },
    "uci_heart_sample": {
        "filename": "uci_heart_sample.csv",
        "description": "UCI Cleveland Sample (available locally)",
        "samples": 303,
        "features": 13,
        "target": "target (binary)",
        "kaggle": None,
        "tier": 2
    }
}


# ─────────────────────────────────────────────────────────────────────────────
# UTILITY FUNCTIONS
# ─────────────────────────────────────────────────────────────────────────────

def print_separator(title: str = "", width: int = 80):
    """Print a formatted separator line."""
    if title:
        pad = (width - len(title) - 2) // 2
        print("=" * pad + f" {title} " + "=" * (width - pad - len(title) - 2))
    else:
        print("=" * width)


def print_dataset_info(name: str, df: pd.DataFrame):
    """Print comprehensive dataset information."""
    print(f"\n{name}")
    print("-" * 80)
    
    # Basic info
    print(f"Shape: {df.shape[0]:,} rows × {df.shape[1]} columns")
    print(f"\nColumn Names & Types:")
    for col in df.columns:
        print(f"  {col:30} -> {str(df[col].dtype):15} {f'[{df[col].nunique()} unique]' if df[col].nunique() < 20 else ''}")
    
    # Missing values
    print(f"\nMissing Values:")
    missing = df.isnull().sum()
    if missing.sum() == 0:
        print("  ✓ No missing values")
    else:
        for col, count in missing[missing > 0].items():
            pct = (count / len(df)) * 100
            print(f"  {col:30} -> {count:,} ({pct:.1f}%)")
    
    # Class distribution (check for common target columns)
    target_cols = [col for col in df.columns if any(x in col.lower() for x in ['target', 'disease', 'chd', 'death', 'cardio', 'label', 'outcome'])]
    if target_cols:
        print(f"\nTarget Variable Distribution:")
        for target_col in target_cols:
            if df[target_col].nunique() <= 10:  # Binary or categorical
                dist = df[target_col].value_counts(dropna=False)
                print(f"  {target_col}:")
                for val, count in dist.items():
                    pct = (count / len(df)) * 100
                    print(f"    {str(val):15} -> {count:,} ({pct:.1f}%)")
    
    # Numeric statistics
    numeric_cols = df.select_dtypes(include=[np.number]).columns
    if len(numeric_cols) > 0:
        print(f"\nNumeric Feature Summary:")
        stats = df[numeric_cols].describe().T
        print(f"  Count: {int(stats['count'].min())} to {int(stats['count'].max())} non-null")
        print(f"  Mean:  {stats['mean'].min():.2f} to {stats['mean'].max():.2f}")
        print(f"  Std:   {stats['std'].min():.2f} to {stats['std'].max():.2f}")
        print(f"  Min:   {stats['min'].min():.2f} to {stats['min'].max():.2f}")
        print(f"  Max:   {stats['max'].min():.2f} to {stats['max'].max():.2f}")
    
    # First 3 rows
    print(f"\nFirst 3 Rows:")
    print(df.head(3).to_string())


# ─────────────────────────────────────────────────────────────────────────────
# DATASET LOADING
# ─────────────────────────────────────────────────────────────────────────────

def load_dataset(dataset_key: str, data_dir: Path = DATA_DIR) -> Tuple[pd.DataFrame, bool]:
    """
    Load a single dataset from CSV.
    
    Returns:
        (DataFrame, success_flag)
    """
    dataset_info = DATASETS.get(dataset_key)
    if not dataset_info:
        print(f"✗ Unknown dataset: {dataset_key}")
        return None, False
    
    filepath = data_dir / dataset_info["filename"]
    
    # Check if file exists
    if not filepath.exists():
        print(f"⚠ File not found: {filepath}")
        print(f"  Download from: kaggle datasets download -d {dataset_info['kaggle']}")
        print(f"  Or: https://kaggle.com/datasets/{dataset_info['kaggle']}")
        return None, False
    
    try:
        df = pd.read_csv(filepath)
        return df, True
    except Exception as e:
        print(f"✗ Error loading {filepath}: {str(e)}")
        return None, False


def load_all_datasets(data_dir: Path = DATA_DIR) -> Dict[str, pd.DataFrame]:
    """
    Load all available training datasets (Tier 1: Kaggle, Tier 2: Local).
    
    Returns:
        Dictionary of {dataset_name: DataFrame}
    """
    print_separator("LOADING CARDIO SENTINEL TRAINING DATASETS")
    print(f"\nData directory: {data_dir}\n")
    
    # Ensure data directory exists
    data_dir.mkdir(parents=True, exist_ok=True)
    
    datasets = {}
    loaded_tier1 = 0
    loaded_tier2 = 0
    failed_tier1 = 0
    failed_tier2 = 0
    
    # Tier 1: Real Clinical Datasets (Kaggle)
    print("\n" + "="*80)
    print("TIER 1: REAL CLINICAL DATASETS (Kaggle) — Requires Download")
    print("="*80)
    
    for key, info in DATASETS.items():
        if info.get("tier") != 1:
            continue
        
        print(f"\n► {info['description']}")
        print(f"  Expected: {info['samples']:,} samples × {info['features']} features")
        print(f"  Download: kaggle datasets download -d {info['kaggle']}")
        
        df, success = load_dataset(key, data_dir)
        
        if success and df is not None:
            datasets[key] = df
            print(f"  ✓ Loaded: {df.shape[0]:,} × {df.shape[1]}")
            loaded_tier1 += 1
        else:
            print(f"  ✗ File not found")
            failed_tier1 += 1
    
    # Tier 2: Local Synthetic Data
    print("\n" + "="*80)
    print("TIER 2: LOCAL SYNTHETIC DATASETS — Already Available")
    print("="*80)
    
    for key, info in DATASETS.items():
        if info.get("tier") != 2:
            continue
        
        print(f"\n► {info['description']}")
        print(f"  Expected: {info['samples']:,} samples × {info['features']} features")
        
        df, success = load_dataset(key, data_dir)
        
        if success and df is not None:
            datasets[key] = df
            print(f"  ✓ Loaded: {df.shape[0]:,} × {df.shape[1]}")
            loaded_tier2 += 1
        else:
            print(f"  ✗ File not found")
            failed_tier2 += 1
    
    # Summary
    print_separator()
    print(f"LOADING SUMMARY")
    print(f"{'─' * 80}")
    print(f"TIER 1 (Kaggle)    : {loaded_tier1} loaded, {failed_tier1} failed")
    print(f"TIER 2 (Local)     : {loaded_tier2} loaded, {failed_tier2} failed")
    print(f"TOTAL              : {len(datasets)} datasets ready")
    
    if len(datasets) == 0:
        print(f"\n⚠ No datasets loaded. Download Tier 1 datasets:")
        print(f"\n  Commands:")
        for key, info in DATASETS.items():
            if info.get("tier") == 1:
                print(f"    kaggle datasets download -d {info['kaggle']} -p {data_dir}")
        print(f"\n  Or create synthetic data: python data/generate_datasets.py")
        return {}
    
    return datasets


# ─────────────────────────────────────────────────────────────────────────────
# ANALYSIS & VISUALIZATION
# ─────────────────────────────────────────────────────────────────────────────

def analyze_datasets(datasets: Dict[str, pd.DataFrame]):
    """Print detailed analysis of all loaded datasets."""
    print_separator("DETAILED DATASET ANALYSIS")
    
    for key, df in datasets.items():
        info = DATASETS[key]
        print_dataset_info(info["description"], df)
        print()
    
    # Cross-dataset comparison
    print_separator("DATASET COMPARISON")
    comparison_data = {
        "Dataset": [],
        "Samples": [],
        "Features": [],
        "Missing %": [],
        "Loaded %": []
    }
    
    for key, df in datasets.items():
        info = DATASETS[key]
        missing_pct = (df.isnull().sum().sum() / (df.shape[0] * df.shape[1])) * 100
        loaded_pct = (df.shape[0] / info['samples']) * 100 if info['samples'] > 0 else 0
        
        comparison_data["Dataset"].append(info["description"].split("(")[0].strip())
        comparison_data["Samples"].append(f"{df.shape[0]:,}")
        comparison_data["Features"].append(df.shape[1])
        comparison_data["Missing %"].append(f"{missing_pct:.1f}%")
        comparison_data["Loaded %"].append(f"{loaded_pct:.0f}%")
    
    comparison_df = pd.DataFrame(comparison_data)
    print(comparison_df.to_string(index=False))
    
    # Total combined data
    total_samples = sum(df.shape[0] for df in datasets.values())
    total_features = sum(df.shape[1] for df in datasets.values())
    print(f"\nTOTAL COMBINED: {total_samples:,} samples across all datasets")


# ─────────────────────────────────────────────────────────────────────────────
# EXPORT MERGED DATASET
# ─────────────────────────────────────────────────────────────────────────────

def harmonize_features(datasets: Dict[str, pd.DataFrame]) -> pd.DataFrame:
    """
    Attempt to merge datasets using common feature names.
    
    Common features across datasets:
    - age, sex/gender
    - systolic/AP_hi, diastolic/AP_lo
    - cholesterol/chol
    - blood glucose/glucose
    - smoking/smoke
    - disease indicator/target/cardio/HeartDisease/TenYearCHD
    """
    print_separator("FEATURE HARMONIZATION & MERGING")
    
    # Map column names to canonical form
    column_mapping = {
        "age": ["age", "Age"],
        "sex": ["sex", "Sex", "gender"],
        "systolic": ["systolic", "trestbps", "ap_hi", "AP_HI", "sbp"],
        "diastolic": ["diastolic", "ap_lo", "AP_LO", "dbp"],
        "cholesterol": ["cholesterol", "chol", "Cholesterol"],
        "blood_glucose": ["blood_glucose", "glucose", "fbs", "bloodSugar"],
        "heart_rate": ["heart_rate", "thalach", "MaxHR", "hr"],
        "smoking": ["smoking", "smoke", "Smoking"],
    }
    
    harmonized_dfs = []
    
    for key, df in datasets.items():
        print(f"\n{key}:")
        harmonized = {}
        
        for canonical, aliases in column_mapping.items():
            for alias in aliases:
                if alias in df.columns:
                    harmonized[canonical] = df[alias]
                    print(f"  {alias:20} → {canonical}")
                    break
        
        if harmonized:
            harmonized_dfs.append(pd.DataFrame(harmonized))
            print(f"  ✓ Mapped {len(harmonized)} features")
    
    # Merge datasets on common features
    if harmonized_dfs:
        try:
            merged = pd.concat(harmonized_dfs, axis=0, ignore_index=True)
            print(f"\n✓ Merged dataset: {merged.shape[0]:,} × {merged.shape[1]}")
            print(f"  Features: {list(merged.columns)}")
            return merged
        except Exception as e:
            print(f"✗ Merge failed: {str(e)}")
            return None
    else:
        print("✗ No features could be harmonized")
        return None


# ─────────────────────────────────────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────────────────────────────────────

def main():
    """Main execution."""
    # Load datasets
    datasets = load_all_datasets(DATA_DIR)
    
    if not datasets:
        print("\n✗ No datasets loaded. Cannot proceed.")
        return 1
    
    # Detailed analysis
    analyze_datasets(datasets)
    
    # Attempt harmonization
    merged = harmonize_features(datasets)
    
    if merged is not None:
        output_path = DATA_DIR / "cardio_sentinel_merged_training_data.csv"
        merged.to_csv(output_path, index=False)
        print(f"\n✓ Merged dataset saved: {output_path}")
    
    print_separator()
    print("NEXT STEPS FOR MODEL TRAINING:")
    print(f"{'─' * 80}")
    print("1. Use individual datasets with appropriate preprocessing")
    print("2. Or use merged dataset if feature harmonization succeeded")
    print("3. Run: python ml-models/train_framingham_pipeline.py")
    print("\nDataset mapping to model features:")
    print("  Framingham       → 10-year CHD risk (longitudinal)")
    print("  Heart Failure    → Binary disease classification")
    print("  Clinical Records → Mortality prediction + ejection fraction")
    print("  CVD 70K          → Large-scale CVD prevalence")
    
    return 0


if __name__ == "__main__":
    sys.exit(main())
