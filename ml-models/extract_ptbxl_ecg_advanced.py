#!/usr/bin/env python3
"""
Cardio Sentinel AI — PTB-XL ECG Feature Extractor (Advanced)
=============================================================
Loads the PTB-XL dataset from Kaggle and extracts:
  - QTc interval (Bazett's formula)
  - ST segment elevation / depression
  - QRS duration
  - PR interval
  - Heart rate from RR intervals
  - Arrhythmia / diagnostic labels

Requirements:
    pip install wfdb pandas numpy scipy scikit-learn neurokit2 tqdm joblib

Dataset download (run once):
    kaggle datasets download -d khyeh0719/ptb-xl-dataset
    unzip ptb-xl-dataset.zip -d ptbxl/
"""

import os
import ast
import warnings
import numpy as np
import pandas as pd
import wfdb
import neurokit2 as nk
from scipy.signal import butter, filtfilt
from tqdm import tqdm
import joblib

warnings.filterwarnings("ignore")

# ─────────────────────────────────────────────────────────────────────────────
# CONFIGURATION
# ─────────────────────────────────────────────────────────────────────────────

PTBXL_PATH   = "./data/PTB-XL/"    # Folder where PTB-XL dataset is extracted
SAMPLING_RATE = 100                 # Use 100 Hz records (smaller files)
                                    # Change to 500 for high-res records
MAX_RECORDS  = 500                  # Set to None to process all 21,837 records
                                    # Use 500 for quick demo run
OUTPUT_CSV   = "./data/ptbxl_ecg_features.csv"
OUTPUT_MODEL = "./ml-models/models/artifacts/cardio_sentinel_ecg_baseline.joblib"

# ECG lead to analyse (Lead II is standard for rhythm analysis)
ANALYSIS_LEAD = "II"
LEAD_INDEX    = 1   # PTB-XL lead order: I=0, II=1, III=2, aVR=3, aVF=4, V1=5...V6=10


# ─────────────────────────────────────────────────────────────────────────────
# STEP 1 — LOAD THE PTB-XL METADATA
# ─────────────────────────────────────────────────────────────────────────────

def load_metadata(ptbxl_path: str) -> pd.DataFrame:
    """
    Loads ptbxl_database.csv which contains:
    - ecg_id, patient_id, age, sex
    - scp_codes (diagnostic labels as dict)
    - filename_hr (path to 500Hz record)
    - filename_lr (path to 100Hz record)
    - report (free-text cardiologist report)
    - strat_fold (for train/val/test split)
    """
    csv_path = os.path.join(ptbxl_path, "ptbxl_database.csv")
    if not os.path.exists(csv_path):
        return None
    
    df = pd.read_csv(csv_path, index_col="ecg_id")

    # Parse scp_codes column from string → real Python dict
    df["scp_codes"] = df["scp_codes"].apply(ast.literal_eval)

    print(f"✓ Loaded metadata: {len(df):,} records")
    print(f"  Age range : {df['age'].min()}–{df['age'].max()} years")
    print(f"  Sex split : {df['sex'].value_counts().to_dict()}")
    return df


# ─────────────────────────────────────────────────────────────────────────────
# STEP 2 — LOAD DIAGNOSTIC LABEL DESCRIPTIONS
# ─────────────────────────────────────────────────────────────────────────────

def load_scp_statements(ptbxl_path: str) -> pd.DataFrame:
    """
    Loads scp_statements.csv — maps SCP codes to human-readable descriptions.
    E.g. 'NORM' = Normal ECG, 'MI' = Myocardial Infarction, 'AFIB' = Atrial fibrillation
    """
    csv_path = os.path.join(ptbxl_path, "scp_statements.csv")
    if not os.path.exists(csv_path):
        return None
    
    scp = pd.read_csv(csv_path, index_col=0)
    print(f"✓ Loaded SCP statements: {len(scp)} diagnostic codes")
    return scp


# ─────────────────────────────────────────────────────────────────────────────
# STEP 3 — LOAD A SINGLE ECG WAVEFORM
# ─────────────────────────────────────────────────────────────────────────────

