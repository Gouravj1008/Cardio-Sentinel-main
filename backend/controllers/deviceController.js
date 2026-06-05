// backend/controllers/deviceController.js
const Device = require('../models/Device');
const WearableData = require('../models/WearableData');
const futureDiseasePredictionService = require('../services/futureDiseasePredictionService');

const LIVE_WATCH_MAX_AGE_MINUTES = 15;

function getFreshnessMeta(timestamp) {
  if (!timestamp) {
    return {
      isLive: false,
      ageMinutes: null,
      maxAllowedAgeMinutes: LIVE_WATCH_MAX_AGE_MINUTES,
      status: 'missing',
      reason: 'No watch timestamp available'
    };
  }

  const ageMs = Date.now() - new Date(timestamp).getTime();
  const ageMinutes = ageMs / (1000 * 60);
  const isLive = ageMinutes <= LIVE_WATCH_MAX_AGE_MINUTES;
  return {
    isLive,
    ageMinutes: Number(ageMinutes.toFixed(2)),
    maxAllowedAgeMinutes: LIVE_WATCH_MAX_AGE_MINUTES,
    status: isLive ? 'live' : 'stale',
    reason: isLive ? null : 'Watch data is older than 15 minutes'
  };
}

function mapFuturePredictionResponse(prediction) {
  const analysis = prediction?.analysis || {};
  const realTimeStatus = analysis.realTimeStatus || {};
  const probability =
    typeof analysis.overallProbability === 'number'
      ? Number((analysis.overallProbability / 100).toFixed(4))
      : null;

  return {
    diseaseName: analysis.diseaseName || 'Future Heart Disease Risk',
    probability,
    probabilityPercent: analysis.overallProbability ?? null,
    riskLevel: analysis.overallRiskLevel || 'UNKNOWN',
    confidence: prediction?.accuracyMetrics?.confidenceScore ?? null,
    source: 'futureDiseasePredictionService',
    predictionType: analysis.predictionType || 'future_heart_disease_real_time_only',
    realTimeStatus: {
      isLive: Boolean(realTimeStatus.isLive),
      status: realTimeStatus.status || (realTimeStatus.isLive ? 'live' : 'stale'),
      ageMinutes: realTimeStatus.ageMinutes ?? null,
      maxAllowedAgeMinutes: realTimeStatus.maxAllowedAgeMinutes ?? LIVE_WATCH_MAX_AGE_MINUTES,
      hasReportExtraction: Boolean(realTimeStatus.hasReportExtraction),
      requiredRealtimeFields: realTimeStatus.requiredRealtimeFields || [],
      providedRealtimeFields: realTimeStatus.providedRealtimeFields || [],
      reason: realTimeStatus.reason || null
    },
    recommendations: Array.isArray(analysis.recommendations) ? analysis.recommendations : [],
    approvedPrescription: analysis.approvedPrescription || null,
  };
}

/**
 * Platform-specific data normalizers
 * Converts different platform formats to our standard format
 */
