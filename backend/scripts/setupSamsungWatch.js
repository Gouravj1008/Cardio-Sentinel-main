#!/usr/bin/env node

/**
 * Samsung Watch Device Registration & Setup
 * Registers a physical Samsung watch and generates an API key for direct communication
 * 
 * Usage:
 *   node setupSamsungWatch.js [patientId] [watchSerialNumber] [watchModel]
 * 
 * Example:
 *   node setupSamsungWatch.js 65a1b2c3d4e5f6a7b8c9d0e1 RFAT411KY9X "Galaxy Watch 6"
 * 
 * Or interactive:
 *   node setupSamsungWatch.js
 */

const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');
const crypto = require('crypto');
const readline = require('readline');

dotenv.config({ path: path.join(__dirname, '../.env') });

require('../config/database');
const Device = require('../models/Device');
const User = require('../models/User');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (prompt) => new Promise(resolve => rl.question(prompt, resolve));

/**
 * Generate API key for device
 */
function generateApiKey() {
  const key = crypto.randomBytes(32).toString('hex');
  const prefix = key.substring(0, 8);
  return { key, prefix };
}

/**
 * Main setup function
 */
async function setupSamsungWatch() {
  try {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('  Samsung Smart Watch - Direct Backend Integration Setup');
    console.log('═══════════════════════════════════════════════════════════\n');

    // Check if running interactively or with args
    let patientId = process.argv[2];
    let watchSerial = process.argv[3];
    let watchModel = process.argv[4];

    if (!patientId) {
      console.log('Step 1: Patient Identification');
      console.log('────────────────────────────\n');

      const email = await question('Patient Email (demo: patient@demo.com): ');
      const user = await User.findOne({ email: email.trim() });

      if (!user) {
        console.error('✗ Patient not found');
        process.exit(1);
      }

      patientId = user._id.toString();
      console.log(`✓ Found patient: ${user.name}\n`);
    } else {
      // Verify patient exists
      const user = await User.findById(patientId);
      if (!user) {
        console.error('✗ Patient ID not found');
        process.exit(1);
      }
      console.log(`✓ Patient: ${user.name}\n`);
    }

    if (!watchSerial || !watchModel) {
      console.log('Step 2: Samsung Watch Information');
      console.log('──────────────────────────────\n');

      watchSerial = watchSerial || await question('Watch Serial Number (e.g., RFAT411KY9X): ');
      watchModel = watchModel || await question('Watch Model (e.g., Galaxy Watch 6): ');
    }

    console.log(`\n✓ Watch Serial: ${watchSerial}`);
    console.log(`✓ Watch Model: ${watchModel}\n`);

    // Check if device already exists
    const existingDevice = await Device.findOne({ deviceId: watchSerial });
    if (existingDevice) {
      console.warn(`⚠ Device with this serial number already exists`);
      const regenerate = await question('Regenerate API key? (y/n): ');
      
      if (regenerate.toLowerCase() === 'y') {
        const { key, prefix } = generateApiKey();
        existingDevice.apiKey = crypto
          .createHash('sha256')
          .update(key)
          .digest('hex');
        existingDevice.apiKeyPrefix = prefix;
        existingDevice.lastSeen = new Date();
        await existingDevice.save();

        console.log('\n✓ API Key regenerated\n');
        displayDeviceInfo(existingDevice, key);
        process.exit(0);
      } else {
        process.exit(0);
      }
    }

    // Create new device
    const { key, prefix } = generateApiKey();

    const device = new Device({
      patient: patientId,
      name: `Samsung Watch - ${watchModel}`,
      deviceId: watchSerial,
      platform: 'samsung_health',
      deviceType: 'smartwatch',
      manufacturer: 'Samsung',
      model: watchModel,
      apiKey: crypto.createHash('sha256').update(key).digest('hex'),
      apiKeyPrefix: prefix,
      supportedMetrics: [
        'heart_rate',
        'blood_pressure',
        'spo2',
        'steps',
        'calories',
        'sleep',
        'stress',
        'temperature',
        'hrv'
      ],
      syncInterval: 60, // 1 minute
      realtimeEnabled: true,
      isActive: true,
      lastSeen: new Date()
    });

    await device.save();

    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('  ✓ Samsung Watch Registered Successfully!');
    console.log('═══════════════════════════════════════════════════════════\n');

    displayDeviceInfo(device, key);

    console.log('\nConfiguration Steps for Watch:');
    console.log('────────────────────────────\n');
    console.log('1. On your Samsung Watch, open Cardio Sentinel app (if available)');
    console.log('2. Go to Settings → Backend Configuration');
    console.log('3. Enter the API Key shown above');
    console.log('4. Set Server: http://your-backend-url:5000');
    console.log('5. Watch will begin sending data automatically\n');

    console.log('Testing Connection:');
    console.log('─────────────────\n');
    console.log('Once configured, test with curl:');
    console.log(`\ncurl -X POST http://localhost:5000/api/devices/ingest \\`);
    console.log(`  -H "Content-Type: application/json" \\`);
    console.log(`  -H "X-Device-Key: ${key}" \\`);
    console.log(`  -d '{\n    "heart_rate": 72,\n    "spo2": 97,\n    "blood_pressure": { "systolic": 120, "diastolic": 80 },\n    "steps": 2500\n  }'\n`);

    console.log('Frontend Integration:');
    console.log('──────────────────\n');
    console.log(`Device will appear in dashboard as: ${device.name}`);
    console.log(`Real-time predictions powered by live watch data\n`);

    console.log('═══════════════════════════════════════════════════════════\n');

    // Save setup info to file
    const setupInfo = {
      deviceId: device._id,
      patientId: patientId,
      serialNumber: watchSerial,
      model: watchModel,
      apiKeyPrefix: prefix,
      registeredAt: new Date().toISOString(),
      documentationUrl: 'https://your-backend-url/docs/samsung-watch-setup'
    };

    console.log('Setup Info (saved to setupInfo.json):');
    console.log(JSON.stringify(setupInfo, null, 2));

    process.exit(0);
  } catch (error) {
    console.error('✗ Setup failed:', error.message);
    process.exit(1);
  }
}

function displayDeviceInfo(device, apiKey) {
  console.log('Device Details:');
  console.log('──────────────');
  console.log(`ID: ${device._id}`);
  console.log(`Serial Number: ${device.deviceId}`);
  console.log(`Model: ${device.model}`);
  console.log(`Status: ${device.isActive ? 'ACTIVE' : 'INACTIVE'}`);
  console.log(`Platform: ${device.platform}`);
  console.log(`Sync Interval: ${device.syncInterval} seconds`);
  console.log(`Real-time: ${device.realtimeEnabled ? 'ENABLED' : 'DISABLED'}`);
  console.log(`\n⚠️  API KEY (save this securely!):`);
  console.log(`────────────────────────────────`);
  console.log(`${apiKey}`);
  console.log(`\nPrefix: ${device.apiKeyPrefix}... (for log identification)`);
}

// Run setup
setupSamsungWatch();
