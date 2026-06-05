#!/usr/bin/env node

/**
 * Watch/Wearable Device Simulator with Authentication
 * Simulates real-time data from a smartwatch with proper JWT token auth
 * 
 * Usage:
 *   node watchSimulatorAuth.js [patientEmail] [patientPassword] [deviceId] [intervalMs]
 * 
 * Example with defaults (demo patient):
 *   node watchSimulatorAuth.js patient@demo.com password123 watch-001 5000
 * 
 * Using from .env:
 *   node watchSimulatorAuth.js
 */

const axios = require('axios');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const API_BASE_URL = process.env.API_URL || process.env.BACKEND_URL || 'http://localhost:5000';

// Demo credentials - can be overridden via args or .env
const DEFAULT_EMAIL = process.env.DEMO_PATIENT_EMAIL || 'patient@demo.com';
const DEFAULT_PASSWORD = process.env.DEMO_PATIENT_PASSWORD || 'password123';
const DEFAULT_DEVICE_ID = 'watch-authenticated-001';
const DEFAULT_INTERVAL_MS = 5000;

// Parse command line arguments
const patientEmail = process.argv[2] || DEFAULT_EMAIL;
const patientPassword = process.argv[3] || DEFAULT_PASSWORD;
const deviceId = process.argv[4] || DEFAULT_DEVICE_ID;
const intervalMs = parseInt(process.argv[5]) || DEFAULT_INTERVAL_MS;

console.log('═══════════════════════════════════════════════════════════');
console.log('  Cardio Sentinel - Watch Simulator (authenticated)');
console.log('═══════════════════════════════════════════════════════════');
console.log(`API Server: ${API_BASE_URL}`);
console.log(`Patient Email: ${patientEmail}`);
console.log(`Device ID: ${deviceId}`);
console.log(`Update Interval: ${intervalMs}ms`);
console.log('───────────────────────────────────────────────────────────');

/**
 * Realistic vital signs simulator
 */
class WatchDataSimulator {
  constructor() {
    this.baseHeartRate = 70;
    this.baseOxygenLevel = 97;
    this.baseStressScore = 40;
    this.baseSystolic = 120;
    this.baseDiastolic = 80;
    this.baseSkinTemp = 36.5;
    this.stepCounter = 0;
    this.lastCalories = 0;
    this.activityLevel = 0;
    this.activityChangeRate = 0.1;
  }

  updateActivityLevel() {
    const changeDirection = Math.random() > 0.7 ? 1 : -1;
    this.activityLevel = Math.max(
      0,
      Math.min(1, this.activityLevel + this.activityChangeRate * changeDirection)
    );
  }

  generateHeartRate() {
    const activityBoost = this.activityLevel * 30;
    const restingVariation = (Math.random() - 0.5) * 15;
    const hr = this.baseHeartRate + activityBoost + restingVariation;
    return Math.round(Math.max(50, Math.min(180, hr)));
  }

  generateOxygenLevel() {
    const activityEffect = this.activityLevel * 3;
    const variation = (Math.random() - 0.5) * 2;
    const level = this.baseOxygenLevel - activityEffect + variation;
    return Math.round((Math.max(88, Math.min(100, level))) * 100) / 100;
  }

  generateBloodPressure() {
    const activityBoost = this.activityLevel * 15;
    const variation = (Math.random() - 0.5) * 10;
    
    return {
      systolic: Math.round(this.baseSystolic + activityBoost + variation),
      diastolic: Math.round(this.baseDiastolic + (activityBoost * 0.5) + (variation * 0.5))
    };
  }

  generateStressScore() {
    const activityEffect = this.activityLevel * 20;
    const randomEvent = Math.random() > 0.85 ? (Math.random() - 0.5) * 40 : 0;
    const smooth = (Math.random() - 0.5) * 10;
    
    const score = this.baseStressScore + activityEffect + randomEvent + smooth;
    return Math.round(Math.max(0, Math.min(100, score)));
  }

  generateSteps() {
    const stepsThisInterval = this.activityLevel > 0.3
      ? Math.round((Math.random() + 0.5) * 20)
      : Math.round(Math.random() * 3);
    
    this.stepCounter += stepsThisInterval;
    return stepsThisInterval;
  }

  generateCalories() {
    const caloriesThisInterval = (this.activityLevel * 5) + (Math.random() * 2);
    this.lastCalories += caloriesThisInterval;
    return Math.round(this.lastCalories * 100) / 100;
  }

  generateSkinTemp() {
    const activityEffect = this.activityLevel * 1;
    const variation = (Math.random() - 0.5) * 0.5;
    const temp = this.baseSkinTemp + activityEffect + variation;
    return Math.round((Math.max(35, Math.min(39, temp))) * 10) / 10;
  }

