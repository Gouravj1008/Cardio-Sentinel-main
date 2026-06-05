// backend/services/wearableDataAggregator.js
const WearableData = require('../models/WearableData');

/**
 * Wearable Data Aggregator Service
 * Provides real-time analytics, trend analysis, and anomaly detection for wearable data
 */
class WearableDataAggregator {
  /**
   * Get real-time statistics for a patient over a time window
   * @param {string} patientId - Patient MongoDB ID
   * @param {number} timeWindowMinutes - Time window in minutes (default: 60)
   * @returns {Promise<Object>} Aggregated statistics
   */
  static async getRealtimeStats(patientId, timeWindowMinutes = 60) {
    try {
      const timeWindow = new Date(Date.now() - timeWindowMinutes * 60 * 1000);

      const stats = await WearableData.aggregate([
        {
          $match: {
            patient: patientId,
            timestamp: { $gte: timeWindow },
            synced: true
          }
        },
        {
          $group: {
            _id: null,
            avgHeartRate: { $avg: '$data.heartRate' },
            maxHeartRate: { $max: '$data.heartRate' },
            minHeartRate: { $min: '$data.heartRate' },
            avgOxygenLevel: { $avg: '$data.oxygenLevel' },
            minOxygenLevel: { $min: '$data.oxygenLevel' },
            maxOxygenLevel: { $max: '$data.oxygenLevel' },
            totalSteps: { $sum: '$data.steps' },
            totalCalories: { $sum: '$data.caloriesBurned' },
            avgStressScore: { $avg: '$data.stressScore' },
            avgSkinTemp: { $avg: '$data.skinTemp' },
            dataPoints: { $sum: 1 },
            firstTimestamp: { $min: '$timestamp' },
            lastTimestamp: { $max: '$timestamp' }
          }
        },
        {
          $project: {
            _id: 0,
            avgHeartRate: { $round: ['$avgHeartRate', 1] },
            maxHeartRate: 1,
            minHeartRate: 1,
            heartRateVariation: {
              $subtract: ['$maxHeartRate', '$minHeartRate']
            },
            avgOxygenLevel: { $round: ['$avgOxygenLevel', 2] },
            minOxygenLevel: { $round: ['$minOxygenLevel', 2] },
            maxOxygenLevel: { $round: ['$maxOxygenLevel', 2] },
            totalSteps: 1,
            totalCalories: { $round: ['$totalCalories', 0] },
            avgStressScore: { $round: ['$avgStressScore', 1] },
            avgSkinTemp: { $round: ['$avgSkinTemp', 2] },
            dataPoints: 1,
            timeWindow: `${timeWindowMinutes}m`,
            duration: {
              $divide: [
                { $subtract: ['$lastTimestamp', '$firstTimestamp'] },
                60000 // Convert to minutes
              ]
            }
          }
        }
      ]);

      return stats[0] || null;
    } catch (error) {
      console.error('Error getting realtime stats:', error);
      throw error;
    }
  }

  /**
   * Get historical trends over multiple days
   * @param {string} patientId - Patient MongoDB ID
   * @param {number} days - Number of days to analyze (default: 7)
   * @returns {Promise<Array>} Daily trend data
   */
  static async getTrends(patientId, days = 7) {
    try {
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const trends = await WearableData.aggregate([
        {
          $match: {
            patient: patientId,
            timestamp: { $gte: startDate },
            synced: true
          }
        },
        {
          $group: {
            _id: {
              date: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$timestamp'
                }
              }
            },
            avgHeartRate: { $avg: '$data.heartRate' },
            maxHeartRate: { $max: '$data.heartRate' },
            minHeartRate: { $min: '$data.heartRate' },
            totalSteps: { $sum: '$data.steps' },
            totalCalories: { $sum: '$data.caloriesBurned' },
            avgOxygenLevel: { $avg: '$data.oxygenLevel' },
            avgStressScore: { $avg: '$data.stressScore' },
            dataPoints: { $sum: 1 }
          }
        },
        {
          $project: {
            date: '$_id.date',
            _id: 0,
            avgHeartRate: { $round: ['$avgHeartRate', 1] },
            maxHeartRate: 1,
            minHeartRate: 1,
            totalSteps: 1,
            totalCalories: 1,
            avgOxygenLevel: { $round: ['$avgOxygenLevel', 2] },
            avgStressScore: { $round: ['$avgStressScore', 1] },
            dataPoints: 1
          }
        },
        { $sort: { date: 1 } }
      ]);

