/**
 * Future Disease Prediction Service
 * 
 * Comprehensive multi-source disease prediction using:
 * - Real-time wearable data (HR, O2, stress, sleep, steps, AQI, temperature)
 * - Clinical data (BP, BMI, cholesterol, blood sugar, labs)
 * - Lifestyle factors (age, smoking, family history, activity)
 * - Doctor prescriptions & medications
 * - Environmental data (AQI, temperature, humidity)
 * 
 * Strategy: Weight all sources equally, normalize values, apply ensemble prediction
 */

const Prescription = require('../models/Prescription');
const HealthRecord = require('../models/HealthRecord');
const WearableData = require('../models/WearableData');
const User = require('../models/User');
const { spawn } = require('child_process');
const path = require('path');

const LIVE_WATCH_MAX_AGE_MINUTES = 15;
const REQUIRED_REALTIME_FIELDS = [
  'heart_rate',
  'oxygen_saturation',
  'temperature',
  'aqi'
];

// ===== NORMALIZATION HELPERS =====
function normalizeValue(value, min, max) {
  if (value == null) return 0.5;
  const normalized = (value - min) / (max - min);
  return Math.max(0, Math.min(1, normalized)); // Clamp 0-1
}

function getRiskFromNormalized(normalized, criticalThreshold = 0.7) {
  if (normalized >= criticalThreshold) return 'CRITICAL';
  if (normalized >= 0.5) return 'HIGH';
  if (normalized >= 0.3) return 'MODERATE';
  return 'LOW';
}