def load_ecg_waveform(ptbxl_path: str, filename: str, sampling_rate: int) -> np.ndarray:
    """
    Loads one ECG record using the wfdb library.
    Returns shape: (samples, 12_leads)
    e.g. at 100Hz for 10 seconds → (1000, 12)
    """
    path = os.path.join(ptbxl_path, filename)
    record = wfdb.rdsamp(path)
    signal = record[0]   # shape: (n_samples, 12)
    return signal


# ─────────────────────────────────────────────────────────────────────────────
# STEP 4 — SIGNAL PREPROCESSING (BANDPASS FILTER)
# ─────────────────────────────────────────────────────────────────────────────

def bandpass_filter(signal: np.ndarray, fs: int, lowcut=0.5, highcut=40.0) -> np.ndarray:
    """
    Removes baseline wander (below 0.5 Hz) and high-freq noise (above 40 Hz).
    This is standard clinical ECG preprocessing.
    """
    nyq   = 0.5 * fs
    low   = lowcut  / nyq
    high  = highcut / nyq
    b, a  = butter(4, [low, high], btype="band")
    return filtfilt(b, a, signal, axis=0)


# ─────────────────────────────────────────────────────────────────────────────
# STEP 5 — EXTRACT QTc, ST, QRS, PR FROM ONE ECG
# ─────────────────────────────────────────────────────────────────────────────

