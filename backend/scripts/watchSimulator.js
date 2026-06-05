#!/usr/bin/env node

/**
 * Watch/Wearable Device Simulator
 * Simulates real-time data from a smartwatch device and posts to backend
 * 
 * Usage:
 *   node watchSimulator.js [patientId] [deviceId] [intervalMs]
 * 
 * Example:
 *   node watchSimulator.js patient-123 watch-001 5000
 */

const axios = require('axios');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const API_BASE_URL = process.env.API_URL || process.env.BACKEND_URL || 'http://localhost:5000';
const AUTH_TOKEN = process.env.TEST_AUTH_TOKEN || process.env.SIMULATOR_TOKEN || '';

// Default values
const DEFAULT_PATIENT_ID = 'patient-simulator-001';
const DEFAULT_DEVICE_ID = 'watch-simulator-001';
const DEFAULT_INTERVAL_MS = 5000; // 5 seconds

// Parse command line arguments
const patientId = process.argv[2] || DEFAULT_PATIENT_ID;
const deviceId = process.argv[3] || DEFAULT_DEVICE_ID;
const intervalMs = parseInt(process.argv[4]) || DEFAULT_INTERVAL_MS;

console.log('═══════════════════════════════════════════════════════════');
console.log('  Cardio Sentinel - Watch/Wearable Device Simulator');
console.log('═══════════════════════════════════════════════════════════');
console.log(`API Server: ${API_BASE_URL}`);
console.log(`Patient ID: ${patientId}`);
console.log(`Device ID: ${deviceId}`);
console.log(`Update Interval: ${intervalMs}ms`);
console.log(`Auth Token: ${AUTH_TOKEN ? 'Configured' : 'Not configured (using public access)'}`);
console.log('───────────────────────────────────────────────────────────');

/**
 * Realistic vital signs simulator
 * Generates data within normal ranges but with realistic variations
 */
class WatchDataSimulator {
  constructor() {
    // Base values for normal ranges
    this.baseHeartRate = 70;
    this.baseOxygenLevel = 97;
    this.baseStressScore = 40;
    this.baseSystolic = 120;
    this.baseDiastolic = 80;
    this.baseSkinTemp = 36.5;
    this.stepCounter = 0;
    this.lastCalories = 0;

    // Activity state (0-1, where 1 is active)
    this.activityLevel = 0;
    this.activityChangeRate = 0.1;
  }

  /**
   * Simulate activity level changes over time
   */
  updateActivityLevel() {
    const changeDirection = Math.random() > 0.7 ? 1 : -1;
    this.activityLevel = Math.max(
      0,
      Math.min(1, this.activityLevel + this.activityChangeRate * changeDirection)
    );
  }

  /**
   * Generate realistic heart rate with activity variation
   */
  generateHeartRate() {
    const activityBoost = this.activityLevel * 30;
    const restingVariation = (Math.random() - 0.5) * 15;
    const hr = this.baseHeartRate + activityBoost + restingVariation;
    return Math.round(Math.max(50, Math.min(180, hr)));
  }

  /**
   * Generate realistic oxygen saturation
   */
  generateOxygenLevel() {
    // Oxygen drops slightly with activity
    const activityEffect = this.activityLevel * 3;
    const variation = (Math.random() - 0.5) * 2;
    const level = this.baseOxygenLevel - activityEffect + variation;
    return Math.round((Math.max(88, Math.min(100, level))) * 100) / 100;
  }

  /**
   * Generate blood pressure
   */
  generateBloodPressure() {
    const activityBoost = this.activityLevel * 15;
    const variation = (Math.random() - 0.5) * 10;
    
    return {
      systolic: Math.round(this.baseSystolic + activityBoost + variation),
      diastolic: Math.round(this.baseDiastolic + (activityBoost * 0.5) + (variation * 0.5))
    };
  }

  /**
   * Generate stress score (affected by activity and random events)
   */
  generateStressScore() {
    const activityEffect = this.activityLevel * 20; // Activity can increase stress
    const randomEvent = Math.random() > 0.85 ? (Math.random() - 0.5) * 40 : 0; // Occasional spikes
    const smooth = (Math.random() - 0.5) * 10;
    
    const score = this.baseStressScore + activityEffect + randomEvent + smooth;
    return Math.round(Math.max(0, Math.min(100, score)));
  }

  /**
   * Generate step count (increases with activity)
   */
  generateSteps() {
    const stepsThisInterval = this.activityLevel > 0.3
      ? Math.round((Math.random() + 0.5) * 20)
      : Math.round(Math.random() * 3);
    
    this.stepCounter += stepsThisInterval;
    return stepsThisInterval;
  }

  /**
   * Generate calories burned
   */
  generateCalories() {
    const caloriesThisInterval = (this.activityLevel * 5) + (Math.random() * 2);
    this.lastCalories += caloriesThisInterval;
    return Math.round(this.lastCalories * 100) / 100;
  }

  /**
   * Generate skin temperature
   */
  generateSkinTemp() {
    const activityEffect = this.activityLevel * 1; // Activity increases temp
    const variation = (Math.random() - 0.5) * 0.5;
    const temp = this.baseSkinTemp + activityEffect + variation;
    return Math.round((Math.max(35, Math.min(39, temp))) * 10) / 10;
  }

  /**
   * Generate complete wearable data payload
   */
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
 * Main simulator class
 */
class WatchSimulator {
  constructor(patientId, deviceId) {
    this.patientId = patientId;
    this.deviceId = deviceId;
    this.isRunning = false;
    this.dataGenerator = new WatchDataSimulator();
    this.sentCount = 0;
    this.errorCount = 0;
  }

  /**
   * Send data to backend API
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
            ...(AUTH_TOKEN && { 'Authorization': `Bearer ${AUTH_TOKEN}` })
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
      console.error(`[${timestamp}] ✗ Error: ${error.message}`);

      if (error.response?.status === 401) {
        console.error('   → Auth failed. Check TEST_AUTH_TOKEN in .env');
      } else if (error.code === 'ECONNREFUSED') {
        console.error(`   → Cannot connect to ${API_BASE_URL}`);
      }

      return false;
    }
  }

  /**
   * Start continuous simulator loop
   */
  async start(intervalMs) {
    this.isRunning = true;
    console.log('\n▶ Simulator starting...\n');

    let iteration = 0;

    while (this.isRunning) {
      iteration++;
      const watchData = this.dataGenerator.generateWearableData();
      await this.sendData(watchData);

      // Wait before next iteration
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

  /**
   * Get simulator statistics
   */
  getStats() {
    return {
      sent: this.sentCount,
      errors: this.errorCount,
      successRate: this.sentCount > 0 
        ? Math.round((this.sentCount / (this.sentCount + this.errorCount)) * 100)
        : 0
    };
  }
}

// Initialize and start simulator
const simulator = new WatchSimulator(patientId, deviceId);

// Handle graceful shutdown
process.on('SIGINT', () => {
  simulator.stop();
  process.exit(0);
});

process.on('SIGTERM', () => {
  simulator.stop();
  process.exit(0);
});

// Start the simulator
simulator.start(intervalMs);
