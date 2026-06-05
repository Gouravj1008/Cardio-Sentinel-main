/**
 * Live Data Routes
 * Real-time streaming endpoints for watch data
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const WearableData = require('../models/WearableData');

/**
 * Get latest device readings
 * Used for real-time dashboard display
 */
router.get('/latest/:deviceId', protect, async (req, res) => {
  try {
    const { deviceId } = req.params;

    // Get last 50 readings from the past hour
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const data = await WearableData.find({
      deviceId: deviceId,
      createdAt: { $gte: oneHourAgo }
    })
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({
      success: true,
      metric: deviceId,
      dataPoints: data.length,
      data: data.reverse(), // Return in chronological order
      latestTimestamp: data.length > 0 ? data[data.length - 1].createdAt : null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching latest data',
      error: error.message
    });
  }
});

/**
 * Get real-time stream stats
 * Returns current metrics and trends
 */
router.get('/stats/:deviceId', protect, async (req, res) => {
  try {
    const { deviceId } = req.params;

    // Get data from last 60 minutes
    const sixtyMinutesAgo = new Date(Date.now() - 60 * 60 * 1000);

    const data = await WearableData.find({
      deviceId: deviceId,
      createdAt: { $gte: sixtyMinutesAgo }
    }).sort({ createdAt: -1 });

    if (data.length === 0) {
      return res.json({
        success: true,
        message: 'No data available',
        stats: {
          dataPoints: 0,
          timeRange: '60 minutes',
          metrics: {}
        }
      });
    }

    // Calculate stats
    const heartRates = data.map(d => d.heartRate).filter(x => x);
    const systolic = data.map(d => d.bloodPressure?.systolic).filter(x => x);
    const diastolic = data.map(d => d.bloodPressure?.diastolic).filter(x => x);
    const spo2 = data.map(d => d.oxygenLevel).filter(x => x);
    const stress = data.map(d => d.stressScore).filter(x => x);

    const avg = (arr) => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : 0;
    const min = (arr) => arr.length ? Math.min(...arr) : 0;
    const max = (arr) => arr.length ? Math.max(...arr) : 0;

    res.json({
      success: true,
      metric: deviceId,
      timeRange: '60 minutes',
      dataPoints: data.length,
      stats: {
        heartRate: {
          current: heartRates[0] || 0,
          average: avg(heartRates),
          min: min(heartRates),
          max: max(heartRates),
          unit: 'bpm'
        },
        bloodPressure: {
          systolic: {
            current: systolic[0] || 0,
            average: avg(systolic),
            unit: 'mmHg'
          },
          diastolic: {
            current: diastolic[0] || 0,
            average: avg(diastolic),
            unit: 'mmHg'
          }
        },
        oxygenLevel: {
          current: spo2[0] || 0,
          average: avg(spo2),
          min: min(spo2),
          max: max(spo2),
          unit: '%'
        },
        stress: {
          current: stress[0] || 0,
          average: avg(stress),
          min: min(stress),
          max: max(stress),
          unit: 'score'
        }
      },
      lastUpdate: data[0].createdAt,
      updateFrequency: '60 seconds'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching stats',
      error: error.message
    });
  }
});

/**
 * Get live stream data for chart
 * Returns time-series data for visualization
 */
router.get('/timeseries/:deviceId', protect, async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { metric = 'heart_rate', minutes = 60 } = req.query;

    const cutoffTime = new Date(Date.now() - minutes * 60 * 1000);

    const data = await WearableData.find({
      deviceId: deviceId,
      createdAt: { $gte: cutoffTime }
    })
      .sort({ createdAt: 1 })
      .select('createdAt heartRate bloodPressure oxygenLevel stressScore');

    // Format time-series data
    let timeseries = [];

    if (metric === 'heart_rate') {
      timeseries = data.map(d => ({
        timestamp: d.createdAt,
        value: d.heartRate,
        unit: 'bpm'
      }));
    } else if (metric === 'spo2') {
      timeseries = data.map(d => ({
        timestamp: d.createdAt,
        value: d.oxygenLevel,
        unit: '%'
      }));
    } else if (metric === 'blood_pressure') {
      timeseries = data.map(d => ({
        timestamp: d.createdAt,
        systolic: d.bloodPressure?.systolic,
        diastolic: d.bloodPressure?.diastolic,
        unit: 'mmHg'
      }));
    } else if (metric === 'stress') {
      timeseries = data.map(d => ({
        timestamp: d.createdAt,
        value: d.stressScore,
        unit: 'score'
      }));
    }

    res.json({
      success: true,
      metric: metric,
      deviceId: deviceId,
      timeRange: `${minutes} minutes`,
      dataPoints: timeseries.length,
      data: timeseries,
      updateFrequency: '60 seconds'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching time series',
      error: error.message
    });
  }
});

