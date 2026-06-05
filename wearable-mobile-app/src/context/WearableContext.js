import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import WearableAPIService from '../services/WearableAPIService';

export const WearableContext = createContext();

const normalizeReading = (record) => {
  if (!record) return null;
  const data = record.data || record.metrics || record;
  const bp = data.bloodPressure || data.bp || record.bloodPressure || {};

  return {
    id: record._id || record.id || record.wearableId,
    timestamp: record.timestamp || record.createdAt || new Date().toISOString(),
    source: record.source || record.deviceId || 'backend',
    deviceType: record.deviceType || 'smartwatch',
    heartRate: data.heartRate ?? record.heartRate ?? null,
    spo2: data.oxygenLevel ?? data.spo2 ?? record.oxygenSaturation ?? record.spo2 ?? null,
    steps: data.steps ?? record.steps ?? 0,
    stress: data.stressScore ?? data.stress ?? record.stressScore ?? record.stress ?? null,
    skinTemp: data.skinTemp ?? record.skinTemp ?? null,
    aqi: data.aqi ?? record.aqi ?? null,
    bloodPressure: {
      systolic: bp.systolic ?? null,
      diastolic: bp.diastolic ?? null,
    },
    freshness: record.freshness,
  };
};

const calculateRisk = (reading) => {
  if (!reading) {
    return {
      score: 0,
      level: 'Waiting',
      color: '#64748b',
      factors: ['No live data yet'],
      confidence: 0,
    };
  }

  let score = 0;
  let available = 0;
  const factors = [];

  if (reading.heartRate) {
    available += 1;
    if (reading.heartRate >= 130 || reading.heartRate <= 45) {
      score += 34;
      factors.push('critical heart rate');
    } else if (reading.heartRate > 105 || reading.heartRate < 55) {
      score += 18;
      factors.push('heart rate outside normal range');
    } else {
      score += 4;
    }
  }

  if (reading.spo2) {
    available += 1;
    if (reading.spo2 < 90) {
      score += 34;
      factors.push('very low oxygen saturation');
    } else if (reading.spo2 < 95) {
      score += 22;
      factors.push('low oxygen saturation');
    } else {
      score += 2;
    }
  }

  const sys = reading.bloodPressure?.systolic;
  const dia = reading.bloodPressure?.diastolic;
  if (sys || dia) {
    available += 1;
    if (sys >= 180 || dia >= 120) {
      score += 36;
      factors.push('hypertensive crisis range');
    } else if (sys >= 140 || dia >= 90) {
      score += 24;
      factors.push('high blood pressure');
    } else if (sys < 90 || dia < 60) {
      score += 18;
      factors.push('low blood pressure');
    } else {
      score += 3;
    }
  }

  if (reading.stress) {
    available += 1;
    if (reading.stress >= 85) {
      score += 20;
      factors.push('very high stress');
    } else if (reading.stress >= 65) {
      score += 12;
      factors.push('elevated stress');
    } else {
      score += 3;
    }
  }

  if (reading.skinTemp) {
    available += 1;
    if (reading.skinTemp >= 38 || reading.skinTemp < 35) {
      score += 12;
      factors.push('abnormal temperature');
    } else {
      score += 2;
    }
  }

  const freshnessAge = reading.freshness?.ageMinutes;
  if (freshnessAge != null && freshnessAge > 15) {
    score = Math.max(0, score - 10);
    factors.push('data is stale');
  }

  const normalizedScore = Math.max(0, Math.min(100, Math.round(score)));
  const level = normalizedScore >= 70 ? 'High' : normalizedScore >= 40 ? 'Moderate' : 'Low';
  const color = normalizedScore >= 70 ? '#ef4444' : normalizedScore >= 40 ? '#f59e0b' : '#10b981';
  const confidence = Math.min(98, 45 + available * 11);

  return {
    score: normalizedScore,
    level,
    color,
    factors: factors.length ? factors : ['vitals are within monitored ranges'],
    confidence,
  };
};

