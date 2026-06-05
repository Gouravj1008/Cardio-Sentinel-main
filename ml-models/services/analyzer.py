from models.risk_model import calculate_cardio_risk, predict_future_heart_disease
from models.trend_model import detect_trends


def _build_advice_and_prescription(vitals, future_risk):
    probability = float(future_risk.get("probability", 0))
    advice = []
    prescription = []

    hr = vitals.get("heartRate")
    sys = vitals.get("systolic")
    dia = vitals.get("diastolic")
    spo2 = vitals.get("oxygenSaturation")
    bmi = vitals.get("bmi")
    sugar = vitals.get("bloodSugar")

    # Lifestyle advice
    if sys and dia and (sys >= 140 or dia >= 90):
        advice.append("Reduce sodium intake and monitor blood pressure twice daily.")
    if bmi and bmi >= 30:
        advice.append("Target 5-10% weight reduction with supervised diet and exercise plan.")
    if sugar and sugar >= 126:
        advice.append("Track fasting glucose closely and follow a low-glycemic nutrition plan.")
    if hr and hr > 100:
        advice.append("Reduce caffeine and stress triggers, and repeat resting heart-rate checks.")
    if spo2 and spo2 < 94:
        advice.append("Repeat oxygen readings and seek urgent clinical assessment if low values persist.")

    # Medication class suggestions (not direct prescription)
    if sys and dia and (sys >= 140 or dia >= 90):
        prescription.append("Discuss antihypertensive options (ACE inhibitor/ARB, CCB, thiazide) with your doctor.")
    if sugar and sugar >= 126:
        prescription.append("Discuss diabetes medicines with cardioprotective benefit (e.g., SGLT2 inhibitor/GLP-1 RA) with your doctor.")
    if probability >= 0.7:
        prescription.append("Discuss statin eligibility and cardiovascular preventive therapy with your cardiologist.")

    if not advice:
        advice.append("Maintain regular activity, sleep hygiene, and weekly vitals tracking.")
    if not prescription:
        prescription.append("No direct medication change suggested by model. Follow clinician review before treatment decisions.")

    return {
        "advice": advice,
        "prescriptionSuggestions": prescription,
        "medicalDisclaimer": "AI-generated guidance only. Final diagnosis and prescriptions must come from a licensed clinician.",
    }

def analyze_record(record):
    vitals = record.get("vitals", {})

    risk_output = calculate_cardio_risk(vitals)
    future_risk = predict_future_heart_disease(vitals)
    guidance = _build_advice_and_prescription(vitals, future_risk)

    return {
        "riskScore": risk_output["riskScore"],
        "riskFactors": risk_output["riskFactors"],
        "futureDiseaseRisk": {
            "probability": future_risk["probability"],
            "prediction": future_risk["prediction"],
            "source": future_risk["source"],
        },
        "advice": guidance["advice"],
        "prescriptionSuggestions": guidance["prescriptionSuggestions"],
        "medicalDisclaimer": guidance["medicalDisclaimer"],
        "recommendations": [
            "Consult cardiologist",
            "Daily BP monitoring",
            "Lifestyle modification"
        ],
        "confidence": 0.82
    }

def analyze_longitudinal(records):
    trends = detect_trends(records)

    return {
        "trendDetected": trends,
        "summary": "Progressive cardiovascular risk" if trends else "Stable condition"
    }
