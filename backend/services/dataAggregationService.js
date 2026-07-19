/**
 * Data Aggregation Service
 * Combines data from multiple sources: watch reports, temperature, AQI, health records
 */

const axios = require('axios');
const https = require('https');
const WearableData = require('../models/WearableData');
const HealthRecord = require('../models/HealthRecord');
const Report = require('../models/Report');

// Create axios instance with HTTPS agent that doesn't reject unauthorized certificates (for development)
const httpsAgent = new https.Agent({
  rejectUnauthorized: false
});

const axiosInstance = axios.create({
  httpsAgent: httpsAgent,
  timeout: 5000
});

class DataAggregationService {
  /**
   * Aggregate all patient data from multiple sources
   * @param {string} patientId - Patient ID
   * @param {object} options - Options for data retrieval
   * @returns {Promise<object>} - Aggregated patient data
   */
  async aggregatePatientData(patientId, options = {}) {
    const {
      includeHistorical = true,
      hoursLookback = 24,
      includeEnvironmental = true
    } = options;

    try {
      // Fetch data in parallel
      const [
        latestWearable,
        historicalWearable,
        healthRecords,
        reports,
        environmental,
        lifestyleData
      ] = await Promise.all([
        this.getLatestWearableData(patientId),
        includeHistorical ? this.getHistoricalWearableData(patientId, hoursLookback) : null,
        this.getHealthRecords(patientId),
        this.getReports(patientId),
        includeEnvironmental ? this.getEnvironmentalData(patientId) : null,
        this.getLifestyleData(patientId)
      ]);

      return {
        patientId,
        timestamp: new Date(),
        vitals: this.combineVitals(latestWearable, healthRecords),
        environmental: environmental || {},
        lifestyle: lifestyleData,
        clinical: this.combineClinical(healthRecords, reports),
        historicalTrend: historicalWearable,
        dataQuality: this.assessDataQuality({
          latestWearable,
          healthRecords,
          environmental
        })
      };
    } catch (error) {
      console.error('Data aggregation error:', error);
      throw new Error(`Failed to aggregate patient data: ${error.message}`);
    }
  }

  /**
   * Get latest wearable data from watch/tracker
   */
  async getLatestWearableData(patientId) {
    try {
      const wearable = await WearableData.findOne({ patient: patientId })
        .sort({ timestamp: -1 })
        .lean();

      if (!wearable || !wearable.data) {
        return null;
      }

      return {
        timestamp: wearable.timestamp,
        deviceType: wearable.deviceType,
        heartRate: wearable.data.heartRate,
        oxygenLevel: wearable.data.oxygenLevel,
        bloodPressure: wearable.data.bloodPressure,
        stressScore: wearable.data.stressScore,
        sleepDuration: wearable.data.sleepDuration,
        steps: wearable.data.steps,
        caloriesBurned: wearable.data.caloriesBurned,
        activeMinutes: wearable.data.activeMinutes,
        skinTemperature: wearable.data.skinTemperature || 36.8,
        bodyBattery: wearable.data.bodyBattery
      };
    } catch (error) {
      console.error('Error fetching wearable data:', error);
      return null;
    }
  }

  /**
   * Get historical wearable data for trend analysis
   */
  async getHistoricalWearableData(patientId, hoursLookback = 24) {
    try {
      const since = new Date(Date.now() - hoursLookback * 60 * 60 * 1000);

      const historical = await WearableData.find({
        patient: patientId,
        timestamp: { $gte: since }
      })
        .sort({ timestamp: 1 })
        .lean();

      return historical.map(w => ({
        timestamp: w.timestamp,
        heartRate: w.data?.heartRate,
        oxygenLevel: w.data?.oxygenLevel,
        stressScore: w.data?.stressScore
      }));
    } catch (error) {
      console.error('Error fetching historical data:', error);
      return [];
    }
  }

