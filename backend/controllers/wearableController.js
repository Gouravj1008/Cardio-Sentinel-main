// backend/controllers/wearableController.js
const WearableData = require('../models/WearableData');
const LIVE_WATCH_MAX_AGE_MINUTES = 15;
const ALLOWED_DEVICE_TYPES = new Set(['smartwatch', 'fitness-tracker', 'bp-monitor', 'glucometer']);

const normalizeDeviceType = (value) => {
  if (!value || typeof value !== 'string') return 'smartwatch';
  const v = value.trim().toLowerCase();
  if (ALLOWED_DEVICE_TYPES.has(v)) return v;
  if (v.includes('phone') || v.includes('android') || v.includes('watch')) return 'smartwatch';
  if (v.includes('fitness') || v.includes('tracker')) return 'fitness-tracker';
  if (v.includes('bp') || v.includes('pressure')) return 'bp-monitor';
  if (v.includes('glucose') || v.includes('sugar')) return 'glucometer';
  return 'smartwatch';
};

const getFreshnessMeta = (timestamp) => {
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
};

/**
 * Calculate risk index from wearable health data
 * Returns a risk score 0-100 based on vital signs
 */
const calculateRiskIndex = (data) => {
  let riskScore = 0;
  let factors = 0;

  // Heart rate risk (normal: 60-100 bpm)
  if (data.heartRate) {
    factors++;
    if (data.heartRate < 50 || data.heartRate > 120) riskScore += 30;
    else if (data.heartRate < 60 || data.heartRate > 100) riskScore += 15;
  }

  // Oxygen level risk (normal: 95-100%)
  if (data.oxygenLevel) {
    factors++;
    if (data.oxygenLevel < 90) riskScore += 40;
    else if (data.oxygenLevel < 95) riskScore += 20;
  }

  // Blood pressure risk
  if (data.bloodPressure) {
    factors++;
    const systolic = data.bloodPressure.systolic;
    const diastolic = data.bloodPressure.diastolic;
    if (systolic > 180 || diastolic > 120) riskScore += 40;
    else if (systolic > 140 || diastolic > 90) riskScore += 25;
    else if (systolic < 90 || diastolic < 60) riskScore += 20;
  }

  // Stress score risk
  if (data.stressScore) {
    factors++;
    if (data.stressScore > 80) riskScore += 25;
    else if (data.stressScore > 60) riskScore += 15;
  }

  return factors > 0 ? Math.min(100, Math.round(riskScore / factors * 2)) : 0;
};

/**
 * Calculate anomaly rate based on deviation from normal ranges
 */
const calculateAnomalyRate = (data) => {
  let anomalies = 0;
  let total = 0;

  if (data.heartRate) {
    total++;
    if (data.heartRate < 50 || data.heartRate > 110) anomalies++;
  }
  if (data.oxygenLevel) {
    total++;
    if (data.oxygenLevel < 94) anomalies++;
  }
  if (data.bloodPressure) {
    total++;
    if (data.bloodPressure.systolic > 140 || data.bloodPressure.diastolic > 90) anomalies++;
  }

  return total > 0 ? Math.round((anomalies / total) * 100) : 0;
};

