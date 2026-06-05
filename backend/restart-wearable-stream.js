#!/usr/bin/env node

/**
 * Restart Wearable Data Stream for gaurav@gmail.com
 * This script:
 * 1. Finds or creates a device for gaurav
 * 2. Starts sending live wearable data every 3 seconds
 */

const mongoose = require('mongoose');
const http = require('http');
const path = require('path');
const dotenv = require('dotenv');
const crypto = require('crypto');

// Load environment
dotenv.config({ path: path.join(__dirname, '.env') });

const MONGODB_URI = process.env.MONGODB_URI;
const BACKEND_URL = 'http://localhost:5000';
const API_KEY = process.env.DEVICE_API_KEY;

if (!API_KEY) {
  throw new Error('DEVICE_API_KEY environment variable is required');
}

// Import models
const User = require('./models/User');
const Device = require('./models/Device');

let deviceId = null;
let patientId = null;

async function setup() {
  try {
    console.log('\n╔════════════════════════════════════════════════════════════╗');
    console.log('║    🏥 Restarting Wearable Data for gaurav@gmail.com       ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    console.log('⏳ Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    
    // Find patient
    const patient = await User.findOne({ email: 'gaurav@gmail.com' });
    if (!patient) {
      console.error('❌ Patient gaurav@gmail.com not found');
      process.exit(1);
    }
    
    patientId = patient._id;
    console.log('✅ Found patient:', patient.name);

    // Find or create device
    let device = await Device.findOne({ patient: patientId, deviceType: 'smartwatch' });
    
    if (!device) {
      console.log('\n📱 No smartwatch device found. Creating...');
      
      device = new Device({
        patient: patientId,
        name: 'Samsung Galaxy Watch - Live Simulator',
        deviceId: 'WEARABLE_SIM_' + Date.now(),
        platform: 'samsung_health',
        deviceType: 'smartwatch',
        manufacturer: 'Samsung',
        model: 'Galaxy Watch 6',
        apiKey: crypto.createHash('sha256').update(API_KEY).digest('hex'),
        apiKeyPrefix: API_KEY.substring(0, 8),
        supportedMetrics: [
          'heart_rate',
          'blood_pressure',
          'spo2',
          'steps',
          'calories',
          'sleep',
          'stress',
          'temperature'
        ],
        syncInterval: 3000, // 3 seconds
        realtimeEnabled: true,
        isActive: true,
        lastSeen: new Date()
      });
      
      await device.save();
      console.log('✅ Device created:', device.name);
    } else {
      console.log('✅ Found existing device:', device.name);
      // Make sure it's active
      device.isActive = true;
      device.lastSeen = new Date();
      await device.save();
    }
    
    deviceId = device._id;
    
    console.log('\n📊 Device Details:');
    console.log('   Device ID:', device.deviceId);
    console.log('   Device Type:', device.deviceType);
    console.log('   API Key Prefix:', API_KEY.substring(0, 16) + '...');
    
    await mongoose.disconnect();
    console.log('\n✅ Setup complete! Starting data stream...\n');
    
    // Start sending data
    startDataStream();
    
  } catch (error) {
    console.error('❌ Setup error:', error.message);
    process.exit(1);
  }
}

function sendData() {
  const data = {
    heart_rate: 70 + Math.random() * 30,      // 70-100 bpm
    spo2: 95 + Math.random() * 5,              // 95-100%
    blood_pressure: {
      systolic: 110 + Math.random() * 20,      // 110-130 mmHg
      diastolic: 70 + Math.random() * 15       // 70-85 mmHg
    },
    stress: 20 + Math.random() * 40,           // 20-60 score
    temperature: 36.5 + Math.random() * 0.8,  // 36.5-37.3°C
    steps: 5000 + Math.random() * 2000,        // 5000-7000 steps
    calories: 500 + Math.random() * 200,       // 500-700 cal
    timestamp: new Date().toISOString()
  };

  const payload = JSON.stringify(data);
  const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/devices/ingest',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Key': API_KEY,
      'Content-Length': Buffer.byteLength(payload)
    },
    timeout: 5000
  };

  return new Promise((resolve) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        const success = res.statusCode === 200 || res.statusCode === 201;
        resolve({ success, status: res.statusCode, data });
      });
    });

    req.on('error', (err) => {
      console.error('   ❌ Connection error:', err.message);
      resolve({ success: false, status: 0, data });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ success: false, status: 0, data });
    });

    req.write(payload);
    req.end();
  });
}

async function startDataStream() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║        🎯 LIVE WEARABLE DATA STREAMING (gaurav)           ║');
  console.log('╚════════════════════════════════════════════════════════════╝\n');
  
  console.log('📊 Dashboard: http://localhost:5174');
  console.log('🔑 API Key:   ' + API_KEY.substring(0, 8) + '...\n');
  console.log('📤 Sending live health data every 3 seconds...\n');
  console.log('Press Ctrl+C to stop\n');

  let count = 0;
  let successCount = 0;
  let failureCount = 0;

  const timer = setInterval(async () => {
    const result = await sendData();
    count++;

    const timeStr = new Date().toLocaleTimeString('en-US', { hour12: false });
    const hr = Math.round(result.data.heart_rate);
    const o2 = result.data.spo2.toFixed(1);
    const bp = Math.round(result.data.blood_pressure.systolic);
    const stress = Math.round(result.data.stress);
    const steps = Math.round(result.data.steps);

    if (result.success) {
      successCount++;
      console.log(`[${count}] ${timeStr} ✅ | ❤️ ${hr}bpm | 🫁 ${o2}% | 🩸 ${bp}/${Math.round(result.data.blood_pressure.diastolic)} | 😌 ${stress} | 👟 ${steps} steps`);
    } else {
      failureCount++;
      console.log(`[${count}] ${timeStr} ❌ | ❤️ ${hr}bpm | 🫁 ${o2}% | Status: ${result.status}`);
    }

    // Show stats every 10 sends
    if (count % 10 === 0) {
      const successRate = Math.round((successCount / count) * 100);
      console.log(`\n📈 Stats: ${count} total | ${successCount} ✅ | ${failureCount} ❌ | Success Rate: ${successRate}%\n`);
    }

  }, 3000);

  process.on('SIGINT', () => {
    clearInterval(timer);
    console.log(`\n\n╔════════════════════════════════════════════════════════════╗`);
    console.log(`║              ✅ Data Stream Stopped                       ║`);
    console.log(`╚════════════════════════════════════════════════════════════╝\n`);
    console.log(`📊 Total Data Points Sent: ${count}`);
    console.log(`✅ Successful: ${successCount}`);
    console.log(`❌ Failed: ${failureCount}`);
    console.log(`\n📱 Live data should be visible at: http://localhost:5174\n`);
    process.exit(0);
  });
}

// Start setup
setup();