const platformNormalizers = {
  // Samsung Health data format
  samsung_health: (data) => ({
    heartRate: data.heart_rate || data.heartRate || data.hr,
    oxygenLevel: data.spo2 || data.oxygen_saturation || data.oxygenLevel,
    stressScore: data.stress || data.stress_level || data.stressScore,
    steps: data.step_count || data.steps || data.daily_steps,
    sleepDuration: data.sleep_duration || data.sleep?.duration || data.sleepDuration,
    skinTemp: data.skin_temperature || data.body_temperature || data.skinTemp,
    bloodPressure: data.blood_pressure ? {
      systolic: data.blood_pressure.systolic || data.blood_pressure.sys,
      diastolic: data.blood_pressure.diastolic || data.blood_pressure.dia
    } : (data.systolic && data.diastolic ? { systolic: data.systolic, diastolic: data.diastolic } : null),
    bloodSugar: data.blood_glucose || data.blood_sugar || data.glucose,
    caloriesBurned: data.calories || data.calories_burned || data.active_calories,
    activeMinutes: data.active_time || data.exercise_time || data.activeMinutes,
    hrv: data.hrv || data.heart_rate_variability,
  }),

  // Apple Health / HealthKit format
  apple_health: (data) => ({
    heartRate: data.HKQuantityTypeIdentifierHeartRate || data.heartRate,
    oxygenLevel: data.HKQuantityTypeIdentifierOxygenSaturation || data.oxygenSaturation,
    stressScore: data.stressScore, // Apple doesn't have native stress
    steps: data.HKQuantityTypeIdentifierStepCount || data.steps,
    sleepDuration: data.HKCategoryTypeIdentifierSleepAnalysis || data.sleepDuration,
    skinTemp: data.HKQuantityTypeIdentifierBodyTemperature || data.bodyTemperature,
    bloodPressure: data.HKQuantityTypeIdentifierBloodPressureSystolic ? {
      systolic: data.HKQuantityTypeIdentifierBloodPressureSystolic,
      diastolic: data.HKQuantityTypeIdentifierBloodPressureDiastolic
    } : data.bloodPressure,
    bloodSugar: data.HKQuantityTypeIdentifierBloodGlucose || data.bloodGlucose,
    caloriesBurned: data.HKQuantityTypeIdentifierActiveEnergyBurned || data.activeCalories,
    activeMinutes: data.HKQuantityTypeIdentifierAppleExerciseTime || data.exerciseMinutes,
    hrv: data.HKQuantityTypeIdentifierHeartRateVariabilitySDNN || data.hrv,
  }),

  // Google Fit format
  google_fit: (data) => ({
    heartRate: data['com.google.heart_rate.bpm'] || data.heartRate,
    oxygenLevel: data['com.google.oxygen_saturation'] || data.oxygenSaturation,
    stressScore: data.stressScore,
    steps: data['com.google.step_count.delta'] || data.steps,
    sleepDuration: data['com.google.sleep.segment'] || data.sleepDuration,
    skinTemp: data['com.google.body.temperature'] || data.bodyTemperature,
    bloodPressure: data['com.google.blood_pressure'] || data.bloodPressure,
    bloodSugar: data['com.google.blood_glucose'] || data.bloodGlucose,
    caloriesBurned: data['com.google.calories.expended'] || data.calories,
    activeMinutes: data['com.google.activity.segment'] || data.activeMinutes,
    hrv: data.hrv,
  }),

  // Fitbit format
  fitbit: (data) => ({
    heartRate: data.activities_heart?.heartRateZones?.[0]?.min || data.heartRate || data.value,
    oxygenLevel: data.spo2 || data.oxygenSaturation,
    stressScore: data.stress?.score || data.stressScore,
    steps: data.activities_steps || data.summary?.steps || data.steps,
    sleepDuration: data.sleep?.duration || data.summary?.totalMinutesAsleep,
    skinTemp: data.temp?.skin || data.skinTemperature,
    bloodPressure: data.bloodPressure,
    bloodSugar: data.glucose?.value || data.bloodGlucose,
    caloriesBurned: data.activities_calories || data.summary?.caloriesOut,
    activeMinutes: data.summary?.veryActiveMinutes || data.activeMinutes,
    hrv: data.hrv?.dailyRmssd || data.hrv,
  }),

  // Garmin format
  garmin: (data) => ({
    heartRate: data.heartRateValue || data.averageHeartRate || data.heartRate,
    oxygenLevel: data.spo2Value || data.oxygenLevel,
    stressScore: data.stressLevel || data.averageStressLevel || data.stress,
    steps: data.totalSteps || data.steps,
    sleepDuration: data.sleepTimeSeconds ? data.sleepTimeSeconds / 3600 : data.sleepDuration,
    skinTemp: data.bodyTemperature || data.skinTemp,
    bloodPressure: data.bloodPressure,
    bloodSugar: data.bloodGlucose,
    caloriesBurned: data.activeCalories || data.totalCalories,
    activeMinutes: data.intensityMinutes || data.activeMinutes,
    hrv: data.hrvValue || data.hrv,
  }),

  // Generic format (pass-through)
  generic: (data) => ({
    heartRate: data.heartRate || data.hr || data.heart_rate,
    oxygenLevel: data.oxygenLevel || data.spo2 || data.oxygen,
    stressScore: data.stressScore || data.stress,
    steps: data.steps || data.step_count,
    sleepDuration: data.sleepDuration || data.sleep,
    skinTemp: data.skinTemp || data.temperature || data.temp,
    aqi: data.aqi || data.airQualityIndex || data.air_quality_index,
    bloodPressure: data.bloodPressure || (data.systolic ? { systolic: data.systolic, diastolic: data.diastolic } : null),
    bloodSugar: data.bloodSugar || data.glucose,
    caloriesBurned: data.caloriesBurned || data.calories,
    activeMinutes: data.activeMinutes || data.active_minutes,
    hrv: data.hrv,
  }),
};