      return trends;
    } catch (error) {
      console.error('Error getting trends:', error);
      throw error;
    }
  }

  /**
   * Get hourly breakdown for today
   * @param {string} patientId - Patient MongoDB ID
   * @returns {Promise<Array>} Hourly aggregated data
   */
  static async getHourlyBreakdown(patientId) {
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const hourlyData = await WearableData.aggregate([
        {
          $match: {
            patient: patientId,
            timestamp: { $gte: startOfDay },
            synced: true
          }
        },
        {
          $group: {
            _id: {
              hour: {
                $dateToString: {
                  format: '%H:00',
                  date: '$timestamp'
                }
              }
            },
            avgHeartRate: { $avg: '$data.heartRate' },
            avgOxygenLevel: { $avg: '$data.oxygenLevel' },
            totalSteps: { $sum: '$data.steps' },
            avgStressScore: { $avg: '$data.stressScore' },
            dataPoints: { $sum: 1 }
          }
        },
        {
          $project: {
            hour: '$_id.hour',
            _id: 0,
            avgHeartRate: { $round: ['$avgHeartRate', 1] },
            avgOxygenLevel: { $round: ['$avgOxygenLevel', 2] },
            totalSteps: 1,
            avgStressScore: { $round: ['$avgStressScore', 1] },
            dataPoints: 1
          }
        },
        { $sort: { hour: 1 } }
      ]);

      return hourlyData;
    } catch (error) {
      console.error('Error getting hourly breakdown:', error);
      throw error;
    }
  }

  /**
   * Detect anomalies in current data compared to baseline/recent stats
   * @param {Object} currentData - Current vital signs data
   * @param {Object} recentStats - Recent statistics for comparison
   * @returns {Array} Array of detected anomalies
   */
  static detectAnomalies(currentData, recentStats) {
    const anomalies = [];

    if (!recentStats) return anomalies;

    // Heart rate anomaly detection
    if (currentData.heartRate && recentStats.avgHeartRate) {
      const hrDeviation = Math.abs(currentData.heartRate - recentStats.avgHeartRate);
      const standardDeviation = (recentStats.maxHeartRate - recentStats.minHeartRate) / 4;

      if (hrDeviation > standardDeviation * 2) {
        anomalies.push({
          type: 'heart_rate_anomaly',
          severity: hrDeviation > standardDeviation * 3 ? 'critical' : 'high',
          current: currentData.heartRate,
          baseline: Math.round(recentStats.avgHeartRate),
          deviation: Math.round(hrDeviation),
          message: `Heart rate ${currentData.heartRate} bpm is significantly different from baseline ${Math.round(recentStats.avgHeartRate)} bpm`
        });
      }
    }

    // Oxygen level anomaly detection
    if (currentData.oxygenLevel) {
      if (currentData.oxygenLevel < 92) {
        anomalies.push({
          type: 'low_oxygen',
          severity: currentData.oxygenLevel < 88 ? 'critical' : 'high',
          current: currentData.oxygenLevel,
          threshold: currentData.oxygenLevel < 88 ? '88%' : '92%',
          message: `Low oxygen saturation: ${currentData.oxygenLevel}%`
        });
      }

      if (recentStats.avgOxygenLevel && currentData.oxygenLevel < recentStats.avgOxygenLevel - 5) {
        anomalies.push({
          type: 'oxygen_drop',
          severity: 'medium',
          current: currentData.oxygenLevel,
          baseline: recentStats.avgOxygenLevel,
          message: `Oxygen saturation dropped from ${recentStats.avgOxygenLevel}% to ${currentData.oxygenLevel}%`
        });
      }
    }

    // Blood pressure anomaly detection
    if (currentData.bloodPressure) {
      const { systolic, diastolic } = currentData.bloodPressure;

      // Critical hypertension
      if (systolic > 180 || diastolic > 120) {
        anomalies.push({
          type: 'critical_hypertension',
          severity: 'critical',
          current: `${systolic}/${diastolic}`,
          message: `Critical hypertension detected: ${systolic}/${diastolic} mmHg`
        });
      }
      // High blood pressure
      else if (systolic > 140 || diastolic > 90) {
        anomalies.push({
          type: 'high_blood_pressure',
          severity: 'high',
          current: `${systolic}/${diastolic}`,
          message: `Elevated blood pressure: ${systolic}/${diastolic} mmHg`
        });
      }
      // Low blood pressure
      else if (systolic < 90 || diastolic < 60) {
        anomalies.push({
          type: 'low_blood_pressure',
          severity: 'medium',
          current: `${systolic}/${diastolic}`,
          message: `Low blood pressure: ${systolic}/${diastolic} mmHg`
        });
      }
    }

    // Stress score anomaly
    if (currentData.stressScore && currentData.stressScore > 80) {
      anomalies.push({
        type: 'high_stress',
        severity: currentData.stressScore > 90 ? 'high' : 'medium',
        current: currentData.stressScore,
        message: `High stress level detected: ${currentData.stressScore}/100`
      });
    }

    return anomalies;
  }

  /**
   * Get device summary for a patient
   * @param {string} patientId - Patient MongoDB ID
   * @returns {Promise<Array>} Array of devices with latest data
   */
  static async getDeviceSummary(patientId) {
    try {
      const devices = await WearableData.aggregate([
        {
          $match: {
            patient: patientId,
            synced: true
          }
        },
        {
          $group: {
            _id: '$deviceId',
            deviceType: { $first: '$deviceType' },
            lastUpdate: { $max: '$timestamp' },
            dataPoints: { $sum: 1 },
            latestHeartRate: { $last: '$data.heartRate' },
            latestOxygenLevel: { $last: '$data.oxygenLevel' },
            latestSteps: { $last: '$data.steps' }
          }
        },
        {
          $project: {
            deviceId: '$_id',
            _id: 0,
            deviceType: 1,
            lastUpdate: 1,
            dataPoints: 1,
            latestHeartRate: 1,
            latestOxygenLevel: 1,
            latestSteps: 1,
            hoursAgo: {
              $divide: [
                { $subtract: [new Date(), '$lastUpdate'] },
                3600000 // Convert to hours
              ]
            }
          }
        },
        { $sort: { lastUpdate: -1 } }
      ]);

      return devices;
    } catch (error) {
      console.error('Error getting device summary:', error);
      throw error;
    }
  }

  /**
   * Generate a comprehensive health report for a patient
   * @param {string} patientId - Patient MongoDB ID
   * @param {number} days - Number of days to include (default: 7)
   * @returns {Promise<Object>} Comprehensive health report
   */
  static async generateHealthReport(patientId, days = 7) {
    try {
      const [realtimeStats, trends, devices] = await Promise.all([
        this.getRealtimeStats(patientId, 1440), // 24 hours
        this.getTrends(patientId, days),
        this.getDeviceSummary(patientId)
      ]);

      const report = {
        patientId,
        generatedAt: new Date().toISOString(),
        period: `${days} days`,
        realtimeStats,
        trends,
        devices,
        summary: {
          dataQuality: devices.length > 0 ? 'good' : 'poor',
          activeDevices: devices.length,
          dataPoints: realtimeStats?.dataPoints || 0
        }
      };

      return report;
    } catch (error) {
      console.error('Error generating health report:', error);
      throw error;
    }
  }
}

module.exports = WearableDataAggregator;
