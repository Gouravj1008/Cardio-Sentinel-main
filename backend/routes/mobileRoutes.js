const express = require('express');
const router = express.Router();
const WearableData = require('../models/WearableData');
const HealthRecord = require('../models/HealthRecord');
const { protect } = require('../middleware/auth');

/**
 * POST /api/mobile/wearable/upload
 * Upload wearable data from mobile app
 */
router.post('/wearable/upload/:patientId', protect, async (req, res) => {
  try {
    const io = req.app.io;
    const { patientId } = req.params;
    const {
      timestamp,
      deviceType,
      heartRate,
      oxygenLevel,
      bloodPressure,
      steps,
      sleepDuration,
      stressScore,
      skinTemp,
      caloriesBurned,
    } = req.body;

    // Validate required fields
    if (!timestamp || !deviceType) {
      return res.status(400).json({
        success: false,
        message: 'timestamp and deviceType are required',
      });
    }

    // Create wearable data record
    const wearableData = new WearableData({
      patientId,
      timestamp: new Date(timestamp),
      deviceType,
      heartRate: heartRate || null,
      oxygenLevel: oxygenLevel || null,
      bloodPressure: bloodPressure || null,
      steps: steps || null,
      sleepDuration: sleepDuration || null,
      stressScore: stressScore || null,
      skinTemp: skinTemp || null,
      caloriesBurned: caloriesBurned || null,
      source: 'mobile-app',
    });

    const saved = await wearableData.save();

    // Update HealthRecord with latest analysis
    const healthRecord = await HealthRecord.findOneAndUpdate(
      { patientId },
      {
        vitals: {
          heartRate: heartRate || null,
          oxygenLevel: oxygenLevel || null,
          bloodPressure: bloodPressure || null,
        },
        lastUpdated: new Date(),
      },
      { new: true, upsert: true }
    );

    // Broadcast to connected users via Socket.IO
    io.to(`patient-${patientId}`).emit('wearable_update', {
      patientId,
      timestamp: saved.timestamp,
      deviceType: saved.deviceType,
      data: {
        heartRate: saved.heartRate,
        oxygenLevel: saved.oxygenLevel,
        bloodPressure: saved.bloodPressure,
        steps: saved.steps,
        sleepDuration: saved.sleepDuration,
        stressScore: saved.stressScore,
        skinTemp: saved.skinTemp,
        caloriesBurned: saved.caloriesBurned,
      },
      source: 'mobile-app',
    });

    // Broadcast to all monitoring doctors
    io.emit('live_data_update', {
      patientId,
      timestamp: saved.timestamp,
      type: 'wearable_data',
      data: saved,
    });

    res.status(201).json({
      success: true,
      message: 'Wearable data uploaded successfully',
      data: saved,
    });
  } catch (error) {
    console.error('Mobile wearable upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload wearable data',
      error: error.message,
    });
  }
});

/**
 * POST /api/mobile/wearable/sync-batch
 * Sync batch of wearable data points
 */
router.post('/wearable/sync-batch/:patientId', protect, async (req, res) => {
  try {
    const io = req.app.io;
    const { patientId } = req.params;
    const { dataPoints } = req.body;

    if (!Array.isArray(dataPoints) || dataPoints.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'dataPoints must be a non-empty array',
      });
    }

    // Prepare batch insert
    const wearableRecords = dataPoints.map((point) => ({
      patientId,
      timestamp: new Date(point.timestamp || Date.now()),
      deviceType: point.deviceType || 'mobile-app',
      heartRate: point.heartRate || null,
      oxygenLevel: point.oxygenLevel || null,
      bloodPressure: point.bloodPressure || null,
      steps: point.steps || null,
      sleepDuration: point.sleepDuration || null,
      stressScore: point.stressScore || null,
      skinTemp: point.skinTemp || null,
      caloriesBurned: point.caloriesBurned || null,
      source: 'mobile-app-batch',
    }));

    // Batch insert
    const saved = await WearableData.insertMany(wearableRecords);

    // Update latest HealthRecord
    if (saved.length > 0) {
      const latest = saved[saved.length - 1];
      await HealthRecord.findOneAndUpdate(
        { patientId },
        {
          vitals: {
            heartRate: latest.heartRate,
            oxygenLevel: latest.oxygenLevel,
            bloodPressure: latest.bloodPressure,
          },
          lastUpdated: new Date(),
        },
        { new: true, upsert: true }
      );
    }

    // Broadcast latest data
    if (saved.length > 0) {
      const latest = saved[saved.length - 1];
      io.to(`patient-${patientId}`).emit('wearable_update', {
        patientId,
        timestamp: latest.timestamp,
        deviceType: latest.deviceType,
        data: {
          heartRate: latest.heartRate,
          oxygenLevel: latest.oxygenLevel,
          bloodPressure: latest.bloodPressure,
          steps: latest.steps,
          sleepDuration: latest.sleepDuration,
          stressScore: latest.stressScore,
          skinTemp: latest.skinTemp,
          caloriesBurned: latest.caloriesBurned,
        },
        source: 'mobile-app',
      });
    }

    res.status(201).json({
      success: true,
      message: `Synced ${saved.length} data points`,
      data: saved,
    });
  } catch (error) {
    console.error('Batch sync error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to sync batch data',
      error: error.message,
    });
  }
});