// Add aliases for common variations
platformNormalizers.xiaomi = platformNormalizers.generic;
platformNormalizers.huawei = platformNormalizers.generic;
platformNormalizers.withings = platformNormalizers.generic;

async function predictFutureDiseaseRisk(patientId, timestamp) {
  const prediction = await futureDiseasePredictionService.predictFutureDisease(patientId);

  if (!prediction?.success) {
    return {
      futureDiseaseRisk: {
        diseaseName: 'Prediction Not Ready',
        probability: null,
        probabilityPercent: null,
        riskLevel: 'UNAVAILABLE',
        confidence: null,
        source: 'futureDiseasePredictionService',
        predictionType: 'future_heart_disease_real_time_only',
        realTimeStatus: {
          ...getFreshnessMeta(timestamp),
          ...(prediction?.analysis?.realTimeStatus || {})
        },
        recommendations: prediction?.summary?.nextSteps || []
      },
      advice: prediction?.summary?.nextSteps || [],
      prescriptionSuggestions: [],
      approvedPrescription: null,
      medicalDisclaimer: 'Prediction is blocked until fresh live watch data and extracted report data are both available.',
      dataBasis: 'real_data_only',
      predictionReady: false
    };
  }

  const mapped = mapFuturePredictionResponse(prediction);

  return {
    futureDiseaseRisk: mapped,
    advice: mapped.recommendations,
    prescriptionSuggestions: Array.isArray(mapped?.approvedPrescription?.items)
      ? mapped.approvedPrescription.items
      : [],
    approvedPrescription: mapped.approvedPrescription || null,
    medicalDisclaimer: mapped.approvedPrescription
      ? 'Only doctor-approved prescription items are shown below. Do not change medication without your doctor.'
      : 'No doctor-approved prescription is available yet. Final diagnosis and prescriptions must come from a licensed clinician.',
    dataBasis: 'real_data_only',
    predictionReady: true
  };
}

/**
 * POST /api/devices/register
 * Register a new wearable device for a patient
 */
