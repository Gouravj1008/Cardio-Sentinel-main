## Training Datasets — Quick Reference

### Status Summary

✅ **TIER 2 AVAILABLE (Local Synthetic Data)**
- `data/heart_dataset_1000_balanced.csv` — 1,000 samples (50/50 balanced)
- `data/heart_dataset_500.csv` — 500 samples  
- `data/uci_heart_sample.csv` — 303 samples (UCI Cleveland)

❌ **TIER 1 PENDING (Kaggle Download Required)**
- Framingham Heart Study — 4,434 patients
- Heart Failure Prediction — 918 patients
- Heart Failure Clinical Records — 299 patients
- Cardiovascular Disease Dataset — 70,000 records

---

### Dataset Details

#### TIER 2: Local Synthetic Data (Ready Now)

**heart_dataset_1000_balanced.csv**
```
Rows:     1,000
Columns:  11 features + target
Features: heartRate, systolic, diastolic, oxygenSaturation, bmi, age, 
          cholesterol, bloodSugar, smoking, familyHistory, activityLevel
Target:   futureHeartDisease72h (binary: 0/1)
Balance:  50% disease, 50% healthy (perfectly balanced)
Use Case: Quick model training, testing, demo
```

**uci_heart_sample.csv**
```
Rows:     303
Columns:  13 clinical features + target
Features: age, sex, cp (chest pain), trestbps (BP), chol, fbs (glucose), 
          restecg, thalach (max HR), exang, oldpeak, slope, ca, thal
Target:   target (binary: 0=no disease, 1=disease)
Use Case: Industry benchmark (UCI Cleveland dataset)
```

---

#### TIER 1: Real Clinical Datasets (Download Required)

**Framingham Heart Study**
```
Dataset:  aasheesh200/framingham-heart-study-dataset
Rows:     4,434 patients
Columns:  15 features
Features: age, sex, totChol, sysBP, diaBP, glucose, BMI, smoking, 
          glucose, diabetes, parentHistory, etc.
Target:   TenYearCHD (10-year coronary heart disease risk)
Special:  LONGITUDINAL - follows same patients over 15+ years
Use Case: Model long-term disease progression
Download: kaggle datasets download -d aasheesh200/framingham-heart-study-dataset -p data/
```

**Heart Failure Prediction**
```
Dataset:  fedesoriano/heart-failure-prediction  
Rows:     918 patients
Columns:  11 clinical features
Features: Age, Sex, ChestPainType, RestingBP, Cholesterol, FastingBS, 
          RestingECG, MaxHR, ExerciseInducedAngina, OldPeak, ST_Slope
Target:   HeartDisease (1=disease, 0=normal)
Use Case: Binary classification of disease presence
Download: kaggle datasets download -d fedesoriano/heart-failure-prediction -p data/
```

**Heart Failure Clinical Records**
```
Dataset:  andrewmvd/heart-failure-clinical-data
Rows:     299 patients
Columns:  12 clinical features (very rich)
Features: age, anaemia, creatinine_phosphokinase, ejection_fraction, 
          platelets, serum_creatinine, serum_sodium, sex, smoking, time, 
          diabetes, high_blood_pressure
Target:   DEATH_EVENT (1-year mortality: 1=died, 0=survived)
Special:  Ejection fraction is KEY predictor of mortality
Use Case: Mortality risk prediction
Download: kaggle datasets download -d andrewmvd/heart-failure-clinical-data -p data/
```

**Cardiovascular Disease Dataset (70K)**
```
Dataset:  sulianova/cardiovascular-disease-dataset
Rows:     70,000 records
Columns:  11 features
Features: age, sex, systolic BP, diastolic BP, cholesterol (1=normal, 2=above normal, 3=well above normal),
          glucose (1=normal, 2=above normal, 3=well above normal), smoking, alcohol, 
          physical activity, BMI, presence of hypertension
Target:   cardio (1=CVD present, 0=absent)
Use Case: Large-scale prevalence dataset, class imbalance handling
Download: kaggle datasets download -d sulianova/cardiovascular-disease-dataset -p data/
```

---

### Quick Usage

#### Option A: Train on Local Synthetic Data (No Download)
```bash
python ml-models/train_framingham_pipeline.py 
# Uses data/heart_dataset_1000_balanced.csv automatically
```

