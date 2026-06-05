#!/usr/bin/env node

/**
 * Samsung Watch 4 → Backend → Dashboards: Complete Test
 * 
 * This script tests the entire real-time data flow:
 * 1. Simulates Watch 4 data ingestion
 * 2. Sends to backend companion-ingest endpoint
 * 3. Verifies Socket.IO broadcast
 * 4. Confirms dashboard receives updates
 * 
 * Usage:
 *   node testSamsungWatchFlow.js
 * 
 * Or with custom config:
 *   node testSamsungWatchFlow.js --patientId 507f1f77bcf86cd799439011 --backendUrl http://localhost:5100
 */

const axios = require('axios');
const { io: ioClient } = require('socket.io-client');

// ============================================================================
// CONFIGURATION
// ============================================================================

const config = {
  patientId: process.argv.includes('--patientId')
    ? process.argv[process.argv.indexOf('--patientId') + 1]
    : '507f1f77bcf86cd799439011',
  
  backendUrl: process.argv.includes('--backendUrl')
    ? process.argv[process.argv.indexOf('--backendUrl') + 1]
    : 'http://localhost:5100',
  
  testDataPoints: 10,
  intervalMs: 2000,
};

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('  Samsung Watch 4 → Backend → Dashboards: Complete Test');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
console.log('');
console.log('[CONFIG] Patient ID:', config.patientId);
console.log('[CONFIG] Backend URL:', config.backendUrl);
console.log('[CONFIG] Test points: ', config.testDataPoints);
console.log('[CONFIG] Interval:    ', config.intervalMs, 'ms');
console.log('');

// ============================================================================
// REALISTIC WATCH DATA SIMULATION
// ============================================================================

class WatchDataSimulator {
  constructor() {
    this.heartRate = 72;
    this.spO2 = 98;
    this.steps = 5000;
    this.calories = 200;
  }

  /**
   * Generate realistic vital signs (realistic patterns, not random)
   */
  generateVitals() {
    // Heart rate: naturally varies 5-10 bpm per reading
    this.heartRate += (Math.random() - 0.5) * 10;
    this.heartRate = Math.max(60, Math.min(100, Math.round(this.heartRate)));

    // SpO2: stays relatively stable (95-100)
    this.spO2 += (Math.random() - 0.5) * 2;
    this.spO2 = Math.max(95, Math.min(100, Math.round(this.spO2)));

    // Steps: gradually increase throughout day
    this.steps += Math.floor(Math.random() * 50);

    // Calories: constant burn rate
    this.calories += 10;

    return {
      heartRate: this.heartRate,
      spo2: this.spO2,
      steps: this.steps,
      caloriesBurned: this.calories,
      timestamp: new Date().toISOString(),
    };
  }
}

// ============================================================================
// BACKEND COMMUNICATION
// ============================================================================

class BackendTester {
  constructor() {
    this.sentCount = 0;
    this.successCount = 0;
    this.failCount = 0;
    this.socket = null;
    this.socketEvents = {
      wearable_update: 0,
      telemetry_update: 0,
      global_wearable_update: 0,
    };
  }

  /**
   * Test: Send watch data to backend
   */
  async sendWatchData(vitals) {
    try {
      const url = `${config.backendUrl}/api/wearable/companion-ingest`;
      const payload = {
        patientId: config.patientId,
        deviceId: 'samsung-watch-4',
        deviceType: 'smartwatch',
        data: {
          heartRate: vitals.heartRate,
          oxygenLevel: vitals.spo2,
          steps: vitals.steps,
          caloriesBurned: vitals.caloriesBurned,
          sleepDuration: null,
          bloodPressure: null,
          stressScore: null,
          skinTemp: null,
          aqi: null,
        },
      };

      console.log(`[POST] Sending vitals #${this.sentCount + 1}: HR=${vitals.heartRate} SpO2=${vitals.spo2}%`);
      
      const response = await axios.post(url, payload, { timeout: 5000 });

      if (response.status === 201 || response.status === 200) {
        this.successCount++;
        console.log(`[POST] ✓ SUCCESS (${response.status}): Risk=${response.data.data?.riskIndex || 'N/A'}`);
      } else {
        this.failCount++;
        console.error(`[POST] ✗ FAILED (${response.status})`);
      }

      this.sentCount++;
      return response.data;
    } catch (err) {
      this.failCount++;
      console.error(`[POST] ✗ ERROR: ${err.message}`);
      return null;
    }
  }

