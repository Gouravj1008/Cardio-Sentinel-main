#!/usr/bin/env node

/**
 * Continuous Watch Data Simulator
 * Sends realistic watch data at regular intervals to simulate real watch
 * 
 * Usage:
 *   node continuousWatchSimulator.js [patientEmail] [password] [deviceSerial] [interval]
 * 
 * Example:
 *   node continuousWatchSimulator.js patient@demo.com password123 RFAT411KY9X 5
 */

const http = require('http');
const axios = require('axios');

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5000';
const PATIENT_EMAIL = process.argv[2] || 'patient@demo.com';
const PATIENT_PASSWORD = process.argv[3] || 'password123';
const DEVICE_SERIAL = process.argv[4] || 'RFAT411KY9X';
const SEND_INTERVAL = parseInt(process.argv[5]) || 5; // seconds

console.log('════════════════════════════════════════════════════════════');
console.log('  Continuous Watch Data Simulator');
console.log('════════════════════════════════════════════════════════════');
console.log('');
console.log(`Backend URL: ${BACKEND_URL}`);
console.log(`Patient: ${PATIENT_EMAIL}`);
console.log(`Device: ${DEVICE_SERIAL}`);
console.log(`Interval: ${SEND_INTERVAL}s`);
console.log('');

let jwtToken = null;
let apiKey = null;
let dataPoints = 0;
let successCount = 0;
let errorCount = 0;

// Simulate realistic health data
function generateWatchData() {
  const baseHR = 70 + Math.random() * 30; // 70-100 bpm
  const baseBP = {
    systolic: 120 + Math.random() * 20,
    diastolic: 80 + Math.random() * 15
  };
  const baseSpo2 = 96 + Math.random() * 4;
  const baseStress = 30 + Math.random() * 40;
  const baseTemp = 36.5 + Math.random() * 1.0;

  return {
    heart_rate: Math.round(baseHR),
    blood_pressure: {
      systolic: Math.round(baseBP.systolic),
      diastolic: Math.round(baseBP.diastolic)
    },
    spo2: Math.round(baseSpo2),
    steps: Math.round(Math.random() * 5000) + 1000,
    stress: Math.round(baseStress),
    temperature: Math.round(baseTemp * 10) / 10,
    timestamp: new Date().toISOString()
  };
}

// Login to get JWT token
async function authenticate() {
  try {
    console.log('🔐 Authenticating...');
    const response = await axios.post(`${BACKEND_URL}/api/auth/login`, {
      email: PATIENT_EMAIL,
      password: PATIENT_PASSWORD
    });

    jwtToken = response.data.token;
    console.log('✓ Authentication successful');

    // For API key auth, we need to get the device info
    // For now, we'll use a hardcoded API key or get it from another source
    // In production, this would come from device registration
    apiKey = process.env.DEVICE_API_KEY;
    if (!apiKey) {
      throw new Error('DEVICE_API_KEY environment variable is required');
    }
    console.log('✓ API Key ready');
    console.log('');

    return true;
  } catch (error) {
    console.error('✗ Authentication failed:', error.message);
    return false;
  }
}

// Send data point to backend
async function sendDataPoint() {
  try {
    const data = generateWatchData();

    const response = await axios.post(
      `${BACKEND_URL}/api/devices/ingest`,
      data,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Device-Key': apiKey
        },
        timeout: 5000
      }
    );

    dataPoints++;
    successCount++;

    const timestamp = new Date().toLocaleTimeString();
    console.log(`[${timestamp}] ✓ HR: ${data.heart_rate} bpm | BP: ${data.blood_pressure.systolic}/${data.blood_pressure.diastolic} | O₂: ${data.spo2}% | Stress: ${data.stress}`);

    return true;
  } catch (error) {
    dataPoints++;
    errorCount++;
    console.error(`✗ Send failed: ${error.message}`);
    return false;
  }
}

// Start simulation
async function startSimulation() {
  // First authenticate
  const authenticated = await authenticate();
  if (!authenticated) {
    process.exit(1);
  }

  console.log(`📊 Starting continuous data stream (press Ctrl+C to stop)`);
  console.log('════════════════════════════════════════════════════════════');
  console.log('');

  // Send initial data point
  await sendDataPoint();

  // Continue sending at regular intervals
  const interval = setInterval(async () => {
    await sendDataPoint();
  }, SEND_INTERVAL * 1000);

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log('');
    console.log('════════════════════════════════════════════════════════════');
    console.log('📊 Simulation Summary');
    console.log('════════════════════════════════════════════════════════════');
    console.log(`Total Data Points: ${dataPoints}`);
    console.log(`Successful: ${successCount} ✓`);
    console.log(`Failures: ${errorCount} ✗`);
    console.log(`Success Rate: ${((successCount / dataPoints) * 100).toFixed(2)}%`);
    console.log(`Duration: ${(SEND_INTERVAL * dataPoints).toFixed(0)} seconds`);
    console.log(`Data Rate: 1 point every ${SEND_INTERVAL} seconds`);
    console.log('');
    clearInterval(interval);
    process.exit(0);
  });

  // Stats every 60 seconds
  setInterval(() => {
    const uptime = (dataPoints * SEND_INTERVAL) / 60;
    console.log(`\n📈 Running for ${uptime.toFixed(1)} minutes | ${dataPoints} data points sent`);
  }, 60000);
}

// Run
startSimulation().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