def extract_ecg_features(signal: np.ndarray, fs: int, lead_idx: int = 1) -> dict:
    """
    Core feature extraction using NeuroKit2.

    Returns a dict with:
      hr_bpm          — Heart rate (beats per minute)
      rr_mean_ms      — Mean RR interval in ms
      rr_std_ms       — HRV: std of RR intervals (higher = healthier)
      pr_interval_ms  — PR interval (normal: 120–200 ms)
      qrs_duration_ms — QRS duration (normal: 80–120 ms; >120 = bundle branch block)
      qt_interval_ms  — Raw QT interval
      qtc_ms          — QTc by Bazett formula (QT / sqrt(RR in sec))
                        Normal: <440ms men, <460ms women; >500ms = high arrhythmia risk
      st_elevation_mv — Mean ST elevation in mV (positive = elevation, negative = depression)
      st_depression_mv— ST depression (critical: <-0.5 mV = ischemia flag)
      t_amplitude_mv  — T-wave amplitude
      p_amplitude_mv  — P-wave amplitude
      ecg_quality     — Signal quality score 0–1 from NeuroKit2
      error           — None if successful, error message if failed
    """
    lead   = signal[:, lead_idx]
    result = {
        "hr_bpm": np.nan, "rr_mean_ms": np.nan, "rr_std_ms": np.nan,
        "pr_interval_ms": np.nan, "qrs_duration_ms": np.nan,
        "qt_interval_ms": np.nan, "qtc_ms": np.nan,
        "st_elevation_mv": np.nan, "st_depression_mv": np.nan,
        "t_amplitude_mv": np.nan, "p_amplitude_mv": np.nan,
        "ecg_quality": np.nan, "error": None
    }

    try:
        # ── Process ECG with NeuroKit2 (finds R-peaks, delineates waves)
        signals, info = nk.ecg_process(lead, sampling_rate=fs)

        # ── Signal quality (0 = noisy, 1 = clean)
        quality = signals["ECG_Quality"].mean()
        result["ecg_quality"] = round(float(quality), 3)

        # Skip very noisy records
        if quality < 0.3:
            result["error"] = "low_quality"
            return result

        # ── R-peaks → RR intervals → Heart Rate
        r_peaks = info["ECG_R_Peaks"]
        if len(r_peaks) < 3:
            result["error"] = "insufficient_peaks"
            return result

        rr_intervals = np.diff(r_peaks) / fs           # RR in seconds
        rr_mean_s    = float(np.mean(rr_intervals))
        rr_std_s     = float(np.std(rr_intervals))

        result["hr_bpm"]      = round(60.0 / rr_mean_s, 1)
        result["rr_mean_ms"]  = round(rr_mean_s * 1000, 1)
        result["rr_std_ms"]   = round(rr_std_s  * 1000, 1)

        # ── Wave delineation (P, Q, R, S, T peaks and onsets)
        waves = nk.ecg_delineate(lead, r_peaks, sampling_rate=fs,
                                  method="dwt", show=False)[1]

        def safe_mean_ms(key):
            """Convert sample indices → ms intervals safely."""
            vals = waves.get(key, [])
            if vals is None:
                return np.nan
            vals = [v for v in vals if v is not None and not np.isnan(v)]
            return round(float(np.mean(vals)) / fs * 1000, 1) if vals else np.nan

        def safe_amplitude(key):
            """Get mean amplitude in mV from delineated wave peak indices."""
            peak_idx = waves.get(key, [])
            if peak_idx is None:
                return np.nan
            peaks = [int(p) for p in peak_idx if p is not None and not np.isnan(p)
                     and 0 <= int(p) < len(lead)]
            return round(float(np.mean(lead[peaks])), 4) if peaks else np.nan

        # ── PR interval: P_onset → R_peak (ms)
        p_onsets  = waves.get("ECG_P_Onsets",  [])
        r_peaks_w = waves.get("ECG_R_Peaks",   r_peaks.tolist())
        pr_vals   = []
        for po, rp in zip(p_onsets or [], r_peaks_w or []):
            if po is not None and rp is not None and not np.isnan(po) and not np.isnan(rp):
                pr_vals.append((rp - po) / fs * 1000)
        result["pr_interval_ms"] = round(float(np.mean(pr_vals)), 1) if pr_vals else np.nan

        # ── QRS duration: Q_onset → S_offset (ms)
        q_onsets  = waves.get("ECG_Q_Peaks",   [])
        s_offsets = waves.get("ECG_S_Peaks",   [])
        qrs_vals  = []
        for qo, so in zip(q_onsets or [], s_offsets or []):
            if qo is not None and so is not None and not np.isnan(qo) and not np.isnan(so):
                qrs_vals.append((so - qo) / fs * 1000)
        result["qrs_duration_ms"] = round(float(np.mean(qrs_vals)), 1) if qrs_vals else np.nan

        # ── QT interval: Q_onset → T_offset (ms)
        t_offsets = waves.get("ECG_T_Offsets", [])
        qt_vals   = []
        for qo, to in zip(q_onsets or [], t_offsets or []):
            if qo is not None and to is not None and not np.isnan(qo) and not np.isnan(to):
                qt_vals.append((to - qo) / fs * 1000)
        qt_ms = float(np.mean(qt_vals)) if qt_vals else np.nan
        result["qt_interval_ms"] = round(qt_ms, 1) if not np.isnan(qt_ms) else np.nan

        # ── QTc (Bazett's formula): QTc = QT / sqrt(RR_in_seconds)
        # Clinical thresholds: >450ms men / >460ms women = prolonged
        # >500ms = high risk of Torsades de Pointes (fatal arrhythmia)
        if not np.isnan(qt_ms) and rr_mean_s > 0:
            qtc = qt_ms / np.sqrt(rr_mean_s)
            result["qtc_ms"] = round(float(qtc), 1)

        # ── ST Segment: measured 80ms after J-point (S_offset + 80ms)
        s_offsets_peaks = [int(p) for p in (s_offsets or [])
                           if p is not None and not np.isnan(p) and 0 <= int(p) < len(lead)]
        st_j80_offset   = int(0.08 * fs)   # 80ms in samples
        st_amplitudes   = []
        for so in s_offsets_peaks:
            idx = so + st_j80_offset
            if idx < len(lead):
                st_amplitudes.append(float(lead[idx]))

        if st_amplitudes:
            st_mean = float(np.mean(st_amplitudes))
            result["st_elevation_mv"]  = round(max(0.0,  st_mean), 4)
            result["st_depression_mv"] = round(min(0.0, -st_mean), 4)

        # ── T-wave and P-wave amplitudes
        result["t_amplitude_mv"] = safe_amplitude("ECG_T_Peaks")
        result["p_amplitude_mv"] = safe_amplitude("ECG_P_Peaks")

    except Exception as e:
        result["error"] = str(e)[:80]

    return result


