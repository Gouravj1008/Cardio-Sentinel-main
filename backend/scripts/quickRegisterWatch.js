#!/usr/bin/env node

/**
 * Quick Watch Registration - No Interactive Input Needed
 * Registers Samsung Watch directly with mongodb
 */

const mongoose = require('mongoose');
const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Device = require('../models/Device');

async function registerWatchDirect() {
  try {
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('  SAMSUNG GALAXY WATCH 6 - QUICK REGISTRATION');
    console.log('═══════════════════════════════════════════════════════════\n');

    // Connect to MongoDB
    console.log('🔌 Connecting to database...');
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/cardio-sentinel', {
      serverSelectionTimeoutMS: 30000,
      connectTimeoutMS: 30000
    });
    console.log('✅ Connected to MongoDB\n');

    // Step 1: Find or create patient
    console.log('👤 Setting up patient account...');
    const patientEmail = 'patient@demo.com';
    
    let patient = await User.findOne({ email: patientEmail });
    
    if (!patient) {
      console.log(`   Creating patient: ${patientEmail}`);
      patient = new User({
        name: 'Demo Patient',
        email: patientEmail,
        phone: '555-0100',
        password: 'Password123!',
        role: 'patient',
        medicalHistory: {
          conditions: [],
          medications: [],
          allergies: []
        }
      });
      await patient.save();
      console.log('   ✅ Patient created');
    } else {
      console.log(`   ✅ Patient found: ${patient.name}`);
    }

    // Step 2: Register watch device
    console.log('\n📱 Registering Samsung Watch...');
    
    const watchSerial = 'RFAT411KY9X';
    const watchModel = 'SM-R870';
    const watchName = `Samsung ${watchModel} (${watchSerial})`;
    
    // Check if already registered
    let device = await Device.findOne({ deviceId: watchSerial });
    
    if (device) {
      console.log(`   ⚠️  Watch already registered`);
      console.log(`   📋 Device ID: ${device._id}`);
      console.log(`   🔑 API Key Prefix: ${device.apiKeyPrefix}...`);
    } else {
      // Generate new API key
      const apiKey = crypto.randomBytes(32).toString('hex');
      const hashedKey = crypto.createHash('sha256').update(apiKey).digest('hex');
      const keyPrefix = apiKey.substring(0, 8);
      
      device = new Device({
        name: watchName,
        deviceId: watchSerial,
        model: watchModel,
        manufacturer: 'Samsung',
        platform: 'samsung_health',
        deviceType: 'smartwatch',
        patient: patient._id,
        apiKey: hashedKey,
        apiKeyPrefix: keyPrefix,
        isActive: true,
        supportedMetrics: ['heart_rate', 'blood_pressure', 'spo2', 'stress', 'temperature', 'steps', 'calories'],
        realtimeEnabled: true
      });
      
      await device.save();
      console.log(`   ✅ Watch registered successfully`);
      console.log(`   📋 Device ID: ${device._id}`);
      console.log(`   🔑 API Key: ${apiKey}`);
      console.log('\n⚠️  IMPORTANT: Save this API Key - it will not be shown again!\n');
    }

    // Step 3: Display configuration
    console.log('═══════════════════════════════════════════════════════════');
    console.log('\n✅ REGISTRATION COMPLETE\n');
    console.log('📋 WATCH CONFIGURATION:');
    console.log(`   Model: ${watchModel}`);
    console.log(`   Serial: ${watchSerial}`);
    console.log(`   Patient: ${patient.name} (${patient.email})`);
    console.log(`   Status: Active`);

    console.log('\n📝 NEXT STEPS:');
    console.log('   1. Go to your Samsung Watch settings');
    console.log('   2. Open Cardio Sentinel companion app');
    console.log('   3. Go to Settings → Backend Configuration');
    console.log('   4. Enter:');
    console.log(`      • Server: http://localhost:5000 (or your server)`);
    console.log(`      • API Key: (copy from above)`);
    console.log('   5. Data Frequency: Continuous');
    console.log('   6. Tap "Save & Connect"');
    console.log('   7. Wait for "✓ Connected" status\n');

    console.log('📊 TEST DATA:');
    console.log('   To simulate watch data:');
    console.log('   .\\scripts\\testRealData.ps1');
    console.log('   Or visit: http://localhost:3000/live-dashboard\n');

    console.log('═══════════════════════════════════════════════════════════\n');

    await mongoose.connection.close();
    console.log('✅ Ready! Backend is listening on port 5000.\n');

  } catch (error) {
    console.error('\n❌ Registration failed:', error.message);
    if (error.stack) console.error(error.stack);
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
}

registerWatchDirect();