function clip(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

function extractReportSignals(reportExtract = {}) {
  const raw = `${reportExtract?.summaryText || ''} ${reportExtract?.rawText || ''} ${JSON.stringify(reportExtract?.fields || {})}`.toLowerCase();
  return {
    hasStAbnormality: raw.includes('st depression') || raw.includes('st elevation') ? 1 : 0,
    hasArrhythmia: raw.includes('arrhythmia') || raw.includes('atrial fibrillation') ? 1 : 0,
    hasQtIssue: raw.includes('qtc') || raw.includes('qt prolong') ? 1 : 0,
    hasIschemia: raw.includes('ischemia') || raw.includes('ischemic') ? 1 : 0,
    hasLowEf: raw.includes('ejection fraction') && (raw.includes('35') || raw.includes('40')) ? 1 : 0
  };
}

function calculateWearableTrendFeatures(wearableSeries = []) {
  if (!Array.isArray(wearableSeries) || wearableSeries.length === 0) {
    return {
      hrMean: null,
      hrSlope: 0,
      spo2Mean: null,
      stressMean: null,
      sleepMean: null,
      stepsMean: null
    };
  }

  const rows = wearableSeries
    .map((w) => ({
      ts: new Date(w.timestamp).getTime(),
      hr: w?.data?.heartRate,
      spo2: w?.data?.oxygenLevel,
      stress: w?.data?.stressScore,
      sleep: w?.data?.sleepDuration,
      steps: w?.data?.steps
    }))
    .filter((r) => Number.isFinite(r.ts))
    .sort((a, b) => a.ts - b.ts);

  if (!rows.length) {
    return {
      hrMean: null,
      hrSlope: 0,
      spo2Mean: null,
      stressMean: null,
      sleepMean: null,
      stepsMean: null
    };
  }

  const mean = (arr) => {
    const valid = arr.filter((v) => Number.isFinite(v));
    if (!valid.length) return null;
    return valid.reduce((s, v) => s + v, 0) / valid.length;
  };

  const hrVals = rows.map((r) => r.hr);
  const spo2Vals = rows.map((r) => r.spo2);
  const stressVals = rows.map((r) => r.stress);
  const sleepVals = rows.map((r) => r.sleep);
  const stepsVals = rows.map((r) => r.steps);

  // Simple slope from oldest to newest heart-rate sample.
  let hrSlope = 0;
  const firstHr = rows.find((r) => Number.isFinite(r.hr));
  const lastHr = [...rows].reverse().find((r) => Number.isFinite(r.hr));
  if (firstHr && lastHr && lastHr.ts > firstHr.ts) {
    const days = (lastHr.ts - firstHr.ts) / (1000 * 60 * 60 * 24);
    hrSlope = days > 0 ? (lastHr.hr - firstHr.hr) / days : 0;
  }

  return {
    hrMean: mean(hrVals),
    hrSlope,
    spo2Mean: mean(spo2Vals),
    stressMean: mean(stressVals),
    sleepMean: mean(sleepVals),
    stepsMean: mean(stepsVals)
  };
}

function toActivityScore(activityLevel) {
  const normalized = String(activityLevel || '').toLowerCase();
  if (normalized === 'sedentary') return 0;
  if (normalized === 'light') return 1;
  if (normalized === 'moderate') return 2;
  if (normalized === 'very') return 3;
  return 1;
}

function getFreshnessMeta(timestamp) {
  if (!timestamp) {
    return {
      isLive: false,
      ageMinutes: null,
      maxAllowedAgeMinutes: LIVE_WATCH_MAX_AGE_MINUTES,
      reason: 'No watch timestamp available'
    };
  }

  const ageMs = Date.now() - new Date(timestamp).getTime();
  const ageMinutes = ageMs / (1000 * 60);
  return {
    isLive: ageMinutes <= LIVE_WATCH_MAX_AGE_MINUTES,
    ageMinutes: Number(ageMinutes.toFixed(2)),
    maxAllowedAgeMinutes: LIVE_WATCH_MAX_AGE_MINUTES,
    reason: ageMinutes <= LIVE_WATCH_MAX_AGE_MINUTES ? null : 'Watch data is stale'
  };
}

function deriveHeartDiseaseName(reportSignals, mlPrediction, riskMetrics = {}) {
  if (reportSignals.hasArrhythmia) return 'Atrial Fibrillation Risk';
  if (reportSignals.hasLowEf) return 'Heart Failure Risk';
  if (reportSignals.hasIschemia || reportSignals.hasStAbnormality) return 'Ischemic Heart Disease Risk';

  const cardiacCandidates = [
    ['coronaryHeartDisease', 'Coronary Heart Disease Risk'],
    ['heartFailure', 'Heart Failure Risk'],
    ['atrialFibrillation', 'Atrial Fibrillation Risk']
  ]
    .map(([key, label]) => ({
      label,
      probability: Number(riskMetrics[key]?.probability)
    }))
    .filter((candidate) => Number.isFinite(candidate.probability))
    .sort((a, b) => b.probability - a.probability);

  if (cardiacCandidates[0]?.probability >= 0.4) {
    return cardiacCandidates[0].label;
  }

  if (Number(mlPrediction?.probability) < 0.4) {
    return 'No Specific Heart Disease Pattern Identified';
  }

  return 'Cardiovascular Risk (Subtype Not Determined)';
}

function hasFiniteValue(value) {
  return value !== null && value !== undefined && Number.isFinite(Number(value));
}

function buildHeartDiseaseRecommendations(riskLevel, diseaseName) {
  if (riskLevel === 'CRITICAL') {
    return [
      `Urgent cardiology review for ${diseaseName}`,
      'Keep live watch connected continuously',
      'Repeat ECG or cardiac report review immediately',
      'Monitor heart rate, SpO2, temperature, and AQI in real time'
    ];
  }
  if (riskLevel === 'HIGH') {
    return [
      `Doctor follow-up soon for ${diseaseName}`,
      'Keep watch sync active for continuous monitoring',
      'Upload the latest report file for updated signal extraction',
      'Track live changes in heart rate, oxygen, AQI, and temperature'
    ];
  }
  if (riskLevel === 'MODERATE') {
    return [
      'Continue live watch monitoring',
      'Refresh report extraction when a new report is available',
      'Review symptoms and trends with your doctor'
    ];
  }
  return [
    'Keep the watch connected for live monitoring',
    'Upload new reports as they are generated',
    'Maintain routine cardiology follow-up'
  ];
}

function buildDoctorApprovedPrescription(prescriptionInsights, diseaseName) {
  const latestPrescription = prescriptionInsights?.latestPrescription;
  if (!latestPrescription || !['approved', 'implemented'].includes(latestPrescription.status)) {
    return null;
  }

  const relevantRecommendations = Array.isArray(latestPrescription.recommendations)
    ? latestPrescription.recommendations
      .filter((item) => {
        const category = String(item?.category || '').toLowerCase();
        return ['medication', 'cardiovascular', 'blood pressure', 'follow-up'].includes(category);
      })
      .slice(0, 5)
    : [];

  const items = relevantRecommendations.map((item) => ({
    category: item.category || 'Care Plan',
    priority: item.priority || 'normal',
    title: item.recommendation || item.note || 'Doctor-approved prescription item',
    action: typeof item.action === 'string'
      ? item.action
      : Array.isArray(item.actions)
        ? item.actions.join(', ')
        : null,
    duration: item.duration || null,
    note: item.note || null
  }));

  if (!items.length && !latestPrescription.doctorNotes) {
    return null;
  }

  return {
    prescriptionId: String(latestPrescription._id),
    status: latestPrescription.status,
    riskLevel: latestPrescription.riskLevel || null,
    priority: latestPrescription.priority || null,
    diseaseName,
    approvedAt: latestPrescription.approvedAt || latestPrescription.updatedAt || latestPrescription.generatedAt || null,
    followUpRequired: Boolean(latestPrescription.followUpRequired),
    doctorNotes: latestPrescription.doctorNotes || null,
    items,
    source: 'doctor_approved_prescription'
  };
}

async function predictWithLiveFutureModel(allData, reportSignals, trend) {
  const predictorScript = path.join(__dirname, 'liveFutureModelPredictor.py');

  const vitals = allData.latestHealthRecord?.vitals || {};
  const labs = allData.latestHealthRecord?.labResults || {};
  const wearable = allData.wearableData?.data || {};
  const environmental = allData.environmentalData || {};
  const lifestyle = allData.latestHealthRecord?.lifestyle || {};
  const prescriptionInsights = allData.prescriptionInsights || {};
  const systolic =
    vitals.bloodPressure?.systolic ?? vitals.systolic ?? wearable.bloodPressure?.systolic ?? null;
  const diastolic =
    vitals.bloodPressure?.diastolic ?? vitals.diastolic ?? wearable.bloodPressure?.diastolic ?? null;
  const bloodSugar = labs.bloodSugar ?? wearable.bloodSugar ?? null;
  const hba1c = labs.hba1c ?? null;
  const currentSmoker = lifestyle.smokingStatus === 'current' ? 1 : 0;
  const hasBpMedication = JSON.stringify(prescriptionInsights).toLowerCase()
    .match(/amlodipine|losartan|telmisartan|metoprolol|atenolol|carvedilol|lisinopril|ramipril|olmesartan|hydrochlorothiazide|chlorthalidone|antihypertensive|blood pressure/);
  const diabetesFlag =
    lifestyle.diabetesStatus === 'yes'
      ? 1
      : (typeof bloodSugar === 'number' && bloodSugar >= 126) || (typeof hba1c === 'number' && hba1c >= 6.5)
        ? 1
        : 0;

  const payload = {
    age: lifestyle.age ?? null,
    male: lifestyle.gender === 'male' ? 1 : lifestyle.gender === 'female' ? 0 : null,
    systolic_bp: systolic,
    diastolic_bp: diastolic,
    bmi: vitals.bmi ?? null,
    cholesterol: labs.cholesterol?.total ?? null,
    ldl: labs.cholesterol?.ldl ?? null,
    hdl: labs.cholesterol?.hdl ?? null,
    blood_sugar: bloodSugar,
    hba1c,
    heart_rate: wearable.heartRate ?? trend.hrMean ?? vitals.heartRate ?? null,
    oxygen_saturation: wearable.oxygenLevel ?? trend.spo2Mean ?? vitals.oxygenSaturation ?? null,
    temperature: wearable.skinTemp ?? wearable.temperature ?? environmental.ambientTemp ?? vitals.temperature ?? null,
    steps: wearable.steps ?? trend.stepsMean ?? null,
    sleep_hours: wearable.sleepDuration ?? wearable.sleepHours ?? trend.sleepMean ?? null,
    stress_score: wearable.stressScore ?? trend.stressMean ?? null,
    aqi: environmental.aqi ?? wearable.aqi ?? null,
    smoking: currentSmoker,
    current_smoker: currentSmoker,
    cigs_per_day: currentSmoker ? 10 : 0,
    bp_meds: hasBpMedication ? 1 : 0,
    prevalent_hyp:
      (typeof systolic === 'number' && systolic >= 140) ||
      (typeof diastolic === 'number' && diastolic >= 90) ||
      hasBpMedication
        ? 1
        : 0,
    diabetes: diabetesFlag,
    diabetes_status: lifestyle.diabetesStatus ?? null,
    family_history: lifestyle.familyHistory ? 1 : 0,
    report_has_st_abnormality: reportSignals.hasStAbnormality,
    report_has_arrhythmia: reportSignals.hasArrhythmia,
    report_has_qtc_issue: reportSignals.hasQtIssue,
    report_has_ischemia: reportSignals.hasIschemia,
    report_has_low_ef: reportSignals.hasLowEf,
  };

  return new Promise((resolve) => {
    const python = spawn('python', [predictorScript], {
      cwd: path.join(__dirname, '..'),
      timeout: 10000,
      env: process.env,
    });

    let output = '';
    let error = '';

    python.stdout.on('data', (chunk) => {
      output += chunk.toString();
    });

    python.stderr.on('data', (chunk) => {
      error += chunk.toString();
    });

    python.on('close', () => {
      try {
        const parsed = JSON.parse(output || '{}');
        resolve({
          ...parsed,
          stderr: error || null,
          features: payload,
        });
      } catch (_) {
        resolve({
          success: false,
          error: `Failed to parse live model output. ${error || ''}`.trim(),
          probability: 0.5,
          prediction: 0,
          model: 'future_disease_live_model',
          features: payload,
        });
      }
    });

    python.on('error', (spawnError) => {
      resolve({
        success: false,
        error: spawnError.message,
        probability: 0.5,
        prediction: 0,
        model: 'future_disease_live_model',
        features: payload,
      });
    });

    python.stdin.write(JSON.stringify(payload));
    python.stdin.end();
  });
}

// ===== PRESCRIPTION DATA INTEGRATION =====
async function extractPrescriptionInsights(patientId) {
  try {
    const prescriptions = await Prescription.find({
      patientId,
      status: { $in: ['approved', 'implemented'] }
    }).sort({ approvedAt: -1 }).limit(10);

    if (!prescriptions.length) {
      return { hasActivePrescriptions: false, riskFactors: [], recommendations: [] };
    }

    const riskFactors = [];
    const recommendations = [];
    let prescriptionRiskScore = 0;

    prescriptions.forEach((rx) => {
      // Extract risk factors from why prescription was issued
      if (rx.riskLevel === 'critical') prescriptionRiskScore += 30;
      else if (rx.riskLevel === 'high') prescriptionRiskScore += 20;
      else if (rx.riskLevel === 'moderate') prescriptionRiskScore += 10;

      // Collect recommendations from doctors
      if (rx.recommendations && Array.isArray(rx.recommendations)) {
        rx.recommendations.forEach((rec) => {
          if (rec.recommendation) {
            recommendations.push({
              source: 'doctor_prescription',
              text: rec.recommendation,
              priority: rec.priority,
              riskFactor: rec.riskFactor
            });
            if (rec.riskFactor) riskFactors.push(rec.riskFactor);
          }
        });
      }

      // Integrate doctor notes
      if (rx.doctorNotes) {
        recommendations.push({
          source: 'doctor_clinical_notes',
          text: rx.doctorNotes,
          priority: 'high'
        });
      }
    });

    return {
      hasActivePrescriptions: true,
      prescriptionCount: prescriptions.length,
      latestPrescription: prescriptions[0],
      prescriptionRiskScore,
      riskFactors: [...new Set(riskFactors)],
      recommendations,
      medicationInteractions: extractMedicationInteractions(prescriptions)
    };
  } catch (error) {
    console.error('Error extracting prescription insights:', error);
    return { hasActivePrescriptions: false, riskFactors: [], recommendations: [] };
  }
}

function extractMedicationInteractions(prescriptions) {
  const medications = [];
  const interactions = [];

  prescriptions.forEach((rx) => {
    if (rx.recommendations) {
      rx.recommendations.forEach((rec) => {
        if (rec.action && rec.action.medications) {
          medications.push(...rec.action.medications);
        }
      });
    }
  });

  // Check for known drug interactions (simplified)
  const interactionMap = {
    'aspirin_warfarin': { severity: 'high', description: 'Increased bleeding risk' },
    'metformin_contrast': { severity: 'moderate', description: 'Kidney function monitoring needed' },
    'statin_macrolide': { severity: 'moderate', description: 'Muscle breakdown risk' }
  };

  for (let i = 0; i < medications.length; i++) {
    for (let j = i + 1; j < medications.length; j++) {
      const key = `${medications[i]}_${medications[j]}`.toLowerCase();
      if (interactionMap[key]) {
        interactions.push({
          drugs: [medications[i], medications[j]],
          ...interactionMap[key]
        });
      }
    }
  }

  return interactions;
}

// ===== MULTI-SOURCE DATA AGGREGATION =====
async function aggregateAllDataSources(patientId, includeHistorical = true, environmentalData = null) {
  try {
    // Fetch user
    const user = await User.findById(patientId).select('healthProfile');

    // Fetch latest health record
    const latestRecord = await HealthRecord.findOne({ patient: patientId })
      .sort({ recordDate: -1 })
      .select('+vitals +labResults +wearable +lifestyle +reportExtract');

    // Fetch latest wearable data
    const wearableData = await WearableData.findOne({ patient: patientId })
      .sort({ timestamp: -1 });

    const wearableSeries = await WearableData.find({ patient: patientId })
      .sort({ timestamp: -1 })
      .limit(200)
      .select('timestamp data');

    // Fetch prescriptions
    const prescriptionInsights = await extractPrescriptionInsights(patientId);

    // Fetch historical average for baseline comparison
    const historicalRecords = includeHistorical
      ? await HealthRecord.find({ patient: patientId })
        .sort({ recordDate: -1 })
        .limit(30)
        .select('+vitals +labResults')
      : [];

    return {
      user,
      latestHealthRecord: latestRecord,
      wearableData,
      wearableSeries,
      prescriptionInsights,
      historicalRecords,
      environmentalData,
      timestamp: new Date()
    };
  } catch (error) {
    console.error('Error aggregating data sources:', error);
    throw error;
  }
}

// ===== ENHANCED RISK ASSESSMENT =====
function calculateEnhancedRisk(allData) {
  const vitals = allData.latestHealthRecord?.vitals || {};
  const labs = allData.latestHealthRecord?.labResults || {};
  const wearable = allData.latestHealthRecord?.wearable || allData.wearableData?.data || {};
  const environmental = allData.environmentalData || {};
  const lifestyle = allData.latestHealthRecord?.lifestyle || {};
  const prescriptionInsights = allData.prescriptionInsights || {};
  const reportSignals = extractReportSignals(allData.latestHealthRecord?.reportExtract || {});
  const trend = calculateWearableTrendFeatures(allData.wearableSeries || []);

  const riskMetrics = {};

  // ===== CARDIOVASCULAR DISEASE RISK =====
  const sys = vitals.bloodPressure?.systolic || vitals.systolic || 120;
  const dia = vitals.bloodPressure?.diastolic || vitals.diastolic || 80;
  const hr = vitals.heartRate || wearable.heartRate || 70;
  const bmi = vitals.bmi || 25;
  const totalChol = labs.cholesterol?.total || 200;
  const ldl = labs.cholesterol?.ldl || 130;
  const hdl = labs.cholesterol?.hdl || 40;
  const aqi = environmental.aqi ?? wearable.aqi ?? null;
  const o2 = vitals.oxygenSaturation || 98;
  const temp = vitals.temperature || 37;
  const age = lifestyle.age || 50;
  const smoking = lifestyle.smokingStatus === 'current' ? 1 : 0;
  const diabetes = lifestyle.diabetesStatus === 'yes' ? 1 : 0;
  const familyHistory = lifestyle.familyHistory ? 1 : 0;

  // Framingham Risk Score components
  const coronaryRisk =
    (normalizeValue(sys, 90, 180) * 0.2) +
    (normalizeValue(dia, 60, 110) * 0.15) +
    (normalizeValue(ldl, 100, 300) * 0.2) +
    (normalizeValue(hdl, 20, 80) * 0.2 * -1 + 0.2) + // Inverse relationship
    (normalizeValue(age, 30, 80) * 0.15) +
    (smoking * 0.1) +
    (diabetes * 0.1) +
    (reportSignals.hasStAbnormality * 0.08) +
    (reportSignals.hasIschemia * 0.08) +
    (clip((trend.hrSlope || 0) / 15, 0, 1) * 0.05);

  riskMetrics.coronaryHeartDisease = {
    probability: Math.min(0.99, Math.max(0.0, coronaryRisk)),
    riskLevel: getRiskFromNormalized(coronaryRisk),
    keyFactors: [
      { factor: 'Systolic BP', value: sys, weight: 0.2 },
      { factor: 'Diastolic BP', value: dia, weight: 0.15 },
      { factor: 'LDL Cholesterol', value: ldl, weight: 0.2 },
      { factor: 'HDL Cholesterol', value: hdl, weight: 0.2 },
      { factor: 'Age', value: age, weight: 0.15 },
      { factor: 'Smoking Status', value: smoking, weight: 0.1 },
      { factor: 'Diabetes Status', value: diabetes, weight: 0.1 }
    ]
  };

  // ===== HEART FAILURE RISK =====
  const hfRisk =
    (normalizeValue(sys, 100, 180) * 0.25) +
    (normalizeValue(hr, 50, 120) * 0.2) +
    (normalizeValue(bmi, 15, 40) * 0.15) +
    (diabetes * 0.2) +
    (prescriptionInsights.prescriptionRiskScore / 100 * 0.2) +
    (reportSignals.hasLowEf * 0.2) +
    (clip((70 - (trend.spo2Mean || o2)) / 30, 0, 1) * 0.08);

  riskMetrics.heartFailure = {
    probability: Math.min(0.95, Math.max(0.0, hfRisk)),
    riskLevel: getRiskFromNormalized(hfRisk),
    keyFactors: [
      { factor: 'Systolic BP', value: sys, weight: 0.25 },
      { factor: 'Heart Rate', value: hr, weight: 0.2 },
      { factor: 'BMI', value: bmi, weight: 0.15 },
      { factor: 'Diabetes', value: diabetes, weight: 0.2 },
      { factor: 'Prescription Risk', value: prescriptionInsights.prescriptionRiskScore, weight: 0.2 }
    ]
  };

  // ===== HYPERTENSION RISK =====
  const stageThreshold = sys >= 140 || dia >= 90 ? 40 : sys >= 130 || dia >= 80 ? 20 : 0;
  const htnRisk =
    (normalizeValue(sys, 100, 180) * 0.4) +
    (normalizeValue(dia, 60, 120) * 0.4) +
    (normalizeValue(wearable.stressScore || 5, 0, 100) / 100 * 0.1) +
    (normalizeValue(wearable.sleepHours || 7, 4, 10) * -0.1 + 0.1) +
    (stageThreshold / 100);

  riskMetrics.hypertension = {
    probability: Math.min(0.95, Math.max(0.0, htnRisk)),
    riskLevel: getRiskFromNormalized(htnRisk, 0.6),
    keyFactors: [
      { factor: 'Systolic BP', value: sys, weight: 0.4 },
      { factor: 'Diastolic BP', value: dia, weight: 0.4 },
      { factor: 'Stress Score', value: wearable.stressScore || 5, weight: 0.1 },
      { factor: 'Sleep Hours', value: wearable.sleepHours || 7, weight: 0.1 }
    ]
  };

  // ===== ATRIAL FIBRILLATION RISK =====
  const afRisk =
    (normalizeValue(age, 30, 85) * 0.3) +
    (normalizeValue(hr, 50, 150) * 0.25) +
    (normalizeValue(sys, 100, 200) * 0.2) +
    (diabetes * 0.15) +
    (familyHistory * 0.1) +
    (reportSignals.hasArrhythmia * 0.2) +
    (reportSignals.hasQtIssue * 0.08);

  riskMetrics.atrialFibrillation = {
    probability: Math.min(0.85, Math.max(0.0, afRisk)),
    riskLevel: getRiskFromNormalized(afRisk),
    keyFactors: [
      { factor: 'Age', value: age, weight: 0.3 },
      { factor: 'Heart Rate', value: hr, weight: 0.25 },
      { factor: 'Systolic BP', value: sys, weight: 0.2 },
      { factor: 'Diabetes', value: diabetes, weight: 0.15 },
      { factor: 'Family History', value: familyHistory, weight: 0.1 }
    ]
  };

  // ===== STROKE RISK =====
  const strokeRisk =
    (normalizeValue(sys, 100, 200) * 0.25) +
    (normalizeValue(age, 30, 85) * 0.2) +
    (normalizeValue(ldl, 100, 300) * 0.15) +
    (diabetes * 0.2) +
    (smoking * 0.1) +
    (familyHistory * 0.1) +
    (reportSignals.hasIschemia * 0.08);

  riskMetrics.stroke = {
    probability: Math.min(0.9, Math.max(0.0, strokeRisk)),
    riskLevel: getRiskFromNormalized(strokeRisk),
    keyFactors: [
      { factor: 'Systolic BP', value: sys, weight: 0.25 },
      { factor: 'Age', value: age, weight: 0.2 },
      { factor: 'LDL Cholesterol', value: ldl, weight: 0.15 },
      { factor: 'Diabetes', value: diabetes, weight: 0.2 },
      { factor: 'Smoking', value: smoking, weight: 0.1 },
      { factor: 'Family History', value: familyHistory, weight: 0.1 }
    ]
  };

  // ===== DIABETES RISK =====
  const bloodSugar = labs.bloodSugar || 100;
  const hba1c = labs.hba1c || 5.5;
  const dmRisk =
    (normalizeValue(bloodSugar, 70, 300) * 0.3) +
    (normalizeValue(hba1c, 4, 12) * 0.3) +
    (normalizeValue(bmi, 15, 40) * 0.2) +
    (familyHistory * 0.15) +
    (normalizeValue(wearable.steps || 5000, 0, 15000) * -0.05 + 0.05);

  riskMetrics.diabetes = {
    probability: Math.min(0.95, Math.max(0.0, dmRisk)),
    riskLevel: getRiskFromNormalized(dmRisk),
    keyFactors: [
      { factor: 'Blood Sugar', value: bloodSugar, weight: 0.3 },
      { factor: 'HbA1c', value: hba1c, weight: 0.3 },
      { factor: 'BMI', value: bmi, weight: 0.2 },
      { factor: 'Family History', value: familyHistory, weight: 0.15 },
      { factor: 'Physical Activity', value: wearable.steps || 5000, weight: 0.05 }
    ]
  };

  // ===== RESPIRATORY DISEASE RISK (COPD, Asthma, Pneumonia) =====

  const copdRisk =
    (normalizeValue(aqi, 0, 500) * 0.3) +
    (normalizeValue(o2, 70, 100) * -0.25 + 0.25) + // Inverse
    (smoking * 0.3) +
    (normalizeValue(age, 30, 85) * 0.15) +
    (clip((95 - (trend.spo2Mean || o2)) / 20, 0, 1) * 0.08);

  riskMetrics.copd = {
    probability: Math.min(0.9, Math.max(0.0, copdRisk)),
    riskLevel: getRiskFromNormalized(copdRisk),
    keyFactors: [
      { factor: 'AQI (Air Quality)', value: aqi, weight: 0.3 },
      { factor: 'Oxygen Saturation', value: o2, weight: 0.25 },
      { factor: 'Smoking Status', value: smoking, weight: 0.3 },
      { factor: 'Age', value: age, weight: 0.15 }
    ]
  };

  const asthmaRisk =
    (normalizeValue(aqi, 0, 500) * 0.25) +
    (normalizeValue(wearable.stressScore || 5, 0, 100) / 100 * 0.2) +
    (familyHistory * 0.3) +
    (normalizeValue(hr, 50, 120) * 0.25) +
    (clip(((trend.stressMean || 5) - 5) / 20, 0, 1) * 0.08);

  riskMetrics.asthma = {
    probability: Math.min(0.85, Math.max(0.0, asthmaRisk)),
    riskLevel: getRiskFromNormalized(asthmaRisk),
    keyFactors: [
      { factor: 'AQI (Air Quality)', value: aqi, weight: 0.25 },
      { factor: 'Stress Score', value: wearable.stressScore || 5, weight: 0.2 },
      { factor: 'Family History', value: familyHistory, weight: 0.3 },
      { factor: 'Heart Rate', value: hr, weight: 0.25 }
    ]
  };

  const pneumoniaRisk =
    (normalizeValue(aqi, 0, 500) * 0.2) +
    (normalizeValue(temp, 35, 40) * 0.3) +
    (normalizeValue(o2, 70, 100) * -0.2 + 0.2) +
    (normalizeValue(age, 30, 85) * 0.2) +
    (smoking * 0.1) +
    (clip((95 - (trend.spo2Mean || o2)) / 25, 0, 1) * 0.06);

  riskMetrics.pneumonia = {
    probability: Math.min(0.8, Math.max(0.0, pneumoniaRisk)),
    riskLevel: getRiskFromNormalized(pneumoniaRisk),
    keyFactors: [
      { factor: 'AQI', value: aqi, weight: 0.2 },
      { factor: 'Temperature', value: temp, weight: 0.3 },
      { factor: 'Oxygen Saturation', value: o2, weight: 0.2 },
      { factor: 'Age', value: age, weight: 0.2 },
      { factor: 'Smoking', value: smoking, weight: 0.1 }
    ]
  };

  // ===== KIDNEY DISEASE RISK =====
  const bun = labs.bun || 20;
  const creatinine = labs.creatinine || 1.0;
  const kdRisk =
    (normalizeValue(creatinine, 0.6, 5.0) * 0.3) +
    (normalizeValue(bun, 7, 100) * 0.2) +
    (normalizeValue(sys, 100, 200) * 0.2) +
    (diabetes * 0.2) +
    (normalizeValue(age, 30, 85) * 0.1);

  riskMetrics.kidneyDisease = {
    probability: Math.min(0.85, Math.max(0.0, kdRisk)),
    riskLevel: getRiskFromNormalized(kdRisk),
    keyFactors: [
      { factor: 'Creatinine', value: creatinine, weight: 0.3 },
      { factor: 'BUN', value: bun, weight: 0.2 },
      { factor: 'Systolic BP', value: sys, weight: 0.2 },
      { factor: 'Diabetes', value: diabetes, weight: 0.2 },
      { factor: 'Age', value: age, weight: 0.1 }
    ]
  };

  // ===== METABOLIC SYNDROME RISK =====
  const triglycerides = labs.triglycerides || 150;
  const metabolicRisk =
    (normalizeValue(bmi, 15, 40) * 0.25) +
    (normalizeValue(triglycerides, 0, 500) * 0.25) +
    (normalizeValue(sys, 100, 200) * 0.2) +
    (normalizeValue(bloodSugar, 70, 300) * 0.2) +
    (normalizeValue(hdl, 20, 80) * -0.1 + 0.1) +
    (clip((5000 - (trend.stepsMean || wearable.steps || 5000)) / 5000, 0, 1) * 0.06);

  riskMetrics.metabolicSyndrome = {
    probability: Math.min(0.9, Math.max(0.0, metabolicRisk)),
    riskLevel: getRiskFromNormalized(metabolicRisk),
    keyFactors: [
      { factor: 'BMI', value: bmi, weight: 0.25 },
      { factor: 'Triglycerides', value: triglycerides, weight: 0.25 },
      { factor: 'Systolic BP', value: sys, weight: 0.2 },
      { factor: 'Blood Sugar', value: bloodSugar, weight: 0.2 },
      { factor: 'HDL Cholesterol', value: hdl, weight: 0.1 }
    ]
  };

  return riskMetrics;
}

// ===== ACCURACY METRICS =====
function calculateAccuracyMetrics(allData, riskMetrics) {
  // Data completeness score
  const requiredFields = [
    allData.latestHealthRecord?.vitals?.bloodPressure?.systolic,
    allData.latestHealthRecord?.vitals?.heartRate,
    allData.latestHealthRecord?.vitals?.bmi,
    allData.latestHealthRecord?.labResults?.cholesterol?.ldl,
    allData.latestHealthRecord?.labResults?.bloodSugar,
    allData.latestHealthRecord?.lifestyle?.age,
    allData.latestHealthRecord?.wearable?.aqi || allData.wearableData?.data?.aqi,
    allData.latestHealthRecord?.vitals?.temperature || allData.wearableData?.data?.skinTemp,
    allData.latestHealthRecord?.reportExtract?.summaryText
  ];

  const dataCompletenessPercentage = (requiredFields.filter(f => f != null).length / requiredFields.length) * 100;

  // Confidence based on data sources and completeness
  const sourceCount = [
    allData.latestHealthRecord ? 1 : 0,
    allData.wearableData ? 1 : 0,
    allData.prescriptionInsights.hasActivePrescriptions ? 1 : 0,
    allData.historicalRecords.length > 5 ? 1 : 0,
    allData.latestHealthRecord?.reportExtract ? 1 : 0
  ].reduce((a, b) => a + b, 0);

  const confidenceScore = (dataCompletenessPercentage / 100) * (sourceCount / 5) * 100;

  return {
    dataCompletenessPercentage: Math.round(dataCompletenessPercentage),
    dataSources: sourceCount,
    confidenceScore: Math.round(confidenceScore),
    dataSourcesUsed: [
      allData.latestHealthRecord ? 'Clinical Records' : null,
      allData.wearableData ? 'Wearable Devices' : null,
      allData.prescriptionInsights.hasActivePrescriptions ? 'Doctor Prescriptions' : null,
      allData.historicalRecords.length > 0 ? 'Historical Data' : null,
      allData.latestHealthRecord?.reportExtract ? 'Report Extraction' : null
    ].filter(Boolean),
    accuracyRating: confidenceScore >= 80 ? 'High' : confidenceScore >= 60 ? 'Moderate' : 'Low'
  };
}

// ===== RECOMMENDATION ENGINE =====
function generateComprehensiveRecommendations(riskMetrics, prescriptionInsights, allData) {
  const recommendations = [];

  Object.entries(riskMetrics).forEach(([disease, metrics]) => {
    if (metrics.probability >= 0.6) {
      recommendations.push({
        disease,
        priority: metrics.riskLevel === 'CRITICAL' ? 'IMMEDIATE' : metrics.riskLevel === 'HIGH' ? 'URGENT' : 'IMPORTANT',
        riskProbability: Math.round(metrics.probability * 100),
        riskLevel: metrics.riskLevel,
        clinicalActions: getClinicActions(disease, metrics.riskLevel),
        lifestyle_modifications: getLifestyleModifications(disease),
        monitoring_frequency: getMonitoringFrequency(metrics.riskLevel),
        doctorConsultation: metrics.riskLevel !== 'LOW'
      });
    }
  });

  // Add prescription-based recommendations
  if (prescriptionInsights.recommendations.length > 0) {
    recommendations.push({
      disease: 'doctor_prescribed',
      priority: 'HIGH',
      source: 'doctor_prescription',
      items: prescriptionInsights.recommendations.slice(0, 5)
    });
  }

  return recommendations.sort((a, b) => {
    const priorityMap = { 'IMMEDIATE': 0, 'URGENT': 1, 'IMPORTANT': 2 };
    return (priorityMap[a.priority] || 3) - (priorityMap[b.priority] || 3);
  });
}

function getClinicActions(disease, riskLevel) {
  const actions = {
    coronaryHeartDisease: ['Cardiology consultation', 'ECG/Treadmill test', 'Lipid panel', 'Coronary angiography if indicated'],
    heartFailure: ['Echocardiography', 'BNP test', 'Chest X-ray', 'Cardiology referral'],
    hypertension: ['BP monitoring', 'Renal function test', 'ECG', 'Consider antihypertensive therapy'],
    atrialFibrillation: ['ECG monitoring', 'Holter monitor', 'Echocardiography', 'Anticoagulation assessment'],
    stroke: ['Carotid ultrasound', 'CT/MRI brain', 'Coagulation studies', 'Neurological consultation'],
    diabetes: ['Glucose monitoring', 'HbA1c test', 'Microalbumin test', 'Endocrinology referral'],
    copd: ['Pulmonary function tests', 'Chest X-ray', 'CT chest if indicated', 'Pulmonology consultation'],
    asthma: ['Spirometry', 'Allergen testing', 'Asthma action plan', 'Pulmonary consultation'],
    pneumonia: ['Chest X-ray', 'Blood cultures', 'Sputum culture', 'Infectious disease consultation'],
    kidneyDisease: ['Renal ultrasound', 'Urine tests', 'Renal biopsy if indicated', 'Nephrology referral'],
    metabolicSyndrome: ['Metabolic panel', 'OGTT test', 'Liver ultrasound', 'Endocrinology referral']
  };

  return (actions[disease] || []).filter((_, i) => i < (riskLevel === 'CRITICAL' ? 4 : 3));
}

function getLifestyleModifications(disease) {
  const modifications = {
    coronaryHeartDisease: ['Low sodium diet', 'Regular aerobic exercise', 'Smoking cessation', 'Stress management'],
    heartFailure: ['Fluid restriction', 'Low sodium diet', 'Weight monitoring', 'Regular exercise'],
    hypertension: ['DASH diet', 'Reduce sodium', 'Regular exercise', 'Weight loss', 'Stress reduction'],
    atrialFibrillation: ['Avoid caffeine/alcohol', 'Regular exercise', 'Stress management', 'Weight loss'],
    stroke: ['Regular exercise', 'Healthy diet', 'Smoking cessation', 'Stress management'],
    diabetes: ['Carbohydrate counting', 'Regular exercise', 'Weight management', 'Blood sugar monitoring'],
    copd: ['Avoid air pollution', 'Smoking cessation', 'Pulmonary rehab', 'Flu/pneumonia vaccines'],
    asthma: ['Avoid triggers', 'Air filter usage', 'Regular exercise', 'Allergy management'],
    pneumonia: ['Rest and recovery', 'Hydration', 'Nutritious diet', 'Avoid smoking'],
    kidneyDisease: ['Low protein/sodium diet', 'Fluid restriction', 'Phosphorus control', 'Regular exercise'],
    metabolicSyndrome: ['Weight loss', 'Mediterranean diet', 'Regular exercise', 'Smoking cessation']
  };

  return (modifications[disease] || []);
}

function getMonitoringFrequency(riskLevel) {
  const frequencies = {
    'CRITICAL': 'Daily (continuous monitoring recommended)',
    'HIGH': '2-3 times per week',
    'MODERATE': 'Weekly',
    'LOW': 'Monthly'
  };
  return frequencies[riskLevel] || 'Monthly';
}

// ===== MAIN PREDICTION FUNCTION =====
async function predictFutureDisease(patientId, options = {}) {
  try {
    const allData = await aggregateAllDataSources(
      patientId,
      false,
      options.environmentalData || null
    );
    const reportSignals = extractReportSignals(allData.latestHealthRecord?.reportExtract || {});
    const trend = calculateWearableTrendFeatures(allData.wearableSeries || []);
    const freshness = getFreshnessMeta(allData.wearableData?.timestamp);
    const hasReportExtraction = Boolean(
      allData.latestHealthRecord?.reportExtract?.summaryText ||
      allData.latestHealthRecord?.reportExtract?.rawText ||
      Object.keys(allData.latestHealthRecord?.reportExtract?.fields || {}).length
    );

    const mlPrediction = await predictWithLiveFutureModel(allData, reportSignals, trend);
    const providedRealtimeFields = REQUIRED_REALTIME_FIELDS.filter((field) => {
      const value = mlPrediction?.features?.[field];
      return value !== null && value !== undefined && !Number.isNaN(value);
    });

    const realtimeReady = freshness.isLive && hasReportExtraction && providedRealtimeFields.length === REQUIRED_REALTIME_FIELDS.length;

    if (!realtimeReady) {
      return {
        success: false,
        patientId,
        timestamp: new Date(),
        message: 'Prediction requires fresh live watch data and extracted report data. No fake defaults or past-only fallback were used.',
        analysis: {
          predictionType: 'future_heart_disease_real_time_only',
          realTimeStatus: {
            ...freshness,
            hasReportExtraction,
            requiredRealtimeFields: REQUIRED_REALTIME_FIELDS,
            providedRealtimeFields,
          },
          modelUsed: 'future_disease_live_model',
        },
        summary: {
          nextSteps: [
            'Sync the smartwatch so live HR, SpO2, AQI, and temperature are fresh',
            'Upload or extract the latest cardiac report',
            'Retry prediction after real-time data is available'
          ]
        }
      };
    }

    if (!mlPrediction?.success) {
      return {
        success: false,
        patientId,
        timestamp: new Date(),
        message: 'Live model prediction failed. No synthetic fallback was used.',
        analysis: {
          predictionType: 'future_heart_disease_real_time_only',
          realTimeStatus: {
            ...freshness,
            hasReportExtraction,
            requiredRealtimeFields: REQUIRED_REALTIME_FIELDS,
            providedRealtimeFields,
          },
          modelUsed: 'future_disease_live_model',
          modelError: mlPrediction?.error || 'Unknown model error'
        }
      };
    }

    const probability = clip(Number(mlPrediction.probability || 0), 0, 1);
    const overallRiskLevel = getRiskFromNormalized(probability);
    const comprehensiveRiskMetrics = calculateEnhancedRisk(allData);
    const diseaseName = deriveHeartDiseaseName(
      reportSignals,
      mlPrediction,
      comprehensiveRiskMetrics
    );
    const recommendations = buildHeartDiseaseRecommendations(overallRiskLevel, diseaseName);
    const approvedPrescription = buildDoctorApprovedPrescription(allData.prescriptionInsights, diseaseName);

    // Improved ensemble confidence: weight by data freshness + source count + historical consistency
    const sourceCount = [
      allData.latestHealthRecord ? 1 : 0,
      allData.wearableData ? 1 : 0,
      hasFiniteValue(allData.environmentalData?.aqi) ? 1 : 0,
      allData.prescriptionInsights?.hasActivePrescriptions ? 1 : 0,
      hasReportExtraction ? 1 : 0
    ].reduce((a, b) => a + b, 0);
    const historicalConsistency = allData.wearableSeries?.length >= 10 ? 10 : (allData.wearableSeries?.length || 0);
    const confidenceScore = Math.round(
      Math.max(
        0,
        Math.min(
          100,
          ((providedRealtimeFields.length / REQUIRED_REALTIME_FIELDS.length) * 40) +
          (freshness.isLive ? 20 : 0) +
          (hasReportExtraction ? 15 : 0) +
          (sourceCount * 5) +
          (historicalConsistency)
        )
      )
    );

    // 72-Hour Risk Projection — simulate risk trajectory based on current trajectory
    const riskProjection72h = [];
    const baseRisk = probability;
    const trendSlope = trend.hrSlope || 0;
    const stressEffect = (trend.stressMean || 30) > 60 ? 0.003 : (trend.stressMean || 30) > 40 ? 0.001 : -0.0005;
    const spo2Drift = (trend.spo2Mean || 97) < 94 ? 0.002 : -0.0003;
    for (let hour = 0; hour <= 72; hour += 6) {
      const drift = (trendSlope * hour * 0.0003) + (stressEffect * hour) + (spo2Drift * hour);
      const projected = clip(baseRisk + drift + (Math.sin(hour / 12) * 0.01), 0, 1);
      riskProjection72h.push({
        hourFromNow: hour,
        projectedRisk: Math.round(projected * 100),
        riskLevel: getRiskFromNormalized(projected),
        label: hour === 0 ? 'Now' : `${hour}h`
      });
    }
    const peakRisk72h = Math.max(...riskProjection72h.map(p => p.projectedRisk));
    const lowestRisk72h = Math.min(...riskProjection72h.map(p => p.projectedRisk));

    // AI Prescription based on risk profile
    const aiPrescription = [];
    if (overallRiskLevel === 'CRITICAL' || overallRiskLevel === 'HIGH') {
      aiPrescription.push({ category: 'Medication', title: 'Tab Aspirin 75mg OD', note: 'Antiplatelet therapy for cardiac protection', priority: 'high' });
      aiPrescription.push({ category: 'Medication', title: 'Tab Atorvastatin 20mg HS', note: 'Statin for lipid management', priority: 'high' });
      if (comprehensiveRiskMetrics.hypertension?.probability > 0.5) {
        aiPrescription.push({ category: 'Medication', title: 'Tab Amlodipine 5mg OD', note: 'For blood pressure control', priority: 'high' });
      }
    }
    if (overallRiskLevel === 'MODERATE') {
      aiPrescription.push({ category: 'Lifestyle', title: 'Daily 30min brisk walking', note: 'Cardioprotective exercise', priority: 'moderate' });
      aiPrescription.push({ category: 'Diet', title: 'DASH diet — low sodium, high potassium', note: 'Heart-healthy diet pattern', priority: 'moderate' });
    }
    if (comprehensiveRiskMetrics.diabetes?.probability > 0.5) {
      aiPrescription.push({ category: 'Monitoring', title: 'Blood sugar check — fasting + post-meal', note: 'Glycemic monitoring every 3 months', priority: 'moderate' });
    }
    aiPrescription.push({ category: 'Follow-Up', title: `Next checkup in ${overallRiskLevel === 'CRITICAL' ? '48 hours' : overallRiskLevel === 'HIGH' ? '1 week' : '2 weeks'}`, note: 'Based on current risk level', priority: overallRiskLevel === 'CRITICAL' ? 'urgent' : 'normal' });

    // Top disease threats sorted by probability
    const diseaseThreats = Object.entries(comprehensiveRiskMetrics)
      .map(([name, metrics]) => ({
        name: name.replace(/([A-Z])/g, ' $1').trim(),
        probability: Math.round((metrics.probability || 0) * 100),
        riskLevel: metrics.riskLevel,
        keyFactors: (metrics.keyFactors || []).slice(0, 3)
      }))
      .sort((a, b) => b.probability - a.probability)
      .slice(0, 5);

    return {
      success: true,
      patientId,
      timestamp: new Date(),
      analysis: {
        predictionType: 'future_heart_disease_real_time_only',
        diseaseCategory: 'heart_disease',
        diseaseName,
        overallRiskLevel,
        overallProbability: Math.round(probability * 100),
        confidence: confidenceScore,
        probabilityBreakdown: {
          mlProbability: Math.round(probability * 100),
          mlModelUsed: true,
        },
        realTimeStatus: {
          ...freshness,
          hasReportExtraction,
          requiredRealtimeFields: REQUIRED_REALTIME_FIELDS,
          providedRealtimeFields,
        },
        reportSignals,
        recommendations,
        approvedPrescription,
        aiPrescription,
        mlPrediction,
        diseaseThreats,
        riskProjection72h,
        peakRisk72h,
        lowestRisk72h,
      },
      dataSources: {
        clinical: !!allData.latestHealthRecord,
        wearable: !!allData.wearableData,
        environmental: hasFiniteValue(allData.environmentalData?.aqi),
        reportExtraction: hasReportExtraction,
        historical: (allData.wearableSeries?.length || 0) > 5
      },
      accuracyMetrics: {
        dataCompletenessPercentage: Math.round((providedRealtimeFields.length / REQUIRED_REALTIME_FIELDS.length) * 100),
        dataSources: sourceCount,
        confidenceScore,
        dataSourcesUsed: [
          'Real-time watch telemetry',
          'Extracted report data',
          ...(hasFiniteValue(allData.environmentalData?.aqi) ? ['Location AQI (Open-Meteo)'] : []),
          ...(allData.latestHealthRecord ? ['Clinical health record'] : []),
          ...(allData.prescriptionInsights?.hasActivePrescriptions ? ['Doctor Prescriptions'] : []),
          ...((allData.wearableSeries?.length || 0) > 5 ? ['Historical Wearable Trend'] : [])
        ],
        accuracyRating: confidenceScore >= 85 ? 'High' : confidenceScore >= 65 ? 'Moderate' : 'Low'
      },
      summary: {
        diseaseName,
        riskLevel: overallRiskLevel,
        probability: Math.round(probability * 100),
        requiresImmediateAttention: overallRiskLevel === 'CRITICAL',
        mlEnhanced: true,
        hasDoctorApprovedPrescription: Boolean(approvedPrescription),
        hasAiPrescription: aiPrescription.length > 0,
        peak72hRisk: peakRisk72h,
        lowest72hRisk: lowestRisk72h,
        nextSteps: getNextSteps(overallRiskLevel, diseaseName)
      }
    };
  } catch (error) {
    console.error('Error in future disease prediction:', error);
    throw error;
  }
}


function getNextSteps(riskLevel, diseaseName) {
  if (riskLevel === 'CRITICAL') {
    return [
      `Contact a doctor immediately about ${diseaseName}`,
      'Keep the watch connected continuously for live telemetry',
      'Upload the newest cardiac report and review the extracted signals',
      'Do not rely on stale data for the next prediction cycle'
    ];
  } else if (riskLevel === 'HIGH') {
    return [
      `Schedule a doctor review soon for ${diseaseName}`,
      'Keep watch sync active and streaming live data',
      'Repeat the prediction when new report data is available'
    ];
  } else if (riskLevel === 'MODERATE') {
    return [
      'Continue live watch monitoring',
      'Refresh prediction after the next report extraction',
      'Review the trend with your doctor'
    ];
  } else {
    return [
      'Maintain live watch sync',
      'Upload future cardiac reports when available',
      'Keep routine follow-up with your doctor'
    ];
  }
}

module.exports = {
  predictFutureDisease,
  aggregateAllDataSources,
  calculateEnhancedRisk,
  calculateAccuracyMetrics,
  generateComprehensiveRecommendations,
  extractPrescriptionInsights
};
