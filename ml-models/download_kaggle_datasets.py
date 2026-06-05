#!/usr/bin/env python3
r"""
Download Tier 1 datasets from Kaggle for Cardio Sentinel hackathon.

Prerequisites:
1. Install: pip install kaggle
2. Setup: Download kaggle.json from https://www.kaggle.com/settings/account
   Place in: ~/.kaggle/kaggle.json (or Users\.kaggle\kaggle.json on Windows)
3. Chmod: chmod 600 ~/.kaggle/kaggle.json (on Unix/Mac)

TIER 1 DATASETS:
1. Framingham Heart Study (4,434 patients, longitudinal)
   → kaggle.com/datasets/aasheesh200/framingham-heart-study-dataset
2. PTB-XL ECG (21,837 records, 12-lead clinical ECG)
   → kaggle.com/datasets/khyeh0719/ptb-xl-dataset
3. Heart Failure Prediction (918 patients)
   → kaggle.com/datasets/fedesoriano/heart-failure-prediction
4. CVD 70K (70,000 patients)
   → kaggle.com/datasets/sulianova/cardiovascular-disease-dataset
5. UCI Cleveland (303 patients, industry benchmark)
   → kaggle.com/datasets/aavigan/cleveland-heart-disease
"""

import os
import sys
import json
import subprocess
from pathlib import Path

# ============================================================================
# CONSTANTS
# ============================================================================

DATA_DIR = Path(__file__).parent.parent / "data"
KAGGLE_CONFIG = Path.home() / ".kaggle" / "kaggle.json"

DATASETS = {
    "framingham": {
        "id": "aasheesh200/framingham-heart-study-dataset",
        "name": "Framingham Heart Study",
        "output": "framingham_heart_study.csv",
        "priority": 1,
        "description": "Longitudinal CVD progression over 64 years"
    },
    "ptbxl": {
        "id": "khyeh0719/ptb-xl-dataset",
        "name": "PTB-XL ECG",
        "output": "ptbxl_ecg_dataset.zip",
        "priority": 1,
        "description": "21,837 12-lead ECG records from 18,885 patients"
    },
    "heart_failure": {
        "id": "fedesoriano/heart-failure-prediction",
        "name": "Heart Failure Prediction",
        "output": "heart_failure_prediction.csv",
        "priority": 1,
        "description": "Comprehensive heart failure dataset (918 patients)"
    },
    "cvd_70k": {
        "id": "sulianova/cardiovascular-disease-dataset",
        "name": "CVD 70K",
        "output": "cvd_70k.csv",
        "priority": 1,
        "description": "Large cardiovascular disease dataset (70,000 patients)"
    },
    "uci_cleveland": {
        "id": "aavigan/cleveland-heart-disease",
        "name": "UCI Cleveland",
        "output": "heart_data_uci_cleveland.csv",
        "priority": 2,
        "description": "Industry-standard validation benchmark (303 patients)"
    },
}


# ============================================================================
# SETUP & VALIDATION
# ============================================================================

def check_kaggle_setup() -> bool:
    """Check if Kaggle API is properly configured"""
    print("\n" + "="*70)
    print("CHECKING KAGGLE SETUP")
    print("="*70)
    
    # Check Python package
    try:
        import kaggle
        print("✓ kaggle package installed")
    except ImportError:
        print("✗ kaggle package NOT installed")
        print("  Install: pip install kaggle")
        return False
    
    # Check credentials
    if not KAGGLE_CONFIG.exists():
        print(f"✗ Kaggle config not found: {KAGGLE_CONFIG}")
        print("\nTo fix:")
        print("  1. Go to https://www.kaggle.com/settings/account")
        print("  2. Click 'Create New Token' → downloads kaggle.json")
        print(f"  3. Move to: {KAGGLE_CONFIG}")
        print("  4. chmod 600 ~/.kaggle/kaggle.json (Unix/Mac only)")
        return False
    else:
        print(f"✓ Kaggle credentials found: {KAGGLE_CONFIG}")
    
    return True


