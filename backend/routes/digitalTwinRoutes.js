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
const DoctorPatient = require('../models/DoctorPatient');
const {
  PLANS,
  TOKEN_COSTS,
  getSubscriptionStatus
} = require('../services/digitalTwinSubscriptionService');
const {
  initializeDigitalTwin,
  simulateMedicationEffect,
  predictDecompensation,
  compareScenarios,
  getDigitalTwinStatus,
  generateReport,
} = require('../controllers/digitalTwinController');

router.get('/subscription/plans', (_req, res) => {
  res.json({
    success: true,
    data: {
      plans: Object.values(PLANS),
      tokenCosts: TOKEN_COSTS,
      disclaimer: 'Digital twin outputs are heuristic decision-support analyses and are not clinically validated diagnoses.'
    }
  });
});

// All routes require JWT authentication
router.use(protect);

router.get('/subscription/status', async (req, res, next) => {
  try {
    const status = await getSubscriptionStatus(req.user.id);
    res.json({ success: true, data: status });
  } catch (error) {
    next(error);
  }
});

router.use('/:operation/:patientId', async (req, res, next) => {
  try {
    const patientId = String(req.params.patientId || '');
    const requesterId = String(req.user.id || req.user._id || '');

    if (req.user.role === 'admin' || (req.user.role === 'patient' && requesterId === patientId)) {
      return next();
    }

    if (req.user.role === 'doctor') {
      const linked = await DoctorPatient.exists({ doctor: requesterId, patient: patientId });
      if (linked) return next();
    }

    return res.status(403).json({
      success: false,
      message: 'Not authorized to access this patient digital twin'
    });
  } catch (error) {
    next(error);
  }
});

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
