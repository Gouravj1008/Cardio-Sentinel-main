const axios = require('axios');
const https = require('https');
const mlService = require('./mlService');

const ML_API_URL = process.env.PYTHON_ML_API_URL || 'http://127.0.0.1:8000';

// Create axios instance with HTTPS agent that doesn't reject unauthorized certificates (for development)
const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

const axiosInstance = axios.create({
  httpsAgent: httpsAgent,
  timeout: 8000
});

const normalizeSmoking = (value) => {
  if (value === undefined || value === null || value === '') return null;
  if (value === true || value === 1) return 'current';
  const text = String(value || '').toLowerCase();
  if (['current', 'smoker', 'yes', '1'].includes(text)) return 'current';
  if (['former', 'past'].includes(text)) return 'former';
  return 'never';
};

const normalizeActivityLevel = (value) => {
  if (value == null || value === '') return null;
  if (typeof value === 'number') {
    if (value <= 0) return 'sedentary';
    if (value === 1) return 'light';
    if (value === 2) return 'moderate';
    return 'very';
  }

  const text = String(value).toLowerCase();
  if (['sedentary', 'low'].includes(text)) return 'sedentary';
  if (['light', 'mild'].includes(text)) return 'light';
  if (['moderate', 'medium'].includes(text)) return 'moderate';
  if (['very', 'active', 'high'].includes(text)) return 'very';
  return null;
};

const summarizeRiskScore = (score) => {
  if (score >= 80) return 'very high';
  if (score >= 60) return 'high';
  if (score >= 35) return 'moderate';
  return 'low';
};

function mergePatientContext({ latestRecord, latestWearable, extractedFields = {}, reportType, requestBody = {} }) {
  const recordVitals = latestRecord?.vitals || {};
  const recordLabs = latestRecord?.labResults || {};
  const recordLifestyle = latestRecord?.lifestyle || {};
  const wearableData = latestWearable?.data || {};

  const systolic = wearableData.bloodPressure?.systolic ?? recordVitals.bloodPressure?.systolic ?? requestBody?.vitals?.systolic;
  const diastolic = wearableData.bloodPressure?.diastolic ?? recordVitals.bloodPressure?.diastolic ?? requestBody?.vitals?.diastolic;

  const vitals = {
    bloodPressure: {
      systolic,
      diastolic
    },
    heartRate: wearableData.heartRate ?? recordVitals.heartRate ?? requestBody?.vitals?.heartRate,
    oxygenSaturation: wearableData.oxygenLevel ?? recordVitals.oxygenSaturation ?? requestBody?.vitals?.oxygenSaturation,
    temperature: wearableData.skinTemp ?? recordVitals.temperature ?? requestBody?.vitals?.temperature,
    bmi: recordVitals.bmi ?? requestBody?.vitals?.bmi
  };

  const labResults = {
    bloodSugar:
      extractedFields.bloodSugar ??
      wearableData.bloodSugar ??
      recordLabs.bloodSugar ??
      requestBody?.labs?.bloodSugar,
    hba1c: extractedFields.hba1c ?? recordLabs.hba1c ?? requestBody?.labs?.hba1c,
    cholesterol: {
      total:
        extractedFields.cholesterol?.total ??
        recordLabs.cholesterol?.total ??
        requestBody?.labs?.cholesterol?.total ??
        requestBody?.labs?.cholesterol,
      ldl:
        extractedFields.cholesterol?.ldl ??
        recordLabs.cholesterol?.ldl ??
        requestBody?.labs?.ldl,
      hdl:
        extractedFields.cholesterol?.hdl ??
        recordLabs.cholesterol?.hdl ??
        requestBody?.labs?.hdl,
      triglycerides:
        extractedFields.cholesterol?.triglycerides ??
        recordLabs.cholesterol?.triglycerides ??
        requestBody?.labs?.triglycerides
    },
    troponin: extractedFields.troponin,
    bnp: extractedFields.bnp,
    crp: extractedFields.crp,
    creatinine: extractedFields.creatinine
  };

  const lifestyle = {
    smokingStatus: normalizeSmoking(requestBody?.lifestyle?.smoking ?? recordLifestyle.smokingStatus),
    diabetesStatus:
      requestBody?.lifestyle?.diabetesStatus ??
      recordLifestyle.diabetesStatus ??
      (
        labResults.hba1c != null || labResults.bloodSugar != null
          ? ((labResults.hba1c >= 6.5 || labResults.bloodSugar >= 126) ? 'yes' : (labResults.hba1c >= 5.7 || labResults.bloodSugar >= 100) ? 'pre' : 'no')
          : null
      ),
    familyHistory:
      requestBody?.lifestyle?.familyHistory ??
      recordLifestyle.familyHistory ??
      null,
    activityLevel: normalizeActivityLevel(requestBody?.lifestyle?.activityLevel ?? recordLifestyle.activityLevel),
    age: requestBody?.lifestyle?.age ?? requestBody?.vitals?.age ?? latestRecord?.aiAnalysis?.age ?? null
  };

  const wearable = {
    steps: wearableData.steps ?? latestRecord?.wearable?.steps,
    sleepHours: wearableData.sleepDuration ?? latestRecord?.wearable?.sleepHours,
    stressScore: wearableData.stressScore ?? latestRecord?.wearable?.stressScore,
    ambientTemp: latestRecord?.wearable?.ambientTemp,
    aqi: latestRecord?.wearable?.aqi,
    humidity: latestRecord?.wearable?.humidity
  };

  const reportSignals = [];

  if (reportType === 'ecg') {
    if (extractedFields.stSegmentChanges) reportSignals.push(`ECG indicates ${extractedFields.stSegmentChanges}`);
    if (extractedFields.qtcIntervalMs && extractedFields.qtcIntervalMs > 470) reportSignals.push('QTc appears prolonged');
    if (extractedFields.heartRhythm) reportSignals.push(`Rhythm noted as ${extractedFields.heartRhythm}`);
  }

  if (reportType === 'blood') {
    if (labResults.cholesterol?.ldl >= 160) reportSignals.push('LDL is high');
    if (labResults.bloodSugar >= 126 || labResults.hba1c >= 6.5) reportSignals.push('Diabetic-range glycemic marker detected');
    if (labResults.troponin != null) reportSignals.push('Troponin value extracted and should be clinically reviewed');
  }

  if (reportType === 'echo') {
    if (extractedFields.efPercent != null) reportSignals.push(`Ejection fraction reported at ${extractedFields.efPercent}%`);
    if (extractedFields.wallMotion) reportSignals.push(`Wall motion finding: ${extractedFields.wallMotion}`);
    if (Array.isArray(extractedFields.valveFindings) && extractedFields.valveFindings.length) {
      reportSignals.push(`Valve findings: ${extractedFields.valveFindings.join(', ')}`);
    }
  }

  return {
    vitals,
    labResults,
    lifestyle,
    wearable,
    reportSignals
  };
}

