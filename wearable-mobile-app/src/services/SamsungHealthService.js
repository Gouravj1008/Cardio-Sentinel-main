import { Health, Permissions } from 'react-native-health';
import AsyncStorage from '@react-native-async-storage/async-storage';

class SamsungHealthService {
  constructor() {
    this.isInitialized = false;
  }

  async initialize() {
    try {
      // Initialize Samsung Health / Health Connect
      const authorized = await this.requestPermissions();
      if (authorized) {
        this.isInitialized = true;
        return true;
      }
      return false;
    } catch (error) {
      console.error('Samsung Health initialization error:', error);
      return false;
    }
  }

  async requestPermissions() {
    try {
      const permissions = [
        Permissions.HEART_RATE,
        Permissions.STEPS,
        Permissions.BLOOD_PRESSURE,
        Permissions.BODY_TEMPERATURE,
        Permissions.HEIGHT,
        Permissions.WEIGHT,
        Permissions.ACTIVE_ENERGY_BURNED,
      ];

      const results = await Health.requestAuthorization(permissions);
      return results;
    } catch (error) {
      console.error('Permission request error:', error);
      return false;
    }
  }

  async getHeartRate() {
    try {
      const options = {
        startDate: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
        endDate: new Date(),
        ascending: false,
        limit: 100,
      };

      const data = await Health.getHeartRateSamples(options);
      return data;
    } catch (error) {
      console.error('Error fetching heart rate:', error);
      return [];
    }
  }

  async getSteps() {
    try {
      const options = {
        startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        endDate: new Date(),
        ascending: false,
        limit: 100,
      };

      const data = await Health.getStepCount(options);
      return data;
    } catch (error) {
      console.error('Error fetching steps:', error);
      return [];
    }
  }

  async getBloodPressure() {
    try {
      const options = {
        startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        endDate: new Date(),
        ascending: false,
        limit: 50,
      };

      const data = await Health.getBloodPressureSamples(options);
      return data;
    } catch (error) {
      console.error('Error fetching blood pressure:', error);
      return [];
    }
  }

  async getBodyTemperature() {
    try {
      const options = {
        startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        endDate: new Date(),
        ascending: false,
        limit: 100,
      };

      const data = await Health.getTemperatureSamples(options);
      return data;
    } catch (error) {
      console.error('Error fetching body temperature:', error);
      return [];
    }
  }

  async getAllWearableData() {
    try {
      const [heartRate, steps, bloodPressure, temperature] = await Promise.all([
        this.getHeartRate(),
        this.getSteps(),
        this.getBloodPressure(),
        this.getBodyTemperature(),
      ]);

      // Get latest readings
      const latestHeartRate = heartRate[0]?.value || 0;
      const latestSteps = steps[0]?.value || 0;
      const latestBP = bloodPressure[0] || { systolic: 0, diastolic: 0 };
      const latestTemp = temperature[0]?.value || 0;

      return {
        heartRate: latestHeartRate,
        steps: latestSteps,
        bloodPressure: {
          systolic: latestBP.systolic || 0,
          diastolic: latestBP.diastolic || 0,
        },
        skinTemp: latestTemp,
        timestamp: new Date(),
        // These will be calculated or come from other sources
        spo2: 0,
        stress: 0,
        aqi: 0,
      };
    } catch (error) {
      console.error('Error fetching all wearable data:', error);
      return null;
    }
  }

  async getHistoricalData(days = 7) {
    try {
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      const endDate = new Date();

      const options = { startDate, endDate, ascending: false, limit: 1000 };

      const [heartRate, steps, bloodPressure, temperature] = await Promise.all([
        Health.getHeartRateSamples(options),
        Health.getStepCount(options),
        Health.getBloodPressureSamples(options),
        Health.getTemperatureSamples(options),
      ]);

      return {
        heartRate,
        steps,
        bloodPressure,
        temperature,
      };
    } catch (error) {
      console.error('Error fetching historical data:', error);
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
      AsyncStorage.setItem(`wearable_cache_${key}`, JSON.stringify(cache));
    } catch (error) {
      console.error('Cache error:', error);
    }
  }

  async getCachedData(key) {
    try {
      const cached = await AsyncStorage.getItem(`wearable_cache_${key}`);
      if (!cached) return null;

      const { data, timestamp, ttl } = JSON.parse(cached);
      if (Date.now() - timestamp > ttl) {
        AsyncStorage.removeItem(`wearable_cache_${key}`);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Cache retrieval error:', error);
      return null;
    }
  }
}

export default new SamsungHealthService();
