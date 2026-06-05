// backend/services/diseasePredictionService.js
// Advanced disease prediction using AQI, temperature, health data, and environmental factors

const DISEASE_THRESHOLDS = {
  copd: { aqi: 150, hr: 100, spo2: 92, temp: 35 },
  asthma: { aqi: 100, hr: 95, stress: 70 },
  heartDisease: { sys: 140, dia: 90, ldl: 160, hr: 100 },
  hypertension: { sys: 130, dia: 80 },
  diabetes: { bloodSugar: 126, hba1c: 6.5 },
  stroke: { sys: 160, cholesterol: 240, ldl: 160 },
  pneumonia: { aqi: 200, temp: 38, hr: 110, spo2: 90 },
  lungCancer: { smoking: 1, aqi: 300, exposure: 20 },
  anemia: { hba1c: 7, spo2: 90 },
  hypothermia: { temp: 35 },
  heatStroke: { ambTemp: 40, hr: 120, stress: 90 },
};

function assessRiskFactor(name, value, threshold, isHigherBad = true) {
  if (value == null || threshold == null) return 0;
  
  if (isHigherBad) {
    if (value >= threshold * 1.5) return 30;
    if (value >= threshold * 1.25) return 20;
    if (value >= threshold) return 10;
  } else {
    if (value <= threshold * 0.65) return 30;
    if (value <= threshold * 0.8) return 20;
    if (value <= threshold) return 10;
  }
  return 0;
}

