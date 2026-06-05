#!/usr/bin/env node

/**
 * Direct Watch Registration via MongoDB Connection
 * Registers watch in the same way the backend does
 */

const mongoose = require('mongoose');
const crypto = require('crypto');
require('dotenv').config();

// Models
const User = require('../models/User');
const Device = require('../models/Device');

const WATCH_SERIAL = 'RFAT411KY9X';
const WATCH_MODEL = 'SM-R870';
const PATIENT_EMAIL = 'patient@demo.com';

async function registerWatch() {
  try {
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('  SAMSUNG GALAXY WATCH 6 - QUICK REGISTRATION');
    console.log('═══════════════════════════════════════════════════════════\n');

    // Connection with longer timeout
    console.log('🔌 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 30000,
      connectTimeoutMS: 30000,
      socketTimeoutMS: 45000,
    });
    console.log('   ✅ Connected to MongoDB\n');

    // Step 1: Find or create patient
    console.log(`👤 Setting up patient: ${PATIENT_EMAIL}`);
    
    let patient = await User.findOne({ email: PATIENT_EMAIL });
    
    if (!patient) {
      console.log('   Creating new patient account...');
      patient = new User({
        name: 'Demo Patient',
        email: PATIENT_EMAIL,
        password: PATIENT_EMAIL + '123',  // Simple password
        role: 'patient',
        phone: '555-0100',
        profileCompleted: true
      });
      await patient.save();
      console.log('   ✅ Patient account created');
    } else {
      console.log('   ✅ Patient account found');
    }

    // Step 2: Register watch device
    console.log(`\n📱 Registering Samsung Watch...`);

    // Generate API Key
    const apiKey = crypto.randomBytes(32).toString('hex');
    const apiKeyPrefix = apiKey.substring(0, 8);
    const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex');

    // Check if device already exists
    let device = await Device.findOne({ 
      $and: [
        { patient: patient._id },
        { deviceId: WATCH_SERIAL }
      ]
    });

    if (!device) {
      device = new Device({
        name: `Samsung ${WATCH_MODEL}`,
        deviceId: WATCH_SERIAL,
        model: WATCH_MODEL,
        manufacturer: 'Samsung',
        platform: 'samsung_health',
        deviceType: 'smartwatch',
        patient: patient._id,
        apiKey: hashedKey,
        apiKeyPrefix: apiKeyPrefix,
        isActive: true,
        supportedMetrics: ['heart_rate', 'blood_pressure', 'spo2', 'stress', 'temperature', 'steps', 'calories'],
        realtimeEnabled: true
      });
      await device.save();
      console.log('   ✅ Watch device registered');
    } else {
      // Update existing device with new API key
      device.apiKey = hashedKey;
      device.apiKeyPrefix = apiKeyPrefix;
      device.isActive = true;
      device.realtimeEnabled = true;
      await device.save();
      console.log('   ✅ Watch device updated with new API Key');
    }

    // Display confirmation
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('\n✅ REGISTRATION COMPLETE\n');
    console.log('📋 WATCH CONFIGURATION:');
    console.log(`   Model: ${WATCH_MODEL}`);
    console.log(`   Serial: ${WATCH_SERIAL}`);
    console.log(`   Patient: ${PATIENT_EMAIL}`);
    console.log(`   Status: Active`);
    console.log(`   Platform: Samsung Health`);

    console.log('\n🔑 API KEY (SAVE THIS - NOT SHOWN AGAIN):');
    console.log(`\n   ${apiKey}\n`);
    console.log(`   Prefix: ${apiKeyPrefix}`);

    console.log('\n📱 WATCH APP CONFIGURATION:');
    console.log('   ─────────────────────────');
    console.log('   1. Open Cardio Sentinel app on watch');
    console.log('   2. Tap ⚙️ Settings');
    console.log('   3. Select "Backend Configuration"');
    console.log('   4. Enter:');
    console.log(`      • Server: http://localhost:5000`);
    console.log(`      • API Key: ${apiKey}`);
    console.log('      • Data Frequency: Continuous');
    console.log('   5. Tap "Save & Connect"');
    console.log('   6. Wait for "✓ Connected" status\n');

    console.log('🌐 VIEW LIVE DATA:');
    console.log('   • Dashboard: http://localhost:3000/live-dashboard');
    console.log('   • Admin: http://localhost:3000/admin');
    console.log('   • Patient: http://localhost:3000/patient/dashboard\n');

    console.log('═══════════════════════════════════════════════════════════\n');

    // Cleanup
    await mongoose.disconnect();
    process.exit(0);

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

// Run registration
registerWatch();
