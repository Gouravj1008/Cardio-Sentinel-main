/**
 * Quick Test Script for Device Registration
 * Run: node scripts/testDeviceSetup.js
 */

const axios = require('axios');
const API = 'http://localhost:5000/api';

async function main() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('     🔧 CardioSentinel Device Setup Test');
  console.log('═══════════════════════════════════════════════════════════\n');

  try {
    // Step 1: Register a new test user
    console.log('1️⃣  Creating test patient account...');
    let token;
    
    try {
      const regRes = await axios.post(`${API}/auth/register`, {
        name: 'Wearable Test User',
        email: `wearable_test_${Date.now()}@demo.com`,
        password: 'test123456',
        phone: '555-0100',
        role: 'patient'
      });
      token = regRes.data.token;
      console.log('   ✅ New user created!');
    } catch (e) {
      console.log('   ⚠️  Registration failed:', e.response?.data?.message || e.message);
      throw e;
    }

    // Step 2: Register devices for different platforms
    console.log('\n2️⃣  Registering wearable devices...\n');

    const platforms = [
      { name: 'My Samsung Galaxy Watch', platform: 'samsung_health', model: 'Galaxy Watch 5' },
      { name: 'My Fitbit Sense', platform: 'fitbit', model: 'Sense 2' },
      { name: 'My Garmin Venu', platform: 'garmin', model: 'Venu 2' },
    ];

    const registeredDevices = [];

    for (const device of platforms) {
      try {
        const res = await axios.post(`${API}/devices/register`, {
          name: device.name,
          platform: device.platform,
          deviceType: 'smartwatch',
          model: device.model,
          supportedMetrics: ['heart_rate', 'spo2', 'steps', 'stress', 'sleep']
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        registeredDevices.push({
          platform: device.platform,
          name: device.name,
          apiKey: res.data.data.apiKey,
          deviceId: res.data.data.deviceId
        });

        console.log(`   ✅ ${device.name} (${device.platform})`);
        console.log(`      API Key: ${res.data.data.apiKey}`);
        console.log('');
      } catch (e) {
        console.log(`   ❌ Failed to register ${device.name}: ${e.response?.data?.message || e.message}`);
      }
    }

    // Step 3: Test data ingestion
    if (registeredDevices.length > 0) {
      console.log('3️⃣  Testing data ingestion...\n');
      
      const testDevice = registeredDevices[0];
      const testData = {
        heartRate: 72,
        oxygenLevel: 98,
        stressScore: 30,
        steps: 5000,
        skinTemp: 36.5,
        bloodPressure: { systolic: 120, diastolic: 80 }
      };

      try {
        const ingestRes = await axios.post(`${API}/devices/ingest`, {
          data: testData,
          timestamp: new Date().toISOString()
        }, {
          headers: { 'X-Device-Key': testDevice.apiKey }
        });

        console.log(`   ✅ Data ingested successfully!`);
        console.log(`   📊 Metrics: ${ingestRes.data.data?.metrics?.join(', ') || 'all'}`);
      } catch (e) {
        console.log(`   ❌ Ingestion failed: ${e.response?.data?.message || e.message}`);
      }
    }

    // Summary
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('     📋 SUMMARY - Copy these API keys!');
    console.log('═══════════════════════════════════════════════════════════\n');
    
    registeredDevices.forEach(d => {
      console.log(`${d.platform}:`);
      console.log(`  API Key: ${d.apiKey}`);
      console.log('');
    });

    console.log('───────────────────────────────────────────────────────────');
    console.log('To run the universal bridge with any of these devices:\n');
    if (registeredDevices.length > 0) {
      console.log(`  node scripts/universalWearableBridge.js --key=${registeredDevices[0].apiKey} --platform=${registeredDevices[0].platform}`);
    }
    console.log('\n═══════════════════════════════════════════════════════════\n');

  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

main();
