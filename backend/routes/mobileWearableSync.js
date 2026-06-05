// backend/routes/mobileWearableSync.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const WearableData = require('../models/WearableData');
const Baseline = require('../models/Baseline');
const Alert = require('../models/Alert');
const { io } = require('../server');

/**
 * POST /api/wearable/sync
 * Sync wearable data from mobile app
 * Receives: patientId, metrics, timestamp, source
 */
router.post('/sync', protect, async (req, res) => {
  try {
    const { patientId, metrics, timestamp, source } = req.body;

    if (!patientId || !metrics) {
      return res.status(400).json({ error: 'Missing patientId or metrics' });
    }

    // Create wearable data entry
    const wearableRecord = new WearableData({
      patient: patientId,
      deviceType: 'smartwatch',
      deviceId: source || 'mobile-app',
      timestamp: new Date(timestamp || Date.now()),
      data: {
        heartRate: metrics.heartRate,
        steps: metrics.steps,
        oxygenLevel: metrics.spo2,
        bloodPressure: metrics.bp,
        skinTemp: metrics.skinTemp,
        stressScore: metrics.stress,
        aqi: metrics.aqi,
      },
      synced: true,
    });

    const savedRecord = await wearableRecord.save();

    // Real-time WebSocket update
    if (io) {
      io.emit('wearable_data_synced', {
        patientId,
        data: savedRecord,
        timestamp: new Date(),
      });
    }

    // Check for anomalies
    await checkAnomalies(patientId, metrics);

    res.json({
      success: true,
      message: 'Data synced successfully',
      id: savedRecord._id,
      data: savedRecord,
    });
  } catch (error) {
    console.error('Sync error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/wearable/history/:patientId
 * Get historical wearable data for a patient
 */
router.get('/history/:patientId', protect, async (req, res) => {
  try {
    const { patientId } = req.params;
    const { limit = 100, skip = 0, days = 7 } = req.query;

    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const data = await WearableData.find({
      patient: patientId,
      timestamp: { $gte: startDate },
    })
      .sort({ timestamp: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit))
      .exec();

    res.json({
      success: true,
      data,
      count: data.length,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error('History fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/wearable/latest/:patientId
 * Get latest wearable data for a patient
 */
router.get('/latest/:patientId', protect, async (req, res) => {
  try {
    const { patientId } = req.params;

    const latest = await WearableData.findOne({
      patient: patientId,
    })
      .sort({ timestamp: -1 })
      .exec();

    if (!latest) {
      return res.json({
        success: true,
        data: null,
        message: 'No data found',
      });
    }

    res.json({
      success: true,
      data: latest,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error('Latest fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/wearable/trend/:patientId
 * Get 24-hour trend data
 */
router.get('/trend/:patientId', protect, async (req, res) => {
  try {
    const { patientId } = req.params;
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const trend = await WearableData.find({
      patient: patientId,
      timestamp: { $gte: twentyFourHoursAgo },
    })
      .sort({ timestamp: 1 })
      .limit(144) // ~10-minute intervals
      .exec();

    // Calculate statistics
    const stats = {
      avgHeartRate: calculateAverage(trend, 'data.heartRate'),
      maxHeartRate: calculateMax(trend, 'data.heartRate'),
      minHeartRate: calculateMin(trend, 'data.heartRate'),
      avgSpo2: calculateAverage(trend, 'data.oxygenLevel'),
      totalSteps: calculateSum(trend, 'data.steps'),
      avgTemp: calculateAverage(trend, 'data.skinTemp'),
    };

    res.json({
      success: true,
      trend,
      stats,
      count: trend.length,
    });
  } catch (error) {
    console.error('Trend fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/wearable/anomalies/:patientId
 * Get detected anomalies
 */
router.get('/anomalies/:patientId', protect, async (req, res) => {
  try {
    const { patientId } = req.params;
    const { days = 7 } = req.query;

    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const anomalies = await Alert.find({
      patient: patientId,
      createdAt: { $gte: startDate },
      category: 'vitals',
    })
      .sort({ createdAt: -1 })
      .exec();

    res.json({
      success: true,
      anomalies,
      count: anomalies.length,
    });
  } catch (error) {
    console.error('Anomalies fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/wearable/user-info
 * Register patient info for mobile app
 */
router.post('/user-info', protect, async (req, res) => {
  try {
    const { patientId, name, age, gender, height, weight } = req.body;

    // Update or create user profile
    const user = await require('../models/User').findByIdAndUpdate(
      patientId,
      {
        profile: {
          age,
          gender,
          height,
          weight,
        },
      },
      { new: true }
    );

    res.json({
      success: true,
      message: 'User info saved',
      patientId: user._id,
      user,
    });
  } catch (error) {
    console.error('User info error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({ success: true, status: 'ok', timestamp: new Date() });
});

// ============ HELPER FUNCTIONS ============

async function checkAnomalies(patientId, metrics) {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Get baseline
    let baseline = await Baseline.findOne({ patient: patientId });

    if (!baseline) {
      // Create baseline from last 7 days of data
      const recentData = await WearableData.find({
        patient: patientId,
        timestamp: { $gte: sevenDaysAgo },
      }).exec();

      if (recentData.length > 0) {
        baseline = new Baseline({
          patient: patientId,
          heartRateAvg: calculateAverage(
            recentData,
            'data.heartRate'
          ),
          heartRateStd: calculateStdDev(recentData, 'data.heartRate'),
          spo2Avg: calculateAverage(recentData, 'data.oxygenLevel'),
          stepsAvg: calculateAverage(recentData, 'data.steps'),
          lastUpdated: new Date(),
        });
        await baseline.save();
      }
    }

    // Check for anomalies
    const anomalies = [];

    if (
      baseline &&
      metrics.heartRate &&
      Math.abs(metrics.heartRate - baseline.heartRateAvg) > baseline.heartRateStd * 2
    ) {
      anomalies.push({
        type: 'critical',
        category: 'vitals',
        title: 'Heart Rate Anomaly',
        message: `Heart rate ${metrics.heartRate} bpm is significantly different from baseline`,
      });
    }

    if (metrics.spo2 && metrics.spo2 < 94) {
      anomalies.push({
        type: 'critical',
        category: 'vitals',
        title: 'Low SpO2',
        message: `Oxygen level ${metrics.spo2}% is below safe threshold (94%)`,
      });
    }

    if (metrics.stress && metrics.stress > 80) {
      anomalies.push({
        type: 'warning',
        category: 'vitals',
        title: 'High Stress',
        message: `Stress level ${metrics.stress.toFixed(0)}% is critically high`,
      });
    }

    // Create alerts
    for (const anomaly of anomalies) {
      const alert = new Alert({
        patient: patientId,
        type: anomaly.type,
        category: anomaly.category,
        title: anomaly.title,
        message: anomaly.message,
      });
      await alert.save();

      // Real-time notification
      if (io) {
        io.emit('anomaly_alert', {
          patientId,
          alert,
          timestamp: new Date(),
        });
      }
    }
  } catch (error) {
    console.error('Anomaly check error:', error);
  }
}

function calculateAverage(array, field) {
  if (array.length === 0) return 0;
  const sum = array.reduce((acc, obj) => {
    const value = getNestedValue(obj, field);
    return acc + (value || 0);
  }, 0);
  return sum / array.length;
}

function calculateMax(array, field) {
  if (array.length === 0) return 0;
  return Math.max(
    ...array.map((obj) => getNestedValue(obj, field) || 0)
  );
}

function calculateMin(array, field) {
  if (array.length === 0) return 0;
  return Math.min(
    ...array.map((obj) => getNestedValue(obj, field) || 0)
  );
}

function calculateSum(array, field) {
  return array.reduce((acc, obj) => {
    const value = getNestedValue(obj, field);
    return acc + (value || 0);
  }, 0);
}

function calculateStdDev(array, field) {
  if (array.length < 2) return 0;
  const avg = calculateAverage(array, field);
  const squareDiffs = array.map((obj) => {
    const value = getNestedValue(obj, field) || 0;
    return Math.pow(value - avg, 2);
  });
  const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / array.length;
  return Math.sqrt(avgSquareDiff);
}

function getNestedValue(obj, path) {
  return path.split('.').reduce((current, prop) => current?.[prop], obj);
}

module.exports = router;
