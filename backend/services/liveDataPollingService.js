/**
 * Live Data Polling Service
 * Continuously fetches and broadcasts fresh patient data to frontend
 */

const User = require('../models/User');
const WearableData = require('../models/WearableData');
const HealthRecord = require('../models/HealthRecord');
const mongoose = require('mongoose');

class LiveDataPollingService {
  constructor(io) {
    this.io = io;
    this.activePolls = new Map(); // patientId -> interval
    this.generatedData = new Map(); // patientId -> synthetic data
    this.resolvedUserIds = new Map(); // patientId (string) -> User ObjectId (cached)
  }

  /**
   * Resolve a patient identifier (username, email, etc.) to actual MongoDB ObjectId
   * Caches the result to avoid repeated database lookups
   */
  async resolvePatientId(patientIdentifier) {
    if (!patientIdentifier) {
      return null;
    }

    const normalizedIdentifier = String(patientIdentifier).trim();
    if (!normalizedIdentifier) {
      return null;
    }

    // If it's already a valid MongoDB ObjectId, return as-is
    if (mongoose.Types.ObjectId.isValid(normalizedIdentifier) && 
        normalizedIdentifier.length === 24) {
      return new mongoose.Types.ObjectId(normalizedIdentifier);
    }

    // Check cache first (cache stores successful and unsuccessful lookups)
    if (this.resolvedUserIds.has(normalizedIdentifier)) {
      return this.resolvedUserIds.get(normalizedIdentifier);
    }

    try {
      // Try to find user by username, email, or phone
      const user = await User.findOne({
        $or: [
          { username: normalizedIdentifier },
          { email: normalizedIdentifier },
          { phone: normalizedIdentifier }
        ]
      }).select('_id').lean();

      if (user) {
        // Cache the resolved ObjectId
        this.resolvedUserIds.set(normalizedIdentifier, user._id);
        return user._id;
      }

      // Cache unresolved identifiers to avoid repeated lookups and noisy logs.
      this.resolvedUserIds.set(normalizedIdentifier, null);
      return null;
    } catch (err) {
      console.error(`[Polling] Error resolving patient identifier ${normalizedIdentifier}:`, err.message);
      return null;
    }
  }

  /**
   * Start polling live data for a specific patient
   */
  startPolling(patientId, interval = 5000) {
    if (this.activePolls.has(patientId)) {
      console.log(`[Polling] Already polling patient ${patientId}`);
      return;
    }

    console.log(`[Polling] Starting live poll for patient ${patientId} every ${interval}ms`);

    const pollInterval = setInterval(async () => {
      await this.fetchAndBroadcast(patientId);
    }, interval);

    this.activePolls.set(patientId, pollInterval);
  }

  /**
   * Stop polling for a patient
   */
  stopPolling(patientId) {
    if (this.activePolls.has(patientId)) {
      clearInterval(this.activePolls.get(patientId));
      this.activePolls.delete(patientId);
      console.log(`[Polling] Stopped polling for patient ${patientId}`);
    }
  }