  /**
   * Test: Connect to Socket.IO and listen for broadcasts
   */
  async connectSocket() {
    return new Promise((resolve) => {
      console.log('[SOCKET] Connecting to backend Socket.IO server...');
      
      this.socket = ioClient(config.backendUrl, {
        transports: ['websocket', 'polling'],
        reconnection: true,
      });

      this.socket.on('connect', () => {
        console.log('[SOCKET] ✓ Connected to backend');
      });

      this.socket.on('wearable_update', (data) => {
        this.socketEvents.wearable_update++;
        console.log(`[SOCKET] ✓ wearable_update #${this.socketEvents.wearable_update}:`, {
          hr: data.data?.heartRate,
          spo2: data.data?.oxygenLevel,
          risk: data.riskIndex,
        });
      });

      this.socket.on('telemetry_update', (data) => {
        this.socketEvents.telemetry_update++;
        console.log(`[SOCKET] ✓ telemetry_update #${this.socketEvents.telemetry_update}:`, {
          hr: data.heartRate,
          spo2: data.oxygenLevel,
          risk: data.riskIndex,
          anomaly: data.anomalyRate,
        });
      });

      this.socket.on('global_wearable_update', (data) => {
        this.socketEvents.global_wearable_update++;
        console.log(`[SOCKET] ✓ global_wearable_update #${this.socketEvents.global_wearable_update}:`, {
          device: data.deviceType,
          risk: data.riskIndex,
        });
      });

      this.socket.on('connect_error', (err) => {
        console.error('[SOCKET] ✗ Connection error:', err.message);
      });

      // Wait 1 second for socket to connect
      setTimeout(() => resolve(true), 1000);
    });
  }

  /**
   * Disconnect socket
   */
  disconnectSocket() {
    if (this.socket) {
      this.socket.disconnect();
      console.log('[SOCKET] Disconnected');
    }
  }

  /**
   * Print summary
   */
  printSummary() {
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  TEST SUMMARY');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log('[BACKEND]');
    console.log(`  Sent:    ${this.sentCount}`);
    console.log(`  Success: ${this.successCount} ✓`);
    console.log(`  Failed:  ${this.failCount} ${this.failCount > 0 ? '✗' : ''}`);
    console.log(`  Success rate: ${((this.successCount / this.sentCount) * 100).toFixed(1)}%`);
    console.log('');
    console.log('[SOCKET.IO EVENTS RECEIVED]');
    console.log(`  wearable_update:        ${this.socketEvents.wearable_update} events`);
    console.log(`  telemetry_update:       ${this.socketEvents.telemetry_update} events`);
    console.log(`  global_wearable_update: ${this.socketEvents.global_wearable_update} events`);
    console.log('');
    
    const totalEvents = Object.values(this.socketEvents).reduce((a, b) => a + b, 0);
    if (totalEvents === 0) {
      console.log('⚠️  WARNING: No Socket.IO events received!');
      console.log('   - Is backend Socket.IO server running?');
      console.log('   - Check: http://localhost:5100 responds');
      console.log('   - Check: /socket.io/socket.io.js loads');
    } else {
      console.log(`✓ PASS: Received ${totalEvents} Socket.IO events`);
    }
    
    if (this.successCount === this.sentCount) {
      console.log('✓ PASS: All backend requests successful');
    } else {
      console.log(`✗ FAIL: ${this.failCount} backend requests failed`);
    }
    
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  }
}

// ============================================================================
// MAIN TEST SEQUENCE
// ============================================================================

(async () => {
  const simulator = new WatchDataSimulator();
  const tester = new BackendTester();

  try {
    // Step 1: Connect to Socket.IO
    await tester.connectSocket();
    console.log('');

    // Step 2: Send watch data in sequence
    for (let i = 0; i < config.testDataPoints; i++) {
      const vitals = simulator.generateVitals();
      await tester.sendWatchData(vitals);

      // Wait before sending next data point
      if (i < config.testDataPoints - 1) {
        await new Promise(r => setTimeout(r, config.intervalMs));
      }
    }

    console.log('');

    // Step 3: Wait for Socket.IO events to arrive
    console.log('[WAIT] Waiting 3 seconds for Socket.IO events...');
    await new Promise(r => setTimeout(r, 3000));

    // Step 4: Print summary
    tester.printSummary();

    // Step 5: Cleanup
    tester.disconnectSocket();
    process.exit(0);
  } catch (err) {
    console.error('[ERROR] Test failed:', err);
    tester.disconnectSocket();
    process.exit(1);
  }
})();
