# Future Heart Disease Model Training

This project now supports a trainable future-heart-disease classifier.

## 1) Prepare dataset CSV

Required target column:
- `futureHeartDisease72h` (0 or 1, event in next 72 hours)

Supported feature columns (aliases are accepted):
- `heartRate` (`heart_rate`, `hr`)
- `systolic` (`sys`, `bp_systolic`)
- `diastolic` (`dia`, `bp_diastolic`)
- `oxygenSaturation` (`spo2`, `oxygen_level`)
- `bmi`
- `age`
- `cholesterol` (`total_cholesterol`)
- `bloodSugar` (`blood_glucose`, `glucose`)
- `smoking` (`is_smoker`)
- `familyHistory` (`family_history`)
- `activityLevel` (`activity_level`)

## 2) Train model

From `ml-models` directory:

```powershell
python train_risk_model.py --data path\to\heart_dataset.csv --target futureHeartDisease72h --horizon-hours 72
```

For a 100-row training run with auto-generated data and model optimization for best accuracy:

```powershell
python train_risk_model.py --generate-if-missing --rows 100 --scoring accuracy --target futureHeartDisease72h --horizon-hours 72
```

This performs:
- model selection with grid search
- probability calibration (sigmoid)
- validation-based threshold tuning for best accuracy
- holdout-test evaluation and metrics JSON export

This writes model artifact to:
- `models/artifacts/heart_disease_model.joblib`
- `models/artifacts/heart_disease_metrics.json`

## 2.1) Evidence Quality Notes

- A 100-row dataset is useful for prototyping, but is typically too small for production-grade medical reliability.
- To make claims that are hard to dismiss, use large real-world datasets, external validation cohorts, and prospective evaluation.
- Do not present this model as a definitive diagnostic tool without clinical validation and regulatory review.

## 3) Run ML service

```powershell
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## 4) Use inference API

POST `http://localhost:8000/api/ml/analyze`

Example payload:

```json
{
  "recordData": {
    "vitals": {
      "heartRate": 92,
      "systolic": 138,
      "diastolic": 88,
      "oxygenSaturation": 96,
      "bmi": 29,
      "age": 52,
      "cholesterol": 220,
      "bloodSugar": 118,
      "smoking": "yes",
      "familyHistory": "yes",
      "activityLevel": "light"
    }
  }
}
```

Response includes:
- `futureDiseaseRisk.probability`
- `futureDiseaseRisk.prediction`
- `futureDiseaseRisk.source` (`trained_model` or `rule_fallback`)
- `advice` (personalized lifestyle guidance)
- `prescriptionSuggestions` (doctor-discussion medication class suggestions)
- `medicalDisclaimer`