exports.registerDevice = async (req, res) => {
  try {
    const { name, platform, deviceType, manufacturer, model, supportedMetrics } = req.body;
    const patientId = req.user._id;

    // Create device
    const device = new Device({
      patient: patientId,
      name,
      platform: platform || 'generic',
      deviceType: deviceType || 'smartwatch',
      manufacturer,
      model,
      supportedMetrics: supportedMetrics || ['heart_rate', 'steps', 'spo2'],
      deviceId: `${platform || 'generic'}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    });

    // Generate API key
    const apiKey = device.generateApiKey();
    await device.save();

    res.status(201).json({
      success: true,
      message: 'Device registered successfully',
      data: {
        deviceId: device.deviceId,
        name: device.name,
        platform: device.platform,
        apiKey, // Show only once!
        apiKeyPrefix: device.apiKeyPrefix,
        instructions: getSetupInstructions(device.platform),
      }
    });
  } catch (error) {
    console.error('Device registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register device',
      error: error.message
    });
  }
};

/**
 * GET /api/devices
 * List all registered devices for the current user
 */
exports.getDevices = async (req, res) => {
  try {
    const devices = await Device.find({ patient: req.user._id })
      .select('-apiKey -platformCredentials')
      .sort({ lastSeen: -1 });

    res.json({
      success: true,
      count: devices.length,
      data: devices
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch devices',
      error: error.message
    });
  }
};

/**
 * DELETE /api/devices/:deviceId
 * Remove a registered device
 */
exports.removeDevice = async (req, res) => {
  try {
    const device = await Device.findOneAndDelete({
      deviceId: req.params.deviceId,
      patient: req.user._id
    });

    if (!device) {
      return res.status(404).json({
        success: false,
        message: 'Device not found'
      });
    }

    res.json({
      success: true,
      message: 'Device removed successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to remove device',
      error: error.message
    });
  }
};

/**
 * POST /api/devices/:deviceId/regenerate-key
 * Regenerate API key for a device
 */
exports.regenerateApiKey = async (req, res) => {
  try {
    const device = await Device.findOne({
      deviceId: req.params.deviceId,
      patient: req.user._id
    }).select('+apiKey');

    if (!device) {
      return res.status(404).json({
        success: false,
        message: 'Device not found'
      });
    }

    const newApiKey = device.generateApiKey();
    await device.save();

    res.json({
      success: true,
      message: 'API key regenerated',
      data: {
        apiKey: newApiKey,
        apiKeyPrefix: device.apiKeyPrefix
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to regenerate API key',
      error: error.message
    });
  }
};

/**
 * POST /api/devices/ingest
 * Ingest data from a wearable device using API key authentication
 * This is the main endpoint for real wearable data
 */
exports.ingestDeviceData = async (req, res) => {
  try {
    const apiKey = req.headers['x-device-key'] || req.headers['x-api-key'];
    
    if (!apiKey) {
      return res.status(401).json({
        success: false,
        message: 'Device API key required. Include X-Device-Key header.'
      });
    }

    // Find device by API key prefix for efficiency
    const prefix = apiKey.substring(0, 8);
    const device = await Device.findOne({ apiKeyPrefix: prefix }).select('+apiKey');
    
    if (!device || !device.verifyApiKey(apiKey)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid device API key'
      });
    }

    // Normalize data based on platform
    const normalizer = platformNormalizers[device.platform] || platformNormalizers.generic;
    const normalizedData = normalizer(req.body.data || req.body);
    normalizedData.patient = device.patient;

    // Remove null/undefined values
    Object.keys(normalizedData).forEach(key => {
      if (normalizedData[key] === null || normalizedData[key] === undefined) {
        delete normalizedData[key];
      }
    });

    // Create wearable data document
    const wearableData = new WearableData({
      patient: device.patient,
      deviceId: device.deviceId,
      deviceType: device.deviceType,
      timestamp: req.body.timestamp ? new Date(req.body.timestamp) : new Date(),
      data: normalizedData,
      synced: true
    });

    const saved = await wearableData.save();

    // Update device last seen
    device.lastSeen = new Date();
    device.lastDataReceived = new Date();
    await device.save();

    const guidance = await predictFutureDiseaseRisk(device.patient, wearableData.timestamp);
    const freshness = getFreshnessMeta(wearableData.timestamp);

    // Emit real-time updates via WebSocket
    const io = req.app.io;
    if (io) {
      // Emit wearable update
      io.emit('wearable_update', {
        patientId: device.patient,
        deviceId: device.deviceId,
        platform: device.platform,
        timestamp: saved.timestamp,
        data: normalizedData,
        futureDiseaseRisk: guidance.futureDiseaseRisk,
        freshness,
        advice: guidance.advice,
        prescriptionSuggestions: guidance.prescriptionSuggestions,
        approvedPrescription: guidance.approvedPrescription,
        medicalDisclaimer: guidance.medicalDisclaimer,
      });

      // Calculate and emit telemetry
      const riskIndex = calculateRiskIndex(normalizedData);
      const anomalyRate = calculateAnomalyRate(normalizedData);
      
      io.emit('telemetry_update', {
        time: new Date().toLocaleTimeString('en-US', { hour12: false, hour: 'numeric', minute: 'numeric', second: 'numeric' }),
        riskIndex,
        anomalyRate,
        patientId: device.patient,
        deviceId: device.deviceId,
        heartRate: normalizedData.heartRate,
        oxygenLevel: normalizedData.oxygenLevel,
        aqi: normalizedData.aqi,
        freshness,
        futureDiseaseRisk: guidance.futureDiseaseRisk,
        advice: guidance.advice,
        prescriptionSuggestions: guidance.prescriptionSuggestions,
        approvedPrescription: guidance.approvedPrescription,
      });
    }

    res.status(201).json({
      success: true,
      message: 'Data ingested successfully',
      data: {
        id: saved._id,
        timestamp: saved.timestamp,
        metrics: Object.keys(normalizedData),
        freshness,
        futureDiseaseRisk: guidance.futureDiseaseRisk,
        advice: guidance.advice,
        prescriptionSuggestions: guidance.prescriptionSuggestions,
        approvedPrescription: guidance.approvedPrescription,
        medicalDisclaimer: guidance.medicalDisclaimer,
      }
    });
  } catch (error) {
    console.error('Device data ingestion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to ingest device data',
      error: error.message
    });
  }
};

/**
 * POST /api/devices/batch-ingest
 * Ingest multiple data points at once (for syncing historical data)
 */
exports.batchIngestDeviceData = async (req, res) => {
  try {
    const apiKey = req.headers['x-device-key'] || req.headers['x-api-key'];
    
    if (!apiKey) {
      return res.status(401).json({
        success: false,
        message: 'Device API key required'
      });
    }

    const prefix = apiKey.substring(0, 8);
    const device = await Device.findOne({ apiKeyPrefix: prefix }).select('+apiKey');
    
    if (!device || !device.verifyApiKey(apiKey)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid device API key'
      });
    }

    const { dataPoints } = req.body;
    if (!Array.isArray(dataPoints) || dataPoints.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'dataPoints array required'
      });
    }

    const normalizer = platformNormalizers[device.platform] || platformNormalizers.generic;
    const documents = dataPoints.map(point => {
      const normalizedData = normalizer(point.data || point);
      Object.keys(normalizedData).forEach(key => {
        if (normalizedData[key] === null || normalizedData[key] === undefined) {
          delete normalizedData[key];
        }
      });

      return {
        patient: device.patient,
        deviceId: device.deviceId,
        deviceType: device.deviceType,
        timestamp: point.timestamp ? new Date(point.timestamp) : new Date(),
        data: normalizedData,
        synced: true
      };
    });

    const result = await WearableData.insertMany(documents);

    // Update device
    device.lastSeen = new Date();
    device.lastDataReceived = new Date();
    await device.save();

    res.status(201).json({
      success: true,
      message: `${result.length} data points ingested`,
      count: result.length
    });
  } catch (error) {
    console.error('Batch ingestion error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to batch ingest data',
      error: error.message
    });
  }
};

// Risk calculation helpers
function calculateRiskIndex(data) {
  let riskScore = 0;
  let factors = 0;

  if (data.heartRate) {
    factors++;
    if (data.heartRate < 50 || data.heartRate > 120) riskScore += 30;
    else if (data.heartRate < 60 || data.heartRate > 100) riskScore += 15;
  }

  if (data.oxygenLevel) {
    factors++;
    if (data.oxygenLevel < 90) riskScore += 40;
    else if (data.oxygenLevel < 95) riskScore += 20;
  }

  if (data.bloodPressure) {
    factors++;
    const { systolic, diastolic } = data.bloodPressure;
    if (systolic > 180 || diastolic > 120) riskScore += 40;
    else if (systolic > 140 || diastolic > 90) riskScore += 25;
  }

  if (data.stressScore) {
    factors++;
    if (data.stressScore > 80) riskScore += 25;
    else if (data.stressScore > 60) riskScore += 15;
  }

  return factors > 0 ? Math.min(100, Math.round(riskScore / factors * 2)) : 0;
}

function calculateAnomalyRate(data) {
  let anomalies = 0;
  let total = 0;

  if (data.heartRate) { total++; if (data.heartRate < 50 || data.heartRate > 110) anomalies++; }
  if (data.oxygenLevel) { total++; if (data.oxygenLevel < 94) anomalies++; }
  if (data.bloodPressure) { total++; if (data.bloodPressure.systolic > 140 || data.bloodPressure.diastolic > 90) anomalies++; }

  return total > 0 ? Math.round((anomalies / total) * 100) : 0;
}

// Setup instructions for each platform
function getSetupInstructions(platform) {
  const instructions = {
    samsung_health: {
      title: 'Samsung Health Integration',
      steps: [
        '1. Install the CardioSentinel Companion app on your Samsung phone',
        '2. Grant Samsung Health data access permissions',
        '3. Enter your Device API Key in the app settings',
        '4. Enable "Real-time sync" for continuous monitoring',
        'Alternative: Use Tasker/Automate with Health Connect to POST data to our API'
      ],
      endpoint: 'POST /api/devices/ingest',
      headers: { 'X-Device-Key': 'YOUR_API_KEY' }
    },
    apple_health: {
      title: 'Apple Health Integration',
      steps: [
        '1. Install the CardioSentinel iOS app',
        '2. Allow HealthKit data access',
        '3. Enter your Device API Key',
        '4. Background sync will automatically send data'
      ],
      endpoint: 'POST /api/devices/ingest',
      headers: { 'X-Device-Key': 'YOUR_API_KEY' }
    },
    google_fit: {
      title: 'Google Fit Integration',
      steps: [
        '1. Install CardioSentinel Android app or use Health Connect',
        '2. Connect your Google Fit account',
        '3. Authorize data sharing',
        '4. Data syncs automatically'
      ],
      endpoint: 'POST /api/devices/ingest',
      headers: { 'X-Device-Key': 'YOUR_API_KEY' }
    },
    fitbit: {
      title: 'Fitbit Integration',
      steps: [
        '1. Go to fitbit.com/settings/applications',
        '2. Connect CardioSentinel app',
        '3. Authorize data access',
        '4. We\'ll sync your data automatically via Fitbit Web API'
      ],
      endpoint: 'POST /api/devices/ingest',
      headers: { 'X-Device-Key': 'YOUR_API_KEY' }
    },
    garmin: {
      title: 'Garmin Integration',
      steps: [
        '1. Visit connect.garmin.com',
        '2. Go to Settings > Third-Party Apps',
        '3. Connect CardioSentinel',
        '4. Data syncs via Garmin Health API'
      ],
      endpoint: 'POST /api/devices/ingest',
      headers: { 'X-Device-Key': 'YOUR_API_KEY' }
    },
    generic: {
      title: 'Generic Device Integration',
      steps: [
        '1. Use your device API key to authenticate',
        '2. POST health data to our endpoint',
        '3. Data will be normalized automatically'
      ],
      endpoint: 'POST /api/devices/ingest',
      headers: { 'X-Device-Key': 'YOUR_API_KEY' },
      example: {
        heartRate: 72,
        oxygenLevel: 98,
        stressScore: 25,
        steps: 5000,
        bloodPressure: { systolic: 120, diastolic: 80 }
      }
    }
  };

  return instructions[platform] || instructions.generic;
}

/**
 * Get device status and statistics
 * Returns current device status, last activity, and data statistics
 */
exports.getDeviceStatus = async (req, res) => {
  try {
    const { deviceId } = req.params;

    const device = await Device.findById(deviceId).populate('patient', 'name email');

    if (!device) {
      return res.status(404).json({
        success: false,
        message: 'Device not found'
      });
    }

    // Get recent data points
    const recentData = await WearableData.find({ deviceId: device.deviceId })
      .sort({ createdAt: -1 })
      .limit(10);

    // Calculate uptime and stats
    const now = new Date();
    const lastActivity = device.lastDataReceived || device.lastSeen;
    const minutesSinceLastUpdate = lastActivity ? Math.floor((now - lastActivity) / 60000) : null;

    res.json({
      success: true,
      device: {
        id: device._id,
        name: device.name,
        deviceId: device.deviceId,
        platform: device.platform,
        manufacturer: device.manufacturer,
        model: device.model,
        isActive: device.isActive,
        syncInterval: device.syncInterval,
        realtimeEnabled: device.realtimeEnabled,
        apiKeyPrefix: device.apiKeyPrefix,
        patient: device.patient ? {
          id: device.patient._id,
          name: device.patient.name,
          email: device.patient.email
        } : null
      },
      status: {
        connected: device.isActive,
        lastSeen: device.lastSeen,
        lastDataReceived: device.lastDataReceived,
        minutesSinceLastUpdate: minutesSinceLastUpdate,
        supportedMetrics: device.supportedMetrics,
        dataPointsReceived: minutesSinceLastUpdate !== null ? Math.floor(minutesSinceLastUpdate / device.syncInterval) : 0
      },
      recentData: recentData.map(d => ({
        timestamp: d.createdAt,
        heartRate: d.heartRate,
        bloodPressure: d.bloodPressure,
        oxygenLevel: d.oxygenLevel,
        stressScore: d.stressScore
      })),
      createdAt: device.createdAt,
      updatedAt: device.updatedAt
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching device status',
      error: error.message
    });
  }
};

module.exports = exports;
