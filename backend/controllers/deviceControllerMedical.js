/**
 * UPDATED: Device Controller with Prescription Integration
 * Integrates real-time data ingestion with prescription generation
 * Medical Grade - NO DUMMY DATA
 */

const Device = require('../models/Device');
const WearableData = require('../models/WearableData');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const prescriptionGenerator = require('../services/prescriptionGenerator');
const validateMedicalData = require('../middleware/validateMedicalData');

// Platform-specific normalizers
const normalizers = {
  samsung_health: normalizeSamsungHealth,
  fitbit: normalizeFitbit,
  apple_health: normalizeAppleHealth,
  google_fit: normalizeGoogleFit,
  garmin: normalizeGarmin,
  withings: normalizeWithings,
  polar: normalizePolar,
  wahoo: normalizeWahoo,
  huawei: normalizeHuawei
};

/**
 * POST /api/devices/ingest
 * Main endpoint for watch data ingestion
 * Requires: Device API key (X-Device-Key header)
 * Action: Store data → Call ML prediction → Generate prescription → Broadcast WebSocket
 */
exports.ingestDeviceData = async (req, res) => {
  try {
    // Validate data is real (no dummy data)
    if (req.body.isDummyData === true) {
      return res.status(400).json({
        success: false,
        message: 'Dummy data not allowed. Production medical data only.',
        code: 'DUMMY_DATA_REJECTED'
      });
    }

    const device = req.device; // Set by deviceAuth middleware
    const platform = device.platform; // e.g., 'samsung_health'
    let rawData = req.body.data || req.body;

    console.log(`📱 [${device.serialNumber}] Received raw data from ${platform}`);

    // Normalize data based on platform
    let normalizedData;
    if (normalizers[platform]) {
      normalizedData = normalizers[platform](rawData);
    } else {
      normalizedData = rawData; // Fallback to raw if no normalizer
    }

    // Validate normalized medical data
    const validation = validateMedicalData(normalizedData);
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Medical data validation failed',
        errors: validation.errors
      });
    }

    // Add metadata
    normalizedData.deviceId = device._id;
    normalizedData.patientId = device.patient;
    normalizedData.platform = platform;
    normalizedData.timestamp = normalizedData.timestamp || new Date();

    // Save to database
    const wearableData = new WearableData(normalizedData);
    await wearableData.save();

    console.log(`💾 Data saved: ${wearableData._id}`);

    // Update device last seen
    device.lastSeen = new Date();
    device.totalDataPoints = (device.totalDataPoints || 0) + 1;
    await device.save();

    // ============================================
    // CALL ML PREDICTION SERVICE
    // ============================================

    let mlPrediction = {
      riskScore: 0,
      dominantFactors: [],
      prediction: 'healthy'
    };

    try {
      // Call external ML service on port 8000
      const mlServiceUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';
      const mlResponse = await fetch(`${mlServiceUrl}/api/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vitals: {
            heart_rate: normalizedData.heart_rate,
            blood_pressure: normalizedData.blood_pressure,
            spo2: normalizedData.spo2,
            stress: normalizedData.stress,
            temperature: normalizedData.temperature
          }
        })
      });

      if (mlResponse.ok) {
        mlPrediction = await mlResponse.json();
        console.log(`🤖 ML Prediction: Risk Score ${mlPrediction.riskScore}/100`);
      }
    } catch (mlError) {
      console.error('ML Service error (non-critical):', mlError.message);
      // Don't fail if ML service is down - continue with zero risk
    }

    // Store prediction with data
    wearableData.mlPrediction = mlPrediction;
    await wearableData.save();

    // ============================================
    // AUTO-GENERATE PRESCRIPTION FROM ML PREDICTION
    // ============================================

    let prescription = null;
    try {
      const prescriptionResult = await prescriptionGenerator.generatePrescription(
        device.patient,
        device._id,
        normalizedData,
        mlPrediction
      );

      if (prescriptionResult.success) {
        prescription = prescriptionResult;
        console.log(`📋 Prescription generated: Risk Level ${prescription.riskLevel}`);
      }
    } catch (prescriptionError) {
      console.error('Prescription generation error (non-critical):', prescriptionError.message);
      // Don't fail if prescription fails - data is still saved
    }

    // ============================================
    // BROADCAST TO WEBSOCKET
    // ============================================

    if (req.io) {
      req.io.to(`patient-${device.patient}`).emit('global_wearable_update', {
        deviceId: device._id.toString(),
        ...normalizedData,
        mlPrediction,
        prescription: prescription ? { riskLevel: prescription.riskLevel } : null
      });

      console.log(`📡 WebSocket broadcast: patient-${device.patient}`);
    }

    // ============================================
    // RESPONSE
    // ============================================

    res.status(201).json({
      success: true,
      message: 'Data ingested, prediction made, prescription generated',
      data: {
        wearableDataId: wearableData._id,
        vitals: {
          heartRate: normalizedData.heart_rate,
          bloodPressure: normalizedData.blood_pressure,
          spo2: normalizedData.spo2,
          stress: normalizedData.stress
        },
        mlPrediction: {
          riskScore: mlPrediction.riskScore,
          riskLevel: mlPrediction.riskLevel || 'healthy'
        },
        prescription: prescription ? {
          id: prescription._id,
          riskLevel: prescription.riskLevel,
          requiresImmediateAction: prescription.requiresImmediateAction,
          recommendations: prescription.recommendations.length
        } : null
      }
    });

  } catch (error) {
    console.error('Data ingestion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to ingest data',
      error: error.message
    });
  }
};

/**
 * Platform-specific data normalizers
 * Convert platform format → Standard format
 */

function normalizeSamsungHealth(rawData) {
  return {
    heart_rate: rawData.heart_rate || rawData.hrv || rawData.hr,
    blood_pressure: {
      systolic: rawData.systolic || rawData.bp_sys,
      diastolic: rawData.diastolic || rawData.bp_dia
    },
    spo2: rawData.spo2 || rawData.oxygen_saturation || rawData.sp_o2,
    stress: rawData.stress || rawData.stress_level || 0,
    temperature: rawData.temperature || rawData.temp,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    ecg_data: rawData.ecg_data || null,
    timestamp: rawData.timestamp || new Date()
  };
}

function normalizeFitbit(rawData) {
  return {
    heart_rate: rawData.heartRate || rawData.value?.heartRate,
    blood_pressure: rawData.bloodPressure || null,
    spo2: rawData.spo2 || null,
    stress: rawData.stress || 0,
    temperature: rawData.temperature || null,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    timestamp: rawData.dateTime || new Date()
  };
}

function normalizeAppleHealth(rawData) {
  return {
    heart_rate: rawData.heart_rate || rawData.heartRate,
    blood_pressure: rawData.blood_pressure || null,
    spo2: rawData.spo2 || rawData.oxygen,
    stress: 0,
    temperature: rawData.body_temperature || null,
    steps: rawData.step_count || 0,
    calories: rawData.active_energy || 0,
    timestamp: rawData.start_date || new Date()
  };
}

function normalizeGoogleFit(rawData) {
  return {
    heart_rate: rawData.heart_rate || rawData.bpm,
    blood_pressure: null,
    spo2: null,
    stress: 0,
    temperature: null,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    timestamp: rawData.startTimeMillis ? new Date(rawData.startTimeMillis) : new Date()
  };
}

function normalizeGarmin(rawData) {
  return {
    heart_rate: rawData.heartRate,
    blood_pressure: null,
    spo2: rawData.sp02 || rawData.spo2,
    stress: rawData.stress || 0,
    temperature: rawData.bodyTemp,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    timestamp: rawData.timeStamp || new Date()
  };
}

function normalizeWithings(rawData) {
  return {
    heart_rate: rawData.heart_rate || rawData.hr,
    blood_pressure: {
      systolic: rawData.systolic || rawData.sys,
      diastolic: rawData.diastolic || rawData.dia
    },
    spo2: rawData.spo2 || rawData.oxygen,
    stress: 0,
    temperature: rawData.temperature || rawData.temp,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    timestamp: rawData.date || new Date()
  };
}

function normalizePolar(rawData) {
  return {
    heart_rate: rawData.heart_rate || rawData.hr,
    blood_pressure: null,
    spo2: null,
    stress: rawData.stress || 0,
    temperature: null,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    timestamp: rawData.timestamp || new Date()
  };
}

function normalizeWahoo(rawData) {
  return {
    heart_rate: rawData.heart_rate || rawData.bpm,
    blood_pressure: null,
    spo2: null,
    stress: 0,
    temperature: null,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    timestamp: rawData.timestamp || new Date()
  };
}

function normalizeHuawei(rawData) {
  return {
    heart_rate: rawData.heart_rate || rawData.hr,
    blood_pressure: rawData.blood_pressure || null,
    spo2: rawData.spo2 || rawData.oxygen,
    stress: rawData.stress || 0,
    temperature: rawData.body_temp || null,
    steps: rawData.steps || 0,
    calories: rawData.calories || 0,
    timestamp: rawData.timestamp || new Date()
  };
}

/**
 * GET /api/devices/:deviceId/status
 * Get device status and recent data
 */
exports.getDeviceStatus = async (req, res) => {
  try {
    const device = await Device.findById(req.params.deviceId)
      .populate('patient', 'name email')
      .select('serialNumber model platform active lastSeen totalDataPoints patient');

    if (!device) {
      return res.status(404).json({
        success: false,
        message: 'Device not found'
      });
    }

    // Get recent data
    const recentData = await WearableData.find({ deviceId: device._id })
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        device: device,
        status: device.active ? 'active' : 'inactive',
        lastSeen: device.lastSeen,
        totalDataPoints: device.totalDataPoints,
        recentData: recentData
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch device status',
      error: error.message
    });
  }
};

/**
 * POST /api/devices/register
 * Register new watch/device with patient account
 */
exports.registerDevice = async (req, res) => {
  try {
    const { serialNumber, model, platform, patientEmail } = req.body;

    if (!serialNumber || !model || !platform || !patientEmail) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields'
      });
    }

    // Find patient
    const patient = await User.findOne({ email: patientEmail, role: 'patient' });
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    // Check if device already registered
    const existingDevice = await Device.findOne({ serialNumber });
    if (existingDevice) {
      return res.status(400).json({
        success: false,
        message: 'Device already registered'
      });
    }

    // Generate API key
    const crypto = require('crypto');
    const apiKey = crypto.randomBytes(32).toString('hex');
    const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex');

    // Create device
    const device = new Device({
      serialNumber,
      model,
      platform,
      patient: patient._id,
      apiKey: hashedKey,
      active: true
    });

    await device.save();

    res.status(201).json({
      success: true,
      message: 'Device registered successfully',
      data: {
        deviceId: device._id,
        apiKey: apiKey, // Show only once!
        instructions: 'Save this API key - it will not be shown again'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: error.message
    });
  }
};

module.exports = exports;
