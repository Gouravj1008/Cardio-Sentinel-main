const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const adminController = require('../controllers/adminController');

const router = express.Router();

router.get('/overview', protect, authorize('admin'), adminController.getUserOverview);
router.get('/doctors', protect, authorize('admin'), adminController.getDoctors);
router.get('/patients', protect, authorize('admin'), adminController.getPatients);
router.get('/users/overview', protect, authorize('admin'), adminController.getUserOverview);
router.get('/doctors/pending', protect, authorize('admin'), adminController.getPendingDoctors);
router.get('/patients/pending', protect, authorize('admin'), adminController.getPendingPatients);
router.put('/doctors/:id/approve', protect, authorize('admin'), adminController.approveDoctor);
router.put('/users/:id/approve', protect, authorize('admin'), adminController.approveUser);

module.exports = router;
