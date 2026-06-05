import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const API_URL_KEY = 'apiUrl';
const TOKEN_KEY = 'userToken';
const USER_KEY = 'userInfo';
const PATIENT_ID_KEY = 'patientId';
const DEFAULT_API_URL = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:5000';

class WearableAPIService {
  constructor() {
    this.api = axios.create({
      baseURL: DEFAULT_API_URL,
      timeout: 15000,
    });

    this.api.interceptors.request.use(async (config) => {
      const token = await AsyncStorage.getItem(TOKEN_KEY);
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });
  }

  async initialize() {
    const storedUrl = await AsyncStorage.getItem(API_URL_KEY);
    if (storedUrl) {
      this.setApiUrl(storedUrl);
    }
  }

  async saveApiUrl(url) {
    const normalized = String(url || '').trim().replace(/\/+$/, '');
    if (!normalized) {
      throw new Error('Backend URL is required');
    }
    this.setApiUrl(normalized);
    await AsyncStorage.setItem(API_URL_KEY, normalized);
    return normalized;
  }

  setApiUrl(url) {
    this.api.defaults.baseURL = url;
  }

  getApiUrl() {
    return this.api.defaults.baseURL;
  }

  async checkBackendConnection() {
    try {
      const response = await this.api.get('/health');
      return response.status === 200;
    } catch {
      return false;
    }
  }

  async login(email, password) {
    const response = await this.api.post('/api/auth/login', { email, password });
    const { token, user } = response.data || {};

    if (!token || !user?.id) {
      throw new Error('Login response did not include a token and user id');
    }

    await AsyncStorage.multiSet([
      [TOKEN_KEY, token],
      [USER_KEY, JSON.stringify(user)],
      [PATIENT_ID_KEY, user.id],
    ]);

    return { token, user };
  }

  async logout() {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY, PATIENT_ID_KEY]);
  }

  async getStoredSession() {
    const values = await AsyncStorage.multiGet([TOKEN_KEY, USER_KEY, PATIENT_ID_KEY, API_URL_KEY]);
    const map = Object.fromEntries(values);
    const user = map[USER_KEY] ? JSON.parse(map[USER_KEY]) : null;
    return {
      token: map[TOKEN_KEY] || null,
      user,
      patientId: map[PATIENT_ID_KEY] || user?.id || null,
      apiUrl: map[API_URL_KEY] || this.getApiUrl(),
    };
  }

  async getPatientId() {
    const session = await this.getStoredSession();
    if (!session.patientId) {
      throw new Error('Login first so the app knows which patient to read');
    }
    return session.patientId;
  }

  async syncWearableData(reading) {
    const patientId = await this.getPatientId();
    const response = await this.api.post('/api/wearable/sync', {
      patientId,
      timestamp: reading.timestamp || new Date().toISOString(),
      source: reading.source || 'android-phone',
      metrics: {
        heartRate: Number(reading.heartRate) || null,
        spo2: Number(reading.spo2) || null,
        steps: Number(reading.steps) || 0,
        stress: Number(reading.stress) || null,
        aqi: Number(reading.aqi) || null,
        skinTemp: Number(reading.skinTemp) || null,
        bp: {
          systolic: Number(reading.bloodPressure?.systolic) || null,
          diastolic: Number(reading.bloodPressure?.diastolic) || null,
        },
      },
    });
    return response.data;
  }

  async getLatestWearableData() {
    const patientId = await this.getPatientId();
    const response = await this.api.get(`/api/wearable/latest/${patientId}`);
    return response.data;
  }

  async getWearableHistory(limit = 100, days = 7) {
    const patientId = await this.getPatientId();
    const response = await this.api.get(`/api/wearable/history/${patientId}`, {
      params: { limit, days },
    });
    return response.data;
  }

  async getWearableTrend() {
    const patientId = await this.getPatientId();
    const response = await this.api.get(`/api/wearable/trend/${patientId}`);
    return response.data;
  }
}

export default new WearableAPIService();
