/**
 * ML Service Routes
 * Endpoints for dynamic model training and predictions
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const mlController = require('../controllers/mlController');

// Public endpoints
router.get('/health', mlController.healthCheck);

// Protected endpoints - require authentication
router.use(protect);

// Model training
router.post('/train', mlController.trainModel);
router.post('/train-continuous', mlController.trainContinuous);
router.post('/retrain-all', authorize('admin'), mlController.retrainAll);

// Predictions
router.get('/predict/:patientId', mlController.predictHealthRisk);

// Model management
router.get('/models', mlController.listModels);
router.get('/metrics/:question', mlController.getMetrics);
router.get('/feature-importance/:question', mlController.getFeatureImportance);

module.exports = router;