/**
 * Get continuous stream alert
 * Returns any critical readings
 */
router.get('/alerts/:deviceId', protect, async (req, res) => {
  try {
    const { deviceId } = req.params;

    // Get last 100 readings
    const data = await WearableData.find({ deviceId })
      .sort({ createdAt: -1 })
      .limit(100);

    const alerts = [];

    data.forEach(reading => {
      // Check heart rate
      if (reading.heartRate < 50 || reading.heartRate > 100) {
        alerts.push({
          type: 'heart_rate',
          value: reading.heartRate,
          threshold: reading.heartRate < 50 ? '< 50' : '> 100',
          timestamp: reading.createdAt,
          severity: reading.heartRate < 40 || reading.heartRate > 120 ? 'critical' : 'warning'
        });
      }

      // Check blood pressure
      if (reading.bloodPressure) {
        if (reading.bloodPressure.systolic > 140 || reading.bloodPressure.systolic < 90) {
          alerts.push({
            type: 'blood_pressure_systolic',
            value: reading.bloodPressure.systolic,
            threshold: reading.bloodPressure.systolic > 140 ? '> 140' : '< 90',
            timestamp: reading.createdAt,
            severity: reading.bloodPressure.systolic > 160 || reading.bloodPressure.systolic < 70 ? 'critical' : 'warning'
          });
        }
      }

      // Check O2
      if (reading.oxygenLevel < 95) {
        alerts.push({
          type: 'oxygen_level',
          value: reading.oxygenLevel,
          threshold: '< 95',
          timestamp: reading.createdAt,
          severity: reading.oxygenLevel < 90 ? 'critical' : 'warning'
        });
      }

      // Check stress
      if (reading.stressScore > 70) {
        alerts.push({
          type: 'stress',
          value: reading.stressScore,
          threshold: '> 70',
          timestamp: reading.createdAt,
          severity: reading.stressScore > 85 ? 'critical' : 'warning'
        });
      }
    });

    res.json({
      success: true,
      deviceId: deviceId,
      alertCount: alerts.length,
      criticalAlerts: alerts.filter(a => a.severity === 'critical').length,
      warnings: alerts.filter(a => a.severity === 'warning').length,
      alerts: alerts.slice(0, 20) // Return latest 20 alerts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching alerts',
      error: error.message
    });
  }
});

/**
 * GET /api/live/all-doctors-realtime
 * Real-time data for hospital dashboard - all doctors view
 * Shows patient vitals being monitored by each doctor
 */
router.get('/all-doctors-realtime', protect, async (req, res) => {
  try {
    const User = require('../models/User');
    const HealthRecord = require('../models/HealthRecord');
    
    // Get all doctors with their patients
    const doctors = await User.find({ role: 'doctor' })
      .select('name email _id')
      .lean();
    
    const serverStartTime = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24h window
    
    const doctorData = await Promise.all(
      doctors.map(async (doctor) => {
        // Get patients assigned to this doctor
        const patients = await User.find({ assignedDoctors: doctor._id })
          .select('name _id healthProfile')
          .lean();
        
        // Get latest readings from each patient
        const patientReadings = await Promise.all(
          patients.map(async (patient) => {
            const latestRecord = await HealthRecord.findOne({ patient: patient._id })
              .sort({ recordDate: -1 })
              .select('vitals analysis recordDate wearable')
              .lean();
            
            const latestWearable = await WearableData.findOne({ deviceId: patient._id })
              .sort({ createdAt: -1 })
              .lean();
            
            return {
              patientId: patient._id,
              patientName: patient.name,
              latestVitals: latestRecord?.vitals || {},
              riskLevel: latestRecord?.analysis?.riskLevel || 'UNKNOWN',
              riskScore: latestRecord?.analysis?.riskScore || 0,
              lastReadingTime: latestWearable?.createdAt || latestRecord?.recordDate,
              wearableData: latestWearable ? {
                heartRate: latestWearable.heartRate,
                oxygenLevel: latestWearable.oxygenLevel,
                bloodPressure: latestWearable.bloodPressure,
                stressScore: latestWearable.stressScore
              } : null
            };
          })
        );
        
        return {
          doctorId: doctor._id,
          doctorName: doctor.name,
          patientCount: patients.length,
          patients: patientReadings,
          lastSyncTime: new Date().toISOString()
        };
      })
    );
    
    res.status(200).json({
      success: true,
      message: 'Real-time doctor dashboard data',
      serverTimestamp: new Date().toISOString(),
      dataRefreshRate: '10 seconds',
      totalDoctors: doctorData.length,
      totalPatientsMonitored: doctorData.reduce((sum, d) => sum + d.patientCount, 0),
      doctors: doctorData
    });
    
  } catch (error) {
    console.error('Error fetching doctor realtime data:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching real-time doctor data',
      error: error.message
    });
  }
});

