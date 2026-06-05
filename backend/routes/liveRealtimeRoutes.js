/**
 * Real-Time Live Data Routes
 * Endpoints for fetching fresh, current patient vital data
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const WearableData = require('../models/WearableData');
const HealthRecord = require('../models/HealthRecord');

/**
 * GET /api/live-realtime/patient-vitals/:patientId
 * Get fresh current patient vitals with real-time timestamp
 * Perfect for dashboard that needs live data, not cached
 */
router.get('/patient-vitals/:patientId', protect, async (req, res) => {
  try {
    const { patientId } = req.params;
    const now = new Date();
    
    // Fetch latest wearable data
    const latestWearable = await WearableData.findOne({ deviceId: patientId })
      .sort({ createdAt: -1 })
      .select('heartRate bloodPressure oxygenLevel stressScore skinTemp sleepScore stepsCount createdAt');

    // Fetch latest health record for risk
    const latestRecord = await HealthRecord.findOne({ patient: patientId })
      .sort({ recordDate: -1 })
      .select('analysis vitals recordDate');

    // Calculate how fresh the data is
    const dataAge = latestWearable 
      ? Math.round((now - latestWearable.createdAt) / 1000) // seconds
      : null;

    // Determine if data is "live" (less than 5 minutes old)
    const isLive = dataAge !== null && dataAge < 300;

    const responseData = {
      success: true,
      serverTimestamp: now.toISOString(),
      serverTimestampMs: now.getTime(),
      dataTimestamp: latestWearable?.createdAt?.toISOString() || null,
      dataTimestampMs: latestWearable?.createdAt?.getTime() || null,
      dataAgeSeconds: dataAge,
      isLive: isLive,
      status: isLive ? 'LIVE' : 'STALE',
      
      currentVitals: latestWearable ? {
        heartRate: latestWearable.heartRate,
        heartRateUnit: 'bpm',
        bloodPressure: {
          systolic: latestWearable.bloodPressure?.systolic,
          diastolic: latestWearable.bloodPressure?.diastolic,
          unit: 'mmHg'
        },
        oxygenLevel: latestWearable.oxygenLevel,
        oxygenUnit: '%',
        stressScore: latestWearable.stressScore,
        stressUnit: 'score',
        skinTemp: latestWearable.skinTemp,
        tempUnit: '°C',
        sleepScore: latestWearable.sleepScore,
        stepsCount: latestWearable.stepsCount,
        lastReadingTime: latestWearable.createdAt
      } : null,

      riskAssessment: latestRecord ? {
        riskLevel: latestRecord.analysis?.riskLevel || 'UNKNOWN',
        riskScore: latestRecord.analysis?.riskScore || 0,
        assessmentTime: latestRecord.recordDate,
        topThreats: latestRecord.analysis?.overallAssessment?.topThreats?.slice(0, 3) || []
      } : null,

      // Timer data for frontend countdown
      timingInfo: {
        nextRefreshIn: 5, // seconds until next auto-refresh
        recommendedRefreshInterval: 5000, // ms
        lastServerRefresh: now.toISOString()
      }
    };

    // Set cache headers to prevent stale data
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');

    res.status(200).json(responseData);

  } catch (error) {
    console.error('Error fetching live vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch live vitals',
      error: error.message
    });
  }
});

/**
 * GET /api/live-realtime/timer-start
 * Get server timestamp to start synchronized timer on frontend
 */
router.get('/timer-start', protect, (req, res) => {
  const now = new Date();
  res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.json({
    success: true,
    serverTimestamp: now.toISOString(),
    serverTimestampMs: now.getTime(),
    message: 'Use this timestamp to start your frontend timer',
    usage: 'Calculate elapsed = Date.now() - serverTimestampMs'
  });
});

/**
 * GET /api/live-realtime/dashboard/:role
 * Fetch ALL fresh data for dashboard view
 * @param {string} role - 'doctor' or 'patient'
 */
router.get('/dashboard/:role', protect, async (req, res) => {
  try {
    const { role } = req.params;
    const userId = req.user.id;
    const now = new Date();

    let patientsToFetch = [];

    if (role === 'doctor') {
      // Doctor sees all assigned patients
      const User = require('../models/User');
      const doctor = await User.findById(userId).select('_id').lean();
      const patients = await User.find({ assignedDoctors: doctor._id })
        .select('_id')
        .lean();
      patientsToFetch = patients.map(p => p._id.toString());
    } else if (role === 'patient') {
      // Patient sees only themselves
      patientsToFetch = [userId];
    }

    // Fetch fresh data for all patients
    const patientDataPromises = patientsToFetch.map(async (patientId) => {
      const wearable = await WearableData.findOne({ deviceId: patientId })
        .sort({ createdAt: -1 })
        .lean();
      const record = await HealthRecord.findOne({ patient: patientId })
        .sort({ recordDate: -1 })
        .lean();

      const dataAge = wearable ? Math.round((now - wearable.createdAt) / 1000) : null;

      return {
        patientId,
        vitals: wearable,
        healthRecord: record,
        dataAge,
        isLive: dataAge !== null && dataAge < 300,
        lastUpdate: wearable?.createdAt || record?.recordDate
      };
    });

    const patientDataArray = await Promise.all(patientDataPromises);

    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.json({
      success: true,
      serverTimestamp: now.toISOString(),
      role,
      patientCount: patientDataArray.length,
      patients: patientDataArray,
      refreshInterval: 5000 // ms
    });

  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard data',
      error: error.message
    });
  }
});

/**
 * POST /api/live-realtime/trigger-refresh
 * Manually trigger a refresh and WebSocket broadcast for a patient
 */
router.post('/trigger-refresh', protect, async (req, res) => {
  try {
    const { patientId } = req.body;
    const io = req.app.io;

    if (!io) {
      return res.status(500).json({
        success: false,
        message: 'WebSocket not available'
      });
    }

    // Emit refresh signal to all connected clients
    io.to(`patient-${patientId}`).emit('refresh:triggered', {
      patientId,
      timestamp: new Date().toISOString(),
      message: 'Fresh data refresh triggered'
    });

    res.json({
      success: true,
      message: 'Refresh triggered',
      patientId,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to trigger refresh',
      error: error.message
    });
  }
});

module.exports = router;
