export const LIVE_WATCH_MAX_AGE_MINUTES = 15;

export function normalizeFreshnessMeta(input, fallbackTimestamp = null) {
  const timestamp = input?.timestamp || fallbackTimestamp || null;
  const ageMinutesRaw =
    typeof input?.ageMinutes === "number"
      ? input.ageMinutes
      : timestamp
        ? (Date.now() - new Date(timestamp).getTime()) / 60000
        : null;
  const ageMinutes =
    typeof ageMinutesRaw === "number" && Number.isFinite(ageMinutesRaw)
      ? Number(ageMinutesRaw.toFixed(2))
      : null;
  const isLive =
    typeof input?.isLive === "boolean"
      ? input.isLive
      : typeof ageMinutes === "number"
        ? ageMinutes <= LIVE_WATCH_MAX_AGE_MINUTES
        : false;

  return {
    isLive,
    ageMinutes,
    maxAllowedAgeMinutes: input?.maxAllowedAgeMinutes || LIVE_WATCH_MAX_AGE_MINUTES,
    status: input?.status || (isLive ? "live" : timestamp ? "stale" : "missing"),
    hasReportExtraction: Boolean(input?.hasReportExtraction),
    requiredRealtimeFields: input?.requiredRealtimeFields || [],
    providedRealtimeFields: input?.providedRealtimeFields || [],
    reason: input?.reason || null,
  };
}

export function normalizeWearableSnapshot(raw = {}) {
  return {
    timestamp: raw.timestamp || null,
    deviceType: raw.deviceType || null,
    heartRate: raw.heartRate ?? raw.data?.heartRate ?? null,
    steps: raw.steps ?? raw.data?.steps ?? null,
    oxygenSaturation: raw.oxygenSaturation ?? raw.oxygenLevel ?? raw.data?.oxygenLevel ?? null,
    sleepDuration: raw.sleepDuration ?? raw.data?.sleepDuration ?? null,
    bloodPressure: raw.bloodPressure ?? raw.data?.bloodPressure ?? null,
    bloodSugar: raw.bloodSugar ?? raw.data?.bloodSugar ?? null,
    caloriesBurned: raw.caloriesBurned ?? raw.data?.caloriesBurned ?? null,
    stressScore: raw.stressScore ?? raw.data?.stressScore ?? null,
    skinTemp: raw.skinTemp ?? raw.temperature ?? raw.data?.skinTemp ?? null,
    aqi: raw.aqi ?? raw.data?.aqi ?? null,
    freshness: normalizeFreshnessMeta(raw.freshness, raw.timestamp),
  };
}

const GENERIC_HEART_DISEASE_NAMES = new Set([
  "heart disease risk",
  "future heart disease risk",
  "high-risk future heart disease",
  "heart disease reported",
]);

function getSpecificCardiacThreat(value) {
  const threatLabels = {
    "atrial fibrillation": "Atrial Fibrillation Risk",
    "heart failure": "Heart Failure Risk",
    "coronary heart disease": "Coronary Heart Disease Risk",
  };

  return (Array.isArray(value?.diseaseThreats) ? value.diseaseThreats : [])
    .filter((threat) => threatLabels[String(threat?.name || "").toLowerCase()])
    .sort((a, b) => Number(b?.probability || 0) - Number(a?.probability || 0))
    .map((threat) => ({
      name: threatLabels[String(threat.name).toLowerCase()],
      probability: Number(threat.probability || 0),
    }))
    .find((threat) => threat.probability >= 40)?.name;
}

export function normalizeFutureDiseaseRisk(raw) {
  if (!raw) return null;

  const value =
    raw.analysis ||
    raw.futureDiseaseRisk ||
    raw.hybridPrediction ||
    raw.latestHeartDiseasePrediction ||
    raw;

  const probabilityPercent =
    typeof value.probabilityPercent === "number"
      ? Math.round(value.probabilityPercent)
      : typeof value.overallProbability === "number"
        ? Math.round(value.overallProbability)
        : typeof value.probability === "number"
          ? Math.round(value.probability <= 1 ? value.probability * 100 : value.probability)
          : typeof value.riskScore === "number"
            ? Math.round(value.riskScore <= 1 ? value.riskScore * 100 : value.riskScore)
            : null;

  const derivedRiskLevel =
    probabilityPercent == null
      ? "UNAVAILABLE"
      : probabilityPercent >= 80
        ? "CRITICAL"
        : probabilityPercent >= 60
          ? "HIGH"
          : probabilityPercent >= 40
            ? "MODERATE"
            : "LOW";
  const riskLevel = String(
    value.riskLevel || value.overallRiskLevel || derivedRiskLevel
  ).toUpperCase();
  const freshness = normalizeFreshnessMeta(value.realTimeStatus || value.freshness);
  const prediction = value.prediction;
  const explicitDiseaseName = value.diseaseName || value.disease_name || null;
  const isSpecificDiseaseName =
    explicitDiseaseName &&
    !GENERIC_HEART_DISEASE_NAMES.has(String(explicitDiseaseName).trim().toLowerCase());
  const specificCardiacThreat = getSpecificCardiacThreat(value);
  const diseaseName =
    (isSpecificDiseaseName ? explicitDiseaseName : null) ||
    specificCardiacThreat ||
    (String(prediction) === "1"
      ? "Heart Disease Reported (Subtype Not Determined)"
      : String(prediction) === "0"
        ? "No Heart Disease Reported"
        : probabilityPercent != null
          ? "Cardiovascular Risk (Subtype Not Determined)"
          : "Prediction Unavailable");
  const confidenceValue =
    typeof value.confidence === "number"
      ? value.confidence
      : typeof value.confidenceScore === "number"
        ? value.confidenceScore
        : typeof raw.accuracyMetrics?.confidenceScore === "number"
          ? raw.accuracyMetrics.confidenceScore
          : probabilityPercent != null
            ? Math.abs(probabilityPercent - 50) * 2
            : null;

  return {
    diseaseName,
    probabilityPercent,
    riskLevel,
    confidence: confidenceValue == null ? null : Math.round(confidenceValue),
    source: value.source || raw.source || "heartDiseasePrediction",
    predictionType: value.predictionType || raw.predictionType || "heart_disease_prediction",
    recommendations: Array.isArray(value.recommendations) ? value.recommendations : [],
    realTimeStatus: freshness,
    isReady: probabilityPercent != null,
  };
}

export function getRiskTone(level) {
  const normalized = String(level || "").toUpperCase();
  if (normalized === "UNAVAILABLE" || normalized === "UNKNOWN" || !normalized) {
    return "text-slate-300 border-slate-500/40 bg-slate-500/10";
  }
  if (normalized === "CRITICAL" || normalized === "HIGH") {
    return "text-rose-300 border-rose-400/40 bg-rose-400/10";
  }
  if (normalized === "MODERATE") {
    return "text-amber-300 border-amber-400/40 bg-amber-400/10";
  }
  return "text-emerald-300 border-emerald-400/40 bg-emerald-400/10";
}

export function getFreshnessTone(freshness) {
  if (freshness?.isLive) return "text-emerald-300 border-emerald-400/40 bg-emerald-400/10";
  if (freshness?.status === "missing") return "text-slate-300 border-slate-500/40 bg-slate-500/10";
  return "text-amber-300 border-amber-400/40 bg-amber-400/10";
}
