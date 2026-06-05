const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const reportController = require('../controllers/reportController');

const router = express.Router();

// POST /api/reports/upload
router.post(
  '/upload',
  protect,
  authorize('patient'),
  reportController.uploadMiddleware.single('file'),
  reportController.uploadReport
);

// POST /api/reports/email
router.post('/email', protect, reportController.emailReport);

module.exports = router;

