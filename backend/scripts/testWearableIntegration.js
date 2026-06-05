#!/usr/bin/env node
/**
 * backend/scripts/testWearableIntegration.js
 * 
 * This script demonstrates the complete wearable data integration flow:
 * 1. Ingest wearable data from a device
 * 2. Fetch the latest wearable data
 * 3. Get historical wearable data
 * 4. Watch real-time updates via Socket.IO
 * 
 * Usage: node scripts/testWearableIntegration.js <authToken> <patientId>
 */

const http = require('http');
const { io } = require('socket.io-client');

const API_BASE = process.env.API_BASE || 'http://localhost:5000/api';
const SOCKET_BASE = API_BASE.replace('/api', '');

const authToken = process.argv[2];
const patientId = process.argv[3] || '507f1f77bcf86cd799439011'; // Example MongoDB ID

if (!authToken) {
  console.error('Usage: node testWearableIntegration.js <authToken> [patientId]');
  process.exit(1);
}

const headers = {
  'Authorization': `Bearer ${authToken}`,
  'Content-Type': 'application/json'
};

/**
 * Test 1: Ingest wearable data
 */
async function testIngestWearableData() {
  console.log('\n[TEST 1] Ingesting wearable data...\n');
  
  const wearableData = {
    patientId,
    deviceId: 'smartwatch-001',
    deviceType: 'smartwatch',
    data: {
      heartRate: 72,
      oxygenLevel: 98,
      steps: 8234,
      sleepDuration: 7.5,
      stressScore: 35,
      skinTemp: 36.4,
      bloodPressure: {
        systolic: 120,
        diastolic: 80
      },
      caloriesBurned: 450,
      activeMinutes: 45
    }
  };

  return new Promise((resolve) => {
    const data = JSON.stringify(wearableData);
    const url = new URL(`${API_BASE}/wearable/ingest`);
    
    const options = {
      hostname: url.hostname,
      port: url.port || 80,
      path: url.pathname + url.search,
      method: 'POST',
      headers: {
        ...headers,
        'Content-Length': data.length
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(body);
          if (result.success) {
            console.log('✓ Wearable data ingested successfully');
            console.log(`  Device: ${wearableData.deviceType}`);
            console.log(`  Heart Rate: ${wearableData.data.heartRate} bpm`);
            console.log(`  SpO2: ${wearableData.data.oxygenLevel}%`);
            console.log(`  Steps: ${wearableData.data.steps}`);
            resolve(result.data);
          } else {
            console.error('✗ Failed to ingest:', result.message);
            resolve(null);
          }
        } catch (e) {
          console.error('✗ Parse error:', e.message);
          resolve(null);
        }
      });
    });

    req.on('error', (err) => {
      console.error('✗ Request error:', err.message);
      resolve(null);
    });

    req.write(data);
    req.end();
  });
}

/**
 * Test 2: Fetch latest wearable data
 */
async function testFetchLatestWearable() {
  console.log('\n[TEST 2] Fetching latest wearable data...\n');
  
  return new Promise((resolve) => {
    const url = new URL(`${API_BASE}/wearable/latest/${patientId}`);
    
    const options = {
      hostname: url.hostname,
      port: url.port || 80,
      path: url.pathname + url.search,
      method: 'GET',
      headers
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(body);
          if (result.success && result.data) {
            console.log('✓ Latest wearable data retrieved:');
            console.log(`  Heart Rate: ${result.data.heartRate} bpm`);
            console.log(`  SpO2: ${result.data.oxygenSaturation}%`);
            console.log(`  Steps: ${result.data.steps}`);
            console.log(`  Stress: ${result.data.stressScore}%`);
            console.log(`  Timestamp: ${result.data.timestamp}`);
            resolve(result.data);
          } else {
            console.error('✗ No data found:', result.message);
            resolve(null);
          }
        } catch (e) {
          console.error('✗ Parse error:', e.message);
          resolve(null);
        }
      });
    });

    req.on('error', (err) => {
      console.error('✗ Request error:', err.message);
      resolve(null);
    });

    req.end();
  });
}

