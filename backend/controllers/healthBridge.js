/**
 * CardioSentinel Health Bridge Interface
 * 
 * File: public/js/healthBridge.js
 * 
 * This module provides a JavaScript interface to communicate with native Android
 * Health Connect API and Samsung Health services.
 * 
 * Usage:
 * ```javascript
 * const bridge = new HealthBridge({
 *   patientId: "507f1f77bcf86cd799439011",
 *   backendUrl: "http://localhost:5000",
 *   onVitalsReceived: (vitals) => console.log(vitals)
 * });
 * 
 * await bridge.startSamsungHealthPolling();
 * ```
 */

class HealthBridge {
  constructor(options = {}) {
    this.patientId = options.patientId || null;
    this.backendUrl = options.backendUrl || 'http://localhost:5000';
    this.authToken = options.authToken || null;
    this.pollInterval = options.pollInterval || 5000;
    this.onVitalsReceived = options.onVitalsReceived || (() => {});
    
    this.isPolling = false;
    this.lastHeartRate = null;
    this.lastSpO2 = null;
    this.lastUpdate = null;
    
    this.log('[HEALTH_BRIDGE] Initialized');
  }

  // =========================================================================
  // LOGGING
  // =========================================================================

  log(message, data = null) {
    const timestamp = new Date().toLocaleTimeString();
    console.log(`${timestamp} ${message}`, data || '');
  }

  // =========================================================================
  // NATIVE BRIDGE INTERFACE (Android WebView)
  // =========================================================================

  /**
   * Call native Android code from WebView
   * This assumes the app is wrapped in Android WebView with JavaScript interface
   */
  async callNativeMethod(method, params = {}) {
    if (!window.HealthConnectBridge) {
      this.log('[BRIDGE] ⚠ Native bridge not available (not in native WebView)');
      return null;
    }

    try {
      this.log(`[BRIDGE] Calling native method: ${method}`);
      
      // Android WebView JavaScriptInterface
      // The native code must expose these methods via:
      // webView.addJavascriptInterface(HealthConnectBridge(), "HealthConnectBridge")
      
      const result = await window.HealthConnectBridge[method](JSON.stringify(params));
      const data = JSON.parse(result);
      
      this.log(`[BRIDGE] ✓ Native result: ${method}`, data);
      return data;
    } catch (err) {
      this.log(`[BRIDGE] ✗ Native method failed: ${method}`, err.message);
      return null;
    }
  }

  // =========================================================================
  // SAMSUNG HEALTH INTEGRATION
  // =========================================================================

  /**
   * Check if Samsung Health is available on device
   */
  async isSamsungHealthAvailable() {
    if (!window.HealthConnectBridge) {
      this.log('[SAMSUNG_HEALTH] Not in native environment');
      return false;
    }

    try {
      const result = await this.callNativeMethod('isSamsungHealthAvailable', {});
      return result?.available === true;
    } catch (e) {
      this.log('[SAMSUNG_HEALTH] Availability check failed');
      return false;
    }
  }

  /**
   * Request Samsung Health permissions
   */
  async requestHealthPermissions() {
    if (!window.HealthConnectBridge) {
      this.log('[SAMSUNG_HEALTH] Cannot request permissions outside native environment');
      return false;
    }

    try {
      const result = await this.callNativeMethod('requestHealthPermissions', {
        permissions: ['heartRate', 'oxygenSaturation', 'steps', 'calories']
      });
      
      this.log('[SAMSUNG_HEALTH] Permission result', result);
      return result?.granted === true;
    } catch (e) {
      this.log('[SAMSUNG_HEALTH] Permission request failed');
      return false;
    }
  }

  /**
   * Start polling Samsung Watch 4 data
   */
  async startSamsungHealthPolling() {
    if (!this.patientId) {
      this.log('[POLLING] ✗ No patient ID configured');
      return false;
    }

    if (this.isPolling) {
      this.log('[POLLING] Already polling');
      return true;
    }

    this.isPolling = true;
    this.log('[POLLING] ✓ Started Samsung Watch polling');

    // Poll loop
    const poll = async () => {
      if (!this.isPolling) return;

      try {
        // Read latest vitals from native bridge
        const vitals = await this.callNativeMethod('getLatestVitals', {
          timeWindow: 300000 // Last 5 minutes
        });

        if (vitals && (vitals.heartRate || vitals.spO2)) {
          this.lastUpdate = new Date();
          
          // Update last values
          if (vitals.heartRate) this.lastHeartRate = vitals.heartRate;
          if (vitals.spO2) this.lastSpO2 = vitals.spO2;

          // Send to backend
          await this.sendToBackend(vitals);

          // Notify caller
          this.onVitalsReceived(vitals);
        }
      } catch (err) {
        this.log('[POLLING] Error during poll', err.message);
      }

      // Schedule next poll
      if (this.isPolling) {
        setTimeout(poll, this.pollInterval);
      }
    };

    // Start polling
    poll();
    return true;
  }

  /**
   * Stop polling
   */
  stopSamsungHealthPolling() {
    this.isPolling = false;
    this.log('[POLLING] ✓ Stopped');
  }

  // =========================================================================
  // BACKEND COMMUNICATION
  // =========================================================================

  /**
   * Send vitals to backend
   */
  async sendToBackend(vitals) {
    try {
      const url = `${this.backendUrl}/api/wearable/companion-ingest`;
      const payload = {
        patientId: this.patientId,
        heartRate: vitals.heartRate || null,
        spo2: vitals.spO2 || null,
        steps: vitals.steps || null,
        caloriesBurned: vitals.calories || null,
        deviceId: 'samsung-watch-4',
        source: 'samsung-health',
        timestamp: new Date().toISOString(),
      };

      const headers = {
        'Content-Type': 'application/json'
      };

      if (this.authToken) {
        headers.Authorization = `Bearer ${this.authToken}`;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Backend returned ${response.status}: ${error}`);
      }

      this.log('[BACKEND] ✓ Vitals sent', {
        hr: vitals.heartRate,
        spO2: vitals.spO2,
        steps: vitals.steps,
      });

      return response.json();
    } catch (err) {
      this.log('[BACKEND] ✗ Failed to send vitals', err.message);
      throw err;
    }
  }

  // =========================================================================
  // STATUS & DIAGNOSTICS
  // =========================================================================

  /**
   * Get bridge status
   */
  getStatus() {
    return {
      isNative: !!window.HealthConnectBridge,
      isPolling: this.isPolling,
      lastHeartRate: this.lastHeartRate,
      lastSpO2: this.lastSpO2,
      lastUpdate: this.lastUpdate,
      patientId: this.patientId.substring(0, 6) + '...',
    };
  }

  /**
   * Log status to console
   */
  logStatus() {
    const status = this.getStatus();
    console.table(status);
  }
}

// ============================================================================
// EXPORT
// ============================================================================

if (typeof module !== 'undefined' && module.exports) {
  module.exports = HealthBridge;
}

// Auto-initialize if in native environment
if (window.HealthConnectBridge) {
  console.log('[HEALTH_BRIDGE] Detected native environment, auto-initializing...');
  window.healthBridge = new HealthBridge({
    patientId: localStorage.getItem('lastPatientId') || null,
    backendUrl: localStorage.getItem('apiBaseUrl') || 'http://localhost:5000',
    onVitalsReceived: (vitals) => {
      console.log('[AUTO_BRIDGE] Received vitals:', vitals);
      // Dispatch custom event for app to listen to
      window.dispatchEvent(new CustomEvent('healthBridgeVitals', { detail: vitals }));
    }
  });
}
