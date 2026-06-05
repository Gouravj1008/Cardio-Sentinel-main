#!/usr/bin/env node

/**
 * Random dashboard integration test for future disease prediction.
 *
 * This script tests integration of:
 * - Clinical + lab + lifestyle dashboard data
 * - Real-time wearable telemetry
 * - Report extraction text signals
 *
 * It uses pure service logic (no DB dependency) and outputs:
 * - Per-patient predicted top disease and risk
 * - Accuracy metrics from service (data completeness/confidence)
 * - Synthetic label agreement accuracy for batch sanity-check
 */

const {
  calculateEnhancedRisk,
  calculateAccuracyMetrics,
  generateComprehensiveRecommendations,
} = require('../services/futureDiseasePredictionService');

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function randInt(min, max) {
  return Math.floor(rand(min, max + 1));
}

function pick(arr) {
  return arr[randInt(0, arr.length - 1)];
}

function buildReportExtract(profile) {
  if (profile === 'high') {
    return {
      summaryText: 'ECG shows ST depression and ischemic changes. Mild arrhythmia noted. QTc borderline prolonged.',
      rawText: 'ST depression observed. Ischemia suspected. Arrhythmia episodes.',
      fields: { qtc: '470', st_change: 'present', arrhythmia: 'yes' },
    };
  }

  if (profile === 'moderate') {
    return {
      summaryText: 'Minor ST abnormalities with occasional palpitations. No acute ischemia.',
      rawText: 'Mild ST variation. Follow-up suggested.',
      fields: { qtc: '445', st_change: 'mild' },
    };
  }

  return {
    summaryText: 'Sinus rhythm. No significant ST-T abnormalities.',
    rawText: 'Normal ECG profile.',
    fields: { qtc: '420' },
  };
}

function generatePatient(index) {
  const profile = pick(['low', 'moderate', 'high']);

  const age = profile === 'high' ? randInt(58, 78) : profile === 'moderate' ? randInt(45, 62) : randInt(28, 45);
  const systolic = profile === 'high' ? randInt(145, 182) : profile === 'moderate' ? randInt(128, 148) : randInt(106, 126);
  const diastolic = profile === 'high' ? randInt(90, 110) : profile === 'moderate' ? randInt(80, 95) : randInt(66, 82);
  const bmi = profile === 'high' ? rand(29, 36) : profile === 'moderate' ? rand(25, 31) : rand(20, 26);
  const hr = profile === 'high' ? randInt(88, 118) : profile === 'moderate' ? randInt(76, 96) : randInt(58, 78);
  const o2 = profile === 'high' ? rand(90, 96) : profile === 'moderate' ? rand(94, 98) : rand(97, 100);
  const temp = profile === 'high' ? rand(37.2, 38.8) : profile === 'moderate' ? rand(36.8, 37.6) : rand(36.3, 37.1);
  const ldl = profile === 'high' ? randInt(165, 230) : profile === 'moderate' ? randInt(135, 175) : randInt(85, 125);
  const totalChol = profile === 'high' ? randInt(240, 320) : profile === 'moderate' ? randInt(200, 255) : randInt(150, 205);
  const hdl = profile === 'high' ? randInt(28, 42) : profile === 'moderate' ? randInt(35, 50) : randInt(48, 68);
  const bloodSugar = profile === 'high' ? randInt(130, 220) : profile === 'moderate' ? randInt(105, 145) : randInt(78, 105);
  const aqi = profile === 'high' ? randInt(120, 220) : profile === 'moderate' ? randInt(70, 130) : randInt(18, 65);

  const smokingStatus = profile === 'high' ? pick(['current', 'current', 'former']) : profile === 'moderate' ? pick(['former', 'never', 'current']) : 'never';
  const diabetesStatus = profile === 'high' ? pick(['yes', 'yes', 'no']) : profile === 'moderate' ? pick(['no', 'yes']) : 'no';

  const wearableSeries = Array.from({ length: 10 }, (_, i) => {
    const ts = new Date(Date.now() - (10 - i) * 6 * 60 * 1000);
    return {
      timestamp: ts,
      data: {
        heartRate: Math.max(45, Math.round(hr + rand(-8, 8))),
        oxygenLevel: Math.round((o2 + rand(-1.5, 1.5)) * 10) / 10,
        stressScore: Math.max(5, Math.min(95, Math.round((profile === 'high' ? 70 : profile === 'moderate' ? 50 : 30) + rand(-12, 12)))),
        sleepDuration: Math.round((profile === 'high' ? rand(4.5, 6.5) : profile === 'moderate' ? rand(5.8, 7.2) : rand(7.0, 8.5)) * 10) / 10,
        steps: Math.max(1200, Math.round((profile === 'high' ? rand(1500, 4500) : profile === 'moderate' ? rand(3500, 8000) : rand(7000, 13000))))
      },
    };
  });

  const allData = {
    latestHealthRecord: {
      vitals: {
        bloodPressure: { systolic, diastolic },
        systolic,
        diastolic,
        heartRate: hr,
        oxygenSaturation: o2,
        temperature: temp,
        bmi,
      },
      labResults: {
        cholesterol: {
          total: totalChol,
          ldl,
          hdl,
        },
        bloodSugar,
        hba1c: profile === 'high' ? rand(6.6, 9.2) : profile === 'moderate' ? rand(5.8, 6.8) : rand(4.9, 5.7),
        bun: profile === 'high' ? rand(20, 38) : rand(10, 24),
        creatinine: profile === 'high' ? rand(1.1, 2.0) : rand(0.7, 1.3),
        triglycerides: profile === 'high' ? rand(180, 320) : profile === 'moderate' ? rand(130, 210) : rand(80, 160),
      },
      lifestyle: {
        age,
        smokingStatus,
        diabetesStatus,
        familyHistory: profile !== 'low',
      },
      wearable: {
        aqi,
        stressScore: wearableSeries[wearableSeries.length - 1].data.stressScore,
        sleepHours: wearableSeries[wearableSeries.length - 1].data.sleepDuration,
        steps: wearableSeries[wearableSeries.length - 1].data.steps,
        heartRate: wearableSeries[wearableSeries.length - 1].data.heartRate,
        oxygenLevel: wearableSeries[wearableSeries.length - 1].data.oxygenLevel,
      },
      reportExtract: buildReportExtract(profile),
    },
    wearableData: {
      timestamp: new Date(),
      data: {
        heartRate: wearableSeries[wearableSeries.length - 1].data.heartRate,
        oxygenLevel: wearableSeries[wearableSeries.length - 1].data.oxygenLevel,
        skinTemp: temp,
        aqi,
        stressScore: wearableSeries[wearableSeries.length - 1].data.stressScore,
        sleepHours: wearableSeries[wearableSeries.length - 1].data.sleepDuration,
        steps: wearableSeries[wearableSeries.length - 1].data.steps,
      },
    },
    wearableSeries,
    prescriptionInsights: {
      hasActivePrescriptions: profile !== 'low',
      prescriptionRiskScore: profile === 'high' ? randInt(60, 90) : profile === 'moderate' ? randInt(35, 65) : randInt(10, 35),
      recommendations: profile === 'high' ? ['Cardiology consult', 'BP management'] : [],
    },
    historicalRecords: Array.from({ length: profile === 'high' ? 10 : profile === 'moderate' ? 7 : 4 }, () => ({ ok: true })),
  };

  // Synthetic ground truth label for integration sanity-check only.
  const expectedHighRisk = profile === 'high' ? 1 : 0;

  return {
    patientId: `RND-${String(index + 1).padStart(3, '0')}`,
    profile,
    expectedHighRisk,
    allData,
  };
}

