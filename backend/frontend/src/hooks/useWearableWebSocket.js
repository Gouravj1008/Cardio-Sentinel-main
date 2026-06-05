import { useEffect, useState, useCallback } from 'react';
import io from 'socket.io-client';

const SOCKET_SERVER_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

/**
 * Custom React Hook for real-time wearable WebSocket integration
 * Handles socket connection, patient subscription, and real-time data listening
 * 
 * @param {string} patientId - The patient ID to subscribe to
 * @param {boolean} enabled - Whether to enable the hook
 * @returns {Object} { data, telemetry, isConnected, error }
 */
export const useWearableWebSocket = (patientId, enabled = true) => {
  const [data, setData] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const [socket, setSocket] = useState(null);

  // Initialize socket connection
  useEffect(() => {
    if (!enabled || !patientId) {
      console.log('[useWearableWebSocket] Skipped - enabled:', enabled, 'patientId:', patientId);
      return;
    }

    console.log('[useWearableWebSocket] Initializing socket connection...');

    // Create socket instance
    const socketInstance = io(SOCKET_SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5,
      auth: {
        token: localStorage.getItem('authToken') || sessionStorage.getItem('authToken')
      }
    });

    // Connection event handlers
    socketInstance.on('connect', () => {
      console.log('[Socket] Connected - ID:', socketInstance.id);
      setIsConnected(true);
      setError(null);

      // Subscribe to patient-specific updates
      socketInstance.emit('subscribe:patient', patientId);
      console.log(`[Socket] Subscribed to patient: ${patientId}`);
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected - Reason:', reason);
      setIsConnected(false);
    });

    socketInstance.on('connect_error', (error) => {
      console.error('[Socket] Connection error:', error);
      setError(error.message || 'Connection error');
    });

    socketInstance.on('subscription:confirmed', (payload) => {
      console.log('[Socket] Subscription confirmed:', payload);
    });

    // Listen for real-time wearable data updates
    socketInstance.on('wearable_update', (wearableData) => {
      console.log('[Socket] Wearable update received:', wearableData);
      setData(wearableData);
    });

    // Listen for telemetry updates (risk metrics, anomaly rates)
    socketInstance.on('telemetry_update', (telemetryData) => {
      console.log('[Socket] Telemetry update received:', telemetryData);
      setTelemetry(telemetryData);
    });

    // Store socket instance
    setSocket(socketInstance);

    // Cleanup on unmount
    return () => {
      console.log('[useWearableWebSocket] Cleaning up socket connection');
      if (socketInstance && socketInstance.connected) {
        socketInstance.emit('unsubscribe:patient', patientId);
        socketInstance.disconnect();
      }
    };
  }, [patientId, enabled]);

  // Helper function to manually subscribe to different patient
  const subscribeToPatient = useCallback((newPatientId) => {
    if (socket && socket.connected) {
      socket.emit('subscribe:patient', newPatientId);
      console.log(`[Socket] Manually subscribed to patient: ${newPatientId}`);
    }
  }, [socket]);

  // Helper function to subscribe to device updates
  const subscribeToDevice = useCallback((deviceId) => {
    if (socket && socket.connected) {
      socket.emit('subscribe:device', deviceId);
      console.log(`[Socket] Subscribed to device: ${deviceId}`);
    }
  }, [socket]);

  return {
    data,
    telemetry,
    isConnected,
    error,
    subscribeToPatient,
    subscribeToDevice
  };
};

export default useWearableWebSocket;
