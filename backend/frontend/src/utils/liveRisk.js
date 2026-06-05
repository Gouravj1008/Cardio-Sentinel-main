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

export function normalizeFutureDiseaseRisk(raw) {
  if (!raw) return null;

  const probabilityPercent =
    typeof raw.probabilityPercent === "number"
      ? Math.round(raw.probabilityPercent)
      : typeof raw.overallProbability === "number"
        ? Math.round(raw.overallProbability)
        : typeof raw.probability === "number"
          ? Math.round((raw.probability <= 1 ? raw.probability * 100 : raw.probability))
          : null;

  const riskLevel = String(raw.riskLevel || raw.overallRiskLevel || "UNKNOWN").toUpperCase();
  const freshness = normalizeFreshnessMeta(raw.realTimeStatus || raw.freshness);

  return {
    diseaseName: raw.diseaseName || "Future Heart Disease Risk",
    probabilityPercent,
    riskLevel,
    confidence: typeof raw.confidence === "number" ? Math.round(raw.confidence) : null,
    source: raw.source || "futureDiseasePredictionService",
    predictionType: raw.predictionType || "future_heart_disease_real_time_only",
    recommendations: Array.isArray(raw.recommendations) ? raw.recommendations : [],
    realTimeStatus: freshness,
    isReady:
      probabilityPercent != null &&
      freshness.isLive &&
      freshness.hasReportExtraction,
  };
}

export function getRiskTone(level) {
  const normalized = String(level || "").toUpperCase();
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
