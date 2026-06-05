#!/usr/bin/env python3
"""
Build a training dataset from live watch telemetry + extracted report data.

Input source priority:
1) MongoDB (backend collections: healthrecords, wearabledatas)
2) Existing CSV fallback (heart.csv)

Output:
- data/live_watch_report_dataset.csv
"""

from __future__ import annotations

import argparse
import importlib
import os
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
import pandas as pd


DEFAULT_OUTPUT = Path(__file__).resolve().parent.parent / "data" / "live_watch_report_dataset.csv"
BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"


def _safe_get(payload: Dict[str, Any], path: List[str], default: Any = None) -> Any:
    value: Any = payload
    for key in path:
        if not isinstance(value, dict):
            return default
        value = value.get(key)
    return default if value is None else value


def _report_flags_from_text(text: str) -> Dict[str, float]:
    text = (text or "").lower()
    return {
        "report_has_st_abnormality": float("st depression" in text or "st elevation" in text),
        "report_has_arrhythmia": float("arrhythmia" in text or "atrial fibrillation" in text),
        "report_has_qtc_issue": float("qtc" in text or "qt prolong" in text),
        "report_has_ischemia": float("ischemia" in text or "ischemic" in text),
        "report_has_low_ef": float("ejection fraction" in text and ("35" in text or "40" in text)),
    }


def load_from_mongodb(uri: str, db_name: str) -> pd.DataFrame:
    mongo_module = importlib.import_module("pymongo")
    MongoClient = mongo_module.MongoClient

    client = MongoClient(uri, serverSelectionTimeoutMS=6000)
    db = client[db_name]

    health_records = list(
        db.healthrecords.find(
            {},
            {
                "patient": 1,
                "recordDate": 1,
                "vitals": 1,
                "labResults": 1,
                "wearable": 1,
                "lifestyle": 1,
                "reportExtract": 1,
                "aiAnalysis": 1,
                "riskScore": 1,
            },
        )
    )

    wearable_docs = list(
        db.wearabledatas.find(
            {},
            {
                "patient": 1,
                "timestamp": 1,
                "data": 1,
            },
        )
    )

    if not health_records:
        return pd.DataFrame()

    rows: List[Dict[str, Any]] = []
    for rec in health_records:
        vitals = rec.get("vitals", {})
        labs = rec.get("labResults", {})
        lifestyle = rec.get("lifestyle", {})
        wearable = rec.get("wearable", {})
        report_extract = rec.get("reportExtract", {})
        ai = rec.get("aiAnalysis", {})

        report_text = " ".join(
            [
                str(report_extract.get("summaryText", "")),
                str(report_extract.get("rawText", "")),
                str(report_extract.get("fields", "")),
            ]
        ).strip()

        hybrid_probability = _safe_get(ai, ["hybridPrediction", "probability"], 0)
        risk_level = str(ai.get("riskLevel", "")).upper()
        risk_score = ai.get("riskScore", rec.get("riskScore", 0))

        target = int(
            risk_level in {"HIGH", "CRITICAL"}
            or float(hybrid_probability or 0) >= 0.5
            or float(risk_score or 0) >= 60
        )

        base = {
            "patient_id": str(rec.get("patient", "")),
            "record_date": rec.get("recordDate"),
            "age": float(lifestyle.get("age", 50) or 50),
            "systolic_bp": float(_safe_get(vitals, ["bloodPressure", "systolic"], 120) or vitals.get("systolic", 120) or 120),
            "diastolic_bp": float(_safe_get(vitals, ["bloodPressure", "diastolic"], 80) or vitals.get("diastolic", 80) or 80),
            "bmi": float(vitals.get("bmi", 25) or 25),
            "cholesterol": float(_safe_get(labs, ["cholesterol", "total"], 200) or 200),
            "ldl": float(_safe_get(labs, ["cholesterol", "ldl"], 130) or 130),
            "hdl": float(_safe_get(labs, ["cholesterol", "hdl"], 40) or 40),
            "blood_sugar": float(labs.get("bloodSugar", 100) or 100),
            "hba1c": float(labs.get("hba1c", 5.5) or 5.5),
            "heart_rate": float(vitals.get("heartRate", 72) or 72),
            "oxygen_saturation": float(vitals.get("oxygenSaturation", 98) or 98),
            "temperature": float(vitals.get("temperature", wearable.get("ambientTemp", 37)) or 37),
            "steps": float(wearable.get("steps", 6000) or 6000),
            "sleep_hours": float(wearable.get("sleepHours", 7) or 7),
            "stress_score": float(wearable.get("stressScore", 5) or 5),
            "aqi": float(wearable.get("aqi", 50) or 50),
            "smoking": float(str(lifestyle.get("smokingStatus", "never")).lower() == "current"),
            "family_history": float(bool(lifestyle.get("familyHistory", False))),
            "target": target,
        }
        base.update(_report_flags_from_text(report_text))
        rows.append(base)

    frame = pd.DataFrame(rows)
    if frame.empty:
        return frame

    # Merge nearest wearable stream point at or before record date.
    if wearable_docs:
        wr_rows: List[Dict[str, Any]] = []
        for w in wearable_docs:
            data = w.get("data", {})
            wr_rows.append(
                {
                    "patient_id": str(w.get("patient", "")),
                    "timestamp": w.get("timestamp"),
                    "w_heart_rate": float(data.get("heartRate", np.nan)),
                    "w_spo2": float(data.get("oxygenLevel", np.nan)),
                    "w_steps": float(data.get("steps", np.nan)),
                    "w_sleep": float(data.get("sleepDuration", np.nan)),
                    "w_stress": float(data.get("stressScore", np.nan)),
                    "w_temp": float(data.get("skinTemp", np.nan)),
                }
            )

        wr_df = pd.DataFrame(wr_rows)
        if not wr_df.empty:
            frame["record_date"] = pd.to_datetime(frame["record_date"], errors="coerce")
            wr_df["timestamp"] = pd.to_datetime(wr_df["timestamp"], errors="coerce")
            frame = frame.sort_values(["patient_id", "record_date"])
            wr_df = wr_df.sort_values(["patient_id", "timestamp"])

            frame = pd.merge_asof(
                frame,
                wr_df,
                left_on="record_date",
                right_on="timestamp",
                by="patient_id",
                direction="backward",
                tolerance=pd.Timedelta(days=14),
            )

            frame["heart_rate"] = frame["w_heart_rate"].fillna(frame["heart_rate"])
            frame["oxygen_saturation"] = frame["w_spo2"].fillna(frame["oxygen_saturation"])
            frame["steps"] = frame["w_steps"].fillna(frame["steps"])
            frame["sleep_hours"] = frame["w_sleep"].fillna(frame["sleep_hours"])
            frame["stress_score"] = frame["w_stress"].fillna(frame["stress_score"])
            frame["temperature"] = frame["w_temp"].fillna(frame["temperature"])

            frame = frame.drop(columns=["timestamp", "w_heart_rate", "w_spo2", "w_steps", "w_sleep", "w_stress", "w_temp"], errors="ignore")

    return frame


