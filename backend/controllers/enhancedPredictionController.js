/**
 * Enhanced Disease Prediction Controller
 * 
 * Integrates:
 * 1. ML-trained models (500 sample dataset)
 * 2. Rule-based disease prediction
 * 3. Extracted data analysis
 * 4. Confidence metrics and model performance
 */

const HealthRecord = require('../models/HealthRecord');
const User = require('../models/User');
const diseasePredictionService = require('../services/diseasePredictionService');
const mlIntegrationService = require('../services/mlIntegrationService');

async function predictDiseaseEnhanced(req, res) {
  try {
    const { vitals, wearable, labs, lifestyle } = req.body;
    const patientId = req.user.id;

    // Validate input
    if (!vitals || Object.keys(vitals).length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Vital signs are required',
        required_fields: ['systolic', 'diastolic', 'heartRate', 'oxygenSaturation']
      });
    }

    // 1. Get ML Model predictions
    const mlPrediction = await mlIntegrationService.predictHeartDiseaseML(
      vitals,
      labs || {},
      lifestyle || {}
    );

    // 2. Get rule-based disease predictions
    const rulePredictions = diseasePredictionService.predictDisease(
      vitals,
      wearable || {},
      labs || {},
      lifestyle || {}
    );

    // 3. Get overall risk using rule-based method
    const overallRisk = diseasePredictionService.getOverallRisk(rulePredictions);

    // 4. Format extracted data
    const extractedData = {
      vital_signs: {
        systolic_bp: { value: vitals.systolic, unit: 'mmHg', status: vitals.systolic > 140 ? 'high' : vitals.systolic < 90 ? 'low' : 'normal' },
        diastolic_bp: { value: vitals.diastolic, unit: 'mmHg', status: vitals.diastolic > 90 ? 'high' : vitals.diastolic < 60 ? 'low' : 'normal' },
        heart_rate: { value: vitals.heartRate, unit: 'bpm', status: vitals.heartRate > 100 ? 'elevated' : vitals.heartRate < 60 ? 'low' : 'normal' },
        oxygen_saturation: { value: vitals.oxygenSaturation, unit: '%', status: vitals.oxygenSaturation >= 95 ? 'normal' : 'abnormal' },
        temperature: { value: vitals.temperature, unit: '°C', status: vitals.temperature > 37.5 ? 'fever' : vitals.temperature < 35 ? 'hypothermia' : 'normal' },
        bmi: { value: vitals.bmi, unit: 'kg/m²', status: vitals.bmi < 18.5 ? 'underweight' : vitals.bmi < 25 ? 'normal' : vitals.bmi < 30 ? 'overweight' : 'obese' }
      },
      lab_results: labs ? {
        cholesterol: { value: labs.cholesterol, unit: 'mg/dL', status: labs.cholesterol < 200 ? 'normal' : labs.cholesterol < 240 ? 'borderline' : 'high' },
        ldl: { value: labs.ldl, unit: 'mg/dL', status: labs.ldl < 100 ? 'optimal' : labs.ldl < 130 ? 'near_optimal' : 'high' },
        hdl: { value: labs.hdl, unit: 'mg/dL', status: labs.hdl > 60 ? 'optimal' : 'low' },
        triglycerides: { value: labs.triglycerides, unit: 'mg/dL', status: labs.triglycerides < 150 ? 'normal' : 'high' },
        blood_sugar: { value: labs.bloodSugar, unit: 'mg/dL', status: labs.bloodSugar < 100 ? 'normal' : labs.bloodSugar < 126 ? 'impaired' : 'diabetic' },
        hba1c: { value: labs.hba1c, unit: '%', status: labs.hba1c < 5.7 ? 'normal' : labs.hba1c < 6.5 ? 'prediabetic' : 'diabetic' }
      } : null,
      environmental_factors: wearable ? {
        aqi: { value: wearable.aqi, unit: 'index', status: wearable.aqi <= 50 ? 'good' : wearable.aqi <= 100 ? 'moderate' : wearable.aqi <= 150 ? 'unhealthy_sensitive' : 'unhealthy' },
        ambient_temperature: { value: wearable.temperature, unit: '°C', status: wearable.temperature > 40 ? 'critical_heat' : wearable.temperature < 0 ? 'critical_cold' : 'normal' },
        humidity: { value: wearable.humidity, unit: '%', status: wearable.humidity > 80 ? 'high' : wearable.humidity < 30 ? 'low' : 'normal' }
      } : null,
      wearable_metrics: wearable ? {
        steps: { value: wearable.steps || 0, unit: 'steps', status: wearable.steps < 5000 ? 'sedentary' : wearable.steps < 10000 ? 'moderate' : 'active' },
        sleep_hours: { value: wearable.sleepHours || 0, unit: 'hours', status: wearable.sleepHours < 7 ? 'insufficient' : wearable.sleepHours > 9 ? 'excessive' : 'normal' },
        stress_score: { value: wearable.stressScore || 0, unit: '/100', status: wearable.stressScore > 80 ? 'high' : wearable.stressScore > 50 ? 'moderate' : 'low' }
      } : null,
      lifestyle_factors: lifestyle ? {
        age: { value: lifestyle.age, unit: 'years' },
        smoking: { status: lifestyle.smoking || 'never' },
        family_history: { present: lifestyle.familyHistory || false },
        diabetes: { present: lifestyle.diabetes || false },
        activity_level: { level: lifestyle.activityLevel || 'moderate' }
      } : null
    };

    // 5. Combine predictions
    const combinedPrediction = {
      timestamp: new Date(),
      patient_id: patientId,
      data_sources: {
        rule_based: true,
        ml_model: mlPrediction.success,
        ml_model_info: mlPrediction.success ? {
          accuracy: mlPrediction.model_accuracy,
          auc_score: mlPrediction.model_auc,
          training_samples: 500,
          positive_rate: 0.362
        } : null
      },
      extracted_data: extractedData,
      predictions: {
        rule_based_top_threats: overallRisk.topThreats,
        rule_based_overall_risk: overallRisk.overallRiskLevel,
        ml_heart_disease_risk: mlPrediction.success ? {
          probability: mlPrediction.proba_disease,
          prediction: mlPrediction.prediction === 1 ? 'high_risk' : 'low_risk',
          confidence: mlPrediction.confidence,
          interpretation: mlPrediction.interpretation
        } : null,
        all_disease_risks: Object.entries(rulePredictions).map(([disease, data]) => ({
          disease: disease.charAt(0).toUpperCase() + disease.slice(1),
          risk_score: data.risk,
          probability: data.probability,
          triggers: data.triggers,
          interventions: data.interventions
        }))
      },
      risk_summary: {
        overall_risk_level: overallRisk.overallRiskLevel,
        requires_intervention: overallRisk.requiresIntervention,
        top_3_threats: overallRisk.topThreats.map(t => ({
          disease: t.name,
          risk_score: t.risk,
          probability: t.probability
        }))
      },
      recommendations: generateRecommendations(overallRisk.topThreats, extractedData),
      model_metadata: {
        ml_model_version: '500_sample',
        ml_model_threshold: mlPrediction.threshold || 0.5,
        rule_based_version: '1.0'
      }
    };

    // 6. Save to database
    const healthRecord = new HealthRecord({
      patient: patientId,
      vitals,
      wearable,
      labs,
      lifestyle,
      predictions: {
        diseases: combinedPrediction.predictions.all_disease_risks,
        overallRiskLevel: combinedPrediction.risk_summary.overall_risk_level,
        topThreats: combinedPrediction.predictions.rule_based_top_threats,
        mlPredictions: mlPrediction.success ? {
          heartDiseaseRisk: combinedPrediction.predictions.ml_heart_disease_risk
        } : null
      },
      extractedData: extractedData,
      analysis: {
        dataQuality: 'good',
        analysisMethod: 'hybrid_rule_based_ml',
        confidence: mlPrediction.success ? mlPrediction.confidence : 0.7
      }
    });

    const savedRecord = await healthRecord.save();

    // 7. Update user profile
    await User.findByIdAndUpdate(
      patientId,
      {
        $set: {
          'healthProfile.latestPrediction': {
            overallRiskLevel: combinedPrediction.risk_summary.overall_risk_level,
            topThreats: combinedPrediction.predictions.rule_based_top_threats.map(t => t.name),
            timestamp: new Date(),
            recordId: savedRecord._id,
            mlIntegrated: mlPrediction.success
          }
        }
      },
      { new: true }
    );

    // Return detailed response
    return res.status(200).json({
      success: true,
      recordId: savedRecord._id,
      ...combinedPrediction
    });

  } catch (error) {
    console.error('Enhanced prediction error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to generate enhanced prediction',
      message: error.message
    });
  }
}

function generateRecommendations(topThreats, extractedData) {
  const recommendations = [];

  topThreats.forEach(threat => {
    if (threat.risk > 70) {
      recommendations.push({
        priority: 'critical',
        type: 'medical_consultation',
        text: `Immediate medical consultation recommended for ${threat.name}`
      });
    }

    if (threat.interventions) {
      threat.interventions.forEach(intervention => {
        recommendations.push({
          priority: threat.risk > 60 ? 'high' : 'medium',
          type: 'lifestyle',
          text: intervention
        });
      });
    }
  });

  // Add data-specific recommendations
  if (extractedData.vital_signs?.heart_rate?.status === 'elevated') {
    recommendations.push({
      priority: 'high',
      type: 'monitoring',
      text: 'Monitor heart rate regularly - currently elevated'
    });
  }

  if (extractedData.lab_results?.blood_glucose?.status === 'diabetic') {
    recommendations.push({
      priority: 'high',
      type: 'screening',
      text: 'Blood glucose is in diabetic range - consult endocrinologist'
    });
  }

  return recommendations.slice(0, 10); // Limit to top 10 recommendations
}

module.exports = {
  predictDiseaseEnhanced
};
