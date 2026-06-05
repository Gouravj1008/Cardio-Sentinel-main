// backend/routes/deviceRoutes.js
const express = require('express');
const router = express.Router();
const {
  registerDevice,
  getDevices,
  removeDevice,
  regenerateApiKey,
  ingestDeviceData,
  batchIngestDeviceData,
  getDeviceStatus
} = require('../controllers/deviceController');
const { protect, authorize } = require('../middleware/auth');
const { deviceAuth, validateDeviceMetrics } = require('../middleware/deviceAuth');

// Device management routes (require user authentication)
router.post('/register', protect, registerDevice);
router.get('/', protect, getDevices);
router.delete('/:deviceId', protect, removeDevice);
router.post('/:deviceId/regenerate-key', protect, regenerateApiKey);
router.get('/:deviceId/status', protect, getDeviceStatus);

// Device data ingestion routes (use device API key authentication)
// These don't require JWT - they use X-Device-Key header
router.post('/ingest', deviceAuth, validateDeviceMetrics, ingestDeviceData);
router.post('/batch-ingest', deviceAuth, batchIngestDeviceData);

module.exports = router;