def load_from_heart_csv(heart_csv: Path) -> pd.DataFrame:
    if not heart_csv.exists():
        return pd.DataFrame()

    df = pd.read_csv(heart_csv)
    if "target" not in df.columns:
        return pd.DataFrame()

    mapped = pd.DataFrame(
        {
            "patient_id": "csv_fallback",
            "record_date": pd.Timestamp.now(),
            "age": pd.to_numeric(df.get("age"), errors="coerce").fillna(50),
            "systolic_bp": pd.to_numeric(df.get("trestbps"), errors="coerce").fillna(120),
            "diastolic_bp": 80.0,
            "bmi": 25.0,
            "cholesterol": pd.to_numeric(df.get("chol"), errors="coerce").fillna(200),
            "ldl": 130.0,
            "hdl": 40.0,
            "blood_sugar": 95.0 + pd.to_numeric(df.get("fbs"), errors="coerce").fillna(0) * 25.0,
            "hba1c": 5.5,
            "heart_rate": pd.to_numeric(df.get("thalach"), errors="coerce").fillna(72),
            "oxygen_saturation": 97.0,
            "temperature": 36.9,
            "steps": 6500.0,
            "sleep_hours": 7.0,
            "stress_score": 4.0,
            "aqi": 45.0,
            "smoking": pd.to_numeric(df.get("exang"), errors="coerce").fillna(0).clip(0, 1),
            "family_history": pd.to_numeric(df.get("ca"), errors="coerce").fillna(0).clip(0, 1),
            "report_has_st_abnormality": pd.to_numeric(df.get("oldpeak"), errors="coerce").fillna(0).gt(1.2).astype(float),
            "report_has_arrhythmia": 0.0,
            "report_has_qtc_issue": 0.0,
            "report_has_ischemia": pd.to_numeric(df.get("cp"), errors="coerce").fillna(0).gt(1).astype(float),
            "report_has_low_ef": 0.0,
            "target": pd.to_numeric(df.get("target"), errors="coerce").fillna(0).astype(int),
        }
    )

    return mapped


def build_dataset(output: Path, mongo_uri: str, mongo_db: str, heart_csv: Path) -> pd.DataFrame:
    live_df = pd.DataFrame()

    try:
        live_df = load_from_mongodb(mongo_uri, mongo_db)
        if not live_df.empty:
            print(f"Loaded {len(live_df):,} live records from MongoDB.")
    except Exception as exc:
        print(f"MongoDB load skipped: {exc}")

    fallback_df = load_from_heart_csv(heart_csv)
    if not fallback_df.empty:
        print(f"Loaded {len(fallback_df):,} fallback rows from {heart_csv}.")

    if live_df.empty and fallback_df.empty:
        raise RuntimeError("No training data found from MongoDB or heart.csv")

    combined = pd.concat([live_df, fallback_df], ignore_index=True)
    combined = combined.dropna(subset=["target"])
    combined["target"] = pd.to_numeric(combined["target"], errors="coerce").fillna(0).astype(int)

    numeric_cols = [
        c
        for c in combined.columns
        if c not in {"patient_id", "record_date"}
    ]
    for col in numeric_cols:
        combined[col] = pd.to_numeric(combined[col], errors="coerce")

    combined = combined.fillna(combined.median(numeric_only=True))

    output.parent.mkdir(parents=True, exist_ok=True)
    combined.to_csv(output, index=False)

    print(f"Saved dataset to {output} ({len(combined):,} rows, {combined.shape[1]} columns).")
    print(f"Positive class ratio: {combined['target'].mean() * 100:.2f}%")

    return combined


def main() -> None:
    parser = argparse.ArgumentParser(description="Build live watch + report training dataset")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--mongo-uri", type=str, default=os.getenv("MONGODB_URI", "mongodb://localhost:27017"))
    parser.add_argument("--mongo-db", type=str, default=os.getenv("MONGODB_DB", "cardio-sentinel"))
    parser.add_argument("--heart-csv", type=Path, default=Path(__file__).resolve().parent.parent / "heart.csv")
    args = parser.parse_args()

    build_dataset(args.output, args.mongo_uri, args.mongo_db, args.heart_csv)


if __name__ == "__main__":
    main()