async function getHybridPrediction(snapshot) {
  const ruleAnalysis = mlService.analyzeHealthRecord(snapshot);

  let futurePrediction = null;
  try {
    const response = await axiosInstance.post(
      `${ML_API_URL}/predict/live`,
      {
        vitals: {
          heartRate: snapshot.vitals.heartRate,
          systolic: snapshot.vitals.bloodPressure?.systolic,
          diastolic: snapshot.vitals.bloodPressure?.diastolic,
          oxygenSaturation: snapshot.vitals.oxygenSaturation,
          bmi: snapshot.vitals.bmi
        },
        labs: {
          bloodSugar: snapshot.labResults.bloodSugar,
          cholesterol: snapshot.labResults.cholesterol?.total ?? snapshot.labResults.cholesterol?.ldl
        },
        lifestyle: {
          age: snapshot.lifestyle.age,
          smoking: snapshot.lifestyle.smokingStatus === 'current' ? 1 : 0,
          familyHistory: snapshot.lifestyle.familyHistory ? 1 : 0,
          activityLevel:
            snapshot.lifestyle.activityLevel === 'sedentary' ? 0 :
            snapshot.lifestyle.activityLevel === 'light' ? 1 :
            snapshot.lifestyle.activityLevel === 'moderate' ? 2 : 3
        },
        wearable: {
          steps: snapshot.wearable.steps,
          sleepHours: snapshot.wearable.sleepHours,
          stressScore: snapshot.wearable.stressScore
        }
      },
      { timeout: 3000 }
    );

    futurePrediction = response.data;
  } catch (error) {
    const status = error?.response?.status;
    const apiDetail = error?.response?.data?.detail;

    futurePrediction = {
      probability: Number((ruleAnalysis.riskScore / 100).toFixed(4)),
      prediction: ruleAnalysis.riskScore >= 50 ? 'high' : 'low',
      risk_level: summarizeRiskScore(ruleAnalysis.riskScore),
      source: status === 422 ? 'rule_based_real_data_only' : 'rule_based_service_fallback',
      note:
        status === 422
          ? 'Trained model prediction skipped because complete real-data fields required by the model were not available.'
          : 'Python future-risk service unavailable; used rule engine on real available data.',
      missing_fields: apiDetail?.missing_fields || []
    };
  }

  const probability = typeof futurePrediction.probability === 'number'
    ? futurePrediction.probability
    : Number((ruleAnalysis.riskScore / 100).toFixed(4));

  const hybrid = {
    probability: Number(probability.toFixed(4)),
    prediction:
      futurePrediction.prediction === 1 ||
      futurePrediction.prediction === 'high' ||
      futurePrediction.prediction === 'high_risk'
        ? 'high'
        : probability >= 0.5
          ? 'high'
          : 'low',
    riskLevel: futurePrediction.risk_level || summarizeRiskScore(ruleAnalysis.riskScore),
    source: futurePrediction.source || 'hybrid',
    modelAccuracy: futurePrediction.model_accuracy || null,
    missingFields: futurePrediction.missing_fields || []
  };

  return {
    ruleAnalysis,
    futurePrediction: hybrid
  };
}

