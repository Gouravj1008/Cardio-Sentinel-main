/**
 * Digital Twin Routes
 * POST   /api/digital-twin/initialize/:patientId          - Initialize patient's digital twin
 * POST   /api/digital-twin/simulate-medication/:patientId  - Simulate medication effects
 * GET    /api/digital-twin/predict-decompensation/:patientId - Predict 72-hour cardiac risk
 * POST   /api/digital-twin/compare-scenarios/:patientId    - Compare treatment scenarios
 * GET    /api/digital-twin/status/:patientId              - Get digital twin status
 * GET    /api/digital-twin/report/:patientId              - Generate analysis report
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  initializeDigitalTwin,
  simulateMedicationEffect,
  predictDecompensation,
  compareScenarios,
  getDigitalTwinStatus,
  generateReport,
} = require('../controllers/digitalTwinController');

// All routes require JWT authentication
router.use(protect);

// Initialize digital twin with patient's health data
router.post('/initialize/:patientId', initializeDigitalTwin);

// Simulate medication effect with 1000 Monte Carlo simulations
router.post('/simulate-medication/:patientId', simulateMedicationEffect);

// Predict cardiac decompensation risk 24-72 hours ahead
router.get('/predict-decompensation/:patientId', predictDecompensation);

// Compare multiple treatment scenarios
router.post('/compare-scenarios/:patientId', compareScenarios);

// Get current digital twin status and metrics
router.get('/status/:patientId', getDigitalTwinStatus);

// Generate comprehensive analysis report
router.get('/report/:patientId', generateReport);

module.exports = router;
