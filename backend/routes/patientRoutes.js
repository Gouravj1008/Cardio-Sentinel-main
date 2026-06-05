const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const { getProfile, updateProfile, getLatestApprovedPrescription, getPrescriptionHistory, getReportHistory, getDoctorLiveAdvice } = require('../controllers/patientController');

const router = express.Router();

router.get('/profile', protect, authorize('patient'), getProfile);
router.put('/profile', protect, authorize('patient'), updateProfile);
router.get('/prescriptions/latest', protect, authorize('patient'), getLatestApprovedPrescription);
router.get('/prescriptions/history', protect, authorize('patient'), getPrescriptionHistory);
router.get('/reports/history', protect, authorize('patient'), getReportHistory);
router.get('/doctor-advice', protect, authorize('patient'), getDoctorLiveAdvice);

module.exports = router;
