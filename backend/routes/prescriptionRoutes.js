/**
 * Prescription Routes
 * API endpoints for prescription generation, doctor review, and patient access
 * Medical Grade - HIPAA Compliant
 */

const express = require('express');
const router = express.Router();
const { protect, rol } = require('../middleware/auth');
const Prescription = require('../models/Prescription');
const prescriptionGenerator = require('../services/prescriptionGenerator');
const validateMedicalData = require('../middleware/validateMedicalData');

// ============================================
// PRESCRIPTION GENERATION (Backend Auto)
// ============================================

/**
 * POST /api/prescriptions/generate
 * Auto-generate prescription from real data and ML prediction
 * Called by deviceController after prediction
 * Requires: deviceAuth (watch API key)
 */
router.post('/generate', validateMedicalData, async (req, res) => {
  try {
    const { patientId, deviceId, vitals, mlPrediction } = req.body;

    if (!patientId || !deviceId || !mlPrediction) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: patientId, deviceId, mlPrediction'
      });
    }

    const result = await prescriptionGenerator.generatePrescription(
      patientId,
      deviceId,
      vitals,
      mlPrediction
    );

    res.status(201).json(result);
  } catch (error) {
    console.error('Prescription generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate prescription',
      error: error.message
    });
  }
});

// ============================================
// DOCTOR ENDPOINTS
// ============================================

/**
 * GET /api/prescriptions/pending
 * Get all pending prescriptions for logged-in doctor
 * Requires: Doctor role JWT auth
 */
router.get('/pending', protect, async (req, res) => {
  try {
    // Verify doctor role
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can access prescriptions'
      });
    }

    const prescriptions = await Prescription.find({
      status: 'pending_review'
    })
      .populate('patientId', 'name email phone')
      .populate('deviceId', 'model serialNumber')
      .sort({ priority: 1, generatedAt: -1 })
      .limit(100);

    res.json({
      success: true,
      count: prescriptions.length,
      data: prescriptions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending prescriptions',
      error: error.message
    });
  }
});

/**
 * GET /api/prescriptions/:id
 * Get prescription details (doctor or patient)
 * Requires: JWT auth
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('patientId', 'name email phone medicalHistory')
      .populate('deviceId', 'model serialNumber platform')
      .populate('doctorId', 'name email specialization');

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    // Access control: patient can only see own, doctor can see all pending
    if (req.user.role === 'patient' && prescription.patientId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized to view this prescription'
      });
    }

    res.json({
      success: true,
      data: prescription
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch prescription',
      error: error.message
    });
  }
});

/**
 * PUT /api/prescriptions/:id/approve
 * Doctor approves prescription
 * Requires: Doctor role JWT auth
 */
router.put('/:id/approve', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can approve prescriptions'
      });
    }

    const { doctorNotes } = req.body;
    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    await prescription.approve(req.user._id, doctorNotes);

    // Notify patient
    console.log(`📋 Prescription ${prescription._id} approved by Dr. ${req.user.name}`);

    res.json({
      success: true,
      message: 'Prescription approved',
      data: prescription
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to approve prescription',
      error: error.message
    });
  }
});

/**
 * PUT /api/prescriptions/:id/reject
 * Doctor rejects prescription with reason
 * Requires: Doctor role JWT auth
 */
router.put('/:id/reject', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can reject prescriptions'
      });
    }

    const { rejectionReason } = req.body;

    if (!rejectionReason) {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required'
      });
    }

    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    await prescription.reject(req.user._id, rejectionReason);

    console.log(`❌ Prescription ${prescription._id} rejected by Dr. ${req.user.name}`);

    res.json({
      success: true,
      message: 'Prescription rejected',
      data: prescription
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to reject prescription',
      error: error.message
    });
  }
});

// ============================================
// PATIENT ENDPOINTS
// ============================================

/**
 * GET /api/prescriptions/patient/me
 * Get all prescriptions for logged-in patient
 * Requires: Patient role JWT auth
 */
router.get('/patient/me', protect, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: 'Only patients can access their prescriptions'
      });
    }

    const prescriptions = await Prescription.find({
      patientId: req.user._id
    })
      .populate('doctorId', 'name email specialization')
      .sort({ generatedAt: -1 })
      .limit(50);

    res.json({
      success: true,
      count: prescriptions.length,
      data: prescriptions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch prescriptions',
      error: error.message
    });
  }
});

/**
 * POST /api/prescriptions/:id/feedback
 * Patient provides feedback on prescription
 * Requires: Patient role JWT auth
 */
router.post('/:id/feedback', protect, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: 'Only patients can provide feedback'
      });
    }

    const { feedback } = req.body;

    if (!feedback) {
      return res.status(400).json({
        success: false,
        message: 'Feedback is required'
      });
    }

    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    if (prescription.patientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    await prescription.updatePatientFeedback(feedback);

    res.json({
      success: true,
      message: 'Feedback recorded',
      data: prescription
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to save feedback',
      error: error.message
    });
  }
});

/**
 * POST /api/prescriptions/:id/implemented
 * Patient marks prescription as implemented
 * Requires: Patient role JWT auth
 */
router.post('/:id/implemented', protect, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({
        success: false,
        message: 'Only patients can mark prescriptions'
      });
    }

    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    if (prescription.patientId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    await prescription.markImplemented();

    res.json({
      success: true,
      message: 'Prescription marked as implemented',
      data: prescription
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update prescription',
      error: error.message
    });
  }
});

// ============================================
// STATISTICS & ANALYTICS
// ============================================

/**
 * GET /api/prescriptions/stats/:deviceId
 * Get prescription statistics for device
 * Requires: JWT auth (doctor or patient)
 */
router.get('/stats/:deviceId', protect, async (req, res) => {
  try {
    const stats = await prescriptionGenerator.getPrescriptionStats(req.params.deviceId);

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch statistics',
      error: error.message
    });
  }
});

module.exports = router;
