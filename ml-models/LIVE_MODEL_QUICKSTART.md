# Live Watch + Report Model Quickstart

This flow trains a higher-accuracy future disease model using:
- Live watch stream data (`wearabledatas`)
- Report extraction signals (`healthrecords.reportExtract`)
- Clinical and lifestyle features (`healthrecords`)
- Baseline fallback from `heart.csv`

## 1) Build the training dataset

```bash
python ml-models/build_live_watch_report_dataset.py \
  --mongo-uri "mongodb://localhost:27017" \
  --mongo-db "cardio-sentinel"
```

Output:
- `data/live_watch_report_dataset.csv`

## 2) Train the live model

```bash
python ml-models/train_live_future_disease_model.py
```

Outputs:
- `ml-models/models/artifacts/future_disease_live_model.joblib`
- `ml-models/models/artifacts/future_disease_live_model.json`

## 3) Full pipeline

```bash
python run_training_pipeline.py
```

This now includes:
1. Kaggle dataset download
2. ECG feature extraction
3. Framingham backbone training
4. Live dataset build
5. Live future-disease model training

## Notes

- If MongoDB has no records, the builder still uses `heart.csv` fallback.
- Add `pymongo` if missing: `pip install pymongo`.
- For better live accuracy, keep at least 30 days of wearable history per patient.