function predictDisease(vitals, wearable, labs, lifestyle) {
  const predictions = {};
  
  // 1. COPD (Chronic Obstructive Pulmonary Disease)
  let copdRisk = 0;
  copdRisk += assessRiskFactor('aqi', wearable?.aqi, 150);
  copdRisk += assessRiskFactor('hr', vitals?.heartRate, 100);
  copdRisk += assessRiskFactor('spo2', vitals?.oxygenSaturation, 92, false);
  copdRisk += assessRiskFactor('temp', vitals?.temperature, 35, false);
  copdRisk += (lifestyle?.smoking === 'current' ? 25 : lifestyle?.smoking === 'former' ? 10 : 0);
  
  predictions.copd = {
    risk: Math.min(100, copdRisk),
    probability: Math.min(0.95, copdRisk / 100),
    triggers: [],
    interventions: []
  };
  
  if (copdRisk >= 50) {
    predictions.copd.triggers.push('High AQI exposure');
    predictions.copd.triggers.push('Low oxygen saturation');
    predictions.copd.interventions.push('Avoid air pollution');
    predictions.copd.interventions.push('Use inhaler as prescribed');
    predictions.copd.interventions.push('Pulmonary function test');
  }

  // 2. ASTHMA
  let asthmaRisk = 0;
  asthmaRisk += assessRiskFactor('aqi', wearable?.aqi, 100);
  asthmaRisk += assessRiskFactor('hr', vitals?.heartRate, 95);
  asthmaRisk += assessRiskFactor('stress', wearable?.stressScore, 70);
  asthmaRisk += (lifestyle?.familyHistory ? 15 : 0);
  
  predictions.asthma = {
    risk: Math.min(100, asthmaRisk),
    probability: Math.min(0.95, asthmaRisk / 100),
    triggers: [],
    interventions: []
  };
  
  if (asthmaRisk >= 40) {
    predictions.asthma.triggers.push('Elevated stress levels');
    predictions.asthma.triggers.push('Poor air quality');
    predictions.asthma.interventions.push('Carry rescue inhaler');
    predictions.asthma.interventions.push('Avoid allergen triggers');
  }

  // 3. HEART DISEASE
  let hdRisk = 0;
  const sys = vitals?.bloodPressure?.systolic || vitals?.systolic;
  const dia = vitals?.bloodPressure?.diastolic || vitals?.diastolic;
  hdRisk += assessRiskFactor('sys', sys, 140);
  hdRisk += assessRiskFactor('dia', dia, 90);
  hdRisk += assessRiskFactor('ldl', labs?.cholesterol?.ldl, 160);
  hdRisk += assessRiskFactor('hr', vitals?.heartRate, 100);
  hdRisk += assessRiskFactor('spo2', vitals?.oxygenSaturation, 94, false);
  hdRisk += (lifestyle?.smoking === 'current' ? 20 : 0);
  hdRisk += (lifestyle?.diabetesStatus === 'yes' ? 25 : 0);
  hdRisk += (lifestyle?.familyHistory ? 15 : 0);
  hdRisk += (wearable?.steps < 3000 ? 10 : 0);
  
  predictions.heartDisease = {
    risk: Math.min(100, hdRisk),
    probability: Math.min(0.99, hdRisk / 100),
    triggers: [],
    interventions: []
  };
  
  if (hdRisk >= 60) {
    predictions.heartDisease.triggers.push('Elevated blood pressure');
    predictions.heartDisease.triggers.push('High LDL cholesterol');
    predictions.heartDisease.triggers.push('Sedentary lifestyle');
    predictions.heartDisease.interventions.push('Start cardio exercise program');
    predictions.heartDisease.interventions.push('Low sodium diet');
    predictions.heartDisease.interventions.push('Consider statin therapy');
    predictions.heartDisease.interventions.push('Regular ECG monitoring');
  }

  // 4. HYPERTENSION
  let htRisk = 0;
  htRisk += assessRiskFactor('sys', sys, 130);
  htRisk += assessRiskFactor('dia', dia, 80);
  htRisk += assessRiskFactor('stress', wearable?.stressScore, 60);
  htRisk += (wearable?.sleep < 6 ? 15 : 0);
  
  predictions.hypertension = {
    risk: Math.min(100, htRisk),
    probability: Math.min(0.95, htRisk / 100),
    triggers: [],
    interventions: []
  };
  
  if (htRisk >= 40) {
    predictions.hypertension.triggers.push('Elevated BP readings');
    predictions.hypertension.interventions.push('DASH diet');
    predictions.hypertension.interventions.push('Stress management');
    predictions.hypertension.interventions.push('Regular monitoring');
  }

  // 5. DIABETES / PREDIABETES
  let dmRisk = 0;
  dmRisk += assessRiskFactor('fbs', labs?.bloodSugar, 126);
  dmRisk += assessRiskFactor('hba1c', labs?.hba1c, 6.5);
  dmRisk += assessRiskFactor('bmi', vitals?.bmi, 25);
  dmRisk += (lifestyle?.familyHistory ? 20 : 0);
  dmRisk += (wearable?.steps < 5000 ? 10 : 0);
  
  predictions.diabetes = {
    risk: Math.min(100, dmRisk),
    probability: Math.min(0.95, dmRisk / 100),
    triggers: [],
    interventions: []
  };
  
  if (dmRisk >= 40) {
    predictions.diabetes.triggers.push('Elevated fasting glucose');
    predictions.diabetes.triggers.push('High HbA1c');
    predictions.diabetes.interventions.push('Glucose monitoring');
    predictions.diabetes.interventions.push('Lifestyle modification');
    predictions.diabetes.interventions.push('Consult endocrinologist');
  }

  // 6. STROKE RISK
  let strokeRisk = 0;
  strokeRisk += assessRiskFactor('sys', sys, 160);
  strokeRisk += assessRiskFactor('chol', labs?.cholesterol?.total, 240);
  strokeRisk += assessRiskFactor('ldl', labs?.cholesterol?.ldl, 160);
  strokeRisk += (lifestyle?.diabetesStatus === 'yes' ? 20 : 0);
  strokeRisk += (lifestyle?.smoking === 'current' ? 15 : 0);
  
  predictions.stroke = {
    risk: Math.min(100, strokeRisk),
    probability: Math.min(0.9, strokeRisk / 100),
    triggers: [],
    interventions: []
  };

  // 7. PNEUMONIA
  let pneumoniaRisk = 0;
  pneumoniaRisk += assessRiskFactor('aqi', wearable?.aqi, 200);
  pneumoniaRisk += assessRiskFactor('temp', vitals?.temperature, 38);
  pneumoniaRisk += assessRiskFactor('hr', vitals?.heartRate, 110);
  pneumoniaRisk += assessRiskFactor('spo2', vitals?.oxygenSaturation, 90, false);
  
  predictions.pneumonia = {
    risk: Math.min(100, pneumoniaRisk),
    probability: Math.min(0.85, pneumoniaRisk / 100),
    triggers: [],
    interventions: []
  };

  // 8. ENVIRONMENTAL HEAT STRESS
  let heatRisk = 0;
  heatRisk += assessRiskFactor('ambTemp', wearable?.ambientTemp, 40);
  heatRisk += assessRiskFactor('hr', vitals?.heartRate, 120);
  heatRisk += assessRiskFactor('stress', wearable?.stressScore, 90);
  heatRisk += (wearable?.humidity > 80 ? 15 : 0);
  
  predictions.heatStroke = {
    risk: Math.min(100, heatRisk),
    probability: Math.min(0.8, heatRisk / 100),
    triggers: [],
    interventions: []
  };

  return predictions;
}

function getOverallRisk(predictions) {
  const values = Object.entries(predictions)
    .filter(([_, v]) => v.risk >= 40)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.risk - a.risk);

  return {
    topThreats: values.slice(0, 3),
    overallRiskLevel: values.length > 0 ? (values[0].risk >= 80 ? 'Critical' : values[0].risk >= 60 ? 'High' : 'Moderate') : 'Low',
    requiresIntervention: values.length > 0,
    allPredictions: predictions
  };
}

module.exports = {
  predictDisease,
  getOverallRisk,
  assessRiskFactor
};