# ─────────────────────────────────────────────────────────────────────────────
# STEP 6 — FLATTEN DIAGNOSTIC LABELS
# ─────────────────────────────────────────────────────────────────────────────

def extract_labels(scp_codes: dict, scp_df: pd.DataFrame) -> dict:
    """
    Converts the scp_codes dict (e.g. {'NORM': 100.0, 'AFIB': 0.0}) into
    binary columns for the most important cardiac conditions.
    """
    # Aggregate class from scp_statements.csv
    label_map = {}
    if scp_df is not None:
        for code, likelihood in scp_codes.items():
            if code in scp_df.index and likelihood >= 50:   # ≥50% confidence
                agg = scp_df.loc[code, "diagnostic_class"] if "diagnostic_class" in scp_df.columns else None
                label_map[code] = agg

    return {
        # Primary cardiac risk labels for Cardio Sentinel
        "label_normal":       int("NORM"  in label_map),
        "label_mi":           int(any(c in label_map for c in ["MI", "AMI", "IMI", "LMI", "ALMI"])),
        "label_st_change":    int(any(c in label_map for c in ["NST_", "STD_", "STE_"])),
        "label_afib":         int("AFIB"  in label_map),
        "label_bundle_branch":int(any(c in label_map for c in ["LBBB", "RBBB", "ILBBB", "IRBBB"])),
        "label_hypertrophy":  int(any(c in label_map for c in ["LVH", "RVH", "LVOLT"])),
        "label_any_cardiac":  int("NORM" not in label_map and len(label_map) > 0),
        "scp_codes_raw":      str(scp_codes)
    }


# ─────────────────────────────────────────────────────────────────────────────
# STEP 7 — MAIN PIPELINE: PROCESS ALL RECORDS
# ─────────────────────────────────────────────────────────────────────────────

