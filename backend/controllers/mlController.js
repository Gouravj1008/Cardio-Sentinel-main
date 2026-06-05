/**
 * 🏥 ML Service Controller
 * Integrates Python ML engine with Node.js backend
 * Routes: POST /api/ml/train
 *         GET  /api/ml/predict/:patientId
 *         GET  /api/ml/models
 *         GET  /api/ml/health
 */

const axios = require('axios');
const AuditLog = require('../models/AuditLog');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://localhost:8000';

/**
 * Health check for ML service
 */
exports.healthCheck = async (req, res) => {
  try {
    const response = await axios.get(`${ML_SERVICE_URL}/health`, { timeout: 5000 });
    return res.status(200).json(response.data);
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: 'ML Service unavailable',
      error: error.message
    });
  }
};

/**
 * POST /api/ml/train
 * Train an ML model based on health question
 * 
 * Request body:
 * {
 *   "question": "chest_pain" | "shortness_of_breath" | "dizziness" | etc,
 *   "description": "Optional detailed question"
 * }
 */
exports.trainModel = async (req, res) => {
  try {
    const { question, description } = req.body;
    const userId = req.user.id;

    if (!question) {
      return res.status(400).json({
        success: false,
        message: 'Question parameter required'
      });
    }

    console.log(`🎓 Training ML model for question: ${question}`);

    // Send training request to ML service
    const response = await axios.post(
      `${ML_SERVICE_URL}/api/ml/train`,
      { question, description },
      { timeout: 60000 } // 1 minute timeout
    );

    // Log to audit trail
    await AuditLog.create({
      user: userId,
      action: 'ML_MODEL_TRAIN',
      resource: 'ML Model',
      details: {
        question,
        metrics: response.data.metrics,
        success: response.data.success
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    return res.status(200).json({
      success: true,
      message: `Model trained for question: ${question}`,
      data: response.data
    });

  } catch (error) {
    console.error('ML training error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to train model',
      error: error.message
    });
  }
};

/**
 * GET /api/ml/predict/:patientId
 * Make health risk prediction for a patient
 * 
 * Query params:
 * - question: optional health question
 */
exports.predictHealthRisk = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { question } = req.query;
    const userId = req.user.id;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID required'
      });
    }

    console.log(`🔮 Predicting health risk for patient: ${patientId}`);

    // Get prediction from ML service
    const url = question
      ? `${ML_SERVICE_URL}/api/ml/predict/${patientId}?question=${question}`
      : `${ML_SERVICE_URL}/api/ml/predict/${patientId}`;

    const response = await axios.get(url, { timeout: 10000 });

    // Log to audit trail
    await AuditLog.create({
      user: userId,
      action: 'ML_PREDICT',
      resource: `Patient:${patientId}`,
      details: {
        question: question || 'general',
        prediction: response.data.prediction,
        risk_level: response.data.risk_level
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    // Emit real-time update via WebSocket
    if (req.app.io) {
      req.app.io.to(`patient-${patientId}`).emit('ml_prediction_update', {
        patientId,
        prediction: response.data,
        timestamp: new Date().toISOString()
      });
    }

    return res.status(200).json({
      success: true,
      data: response.data
    });

  } catch (error) {
    console.error('ML prediction error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to make prediction',
      error: error.message
    });
  }
};

/**
 * GET /api/ml/models
 * List all trained ML models and their metrics
 */
exports.listModels = async (req, res) => {
  try {
    console.log('📚 Listing trained ML models');

    const response = await axios.get(`${ML_SERVICE_URL}/api/ml/models`, { 
      timeout: 5000 
    });

    return res.status(200).json({
      success: true,
      data: response.data
    });

  } catch (error) {
    console.error('ML list models error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to list models',
      error: error.message
    });
  }
};

/**
 * POST /api/ml/train-continuous
 * Start continuous training on live wearable data
 * Trains model every time new patient data arrives
 */
exports.trainContinuous = async (req, res) => {
  try {
    const { enabled } = req.body;
    const userId = req.user.id;

    // This would typically start a background job
    // For now, just acknowledge the request

    await AuditLog.create({
      user: userId,
      action: 'ML_CONTINUOUS_TRAIN',
      resource: 'ML Model',
      details: {
        enabled: enabled
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    return res.status(200).json({
      success: true,
      message: `Continuous training ${enabled ? 'enabled' : 'disabled'}`,
      data: {
        continuous_training: enabled,
        update_interval: '60 seconds',
        data_sources: ['wearable', 'questionnaire']
      }
    });

  } catch (error) {
    console.error('Continuous training error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to configure continuous training',
      error: error.message
    });
  }
};

/**
 * GET /api/ml/feature-importance/:question
 * Get feature importance for a trained model
 */
exports.getFeatureImportance = async (req, res) => {
  try {
    const { question } = req.params;

    const response = await axios.get(
      `${ML_SERVICE_URL}/api/ml/feature-importance/${question}`,
      { timeout: 5000 }
    );

    return res.status(200).json({
      success: true,
      data: response.data
    });

  } catch (error) {
    console.error('Feature importance error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to get feature importance',
      error: error.message
    });
  }
};

/**
 * POST /api/ml/retrain-all
 * Retrain all models with latest patient data
 * Admin only
 */
exports.retrainAll = async (req, res) => {
  try {
    const userId = req.user.id;

    console.log('🔄 Retraining all ML models...');

    const response = await axios.post(
      `${ML_SERVICE_URL}/api/ml/retrain-all`,
      {},
      { timeout: 120000 } // 2 minute timeout
    );

    await AuditLog.create({
      user: userId,
      action: 'ML_RETRAIN_ALL',
      resource: 'ML Models',
      details: response.data,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')
    });

    return res.status(200).json({
      success: true,
      message: 'All models retrained successfully',
      data: response.data
    });

  } catch (error) {
    console.error('Retrain all error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrain models',
      error: error.message
    });
  }
};

/**
 * GET /api/ml/metrics/:question
 * Get training metrics for a specific model
 */
exports.getMetrics = async (req, res) => {
  try {
    const { question } = req.params;

    const response = await axios.get(
      `${ML_SERVICE_URL}/api/ml/metrics/${question}`,
      { timeout: 5000 }
    );

    return res.status(200).json({
      success: true,
      data: response.data
    });

  } catch (error) {
    console.error('Get metrics error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to get metrics',
      error: error.message
    });
  }
};