  /**
   * Get health records (lab results, measurements)
   */
  async getHealthRecords(patientId) {
    try {
      const records = await HealthRecord.find({ patient: patientId })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();

      if (!records || records.length === 0) {
        return null;
      }

      // Get most recent values
      const latest = records[0];

      return {
        timestamp: latest.createdAt,
        age: latest.vitals?.age,
        bmi: latest.vitals?.bmi,
        weight: latest.vitals?.weight,
        height: latest.vitals?.height,
        bloodPressure: {
          systolic: latest.vitals?.bloodPressure?.systolic,
          diastolic: latest.vitals?.bloodPressure?.diastolic
        },
        cholesterol: latest.labResults?.cholesterol?.total,
        hdl: latest.labResults?.cholesterol?.hdl,
        ldl: latest.labResults?.cholesterol?.ldl,
        triglycerides: latest.labResults?.cholesterol?.triglycerides,
        bloodSugar: latest.labResults?.bloodSugar,
        hba1c: latest.labResults?.hba1c,
        smoker: latest.lifestyle?.smokingStatus,
        familyHistory: latest.lifestyle?.familyHistory,
        activityLevel: latest.lifestyle?.activityLevel,
        uciHeartFeatures: latest.clinicalHeartAssessment,
        heartDiseaseSurvey: latest.heartDiseaseSurveyAssessment,
        historicalRecords: records.map(r => ({
          timestamp: r.createdAt,
          bmi: r.vitals?.bmi,
          bloodPressure: {
            systolic: r.vitals?.bloodPressure?.systolic,
            diastolic: r.vitals?.bloodPressure?.diastolic
          },
          cholesterol: r.labResults?.cholesterol?.total
        }))
      };
    } catch (error) {
      console.error('Error fetching health records:', error);
      return null;
    }
  }

  /**
   * Get medical reports (ECG, imaging, etc.)
   */
  async getReports(patientId) {
    try {
      const reports = await Report.find({ patient: patientId })
        .sort({ uploadedAt: -1 })
        .limit(10)
        .lean();

      return reports.map(r => ({
        type: r.reportType,
        timestamp: r.uploadedAt,
        findings: r.analysis?.findings || [],
        riskScore: r.analysis?.riskScore,
        extractedData: r.extractedData
      }));
    } catch (error) {
      console.error('Error fetching reports:', error);
      return [];
    }
  }

  /**
   * Get environmental data (temperature, AQI, humidity, etc.)
   */
  async getEnvironmentalData(patientId) {
    try {
      // First, try to get user location from health records
      const healthRecord = await HealthRecord.findOne({ patient: patientId })
        .select('location')
        .lean();

      const location = healthRecord?.location || { latitude: 28.6139, longitude: 77.2090 }; // Default: Delhi

      // Fetch weather and AQI data
      const [weather, airQuality] = await Promise.all([
        this.fetchWeatherData(location),
        this.fetchAirQualityData(location)
      ]);

      return {
        location,
        weather,
        airQuality,
        timestamp: new Date()
      };
    } catch (error) {
      console.error('Error fetching environmental data:', error);
      return {};
    }
  }

  /**
   * Fetch weather data from OpenMeteo API
   */
  async fetchWeatherData(location) {
    try {
      const response = await axiosInstance.get('https://api.open-meteo.com/v1/forecast', {
        params: {
          latitude: location.latitude,
          longitude: location.longitude,
          current: 'temperature_2m,humidity,weather_code'
        }
      });

      const current = response.data.current;
      return {
        temperature: current.temperature_2m,
        humidity: current.humidity,
        condition: this.parseWeatherCode(current.weather_code)
      };
    } catch (error) {
      console.error('Weather API error:', error);
      return { temperature: 25, humidity: 60 };
    }
  }

  /**
   * Fetch air quality index from OpenMeteo API
   */
  async fetchAirQualityData(location) {
    try {
      const response = await axiosInstance.get('https://air-quality-api.open-meteo.com/v1/air-quality', {
        params: {
          latitude: location.latitude,
          longitude: location.longitude,
          current: 'pm2_5,pm10,o3,no2'
        }
      });

      const current = response.data.current;
      const aqi = this.calculateAQI(current);

      return {
        aqi,
        pm25: current.pm2_5,
        pm10: current.pm10,
        o3: current.o3,
        no2: current.no2,
        aqiStatus: this.getAQIStatus(aqi)
      };
    } catch (error) {
      console.error('Air Quality API error:', error);
      return { aqi: 50, aqiStatus: 'Good', pm25: 25 };
    }
  }

  /**
   * Get lifestyle data from wearable
   */
  async getLifestyleData(patientId) {
    try {
      const wearable = await WearableData.findOne({ patient: patientId })
        .sort({ timestamp: -1 })
        .lean();

      if (!wearable) {
        return null;
      }

      return {
        steps: wearable.data?.steps || 0,
        activeMinutes: wearable.data?.activeMinutes || 0,
        sleepDuration: wearable.data?.sleepDuration || 0,
        caloriesBurned: wearable.data?.caloriesBurned || 0,
        stressScore: wearable.data?.stressScore,
        restingHeartRate: wearable.data?.restingHeartRate
      };
    } catch (error) {
      console.error('Error fetching lifestyle data:', error);
      return null;
    }
  }