/**
 * Test 3: Fetch wearable history
 */
async function testFetchWearableHistory() {
  console.log('\n[TEST 3] Fetching wearable data history (last 24 hours)...\n');
  
  return new Promise((resolve) => {
    const url = new URL(`${API_BASE}/wearable/history/${patientId}?hours=24&limit=10`);
    
    const options = {
      hostname: url.hostname,
      port: url.port || 80,
      path: url.pathname + url.search,
      method: 'GET',
      headers
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(body);
          if (result.success) {
            console.log(`✓ Retrieved ${result.count} records from last ${result.hours} hours`);
            if (result.data.length > 0) {
              console.log(`  Sample (most recent):`);
              const sample = result.data[0];
              console.log(`    Heart Rate: ${sample.heartRate} bpm`);
              console.log(`    SpO2: ${sample.oxygenSaturation}%`);
              console.log(`    Steps: ${sample.steps}`);
              console.log(`    Timestamp: ${sample.timestamp}`);
            }
            resolve(result.data);
          } else {
            console.error('✗ Failed to fetch history:', result.message);
            resolve(null);
          }
        } catch (e) {
          console.error('✗ Parse error:', e.message);
          resolve(null);
        }
      });
    });

    req.on('error', (err) => {
      console.error('✗ Request error:', err.message);
      resolve(null);
    });

    req.end();
  });
}

/**
 * Test 4: Listen for real-time Socket.IO events
 */
async function testSocketIOListener() {
  console.log('\n[TEST 4] Listening for real-time wearable updates via Socket.IO...\n');
  
  return new Promise((resolve) => {
    const socket = io(SOCKET_BASE, {
      extraHeaders: {
        'Authorization': `Bearer ${authToken}`
      },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5
    });

    socket.on('connect', () => {
      console.log('✓ Connected to Socket.IO server');
      console.log('  Waiting for wearable_update events...');
      console.log('  (Ingest more data to trigger events)\n');
    });

    socket.on('wearable_update', (update) => {
      if (update?.data) {
        console.log('📡 Received wearable_update event:');
        console.log(`  Device: ${update.deviceType}`);
        console.log(`  Heart Rate: ${update.data.heartRate} bpm`);
        console.log(`  SpO2: ${update.data.oxygenLevel}%`);
        console.log(`  Timestamp: ${update.timestamp}\n`);
      }
    });

    socket.on('disconnect', () => {
      console.log('✓ Disconnected from Socket.IO server');
      resolve();
    });

    // Auto-disconnect after 30 seconds
    setTimeout(() => {
      socket.disconnect();
    }, 30000);
  });
}

/**
 * Run all tests
 */
async function runTests() {
  console.log('═══════════════════════════════════════════════════');
  console.log('  Wearable Integration Test Suite');
  console.log('═══════════════════════════════════════════════════');
  console.log(`API Base: ${API_BASE}`);
  console.log(`Patient ID: ${patientId}`);

  try {
    // Test 1: Ingest
    const ingested = await testIngestWearableData();
    await new Promise(r => setTimeout(r, 1000)); // Wait 1s

    // Test 2: Fetch latest
    const latest = await testFetchLatestWearable();
    await new Promise(r => setTimeout(r, 1000)); // Wait 1s

    // Test 3: Fetch history
    const history = await testFetchWearableHistory();
    await new Promise(r => setTimeout(r, 1000)); // Wait 1s

    // Test 4: Socket.IO (runs for 30s)
    console.log('\n[TEST 4] Socket.IO Real-Time Updates');
    await testSocketIOListener();

    console.log('\n═══════════════════════════════════════════════════');
    console.log('  ✓ All tests completed');
    console.log('═══════════════════════════════════════════════════\n');
    process.exit(0);
  } catch (err) {
    console.error('Test suite error:', err.message);
    process.exit(1);
  }
}

runTests();