def setup_data_directory():
    """Create data directory"""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    print(f"✓ Data directory: {DATA_DIR}")


# ============================================================================
# DOWNLOAD FUNCTIONS
# ============================================================================

def download_dataset(dataset_key: str, dataset_info: dict) -> bool:
    """
    Download a single dataset from Kaggle.
    
    Args:
        dataset_key: Key in DATASETS dict
        dataset_info: Dataset configuration
    
    Returns:
        True if successful, False otherwise
    """
    kaggle_id = dataset_info["id"]
    output_file = DATA_DIR / dataset_info["output"]
    name = dataset_info["name"]
    
    # Skip if already exists
    if output_file.exists():
        print(f"✓ {name}: already downloaded ({output_file.name})")
        return True
    
    print(f"\n⏳ Downloading {name}...")
    print(f"   ID: {kaggle_id}")
    
    try:
        # Use kaggle CLI
        cmd = [
            "kaggle", "datasets", "download",
            "-d", kaggle_id,
            "-p", str(DATA_DIR),
            "--unzip"  # Auto-extract if ZIP
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
        
        if result.returncode == 0:
            print(f"✓ {name}: downloaded successfully")
            return True
        else:
            print(f"✗ {name}: download failed")
            print(f"  Error: {result.stderr}")
            return False
    
    except subprocess.TimeoutExpired:
        print(f"✗ {name}: download timeout (>10 min)")
        return False
    except Exception as e:
        print(f"✗ {name}: {str(e)}")
        return False


def download_all_datasets():
    """Download all Tier 1 datasets in priority order"""
    print("\n" + "="*70)
    print("DOWNLOADING KAGGLE DATASETS")
    print("="*70)
    
    results = {}
    
    # Sort by priority
    sorted_datasets = sorted(
        DATASETS.items(),
        key=lambda x: x[1]["priority"]
    )
    
    for key, info in sorted_datasets:
        success = download_dataset(key, info)
        results[key] = success
    
    # Summary
    print("\n" + "="*70)
    print("DOWNLOAD SUMMARY")
    print("="*70)
    
    successful = sum(1 for v in results.values() if v)
    total = len(results)
    
    print(f"\nDownloaded: {successful}/{total} datasets")
    
    for key, info in sorted_datasets:
        status = "✓" if results[key] else "✗"
        print(f"{status} {info['name']}: {info['description']}")
    
    print(f"\nData location: {DATA_DIR}")
    
    return all(results.values())


# ============================================================================
# VERIFICATION
# ============================================================================

def verify_downloads() -> bool:
    """Verify all datasets are present and valid"""
    print("\n" + "="*70)
    print("VERIFYING DOWNLOADS")
    print("="*70)
    
    all_valid = True
    
    for key, info in DATASETS.items():
        output_file = DATA_DIR / info["output"]
        
        if output_file.exists():
            size_mb = output_file.stat().st_size / (1024 * 1024)
            print(f"✓ {key:15} {output_file.name:40} ({size_mb:.1f} MB)")
        else:
            print(f"✗ {key:15} MISSING")
            all_valid = False
    
    return all_valid


# ============================================================================
# MAIN
# ============================================================================

def main():
    print("\n" + "="*70)
    print("CARDIO SENTINEL - KAGGLE DATASET DOWNLOADER")
    print("="*70)
    
    # Validate setup
    if not check_kaggle_setup():
        print("\n✗ Setup incomplete. Please configure Kaggle API and retry.")
        sys.exit(1)
    
    # Setup
    setup_data_directory()
    
    # Download
    success = download_all_datasets()
    
    # Verify
    if verify_downloads():
        print("\n" + "="*70)
        print("✓ ALL DATASETS READY")
        print("="*70)
        print("\nNext step: Run training pipeline")
        print("  python ml-models/train_framingham_pipeline.py")
        return 0
    else:
        print("\n⚠ Some datasets failed. Check Kaggle setup and retry.")
        return 1


if __name__ == "__main__":
    sys.exit(main())
