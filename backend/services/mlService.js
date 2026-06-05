// backend/services/mlService.js
// 14-domain cardiovascular risk engine — WHO / ACC-AHA 2019 / Framingham aligned
// Single source of truth: all scoring goes through here.

exports.analyzeHealthRecord = (recordData) => {
  const { vitals = {}, labResults = {}, lifestyle = {}, wearable = {} } = recordData;

  const sys = vitals?.bloodPressure?.systolic;
  const dia = vitals?.bloodPressure?.diastolic;
  const hr = vitals?.heartRate;
  const spo2 = vitals?.oxygenSaturation;
  const bmi = vitals?.bmi || (() => {
    const w = vitals?.weight, h = vitals?.height;
    return (w && h) ? w / Math.pow(h / 100, 2) : null;
  })();

  const ldl = labResults?.cholesterol?.ldl;
  const hdl = labResults?.cholesterol?.hdl;
  const fbs = labResults?.bloodSugar;
  const hba1c = labResults?.hba1c;

  const smoking = lifestyle?.smokingStatus ?? null;
  const diabetes = lifestyle?.diabetesStatus ?? null;
  const family = lifestyle?.familyHistory === true || lifestyle?.familyHistory === 'yes';

  const steps = wearable?.steps;
  const sleep = wearable?.sleepHours;
  const stress = wearable?.stressScore;
  const aqi = wearable?.aqi;
  const altitude = wearable?.altitude;
  const ambTemp = wearable?.ambientTemp;

  let riskScore = 0;
  const riskFactors = [];
  const recommendations = [];
  let trendDetected = 'Stable baseline.';

  // 1. BLOOD PRESSURE (max 25)
  if (sys != null) {
    if (sys >= 180) { riskScore += 25; riskFactors.push('Hypertensive Crisis'); recommendations.push('Seek emergency care immediately.'); trendDetected = 'Critical BP spike.'; }
    else if (sys >= 160) { riskScore += 20; riskFactors.push('Stage 2 Hypertension'); recommendations.push('Adjust antihypertensive medication urgently.'); }
    else if (sys >= 140 || (dia != null && dia >= 90)) { riskScore += 15; riskFactors.push('Stage 1 Hypertension'); recommendations.push('Reduce sodium to <2g/day. Discuss antihypertensives.'); }
    else if (sys >= 130 || (dia != null && dia >= 85)) { riskScore += 8; riskFactors.push('Elevated BP (Borderline)'); }
  }

  // 2. CHOLESTEROL (max 20)
  let cS = 0;
  if (ldl != null) {
    if (ldl >= 190) { cS = 20; riskFactors.push('Very High LDL (>=190)'); recommendations.push('High-intensity statin therapy indicated.'); }
    else if (ldl >= 160) { cS = 14; riskFactors.push('High LDL Cholesterol'); }
    else if (ldl >= 130) { cS = 8; riskFactors.push('Borderline LDL'); recommendations.push('Mediterranean diet can lower LDL 10-15%.'); }
  }
  if (hdl != null) {
    if (hdl < 40) { cS += 10; riskFactors.push('Low HDL Cholesterol'); }
    else if (hdl >= 60) cS -= 5;
  }
  riskScore += Math.max(0, Math.min(cS, 20));

  // 3. HEART RATE (max 20)
  if (hr != null) {
    if (hr > 130 || hr < 35) { riskScore += 20; riskFactors.push('Critical Arrhythmia Risk'); recommendations.push('ECG required urgently.'); trendDetected = 'Critical arrhythmia indicators.'; }
    else if (hr > 110 || hr < 45) { riskScore += 14; riskFactors.push('Abnormal Heart Rate'); }
    else if (hr > 100) { riskScore += 8; riskFactors.push('Resting Tachycardia'); }
  }

  // 4. SpO2 (max 20)
  if (spo2 != null) {
    if (spo2 < 88) { riskScore += 20; riskFactors.push('Severe Hypoxemia (SpO2 < 88%)'); recommendations.push('Administer O2 immediately. Emergency evaluation.'); trendDetected = 'Critical oxygen drop.'; }
    else if (spo2 < 92) { riskScore += 14; riskFactors.push('Moderate Hypoxemia'); }
    else if (spo2 < 95) { riskScore += 6; riskFactors.push('Mild Low SpO2'); }
  }

  // 5. BMI (max 15)
  if (bmi != null) {
    if (bmi >= 40) { riskScore += 15; riskFactors.push('Class III Obesity'); recommendations.push('Multidisciplinary weight management program recommended.'); }
    else if (bmi >= 35) { riskScore += 12; riskFactors.push('Class II Obesity'); }
    else if (bmi >= 30) { riskScore += 8; riskFactors.push('Obesity'); recommendations.push('5-10% weight loss significantly reduces CVD risk.'); }
    else if (bmi >= 25) { riskScore += 4; riskFactors.push('Overweight'); }
    else if (bmi < 18.5) { riskScore += 5; riskFactors.push('Underweight'); }
  }

  // 6. GLUCOSE (max 20)
  if (diabetes === 'yes' || (fbs != null && fbs >= 126) || (hba1c != null && hba1c >= 6.5)) {
    riskScore += 20; riskFactors.push('Diabetes Mellitus'); recommendations.push('Target HbA1c < 7%. SGLT-2 inhibitors have proven cardiac benefit.');
  } else if (diabetes === 'pre' || (fbs != null && fbs >= 100 && fbs < 126) || (hba1c != null && hba1c >= 5.7 && hba1c < 6.5)) {
    riskScore += 10; riskFactors.push('Pre-Diabetes'); recommendations.push('Lifestyle intervention can reverse pre-diabetes. Reduce refined carbs, lose 5-7% bodyweight.');
  }

  // 7. SMOKING (max 20)
  if (smoking === 'current') { riskScore += 20; riskFactors.push('Active Smoker'); recommendations.push('Quitting reduces CVD risk 50% in 1 year. NRT + varenicline most effective.'); }
  else if (smoking === 'former') { riskScore += 8; riskFactors.push('Former Smoker'); }

  // 8. FAMILY HISTORY (max 15)
  if (family) { riskScore += 15; riskFactors.push('Family History of CVD'); recommendations.push('Earlier lipid screening. Consider coronary calcium score (CAC) imaging.'); }

  // 9. STEPS / ACTIVITY (max 15)
  if (steps != null) {
    if (steps < 3000) { riskScore += 12; riskFactors.push('Extremely Sedentary'); recommendations.push('30 min brisk walking/day reduces heart disease risk by 35%.'); }
    else if (steps < 5000) { riskScore += 7; riskFactors.push('Low Physical Activity'); }
    else if (steps >= 10000) riskScore -= 5;
    else riskScore += 2;
    riskScore = Math.max(0, riskScore);
  }

  // 10. SLEEP (max 8)
  if (sleep != null) {
    if (sleep < 5) { riskScore += 8; riskFactors.push('Severe Sleep Deprivation (<5h)'); recommendations.push('Sleep < 5h is strongly linked to CVD. Prioritise consistent sleep schedule.'); }
    else if (sleep < 6.5) { riskScore += 5; riskFactors.push('Insufficient Sleep'); recommendations.push('Target 7-9h sleep. No screens 1h before bed.'); }
    else if (sleep > 9.5) { riskScore += 4; riskFactors.push('Excessive Sleep'); }
  }

  // 11. STRESS (max 10)
  if (stress != null) {
    if (stress >= 80) { riskScore += 10; riskFactors.push('Severe Chronic Stress (HRV)'); recommendations.push('8-week MBSR reduces cardiac risk ~20%.'); }
    else if (stress >= 60) { riskScore += 6; riskFactors.push('High Stress Score'); }
    else if (stress >= 40) { riskScore += 3; riskFactors.push('Moderate Stress'); }
  }

  // 12. AQI (max 10)
  if (aqi != null) {
    if (aqi > 300) { riskScore += 10; riskFactors.push('Hazardous AQI (>300)'); recommendations.push('Stay indoors with HEPA filtration. PM2.5 enters bloodstream at this level.'); }
    else if (aqi > 200) { riskScore += 8; riskFactors.push('Very Unhealthy AQI'); }
    else if (aqi > 150) { riskScore += 5; riskFactors.push('Unhealthy AQI'); recommendations.push('Wear N95 on high-AQI days.'); }
    else if (aqi > 100) { riskScore += 3; riskFactors.push('Moderate AQI'); }
  }

  // 13. ALTITUDE / TEMPERATURE (max 5)
  if (altitude != null && altitude > 3000) { riskScore += 5; riskFactors.push('High Altitude (>3000m)'); }
  else if (altitude != null && altitude > 2000) riskScore += 2;
  if (ambTemp != null && (ambTemp > 42 || ambTemp < -5)) riskScore += 3;

  // CAP & CLASSIFY
  riskScore = Math.min(100, Math.max(0, Math.round(riskScore)));
  const riskLevel = riskScore >= 70 ? 'Very High' : riskScore >= 50 ? 'High' : riskScore >= 30 ? 'Moderate' : riskScore >= 15 ? 'Low-Moderate' : 'Low';

  if (riskFactors.length === 0) {
    riskFactors.push('No significant immediate risk factors detected.');
    recommendations.push('Routine annual check-ups. Lipid panel after age 35.');
  }

  const trendFinal = riskScore >= 70 ? (trendDetected !== 'Stable baseline.' ? trendDetected : 'Multiple high-risk domains active.') :
    riskScore >= 50 ? (trendDetected !== 'Stable baseline.' ? trendDetected : 'Elevated multi-factor risk trend.') :
    trendDetected;

  let dataPoints = [sys, hr, spo2, ldl, fbs, bmi, steps, sleep].filter(v => v != null).length;
  const confidence = Math.min(98, 40 + dataPoints * 8);

  return { riskScore, riskLevel, trendDetected: trendFinal, riskFactors, recommendations, confidence };
};