function getTopRisk(riskMetrics) {
  const sorted = Object.entries(riskMetrics).sort((a, b) => b[1].probability - a[1].probability);
  const [disease, data] = sorted[0];
  return { disease, probability: data.probability, level: data.riskLevel };
}

async function main() {
  const N = 20;
  const batch = Array.from({ length: N }, (_, i) => generatePatient(i));

  let correct = 0;
  let sumConfidence = 0;
  let sumCompleteness = 0;

  console.log('=== Random Patient Dashboard Integration Test ===');
  console.log(`Patients generated: ${N}`);
  console.log('Using integration: reportExtract + wearable real-time + clinical/lab/lifestyle\n');

  for (const item of batch) {
    const riskMetrics = calculateEnhancedRisk(item.allData);
    const accuracyMetrics = calculateAccuracyMetrics(item.allData, riskMetrics);
    const recommendations = generateComprehensiveRecommendations(riskMetrics, item.allData.prescriptionInsights, item.allData);
    const top = getTopRisk(riskMetrics);

    const predictedHighRisk = top.probability >= 0.6 ? 1 : 0;
    if (predictedHighRisk === item.expectedHighRisk) {
      correct += 1;
    }

    sumConfidence += accuracyMetrics.confidenceScore;
    sumCompleteness += accuracyMetrics.dataCompletenessPercentage;

    console.log(
      `${item.patientId} | profile=${item.profile.padEnd(8)} | top=${top.disease.padEnd(20)} | p=${(top.probability * 100).toFixed(1)}% | level=${top.level.padEnd(8)} | completeness=${accuracyMetrics.dataCompletenessPercentage}% | confidence=${accuracyMetrics.confidenceScore}% | recs=${recommendations.length}`
    );
  }

  const syntheticAccuracy = (correct / N) * 100;
  const avgConfidence = sumConfidence / N;
  const avgCompleteness = sumCompleteness / N;

  console.log('\n=== Summary ===');
  console.log(`Synthetic label agreement accuracy: ${syntheticAccuracy.toFixed(2)}%`);
  console.log(`Average data completeness: ${avgCompleteness.toFixed(2)}%`);
  console.log(`Average confidence score: ${avgConfidence.toFixed(2)}%`);
  console.log('Note: Synthetic accuracy is a simulation sanity-check, not clinical ground-truth performance.');
}

main().catch((err) => {
  console.error('Integration test failed:', err);
  process.exit(1);
});