def build_feature_dataset(
    ptbxl_path:   str   = PTBXL_PATH,
    sampling_rate: int  = SAMPLING_RATE,
    max_records:  int   = MAX_RECORDS,
    output_csv:   str   = OUTPUT_CSV
) -> pd.DataFrame:
    """
    Full pipeline:
    1. Load metadata + SCP labels
    2. For each ECG record → load waveform → filter → extract features
    3. Merge features + demographics + labels into one DataFrame
    4. Save to CSV for model training
    """
    print("\n" + "="*70)
    print("CARDIO SENTINEL AI — PTB-XL ECG FEATURE EXTRACTION (Advanced)")
    print("="*70)

    # Check if PTB-XL data exists
    if not os.path.exists(ptbxl_path):
        print(f"\n⚠ PTB-XL directory not found: {ptbxl_path}")
        print("  Download from: kaggle datasets download -d khyeh0719/ptb-xl-dataset")
        return None

    # Load metadata
    meta = load_metadata(ptbxl_path)
    if meta is None:
        print(f"⚠ Metadata not found at {ptbxl_path}")
        return None
    
    scp  = load_scp_statements(ptbxl_path)

    # Limit records if testing
    if max_records:
        meta = meta.head(max_records)
        print(f"  Processing {max_records} records (demo mode)")
    else:
        print(f"  Processing all {len(meta):,} records (full dataset)")

    # Choose filename column based on sampling rate
    filename_col = "filename_lr" if sampling_rate == 100 else "filename_hr"

    # ── Main extraction loop ──────────────────────────────────────────────
    all_rows = []
    errors   = 0

    for ecg_id, row in tqdm(meta.iterrows(), total=len(meta), desc="Extracting ECG features"):
        entry = {
            "ecg_id":    ecg_id,
            "patient_id": row["patient_id"],
            "age":        row.get("age", np.nan),
            "sex":        row.get("sex", np.nan),   # 0=male, 1=female
            "weight":     row.get("weight", np.nan),
            "height":     row.get("height", np.nan),
            "report_text": row.get("report", ""),
        }

        # Load and filter ECG waveform
        try:
            signal   = load_ecg_waveform(ptbxl_path, row[filename_col], sampling_rate)
            filtered = bandpass_filter(signal, sampling_rate)

            # Extract ECG features from Lead II
            features = extract_ecg_features(filtered, sampling_rate, LEAD_INDEX)
            entry.update(features)

        except Exception as e:
            errors += 1
            entry["error"] = str(e)[:80]

        # Extract diagnostic labels
        labels = extract_labels(row["scp_codes"], scp)
        entry.update(labels)

        all_rows.append(entry)

    # ── Build DataFrame ───────────────────────────────────────────────────
    df = pd.DataFrame(all_rows)
    df = df.set_index("ecg_id")

    # ── Save to CSV ───────────────────────────────────────────────────────
    os.makedirs(os.path.dirname(output_csv) or ".", exist_ok=True)
    df.to_csv(output_csv)

    # ── Summary ───────────────────────────────────────────────────────────
    clean = df[df["error"].isna()]
    print(f"\n{'='*70}")
    print(f"EXTRACTION COMPLETE")
    print(f"{'='*70}")
    print(f"Total records   : {len(df):,}")
    print(f"Clean records   : {len(clean):,}  ({len(clean)/len(df)*100:.1f}%)")
    print(f"Extraction errors: {errors}")
    print(f"Output saved to : {output_csv}\n")

    # ── Clinical flags summary ────────────────────────────────────────────
    print("Clinical Threshold Flags (from clean records):")
    if "qtc_ms" in clean.columns:
        qtc_prolonged = (clean["qtc_ms"] > 450).sum()
        qtc_danger    = (clean["qtc_ms"] > 500).sum()
        print(f"QTc > 450ms     : {qtc_prolonged:,} patients  (prolonged)")
        print(f"QTc > 500ms     : {qtc_danger:,} patients  (⚠ arrhythmia risk)")
    if "st_elevation_mv" in clean.columns:
        st_elev  = (clean["st_elevation_mv"]  > 0.1).sum()
        st_depr  = (clean["st_depression_mv"] > 0.05).sum()
        print(f"ST elevation >0.1mV : {st_elev:,}  (potential STEMI)")
        print(f"ST depression >0.05mV: {st_depr:,}  (potential ischemia)")
    if "qrs_duration_ms" in clean.columns:
        wide_qrs = (clean["qrs_duration_ms"] > 120).sum()
        print(f"Wide QRS >120ms : {wide_qrs:,} patients  (bundle branch block)")

    print(f"\nLabel distribution:")
    for col in ["label_normal","label_mi","label_st_change","label_afib","label_bundle_branch","label_hypertrophy"]:
        if col in df.columns:
            count = df[col].sum()
            print(f"  {col:<28}: {int(count):>5,}  ({count/len(df)*100:.1f}%)")

    return df


# ─────────────────────────────────────────────────────────────────────────────
# STEP 8 — PREPARE FEATURES FOR MODEL TRAINING
# ─────────────────────────────────────────────────────────────────────────────

def prepare_for_training(df: pd.DataFrame) -> tuple:
    """
    Cleans the extracted DataFrame and returns X, y ready for scikit-learn.

    X — Feature matrix (ECG features + demographics)
    y — Binary label: 1 = any cardiac abnormality, 0 = normal

    This is the DataFrame you feed directly into:
        RandomForestClassifier, XGBClassifier, or your Cardio Sentinel risk engine.
    """
    # Feature columns (numeric ECG features + age/sex/BMI)
    feature_cols = [
        "age", "sex", "weight", "height",
        "hr_bpm", "rr_mean_ms", "rr_std_ms",
        "pr_interval_ms", "qrs_duration_ms",
        "qt_interval_ms", "qtc_ms",
        "st_elevation_mv", "st_depression_mv",
        "t_amplitude_mv", "p_amplitude_mv",
        "ecg_quality"
    ]

    # Keep only rows with no errors and enough features
    clean = df[df["error"].isna()].copy()

    # Build BMI if height/weight available
    clean["bmi"] = clean["weight"] / ((clean["height"] / 100) ** 2)
    feature_cols.append("bmi")

    # QTc risk flag (binary feature — very predictive)
    clean["qtc_prolonged"] = (clean["qtc_ms"] > 450).astype(int)
    clean["qtc_danger"]    = (clean["qtc_ms"] > 500).astype(int)
    clean["st_ischemia"]   = (clean["st_depression_mv"] > 0.05).astype(int)
    clean["wide_qrs"]      = (clean["qrs_duration_ms"] > 120).astype(int)
    feature_cols += ["qtc_prolonged", "qtc_danger", "st_ischemia", "wide_qrs"]

    X = clean[feature_cols]
    y = clean["label_any_cardiac"]

    # Drop rows where >30% of features are missing
    X = X.dropna(thresh=int(len(feature_cols) * 0.7))
    y = y.loc[X.index]

    # Fill remaining NaN with column median
    X = X.fillna(X.median())

    print(f"\nTraining-ready dataset:")
    print(f"  Samples  : {len(X):,}")
    print(f"  Features : {len(feature_cols)}")
    print(f"  Positive (cardiac) : {y.sum():,} ({y.mean()*100:.1f}%)")
    print(f"  Negative (normal)  : {(y==0).sum():,} ({(y==0).mean()*100:.1f}%)")

    return X, y