function buildSummaryText({ snapshot, extractedFields = {}, reportType, hybridPrediction, ruleAnalysis }) {
  const lines = [];
  lines.push(`Clinical summary for ${String(reportType || 'report').toUpperCase()} upload:`);

  const snapshotBits = [];
  if (snapshot.vitals.heartRate != null) snapshotBits.push(`heart rate ${snapshot.vitals.heartRate} bpm`);
  if (snapshot.vitals.bloodPressure?.systolic != null && snapshot.vitals.bloodPressure?.diastolic != null) {
    snapshotBits.push(`blood pressure ${snapshot.vitals.bloodPressure.systolic}/${snapshot.vitals.bloodPressure.diastolic} mmHg`);
  }
  if (snapshot.vitals.oxygenSaturation != null) snapshotBits.push(`SpO2 ${snapshot.vitals.oxygenSaturation}%`);
  if (snapshot.labResults.bloodSugar != null) snapshotBits.push(`blood sugar ${snapshot.labResults.bloodSugar} mg/dL`);
  if (snapshot.labResults.cholesterol?.ldl != null) snapshotBits.push(`LDL ${snapshot.labResults.cholesterol.ldl} mg/dL`);
  if (snapshot.labResults.cholesterol?.total != null) snapshotBits.push(`total cholesterol ${snapshot.labResults.cholesterol.total} mg/dL`);
  if (snapshot.wearable.steps != null) snapshotBits.push(`steps ${snapshot.wearable.steps}`);
  if (snapshot.wearable.sleepHours != null) snapshotBits.push(`sleep ${snapshot.wearable.sleepHours} h`);

  if (snapshotBits.length) {
    lines.push(`Merged patient snapshot: ${snapshotBits.join(', ')}.`);
  }

  const extractedBits = [];
  if (extractedFields.heartRhythm) extractedBits.push(`rhythm ${extractedFields.heartRhythm}`);
  if (extractedFields.stSegmentChanges) extractedBits.push(extractedFields.stSegmentChanges);
  if (extractedFields.efPercent != null) extractedBits.push(`EF ${extractedFields.efPercent}%`);
  if (extractedFields.hba1c != null) extractedBits.push(`HbA1c ${extractedFields.hba1c}%`);
  if (extractedFields.troponin != null) extractedBits.push(`troponin ${extractedFields.troponin}`);
  if (Array.isArray(extractedFields.valveFindings) && extractedFields.valveFindings.length) {
    extractedBits.push(`valve findings: ${extractedFields.valveFindings.join(', ')}`);
  }
  if (extractedBits.length) {
    lines.push(`Report extraction highlights: ${extractedBits.join(', ')}.`);
  }

  lines.push(
    `Future cardiovascular risk estimate: ${hybridPrediction.riskLevel} risk ` +
    `(${Math.round(hybridPrediction.probability * 100)}% probability, prediction ${hybridPrediction.prediction}).`
  );

  if (Array.isArray(hybridPrediction.missingFields) && hybridPrediction.missingFields.length) {
    lines.push(`Model-grade prediction could not use all trained features. Missing real fields: ${hybridPrediction.missingFields.join(', ')}.`);
  }

  if (Array.isArray(ruleAnalysis.riskFactors) && ruleAnalysis.riskFactors.length) {
    lines.push(`Main risk drivers: ${ruleAnalysis.riskFactors.slice(0, 5).join(', ')}.`);
  }

  if (Array.isArray(ruleAnalysis.recommendations) && ruleAnalysis.recommendations.length) {
    lines.push(`Suggested next actions: ${ruleAnalysis.recommendations.slice(0, 4).join(' ')}`);
  }

  lines.push('Doctor review remains essential before making diagnosis or treatment decisions.');

  return lines.join(' ');
}

module.exports = {
  mergePatientContext,
  getHybridPrediction,
  buildSummaryText
};