const parseNumberOrNull = (value) => {
  if (value == null || value === '') return null;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

const normalizeBloodPressure = (source) => {
  if (!source || typeof source !== 'object') return null;

  const systolic = parseNumberOrNull(source.systolic ?? source.sys);
  const diastolic = parseNumberOrNull(source.diastolic ?? source.dia);
  if (systolic == null && diastolic == null) return null;

  return { systolic, diastolic };
};

/**
 * POST /api/wearable/ingest
 * Ingest wearable data from device (smartwatch, fitness tracker, etc.)
 * Emits socket event to doctor's room for real-time updates
 */
exports.ingestWearableData = async (req, res) => {
  try {
    const { patientId, deviceId, deviceType } = req.body;

    // Support both payload styles:
    // 1) { patientId, data: { heartRate, oxygenLevel, ... } }
    // 2) { patientId, heartRate, spo2, steps, ... } (legacy companion/mobile bridge)
    const rawData = (req.body && typeof req.body.data === 'object' && req.body.data !== null)
      ? req.body.data
      : req.body;

    const normalizedData = {
      heartRate: parseNumberOrNull(rawData.heartRate ?? rawData.hr ?? rawData.bpm ?? rawData.pulse),
      steps: parseNumberOrNull(rawData.steps ?? rawData.stepCount ?? rawData.stepsCount),
      caloriesBurned: parseNumberOrNull(rawData.caloriesBurned ?? rawData.calories ?? rawData.kcal),
      sleepDuration: parseNumberOrNull(rawData.sleepDuration ?? rawData.sleepHours ?? rawData.sleepScore),
      activeMinutes: parseNumberOrNull(rawData.activeMinutes ?? rawData.activityMinutes),
      aqi: parseNumberOrNull(rawData.aqi ?? rawData.airQualityIndex),
      bloodPressure: normalizeBloodPressure(rawData.bloodPressure) ?? normalizeBloodPressure(rawData.bp) ?? (
        (rawData.systolic || rawData.diastolic || rawData.sys || rawData.dia)
          ? {
              systolic: parseNumberOrNull(rawData.systolic ?? rawData.sys),
              diastolic: parseNumberOrNull(rawData.diastolic ?? rawData.dia)
            }
          : null
      ),
      bloodSugar: parseNumberOrNull(rawData.bloodSugar ?? rawData.glucose),
      oxygenLevel: parseNumberOrNull(rawData.oxygenLevel ?? rawData.oxygenSaturation ?? rawData.spo2 ?? rawData.SpO2 ?? rawData.spO2),
      stressScore: parseNumberOrNull(rawData.stressScore ?? rawData.stress),
      skinTemp: parseNumberOrNull(rawData.skinTemp ?? rawData.temperature ?? rawData.temp),
    };

    const hasAnyVitals = Object.values(normalizedData).some((value) => {
      if (value == null) return false;
      if (typeof value === 'object') {
        return Object.values(value).some((nested) => nested != null);
      }
      return true;
    });

    if (!patientId || !hasAnyVitals) {
      return res.status(400).json({
        success: false,
        message: 'Missing patientId or vitals payload'
      });
    }

    const normalizedDeviceType = normalizeDeviceType(deviceType);

    // Create wearable data document
    const wearable = new WearableData({
      patient: patientId,
      deviceId: deviceId || 'unknown',
      deviceType: normalizedDeviceType,
      timestamp: new Date(),
      data: normalizedData,
      synced: true
    });

    const savedWearable = await wearable.save();
    const canonicalPatientId = String(savedWearable.patient || patientId);

    // Get the io instance from app (passed via req.app.io in server.js)
    const io = req.app.io;
    if (io) {
      // Prepare wearable update payload
      const freshness = getFreshnessMeta(savedWearable.timestamp);
      const wearablePayload = {
        patientId: canonicalPatientId,
        wearableId: savedWearable._id,
        timestamp: savedWearable.timestamp,
        data: savedWearable.data,
        deviceType: normalizedDeviceType,
        deviceId: deviceId || 'unknown',
        freshness
      };

      // Emit to patient-specific room
      io.emit('wearable_update', wearablePayload);

      // Calculate telemetry metrics from real data
      const telemetryPoint = {
        timestamp: new Date().toISOString(),
        time: new Date().toLocaleTimeString('en-US', {
          hour12: false,
          hour: 'numeric',
          minute: 'numeric',
          second: 'numeric',
        }),
        riskIndex: calculateRiskIndex(savedWearable.data),
        anomalyRate: calculateAnomalyRate(savedWearable.data),
        patientId: canonicalPatientId,
        heartRate: savedWearable.data.heartRate,
        oxygenLevel: savedWearable.data.oxygenLevel,
        bloodPressure: savedWearable.data.bloodPressure,
        stressScore: savedWearable.data.stressScore,
        skinTemp: savedWearable.data.skinTemp,
        aqi: savedWearable.data.aqi,
        freshness,
      };

      // Emit telemetry to patient room
      io.to(`patient-${canonicalPatientId}`).emit('telemetry_update', telemetryPoint);
      io.emit('telemetry_update', telemetryPoint);

      // Emit wearable update to patient room and global listeners
      io.to(`patient-${canonicalPatientId}`).emit('wearable_update', wearablePayload);
      io.emit('wearable_update', wearablePayload);

      // Emit to device-specific room
      if (deviceId) {
        io.to(`device-${deviceId}`).emit('device_telemetry', telemetryPoint);
      }

      // Broadcast to all connected clients (doctor dashboards, admin monitors)
      io.emit('global_wearable_update', {
        ...telemetryPoint,
        deviceId: deviceId || 'unknown',
        deviceType: normalizedDeviceType
      });

      console.log(`[Wearable] Data ingested - Patient: ${canonicalPatientId}, Device: ${deviceId}, Risk: ${telemetryPoint.riskIndex}`);
    }

    return res.status(201).json({
      success: true,
      message: 'Wearable data ingested successfully',
      data: {
        id: savedWearable._id,
        timestamp: savedWearable.timestamp,
        riskIndex: calculateRiskIndex(savedWearable.data),
        anomalyRate: calculateAnomalyRate(savedWearable.data)
      }
    });
  } catch (error) {
    console.error('Wearable ingest error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to ingest wearable data',
      error: error.message
    });
  }
};

