import numpy as np

def detect_trends(records):
    """
    Detect worsening or improving cardio patterns
    """
    heart_rates = []
    systolic_bp = []

    for r in records:
        vitals = r.get("vitals", {}) if isinstance(r, dict) else getattr(r, "vitals", {})
        heart_rate = (
            vitals.get("heartRate")
            if isinstance(vitals, dict)
            else getattr(vitals, "heartRate", None)
        )
        systolic = (
            vitals.get("systolic")
            if isinstance(vitals, dict)
            else getattr(vitals, "systolic", None)
        )
        if heart_rate is not None:
            heart_rates.append(float(heart_rate))
        if systolic is not None:
            systolic_bp.append(float(systolic))

    trends = []

    if len(heart_rates) >= 3:
        slope = np.polyfit(range(len(heart_rates)), heart_rates, 1)[0]
        if slope > 1:
            trends.append("Increasing heart rate trend detected")

    if len(systolic_bp) >= 3:
        slope = np.polyfit(range(len(systolic_bp)), systolic_bp, 1)[0]
        if slope > 1:
            trends.append("Worsening blood pressure trend")

    return trends
