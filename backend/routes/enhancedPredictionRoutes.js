/**
 * Enhanced Disease Prediction Routes
 * 
 * Endpoints for disease prediction with ML integration and extracted data
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const { predictDiseaseEnhanced } = require('../controllers/enhancedPredictionController');

/**
 * POST /api/disease-prediction/predict-enhanced
 * 
 * Enhanced disease prediction with:
 * - ML model predictions
 * - Extracted data analysis
 * - Confidence metrics
 * - Detailed recommendations
 * 
 * Body:
 * {
 *   vitals: { systolic, diastolic, heartRate, oxygenSaturation, temperature, bmi },
 *   labs: { cholesterol, ldl, hdl, triglycerides, bloodSugar, hba1c },
 *   wearable: { aqi, temperature, humidity, steps, sleepHours, stressScore },
 *   lifestyle: { age, smoking, familyHistory, diabetes, activityLevel }
 * }
 * 
 * Response:
 * {
 *   success: true,
 *   recordId: string,
 *   timestamp: date,
 *   extracted_data: { vital_signs, lab_results, environmental_factors, ... },
 *   predictions: { rule_based_top_threats, ml_heart_disease_risk, all_disease_risks },
 *   risk_summary: { overall_risk_level, top_3_threats },
 *   recommendations: [ { priority, type, text } ],
 *   model_metadata: { ml_model_version, rule_based_version }
 * }
 */
router.post(
  '/predict-enhanced',
  protect,
  authorize('patient'),
  predictDiseaseEnhanced
);

module.exports = router;
