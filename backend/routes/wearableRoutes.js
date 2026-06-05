// backend/routes/wearableRoutes.js
const express = require('express');
const {
  ingestWearableData,
  getLatestWearableData,
  getWearableHistory,
  updateWearableData
} = require('../controllers/wearableController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// ========== DEVICE COMPANION BARE-METAL BINDINGS (NO JWT REQUIRED) ==========
// These routes explicitly allow standalone hardware (like Arduino, Swift WatchApps, or the HTML companion)
// to stream data natively without needing an active JWT session.
router.post('/companion-ingest', async (req, res, next) => {
  if (!req.body.patientId) return res.status(400).json({ success: false, message: "Missing patientId" });
  return ingestWearableData(req, res, next);
});

// Ingest wearable data (from device/SDK)
router.post('/ingest', protect, authorize('patient'), ingestWearableData);

// Get latest wearable data for a patient
router.get('/latest/:patientId', protect, getLatestWearableData);

// Get wearable history (time-series data)
router.get('/history/:patientId', protect, authorize('doctor', 'patient'), getWearableHistory);

// Update wearable data (manual correction if needed)
router.put('/:wearableId', protect, authorize('doctor', 'patient'), updateWearableData);

module.exports = router;