  /**
   * Fetch latest data and broadcast to all connected clients
   */
  async fetchAndBroadcast(patientId) {
    try {
      // Resolve patientId to actual MongoDB ObjectId for HealthRecord query
      const resolvedPatientObjectId = await this.resolvePatientId(patientId);

      // Get latest wearable data for the resolved patient.
      const wearableQuery = resolvedPatientObjectId
        ? { patient: resolvedPatientObjectId }
        : { deviceId: patientId };
      const latestWearable = await WearableData.findOne(wearableQuery)
        .sort({ timestamp: -1 })
        .lean();
      
      let latestRecord = null;
      if (resolvedPatientObjectId) {
        // Get latest health record using resolved ObjectId
        latestRecord = await HealthRecord.findOne({ patient: resolvedPatientObjectId })
          .sort({ recordDate: -1 })
          .lean();
      }

      // Generate live data if no real device data exists
      let liveData;
      if (latestWearable) {
        const wearableValues = latestWearable.data || {};
        liveData = {
          heartRate: wearableValues.heartRate,
          bloodPressure: wearableValues.bloodPressure,
          oxygenLevel: wearableValues.oxygenLevel,
          stressScore: wearableValues.stressScore,
          skinTemp: wearableValues.skinTemp,
          sleepScore: wearableValues.sleepDuration,
          stepsCount: wearableValues.steps,
          timestamp: latestWearable.timestamp || latestWearable.createdAt,
          source: 'device',
          deviceId: latestWearable.deviceId
        };
      } else {
        if (resolvedPatientObjectId) {
          // Strict real-data mode for real patient accounts: do not emit synthetic vitals.
          return;
        }
        // Generate synthetic live data for demo/testing
        liveData = this.generateSyntheticData(patientId);
      }

      // Add risk level from health record
      if (latestRecord) {
        liveData.riskLevel = latestRecord.aiAnalysis?.riskLevel || 'UNKNOWN';
        liveData.riskScore = latestRecord.aiAnalysis?.riskScore || 0;
      }

      const broadcastPatientId = resolvedPatientObjectId
        ? String(resolvedPatientObjectId)
        : String(patientId);

      // Broadcast to patient room
      this.io.to(`patient-${broadcastPatientId}`).emit('live_data_update', {
        ...liveData,
        patientId: broadcastPatientId,
        pollTimestamp: new Date().toISOString(),
        fresh: true // Indicates this is fresh polling data
      });

      // ALSO emit as wearable_update for backward compatibility with existing UI
      this.io.to(`patient-${broadcastPatientId}`).emit('wearable_update', {
        patientId: broadcastPatientId,
        timestamp: liveData.timestamp || new Date().toISOString(),
        deviceType: liveData.source === 'device' ? 'smartwatch' : 'synthetic',
        data: {
          heartRate: liveData.heartRate,
          oxygenLevel: liveData.oxygenLevel,
          bloodPressure: liveData.bloodPressure,
          stressScore: liveData.stressScore,
          steps: liveData.stepsCount,
          sleepDuration: liveData.sleepScore,
          caloriesBurned: 0
        },
        futureDiseaseRisk: {
          probability: Math.random() * 0.5 // Mock future disease probability
        },
        advice: [
          'Maintain regular exercise routine',
          'Stay hydrated throughout the day',
          'Monitor stress levels'
        ],
        prescriptionSuggestions: []
      });

      // Also broadcast as global update for dashboards
      this.io.emit('global_live_update', {
        ...liveData,
        patientId: broadcastPatientId,
        pollTimestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error(`[Polling Error] Patient ${patientId}:`, error.message);
    }
  }

  /**
   * Generate synthetic wearable data with smooth transitions
   * Uses the SyntheticDataGenerator for realistic health profiles
   */
  generateSyntheticData(patientId) {
    // Get or create baseline data
    if (!this.generatedData.has(patientId)) {
      this.generatedData.set(patientId, {
        baseHR: 70 + Math.random() * 20,
        baseBP: { systolic: 120 + Math.random() * 15, diastolic: 80 + Math.random() * 10 },
        baseO2: 95 + Math.random() * 5,
        baseStress: 30 + Math.random() * 30,
        baseTemp: 37 + (Math.random() * 0.5 - 0.25),
        baseSleep: 7 + Math.random() * 2,
        baseSteps: 5000 + Math.random() * 10000
      });
    }

    const baseline = this.generatedData.get(patientId);

    // Add realistic variation
    return {
      heartRate: Math.round(baseline.baseHR + (Math.random() - 0.5) * 10),
      bloodPressure: {
        systolic: Math.round(baseline.baseBP.systolic + (Math.random() - 0.5) * 8),
        diastolic: Math.round(baseline.baseBP.diastolic + (Math.random() - 0.5) * 6)
      },
      oxygenLevel: Math.round((baseline.baseO2 + (Math.random() - 0.5) * 4) * 10) / 10,
      stressScore: Math.round(baseline.baseStress + (Math.random() - 0.5) * 15),
      skinTemp: Math.round((baseline.baseTemp + (Math.random() - 0.5) * 0.3) * 10) / 10,
      sleepScore: Math.round((baseline.baseSleep + (Math.random() - 0.5) * 1) * 10) / 10,
      stepsCount: Math.round(baseline.baseSteps + (Math.random() - 0.5) * 2000),
      timestamp: new Date(),
      source: 'synthetic',
      deviceId: 'DEMO_DEVICE'
    };
  }

  /**
   * Start polling multiple patients
   */
  startMultiplePolls(patientIds, interval = 5000) {
    patientIds.forEach(id => this.startPolling(id, interval));
  }

  /**
   * Stop all active polls
   */
  stopAllPolls() {
    this.activePolls.forEach((interval, patientId) => {
      clearInterval(interval);
    });
    this.activePolls.clear();
    console.log('[Polling] Stopped all active polls');
  }

  /**
   * Get active polling status
   */
  getStatus() {
    return {
      timestamp: new Date().toISOString(),
      activePolls: Array.from(this.activePolls.keys()),
      pollCount: this.activePolls.size
    };
  }
}

module.exports = LiveDataPollingService;