  generateWearableData() {
    this.updateActivityLevel();

    return {
      heartRate: this.generateHeartRate(),
      oxygenLevel: this.generateOxygenLevel(),
      bloodPressure: this.generateBloodPressure(),
      stressScore: this.generateStressScore(),
      steps: this.generateSteps(),
      caloriesBurned: this.generateCalories(),
      skinTemp: this.generateSkinTemp(),
      sleepDuration: Math.random() > 0.9 ? 7 + (Math.random() - 0.5) * 2 : null,
      activeMinutes: Math.round(this.activityLevel * 60)
    };
  }
}

/**
 * Main authenticated simulator
 */
class AuthenticatedWatchSimulator {
  constructor(email, password, deviceId) {
    this.email = email;
    this.password = password;
    this.deviceId = deviceId;
    this.token = null;
    this.patientId = null;
    this.isRunning = false;
    this.dataGenerator = new WatchDataSimulator();
    this.sentCount = 0;
    this.errorCount = 0;
  }

  /**
   * Step 1: Login and get JWT token
   */
  async authenticate() {
    try {
      console.log('\n► Authenticating...');
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/login`,
        {
          email: this.email,
          password: this.password
        },
        {
          timeout: 5000
        }
      );

      this.token = response.data.token;
      this.patientId = response.data.user.id;

      console.log(`✓ Authentication successful`);
      console.log(`  Token: ${this.token.substring(0, 20)}...`);
      console.log(`  Patient ID: ${this.patientId}`);
      return true;
    } catch (error) {
      const status = error.response?.status;
      const message = error.response?.data?.message || error.message;
      console.error(`✗ Authentication failed (${status}): ${message}`);

      if (status === 401) {
        console.error('   → Invalid email or password');
        console.error(`   → Try: node watchSimulatorAuth.js [email] [password]`);
      } else if (error.code === 'ECONNREFUSED') {
        console.error(`   → Cannot connect to ${API_BASE_URL}`);
        console.error('   → Make sure backend is running: node server.js');
      }

      return false;
    }
  }

  /**
   * Step 2: Send authenticated wearable data
   */
  async sendData(watchData) {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/wearable/ingest`,
        {
          patientId: this.patientId,
          deviceId: this.deviceId,
          deviceType: 'smartwatch',
          data: watchData
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.token}`
          },
          timeout: 5000
        }
      );

      this.sentCount++;
      const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
      console.log(`[${timestamp}] ✓ Data sent (${this.sentCount})`);
      
      if (process.env.VERBOSE === 'true') {
        console.log('   Heart Rate:', watchData.heartRate, 'bpm');
        console.log('   Oxygen:', watchData.oxygenLevel, '%');
        console.log('   Blood Pressure:', `${watchData.bloodPressure.systolic}/${watchData.bloodPressure.diastolic}`);
        console.log('   Stress Score:', watchData.stressScore);
      }

      return true;
    } catch (error) {
      this.errorCount++;
      const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });
      const status = error.response?.status || 'unknown';
      const message = error.response?.data?.message || error.message;
      console.error(`[${timestamp}] ✗ Error (${status}): ${message}`);

      if (status === 401) {
        console.error('   → Token expired or invalid. Reauthenticating...');
        await this.authenticate();
      } else if (status === 429) {
        console.error('   → Rate limited. Waiting before retry...');
      }

      return false;
    }
  }

  /**
   * Step 3: Start continuous simulator loop
   */
  async start(intervalMs) {
    this.isRunning = true;
    console.log(`\n▶ Simulator starting (sending every ${intervalMs}ms)...\n`);

    while (this.isRunning) {
      const watchData = this.dataGenerator.generateWearableData();
      await this.sendData(watchData);

      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
  }

  /**
   * Stop the simulator gracefully
   */
  stop() {
    if (!this.isRunning) return;
    
    this.isRunning = false;
    console.log('\n■ Simulator stopping...');
    console.log(`Summary: ${this.sentCount} sent, ${this.errorCount} errors`);
    console.log('═══════════════════════════════════════════════════════════\n');
  }
}

/**
 * Entry point
 */
async function main() {
  const simulator = new AuthenticatedWatchSimulator(patientEmail, patientPassword, deviceId);

  // Authenticate
  const authenticated = await simulator.authenticate();
  if (!authenticated) {
    process.exit(1);
  }

  // Start simulator
  await simulator.start(intervalMs);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\nReceived SIGINT signal');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nReceived SIGTERM signal');
  process.exit(0);
});

// Run
main().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