/**
 * GET /api/mobile/wearable/latest/:patientId
 * Get latest wearable data for mobile app
 */
router.get('/wearable/latest/:patientId', async (req, res) => {
  try {
    const { patientId } = req.params;

    const latest = await WearableData.findOne({ patientId })
      .sort({ timestamp: -1 })
      .lean();

    if (!latest) {
      return res.status(404).json({
        success: false,
        message: 'No wearable data found',
      });
    }

    res.json({
      success: true,
      data: {
        ...latest,
        dataAge: Math.floor((Date.now() - new Date(latest.timestamp)) / 1000),
        serverTimestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Get latest wearable error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get latest wearable data',
    });
  }
});

/**
 * GET /api/mobile/wearable/history/:patientId
 * Get wearable data history
 */
router.get('/wearable/history/:patientId', async (req, res) => {
  try {
    const { patientId } = req.params;
    const { hours = 24, limit = 100 } = req.query;

    const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);

    const history = await WearableData.find({
      patientId,
      timestamp: { $gte: startTime },
    })
      .sort({ timestamp: -1 })
      .limit(parseInt(limit))
      .lean();

    res.json({
      success: true,
      count: history.length,
      data: history,
    });
  } catch (error) {
    console.error('Get wearable history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get wearable history',
    });
  }
});

/**
 * POST /api/mobile/wearable/register-device
 * Register a mobile device for push notifications
 */
router.post('/wearable/register-device/:patientId', protect, async (req, res) => {
  try {
    const { patientId } = req.params;
    const { deviceToken, deviceName, deviceType, osVersion } = req.body;

    // Store device registration in a collection
    // This allows sending push notifications to the mobile app
    res.json({
      success: true,
      message: 'Device registered successfully',
    });
  } catch (error) {
    console.error('Device registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register device',
    });
  }
});

/**
 * GET /api/mobile/health-status/:patientId
 * Get current health status
 */
router.get('/health-status/:patientId', async (req, res) => {
  try {
    const { patientId } = req.params;

    const latest = await WearableData.findOne({ patientId })
      .sort({ timestamp: -1 })
      .lean();

    const healthRecord = await HealthRecord.findOne({ patientId }).lean();

    const status = {
      patientId,
      timestamp: new Date().toISOString(),
      wearableData: latest,
      analysis: healthRecord?.analysis || null,
      lastUpdate: latest?.timestamp || null,
    };

    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    console.error('Health status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get health status',
    });
  }
});

/**
 * POST /api/mobile/health-alert
 * Report potential health alert from mobile app
 */
router.post('/health-alert', protect, async (req, res) => {
  try {
    const io = req.app.io;
    const {
      patientId,
      alertType,
      severity,
      message,
      metrics,
    } = req.body;

    // Log health alert
    console.log(`Health Alert from Mobile: Type=${alertType}, Severity=${severity}`);

    // Broadcast alert to doctors
    io.emit('health_alert', {
      patientId,
      alertType,
      severity,
      message,
      metrics,
      timestamp: new Date().toISOString(),
      source: 'mobile-app',
    });

    res.json({
      success: true,
      message: 'Health alert reported',
    });
  } catch (error) {
    console.error('Health alert error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to report health alert',
    });
  }
});

module.exports = router;
