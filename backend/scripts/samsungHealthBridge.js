/**
 * Samsung Health Bridge for CardioSentinel
 * 
 * This script demonstrates how to send Samsung Health data to CardioSentinel.
 * 
 * USE CASES:
 * 1. Run directly with Node.js for testing
 * 2. Use as reference for Tasker/Automate automation
 * 3. Integrate into a React Native/Flutter companion app
 * 
 * ANDROID AUTOMATION (Tasker/Automate):
 * - Use Health Connect plugin to read Samsung Health data
 * - Send HTTP POST to CardioSentinel API
 * - Schedule to run every few minutes
 */

const https = require('https');
const http = require('http');

// Configuration - Update these values
const CONFIG = {
  // CardioSentinel API endpoint
  API_URL: process.env.API_URL || 'http://localhost:5000',
  
  // Your device API key (from device registration)
  DEVICE_API_KEY: process.env.DEVICE_API_KEY || 'YOUR_DEVICE_API_KEY_HERE',
  
  // Sync interval in milliseconds
  SYNC_INTERVAL: 5000,
};

/**
 * Samsung Health data format example
 * This is what Samsung Health / Health Connect provides
 */
const sampleSamsungHealthData = {
  // Heart rate from Samsung Health
  heart_rate: {
    bpm: 72,
    timestamp: Date.now(),
    source: 'Samsung Galaxy Watch'
  },
  
  // Blood oxygen from Samsung Health
  spo2: {
    percentage: 98,
    timestamp: Date.now()
  },
  
  // Stress level (Samsung Health specific)
  stress_level: {
    score: 35, // 0-100
    timestamp: Date.now()
  },
  
  // Step count
  step_count: {
    count: 8543,
    timestamp: Date.now()
  },
  
  // Sleep data
  sleep_duration: {
    total_minutes: 420, // 7 hours
    deep_minutes: 90,
    light_minutes: 240,
    rem_minutes: 90,
    awake_minutes: 30
  },
  
  // Blood pressure (if available from BP monitor)
  blood_pressure: {
    systolic: 118,
    diastolic: 76,
    pulse: 72,
    timestamp: Date.now()
  },
  
  // Body temperature
  skin_temperature: {
    celsius: 36.5,
    timestamp: Date.now()
  },
  
  // Calories
  calories_burned: {
    active: 245,
    total: 1850,
    timestamp: Date.now()
  }
};

/**
 * Transform Samsung Health format to CardioSentinel format
 */
function transformSamsungData(samsungData) {
  return {
    // Map Samsung Health fields to our format
    heart_rate: samsungData.heart_rate?.bpm,
    spo2: samsungData.spo2?.percentage,
    stress_level: samsungData.stress_level?.score,
    step_count: samsungData.step_count?.count,
    sleep_duration: samsungData.sleep_duration?.total_minutes ? 
      samsungData.sleep_duration.total_minutes / 60 : null, // Convert to hours
    skin_temperature: samsungData.skin_temperature?.celsius,
    blood_pressure: samsungData.blood_pressure ? {
      systolic: samsungData.blood_pressure.systolic,
      diastolic: samsungData.blood_pressure.diastolic
    } : null,
    calories: samsungData.calories_burned?.active,
    timestamp: new Date().toISOString()
  };
}

/**
 * Send data to CardioSentinel API
 */
async function sendToCardioSentinel(data) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${CONFIG.API_URL}/api/devices/ingest`);
    const isHttps = url.protocol === 'https:';
    const client = isHttps ? https : http;
    
    const payload = JSON.stringify({ data });
    
    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'X-Device-Key': CONFIG.DEVICE_API_KEY
      }
    };

    const req = client.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(body);
          if (response.success) {
            resolve(response);
          } else {
            reject(new Error(response.message || 'API error'));
          }
        } catch (e) {
          reject(new Error(`Invalid response: ${body}`));
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

/**
 * Simulate reading from Samsung Health
 * In a real app, this would use Health Connect API
 */
function readSamsungHealth() {
  // Simulate realistic variations
  const baseData = { ...sampleSamsungHealthData };
  
  // Add realistic variations
  baseData.heart_rate.bpm = 65 + Math.floor(Math.random() * 20);
  baseData.spo2.percentage = 96 + Math.floor(Math.random() * 4);
  baseData.stress_level.score = 20 + Math.floor(Math.random() * 40);
  baseData.step_count.count += Math.floor(Math.random() * 100);
  baseData.skin_temperature.celsius = 36.2 + Math.random() * 0.8;
  baseData.blood_pressure.systolic = 110 + Math.floor(Math.random() * 20);
  baseData.blood_pressure.diastolic = 70 + Math.floor(Math.random() * 15);
  
  return baseData;
}

/**
 * Format data for console display
 */
function formatDataForDisplay(data) {
  return `HR: ${data.heart_rate || '-'} bpm | ` +
         `SpO2: ${data.spo2 || '-'}% | ` +
         `Stress: ${data.stress_level || '-'}% | ` +
         `Steps: ${data.step_count || '-'} | ` +
         `Temp: ${data.skin_temperature?.toFixed(1) || '-'}°C`;
}

/**
 * Main sync loop
 */
async function startSync() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('     ⌚ Samsung Health Bridge for CardioSentinel');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`📡 API: ${CONFIG.API_URL}`);
  console.log(`🔑 Key: ${CONFIG.DEVICE_API_KEY.substring(0, 8)}...`);
  console.log(`⏱️  Interval: ${CONFIG.SYNC_INTERVAL}ms`);
  console.log('───────────────────────────────────────────────────────────');
  console.log('Press Ctrl+C to stop\n');

  if (CONFIG.DEVICE_API_KEY === 'YOUR_DEVICE_API_KEY_HERE') {
    console.log('⚠️  WARNING: Using default API key. Please set DEVICE_API_KEY.');
    console.log('   Register a device first: POST /api/devices/register\n');
  }

  let syncCount = 0;

  const sync = async () => {
    try {
      // Read data from Samsung Health (simulated)
      const samsungData = readSamsungHealth();
      
      // Transform to CardioSentinel format
      const transformedData = transformSamsungData(samsungData);
      
      // Send to API
      const result = await sendToCardioSentinel(transformedData);
      
      syncCount++;
      const timestamp = new Date().toLocaleTimeString();
      console.log(`✅ [${timestamp}] #${syncCount} | ${formatDataForDisplay(transformedData)}`);
      
    } catch (error) {
      console.error(`❌ Sync failed: ${error.message}`);
    }
  };

  // Initial sync
  await sync();

  // Start interval
  setInterval(sync, CONFIG.SYNC_INTERVAL);
}

// Run if executed directly
if (require.main === module) {
  // Parse command line args
  process.argv.slice(2).forEach(arg => {
    const [key, value] = arg.replace('--', '').split('=');
    if (key === 'key' || key === 'api-key') {
      CONFIG.DEVICE_API_KEY = value;
    } else if (key === 'url' || key === 'api-url') {
      CONFIG.API_URL = value;
    } else if (key === 'interval') {
      CONFIG.SYNC_INTERVAL = parseInt(value, 10);
    }
  });

  startSync().catch(console.error);
}

module.exports = {
  CONFIG,
  transformSamsungData,
  sendToCardioSentinel,
  startSync
};
