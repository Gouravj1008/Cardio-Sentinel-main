import { GoogleFit, Permissions as GoogleFitPermissions } from 'react-native-google-fit';
import AsyncStorage from '@react-native-async-storage/async-storage';

class GoogleFitService {
  constructor() {
    this.isInitialized = false;
  }

  async initialize() {
    try {
      const authorized = await GoogleFit.requestAuthorization();
      if (authorized) {
        this.isInitialized = true;
        return true;
      }
      return false;
    } catch (error) {
      console.error('Google Fit initialization error:', error);
      return false;
    }
  }

  async getHeartRateData() {
    try {
      const now = new Date();
      const startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const options = {
        startDate: startDate.getTime(),
        endDate: now.getTime(),
        bucketUnit: GoogleFit.BucketUnit.MINUTE,
        bucketInterval: 1,
      };

      const data = await GoogleFit.getHeartRateSamples(options);
      return data;
    } catch (error) {
      console.error('Error fetching heart rate from Google Fit:', error);
      return [];
    }
  }

  async getStepsData() {
    try {
      const now = new Date();
      const startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const options = {
        startDate: startDate.getTime(),
        endDate: now.getTime(),
        bucketUnit: GoogleFit.BucketUnit.DAY,
        bucketInterval: 1,
      };

      const data = await GoogleFit.getDailyStepCountSamples(options);
      return data;
    } catch (error) {
      console.error('Error fetching steps from Google Fit:', error);
      return [];
    }
  }

  async getSpO2Data() {
    try {
      const now = new Date();
      const startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const options = {
        startDate: startDate.getTime(),
        endDate: now.getTime(),
      };

      // Google Fit doesn't have direct SpO2, but we can try to get it
      const data = await GoogleFit.getBloodOxygenSamples(options);
      return data;
    } catch (error) {
      console.error('Error fetching SpO2 from Google Fit:', error);
      return [];
    }
  }

  async getBodyTemperature() {
    try {
      const now = new Date();
      const startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const options = {
        startDate: startDate.getTime(),
        endDate: now.getTime(),
      };

      const data = await GoogleFit.getBodyTemperature(options);
      return data;
    } catch (error) {
      console.error('Error fetching body temperature from Google Fit:', error);
      return [];
    }
  }

  async getBloodPressure() {
    try {
      const now = new Date();
      const startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const options = {
        startDate: startDate.getTime(),
        endDate: now.getTime(),
      };

      const data = await GoogleFit.getBloodPressure(options);
      return data;
    } catch (error) {
      console.error('Error fetching blood pressure from Google Fit:', error);
      return [];
    }
  }

  async getAllWearableData() {
    try {
      const [heartRate, steps, spo2, temperature, bloodPressure] = await Promise.all([
        this.getHeartRateData(),
        this.getStepsData(),
        this.getSpO2Data(),
        this.getBodyTemperature(),
        this.getBloodPressure(),
      ]);

      const latestHeartRate = heartRate[0]?.value || 0;
      const latestSteps = steps[0]?.value || 0;
      const latestSpo2 = spo2[0]?.value || 0;
      const latestTemp = temperature[0]?.value || 0;
      const latestBP = bloodPressure[0] || { systolic: 0, diastolic: 0 };

      return {
        heartRate: latestHeartRate,
        steps: latestSteps,
        spo2: latestSpo2,
        skinTemp: latestTemp,
        bloodPressure: {
          systolic: latestBP.systolic || 0,
          diastolic: latestBP.diastolic || 0,
        },
        timestamp: new Date(),
        // These need to be from other sources
        stress: 0,
        aqi: 0,
      };
    } catch (error) {
      console.error('Error fetching all Google Fit data:', error);
      return null;
    }
  }

  cacheData(key, data, ttl = 5 * 60 * 1000) {
    try {
      const cache = {
        data,
        timestamp: Date.now(),
        ttl,
      };
      AsyncStorage.setItem(`googlefit_cache_${key}`, JSON.stringify(cache));
    } catch (error) {
      console.error('Cache error:', error);
    }
  }

  async getCachedData(key) {
    try {
      const cached = await AsyncStorage.getItem(`googlefit_cache_${key}`);
      if (!cached) return null;

      const { data, timestamp, ttl } = JSON.parse(cached);
      if (Date.now() - timestamp > ttl) {
        AsyncStorage.removeItem(`googlefit_cache_${key}`);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Cache retrieval error:', error);
      return null;
    }
  }
}

export default new GoogleFitService();
