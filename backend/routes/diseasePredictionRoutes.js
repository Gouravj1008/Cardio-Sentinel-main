// backend/routes/diseasePredictionRoutes.js
// Disease prediction and health profile routes

const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const diseasePredictionController = require('../controllers/diseasePredictionController');

const router = express.Router();

// ========== DEVICE COMPANION BARE-METAL BINDINGS (NO JWT REQUIRED) ==========
// These routes explicitly allow standalone hardware (like Arduino, Swift WatchApps, or the HTML companion)
// to stream data natively without needing an active JWT session.
router.post('/companion-future-predict', async (req, res, next) => {
  if (!req.body.patientId) return res.status(400).json({ success: false, message: "Missing patientId" });
  req.user = { id: req.body.patientId, _id: req.body.patientId }; // Mock JWT user object for the controllers
  return diseasePredictionController.futureDiseasePrediction(req, res, next);
});

// Requires authentication for standard web UI actions
router.use(protect);

// Disease Prediction Endpoints
router.get(
  '/datasets',
  diseasePredictionController.getAvailableDatasets
);

router.get(
  '/model-status',
  diseasePredictionController.getModelStatus
);

router.get(
  '/live-model-status',
  diseasePredictionController.getLiveModelStatus
);

router.get(
  '/environment',
  authorize('patient'),
  diseasePredictionController.getEnvironmentalContext
);

router.post(
  '/predict-disease',
  authorize('patient'),
  diseasePredictionController.predictFutureDisease
);

router.post(
  '/quick-predict',
  diseasePredictionController.quickPredict
);

// Health Profile Endpoints
router.get(
  '/profile',
  authorize('patient'),
  diseasePredictionController.getHealthProfile
);

router.get(
  '/prediction-history',
  authorize('patient'),
  diseasePredictionController.getPredictionHistory
);

router.get(
  '/disease-trends',
  authorize('patient'),
  diseasePredictionController.getDiseaseTrends
);

router.post(
  '/save-report',
  authorize('patient'),
  diseasePredictionController.saveReportToProfile
);

// ========== NEW COMPREHENSIVE PREDICTION ENGINE ROUTES ==========

// Comprehensive prediction with all data sources combined
router.post(
  '/comprehensive-predict',
  authorize('patient'),
  diseasePredictionController.comprehensivePrediction
);

// Patient dashboard with visualizations
router.get(
  '/patient-dashboard/:patientId',
  authorize('patient'),
  diseasePredictionController.getPatientDashboard
);

// Doctor view of patient (comprehensive)
router.post(
  '/doctor-view/:patientId',
  authorize('doctor', 'admin'),
  diseasePredictionController.getDoctorPatientView
);

// Batch predictions for multiple patients
router.post(
  '/batch-predict',
  authorize('doctor', 'admin'),
  diseasePredictionController.batchPredict
);

// ========== NEW FUTURE DISEASE PREDICTION ENDPOINTS ==========

// Comprehensive future disease prediction using all data sources
router.post(
  '/future-predict',
  authorize('patient'),
  diseasePredictionController.futureDiseasePrediction
);

// Get prediction analysis history
router.get(
  '/analysis-history',
  authorize('patient'),
  diseasePredictionController.getPredictionAnalysisHistory
);

// Generate comprehensive prediction report
router.post(
  '/generate-report',
  authorize('patient'),
  diseasePredictionController.generatePredictionReport
);

module.exports = router;