/**
 * GET /api/live/all-patients-realtime
 * Real-time health data for all patients
 * Shows patient's own health metrics and trends
 */
router.get('/all-patients-realtime', protect, async (req, res) => {
  try {
    const User = require('../models/User');
    const HealthRecord = require('../models/HealthRecord');
    
    // Get current user's data (patient)
    const patientId = req.user.id;
    const patient = await User.findById(patientId)
      .select('name email healthProfile')
      .lean();
    
    // Get latest health record
    const latestRecord = await HealthRecord.findOne({ patient: patientId })
      .sort({ recordDate: -1 })
      .lean();
    
    // Get latest wearable data
    const latestWearable = await WearableData.findOne({ deviceId: patientId })
      .sort({ createdAt: -1 })
      .lean();
    
    // Get last 24h of wearable data for trends
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const wearableData24h = await WearableData.find({
      deviceId: patientId,
      createdAt: { $gte: last24h }
    })
      .sort({ createdAt: -1 })
      .limit(1440) // ~1 reading per minute
      .lean();
    
    // Calculate trends
    const calculateTrend = (dataPoints, field) => {
      if (dataPoints.length < 2) return 'stable';
      const values = dataPoints.map(d => d[field]).filter(v => v != null);
      if (values.length < 2) return 'stable';
      const firstHalf = values.slice(0, Math.floor(values.length / 2));
      const secondHalf = values.slice(Math.floor(values.length / 2));
      const avgFirst = firstHalf.reduce((a, b) => a + b) / firstHalf.length;
      const avgSecond = secondHalf.reduce((a, b) => a + b) / secondHalf.length;
      const changePercent = ((avgSecond - avgFirst) / avgFirst) * 100;
      
      if (Math.abs(changePercent) < 5) return 'stable';
      if (changePercent > 5) return 'increasing';
      return 'decreasing';
    };
    
    res.status(200).json({
      success: true,
      message: 'Real-time patient health data',
      serverTimestamp: new Date().toISOString(),
      dataRefreshRate: '10 seconds',
      patient: {
        id: patientId,
        name: patient.name,
        email: patient.email,
        healthProfile: patient.healthProfile
      },
      currentVitals: latestWearable ? {
        heartRate: latestWearable.heartRate,
        heartRateTrend: calculateTrend(wearableData24h, 'heartRate'),
        bloodPressure: latestWearable.bloodPressure,
        oxygenLevel: latestWearable.oxygenLevel,
        oxygenTrend: calculateTrend(wearableData24h, 'oxygenLevel'),
        stressScore: latestWearable.stressScore,
        stressTrend: calculateTrend(wearableData24h, 'stressScore'),
        sleepScore: latestWearable.sleepScore,
        stepsCount: latestWearable.stepsCount
      } : null,
      healthAnalysis: latestRecord ? {
        riskLevel: latestRecord.analysis?.riskLevel,
        riskScore: latestRecord.analysis?.riskScore,
        topThreats: latestRecord.analysis?.overallAssessment?.topThreats?.map(t => ({
          name: t.name,
          probability: t.probability,
          risk: t.risk
        })),
        recommendations: latestRecord.analysis?.recommendations?.slice(0, 5)
      } : null,
      last24hSummary: {
        readingsCount: wearableData24h.length,
        heartRateRange: {
          min: Math.min(...wearableData24h.filter(d => d.heartRate).map(d => d.heartRate)),
          max: Math.max(...wearableData24h.filter(d => d.heartRate).map(d => d.heartRate)),
          avg: (wearableData24h.filter(d => d.heartRate).reduce((a, b) => a + b.heartRate, 0) / wearableData24h.filter(d => d.heartRate).length).toFixed(1)
        }
      },
      lastUpdateTime: latestWearable?.createdAt || latestRecord?.recordDate
    });
    
  } catch (error) {
    console.error('Error fetching patient realtime data:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching real-time patient data',
      error: error.message
    });
  }
});

module.exports = router;