export const WearableProvider = ({ children }) => {
  const socketRef = useRef(null);
  const [apiUrl, setApiUrl] = useState(WearableAPIService.getApiUrl());
  const [session, setSession] = useState({ token: null, user: null, patientId: null });
  const [wearableData, setWearableData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState(null);

  const risk = useMemo(() => calculateRisk(wearableData), [wearableData]);
  const isAuthenticated = Boolean(session.token && session.patientId);

  const applyReading = useCallback((record) => {
    const normalized = normalizeReading(record);
    if (!normalized) return;

    setWearableData(normalized);
    setHistory((current) => {
      const next = [normalized, ...current.filter((item) => item.id !== normalized.id)];
      return next.slice(0, 100);
    });
  }, []);

  const checkConnection = useCallback(async () => {
    const connected = await WearableAPIService.checkBackendConnection();
    setIsConnected(connected);
    return connected;
  }, []);

  const refreshLatest = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setError(null);
      const latest = await WearableAPIService.getLatestWearableData();
      applyReading(latest.data);
    } catch (err) {
      const status = err?.response?.status;
      if (status !== 404) {
        setError(err?.response?.data?.message || err.message || 'Failed to load latest wearable data');
      }
    }
  }, [applyReading, isAuthenticated]);

  const refreshHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const response = await WearableAPIService.getWearableHistory(100, 7);
      const rows = (response.data || []).map(normalizeReading).filter(Boolean);
      setHistory(rows);
      if (rows.length && !wearableData) {
        setWearableData(rows[0]);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to load history');
    }
  }, [isAuthenticated, wearableData]);

  const login = useCallback(async ({ url, email, password }) => {
    setLoading(true);
    setError(null);
    try {
      const savedUrl = await WearableAPIService.saveApiUrl(url);
      setApiUrl(savedUrl);
      const result = await WearableAPIService.login(email, password);
      const nextSession = {
        token: result.token,
        user: result.user,
        patientId: result.user.id,
      };
      setSession(nextSession);
      await checkConnection();
      return nextSession;
    } catch (err) {
      const message = err?.response?.data?.message || err.message || 'Login failed';
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, [checkConnection]);

  const logout = useCallback(async () => {
    await WearableAPIService.logout();
    socketRef.current?.disconnect();
    socketRef.current = null;
    setSession({ token: null, user: null, patientId: null });
    setWearableData(null);
    setHistory([]);
    setSocketConnected(false);
  }, []);

  const syncToBackend = useCallback(async (reading) => {
    if (!isAuthenticated) {
      setError('Login before syncing data');
      return false;
    }

    try {
      setSyncing(true);
      setError(null);
      await WearableAPIService.syncWearableData(reading);
      setLastSync(new Date().toISOString());
      await refreshLatest();
      await refreshHistory();
      return true;
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Sync failed');
      return false;
    } finally {
      setSyncing(false);
    }
  }, [isAuthenticated, refreshHistory, refreshLatest]);

  useEffect(() => {
    let mounted = true;

    const restore = async () => {
      await WearableAPIService.initialize();
      const stored = await WearableAPIService.getStoredSession();
      if (!mounted) return;
      setApiUrl(stored.apiUrl);
      setSession({
        token: stored.token,
        user: stored.user,
        patientId: stored.patientId,
      });
      await checkConnection();
      setLoading(false);
    };

    restore();
    return () => {
      mounted = false;
    };
  }, [checkConnection]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    refreshLatest();
    refreshHistory();
    const interval = setInterval(() => {
      checkConnection();
      refreshLatest();
    }, 10000);

    return () => clearInterval(interval);
  }, [checkConnection, isAuthenticated, refreshHistory, refreshLatest]);

  useEffect(() => {
    if (!isAuthenticated || !apiUrl) return undefined;

    socketRef.current?.disconnect();
    const socket = io(apiUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;
    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('subscribe:patient', session.patientId);
    });
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('wearable_update', (payload) => {
      if (!payload?.patientId || String(payload.patientId) === String(session.patientId)) {
        applyReading(payload);
      }
    });
    socket.on('telemetry_update', (payload) => {
      if (!payload?.patientId || String(payload.patientId) === String(session.patientId)) {
        applyReading(payload);
      }
    });

    return () => {
      socket.disconnect();
      setSocketConnected(false);
    };
  }, [apiUrl, applyReading, isAuthenticated, session.patientId]);

  const value = {
    apiUrl,
    session,
    isAuthenticated,
    wearableData,
    history,
    risk,
    loading,
    error,
    isConnected,
    socketConnected,
    syncing,
    lastSync,
    login,
    logout,
    checkConnection,
    refreshLatest,
    refreshHistory,
    syncToBackend,
  };

  return (
    <WearableContext.Provider value={value}>{children}</WearableContext.Provider>
  );
};
