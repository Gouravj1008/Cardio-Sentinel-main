// backend/routes/doctorRoutes.js
const express = require('express');
const {
  getDoctorPatients,
  getPatientTimeline,
  getPatientSummary,
  createPatient,
  requestPatientLinkOtp,
  verifyPatientLinkOtp,
  createTextPrescription,
  getPatientPrescriptionHistory,
  updateDoctorProfile
} = require('../controllers/doctorController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('doctor'));

router.put('/profile', updateDoctorProfile);
router.get('/patients', getDoctorPatients);
router.post('/patients', createPatient);
router.post('/patients/link/request-otp', requestPatientLinkOtp);
router.post('/patients/link/verify-otp', verifyPatientLinkOtp);
router.post('/patients/:patientId/prescriptions/text', createTextPrescription);
router.get('/patients/:patientId/prescriptions', getPatientPrescriptionHistory);
router.get('/patients/:patientId/timeline', getPatientTimeline);
router.get('/patients/:patientId/summary', getPatientSummary);

module.exports = router;