# ─────────────────────────────────────────────────────────────────────────────
# STEP 9 — QUICK TRAIN: RANDOM FOREST BASELINE
# ─────────────────────────────────────────────────────────────────────────────

def train_baseline_model(X: pd.DataFrame, y: pd.Series, output_path: str = OUTPUT_MODEL):
    """
    Trains a Random Forest baseline model and prints performance metrics.
    This gives you a working model for your Cardio Sentinel demo in minutes.
    """
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.model_selection import train_test_split, cross_val_score
    from sklearn.metrics import classification_report, roc_auc_score

    print("\n" + "="*70)
    print("Training Random Forest ECG baseline model...")
    print("="*70)
    
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    model = RandomForestClassifier(
        n_estimators=200,
        max_depth=10,
        class_weight="balanced",   # Handles class imbalance
        random_state=42,
        n_jobs=-1
    )
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    y_prob = model.predict_proba(X_test)[:, 1]

    print(f"\nModel Performance on Test Set:")
    print(classification_report(y_test, y_pred,
                                target_names=["Normal", "Cardiac"]))
    print(f"ROC-AUC : {roc_auc_score(y_test, y_prob):.3f}")

    # Cross-validation for robustness
    cv_scores = cross_val_score(model, X, y, cv=5, scoring="roc_auc")
    print(f"5-Fold CV AUC: {cv_scores.mean():.3f} ± {cv_scores.std():.3f}")

    # Feature importance — shows which ECG features matter most
    importances = pd.Series(model.feature_importances_, index=X.columns)
    print("\nTop 10 most predictive features:")
    print(importances.sort_values(ascending=False).head(10).round(4).to_string())

    # Save model for use in Cardio Sentinel app
    os.makedirs(os.path.dirname(output_path) or ".", exist_ok=True)
    joblib.dump(model, output_path)
    print(f"\n✓ Model saved: {output_path}")
    print(f"  Load it with: model = joblib.load('{output_path}')")

    return model


# ─────────────────────────────────────────────────────────────────────────────
# ENTRY POINT
# ─────────────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    # ── PHASE A: Extract features from PTB-XL ─────────────────────────────
    df = build_feature_dataset(
        ptbxl_path    = PTBXL_PATH,
        sampling_rate = SAMPLING_RATE,
        max_records   = MAX_RECORDS,         # Change to None for full dataset
        output_csv    = OUTPUT_CSV
    )

    if df is None or len(df) == 0:
        print("\n⚠ No data extracted. Dataset unavailable.")
        exit(1)

    # ── PHASE B: Prepare for model training ───────────────────────────────
    X, y = prepare_for_training(df)

    # ── PHASE C: Train baseline model (if sufficient data) ────────────────
    if len(X) > 100:
        model = train_baseline_model(X, y, OUTPUT_MODEL)
        print("\n" + "="*70)
        print("CARDIO SENTINEL ECG PIPELINE COMPLETE")
        print("="*70)
        print("Next: Integrate into ml-models/mlModelService.py")
    else:
        print("\n⚠ Insufficient data to train model (need >100 samples)")