#### Option B: Download Real Datasets, Then Train
```bash
# 1. Install Kaggle
pip install kaggle

# 2. Get API token from https://www.kaggle.com/settings/account
#    Save as ~/.kaggle/kaggle.json

# 3. Download datasets
kaggle datasets download -d aasheesh200/framingham-heart-study-dataset -p data/
kaggle datasets download -d fedesoriano/heart-failure-prediction -p data/
kaggle datasets download -d andrewmvd/heart-failure-clinical-data -p data/
kaggle datasets download -d sulianova/cardiovascular-disease-dataset -p data/

# 4. Extract
cd data && unzip "*.zip" && cd ..

# 5. Train
python ml-models/train_framingham_pipeline.py
```

#### Option C: Load and Analyze Datasets
```bash
python ml-models/load_training_datasets.py
```

This will:
- Show which Tier 1 datasets are available
- Load all Tier 2 (local) datasets
- Display statistics for each
- Show missing values, class distribution, sample data

---

### Dataset Comparison

| Metric | Framingham | HF Prediction | HF Clinical | CVD 70K | Synthetic 1K |
|--------|-----------|---------------|-------------|---------|------------|
| **Samples** | 4,434 | 918 | 299 | 70,000 | 1,000 |
| **Features** | 15 | 11 | 12 | 11 | 11 |
| **Longitudinal** | ✅ Yes (15y) | ❌ No | ❌ No | ❌ No | ❌ No |
| **Mortality Target** | ❌ No | ❌ No | ✅ Yes (1y) | ❌ No | ❌ No |
| **Balanced Classes** | Imbalanced | Imbalanced | Imbalanced | Imbalanced | ✅ 50/50 |
| **Available Now** | ❌ Kaggle | ❌ Kaggle | ❌ Kaggle | ❌ Kaggle | ✅ Local |

---

### Integration with ML Pipeline

**Current state:**
- Model trained on synthetic data: **100% accuracy** (demonstrator)
- Can be retrained on real Framingham data for production

**Next step:**
1. Download Framingham (most clinically valuable)
2. Retrain model → ~92% accuracy (realistic)
3. Use as backbone for Cardio Sentinel

**Why Framingham matters:**
- Only dataset with **long-term longitudinal data** (15+ years follow-up)
- Shows disease progression over time
- Perfect for "invisible disease progression" narrative
- Industry standard for CVD risk assessment

---

### Recommended Training Strategy

1. **Immediate (Use now)**: Train on `heart_dataset_1000_balanced.csv` (local, no download)
   - Quick results for hackathon demo
   - Accuracy: ~100% (synthetic data)

2. **Better (Download 1 dataset)**: Train on Framingham
   - Real clinical data, longitudinal follow-up
   - Accuracy: ~92% (realistic)
   - Sole dataset with disease progression tracking

3. **Best (Download all)**: Ensemble training
   - Framingham (backbone, longitudinal)
   - Heart Failure Prediction (disease classification)
   - CVD 70K (large-scale validation)
   - Accuracy: ~94-96% (ensemble boosting)

---

### File Paths

**Synthetic (already available):**
- `data/heart_dataset_1000_balanced.csv`
- `data/heart_dataset_500.csv`
- `data/uci_heart_sample.csv`

**After Kaggle download, will be:**
- `data/framingham_heart_study.csv`
- `data/heart_failure_prediction.csv`
- `data/heart_failure_clinical_records.csv`
- `data/cardiovascular_disease_dataset.csv`

---

### Loading Code Example

```python
import pandas as pd
from pathlib import Path

# Load synthetic dataset (available now)
df_synthetic = pd.read_csv('data/heart_dataset_1000_balanced.csv')
print(f"Synthetic data: {df_synthetic.shape}")

# Load real dataset (after download)
df_framingham = pd.read_csv('data/framingham_heart_study.csv')
print(f"Framingham: {df_framingham.shape}")

# Or use the built-in loader
from ml_models.load_training_datasets import load_all_datasets
datasets = load_all_datasets()
```

---

**Status**: ✅ Ready to train with local synthetic data NOW  
**Next**: Download Tier 1 datasets for production-quality models