/**
 * GET /api/wearable/latest/:patientId
 * Fetch the most recent wearable data for a patient
 */
exports.getLatestWearableData = async (req, res) => {
  try {
    const { patientId } = req.params;

    // Check authorization: user must be patient or doctor
    const isPatient = req.user._id.toString() === patientId;
    const isDoctor = req.user.role === 'doctor';
    if (!isPatient && !isDoctor) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to access this patient\'s wearable data'
      });
    }

    // Get latest wearable record (synced, within last 24 hours)
    const latestWearable = await WearableData.findOne({
      patient: patientId,
      synced: true,
      timestamp: {
        $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
      }
    })
      .sort({ timestamp: -1 })
      .limit(1);

    if (!latestWearable) {
      return res.status(404).json({
        success: false,
        message: 'No recent wearable data found'
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: latestWearable._id,
        timestamp: latestWearable.timestamp,
        deviceType: latestWearable.deviceType,
        freshness: getFreshnessMeta(latestWearable.timestamp),
        heartRate: latestWearable.data.heartRate,
        steps: latestWearable.data.steps,
        oxygenSaturation: latestWearable.data.oxygenLevel,
        sleepDuration: latestWearable.data.sleepDuration,
        aqi: latestWearable.data.aqi,
        bloodPressure: latestWearable.data.bloodPressure,
        bloodSugar: latestWearable.data.bloodSugar,
        caloriesBurned: latestWearable.data.caloriesBurned,
        stressScore: latestWearable.data.stressScore,
        skinTemp: latestWearable.data.skinTemp,
      }
    });
  } catch (error) {
    console.error('Wearable fetch error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch wearable data',
      error: error.message
    });
  }
};

/**
 * GET /api/wearable/history/:patientId
 * Fetch wearable data history (time-series, last N hours/days)
 */
exports.getWearableHistory = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { hours = 24, limit = 100 } = req.query;

    // Check authorization
    const isPatient = req.user._id.toString() === patientId;
    const isDoctor = req.user.role === 'doctor';
    if (!isPatient && !isDoctor) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    const history = await WearableData.find({
      patient: patientId,
      timestamp: {
        $gte: new Date(Date.now() - parseInt(hours) * 60 * 60 * 1000)
      }
    })
      .sort({ timestamp: -1 })
      .limit(parseInt(limit));

    return res.status(200).json({
      success: true,
      count: history.length,
      hours: parseInt(hours),
      data: history.map(w => ({
        timestamp: w.timestamp,
        freshness: getFreshnessMeta(w.timestamp),
        heartRate: w.data.heartRate,
        steps: w.data.steps,
        oxygenSaturation: w.data.oxygenLevel,
        sleepDuration: w.data.sleepDuration,
        aqi: w.data.aqi,
        bloodPressure: w.data.bloodPressure,
        caloriesBurned: w.data.caloriesBurned,
      }))
    });
  } catch (error) {
    console.error('Wearable history error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch wearable history',
      error: error.message
    });
  }
};

/**
 * PUT /api/wearable/:wearableId
 * Update wearable data (for manual corrections)
 */
exports.updateWearableData = async (req, res) => {
  try {
    const { wearableId } = req.params;
    const { data } = req.body;

    const wearable = await WearableData.findByIdAndUpdate(
      wearableId,
      { data },
      { new: true, runValidators: true }
    );

    if (!wearable) {
      return res.status(404).json({
        success: false,
        message: 'Wearable record not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: wearable
    });
  } catch (error) {
    console.error('Wearable update error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update wearable data',
      error: error.message
    });
  }
};