  /**
   * Combine vitals from multiple sources
   */
  combineVitals(latestWearable, healthRecords) {
    const vitals = {};

    // Start with wearable data
    if (latestWearable) {
      vitals.heartRate = latestWearable.heartRate;
      vitals.oxygenSaturation = latestWearable.oxygenLevel;
      vitals.temperature = latestWearable.skinTemperature || 37;
      vitals.stressLevel = this.normalizeStress(latestWearable.stressScore);
      vitals.sleepQuality = this.calculateSleepQuality(latestWearable.sleepDuration);
    }

    // Add/override with health records if available
    if (healthRecords) {
      vitals.systolic = healthRecords.bloodPressure?.systolic;
      vitals.diastolic = healthRecords.bloodPressure?.diastolic;
      vitals.bmi = healthRecords.bmi;
      vitals.age = healthRecords.age;
    }

    return vitals;
  }

  /**
   * Combine clinical data from multiple sources
   */
  combineClinical(healthRecords, reports) {
    const clinical = {};

    if (healthRecords) {
      clinical.age = healthRecords.age;
      clinical.cholesterol = healthRecords.cholesterol;
      clinical.bloodSugar = healthRecords.bloodSugar;
      clinical.hdl = healthRecords.hdl;
      clinical.ldl = healthRecords.ldl;
      clinical.triglycerides = healthRecords.triglycerides;
      clinical.hba1c = healthRecords.hba1c;
      clinical.smoking = healthRecords.smoker;
      clinical.familyHistory = healthRecords.familyHistory;
      clinical.activityLevel = healthRecords.activityLevel;
      clinical.uciHeartFeatures = healthRecords.uciHeartFeatures;
      clinical.heartDiseaseSurvey = healthRecords.heartDiseaseSurvey;
    }

    if (reports && reports.length > 0) {
      clinical.latestReports = reports.slice(0, 3);
      clinical.latestRiskScore = reports[0]?.riskScore;
    }

    return clinical;
  }

  /**
   * Assess quality of available data
   */
  assessDataQuality(data) {
    let score = 0;
    let maxScore = 0;

    const checks = {
      wearablePresent: data.latestWearable ? 10 : 0,
      healthRecordsPresent: data.healthRecords ? 20 : 0,
      environmentalPresent: Object.keys(data.environmental).length > 0 ? 10 : 0,
      completeVitals: this.hasCompleteVitals(data) ? 30 : 0,
      recentData: this.hasRecentData(data) ? 30 : 0
    };

    score = Object.values(checks).reduce((a, b) => a + b, 0);
    maxScore = 100;

    return {
      overallScore: (score / maxScore) * 100,
      components: checks,
      dataAvailable: {
        wearable: !!data.latestWearable,
        healthRecords: !!data.healthRecords,
        environmental: !!data.environmental
      }
    };
  }

  // Helper methods
  hasCompleteVitals(data) {
    return data.latestWearable && 
           data.latestWearable.heartRate && 
           data.healthRecords;
  }

  hasRecentData(data) {
    if (!data.latestWearable) return false;
    const diff = Date.now() - new Date(data.latestWearable.timestamp);
    return diff < 24 * 60 * 60 * 1000; // Data within 24 hours
  }

  normalizeStress(stressScore) {
    // Normalize 0-100 to 0-10 scale
    return Math.min(10, Math.round((stressScore || 50) / 10));
  }

  calculateSleepQuality(sleepDuration) {
    // Hours to 0-10 quality score
    if (!sleepDuration) return 5;
    if (sleepDuration < 5) return 3;
    if (sleepDuration < 7) return 6;
    if (sleepDuration > 9) return 7;
    return 8;
  }

  parseWeatherCode(code) {
    const weatherCodes = {
      0: 'Clear',
      1: 'Mainly clear',
      2: 'Partly cloudy',
      3: 'Overcast',
      45: 'Foggy',
      48: 'Foggy (rime)',
      51: 'Light drizzle',
      61: 'Slight rain',
      71: 'Slight snow',
      80: 'Slight showers',
      95: 'Thunderstorm'
    };
    return weatherCodes[code] || 'Unknown';
  }

  calculateAQI(current) {
    // Simplified AQI calculation
    const pm25 = current.pm2_5 || 25;
    // EPA AQI formula
    if (pm25 <= 12) return pm25 / 12 * 50;
    if (pm25 <= 35.4) return (pm25 - 12) / 23.4 * 50 + 50;
    return 100 + ((pm25 - 35.4) / 65) * 50;
  }

  getAQIStatus(aqi) {
    if (aqi <= 50) return 'Good';
    if (aqi <= 100) return 'Moderate';
    if (aqi <= 150) return 'Unhealthy for Sensitive Groups';
    if (aqi <= 200) return 'Unhealthy';
    if (aqi <= 300) return 'Very Unhealthy';
    return 'Hazardous';
  }
}

module.exports = new DataAggregationService();
