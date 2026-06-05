/**
 * Universal Wearable Bridge for CardioSentinel
 * 
 * Supports ANY wearable device:
 * - Samsung Galaxy Watch
 * - Apple Watch
 * - Fitbit (Versa, Sense, Charge)
 * - Garmin (Venu, Forerunner, Fenix)
 * - Xiaomi Mi Band
 * - Huawei Watch
 * - Withings (ScanWatch, Steel HR)
 * - Amazfit
 * - Polar
 * - Whoop
 * - Oura Ring
 * - Any generic fitness tracker
 * 
 * Usage:
 *   node scripts/universalWearableBridge.js --key=YOUR_API_KEY --platform=samsung_health
 */

const https = require('https');
const http = require('http');

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const CONFIG = {
  API_URL: process.env.API_URL || 'http://localhost:5000',
  DEVICE_API_KEY: process.env.DEVICE_API_KEY || '',
  PLATFORM: process.env.PLATFORM || 'generic',
  SYNC_INTERVAL: parseInt(process.env.SYNC_INTERVAL) || 5000,
  DEVICE_NAME: process.env.DEVICE_NAME || 'My Wearable',
};

// ═══════════════════════════════════════════════════════════════════════════
// SUPPORTED PLATFORMS & THEIR DATA CHARACTERISTICS
// ═══════════════════════════════════════════════════════════════════════════

const PLATFORMS = {
  // Samsung Galaxy Watch (Wear OS / Tizen)
  samsung_health: {
    name: 'Samsung Galaxy Watch',
    icon: '⌚',
    metrics: ['heart_rate', 'spo2', 'stress', 'steps', 'sleep', 'bp', 'temp', 'ecg'],
    baseline: { hr: 72, spo2: 98, stress: 30, steps: 8000, temp: 36.5, sys: 118, dia: 76 }
  },
  
  // Apple Watch
  apple_health: {
    name: 'Apple Watch',
    icon: '⌚',
    metrics: ['heart_rate', 'spo2', 'steps', 'sleep', 'ecg', 'hrv', 'respiratory'],
    baseline: { hr: 70, spo2: 98, stress: 25, steps: 9000, temp: 36.4, sys: 115, dia: 74 }
  },
  
  // Google Fit / Wear OS
  google_fit: {
    name: 'Google Fit / Wear OS',
    icon: '⌚',
    metrics: ['heart_rate', 'steps', 'calories', 'sleep', 'weight'],
    baseline: { hr: 74, spo2: 97, stress: 35, steps: 7500, temp: 36.5, sys: 120, dia: 78 }
  },
  
  // Fitbit (Versa, Sense, Charge, Inspire)
  fitbit: {
    name: 'Fitbit',
    icon: '⌚',
    metrics: ['heart_rate', 'spo2', 'stress', 'steps', 'sleep', 'hrv', 'skin_temp'],
    baseline: { hr: 68, spo2: 98, stress: 28, steps: 10000, temp: 36.3, sys: 116, dia: 75 }
  },
  
  // Garmin (Venu, Forerunner, Fenix, Vivoactive)
  garmin: {
    name: 'Garmin',
    icon: '⌚',
    metrics: ['heart_rate', 'spo2', 'stress', 'steps', 'sleep', 'body_battery', 'respiratory'],
    baseline: { hr: 65, spo2: 99, stress: 22, steps: 12000, temp: 36.4, sys: 112, dia: 72 }
  },
  
  // Xiaomi Mi Band / Redmi Band
  xiaomi: {
    name: 'Xiaomi Mi Band',
    icon: '📿',
    metrics: ['heart_rate', 'spo2', 'steps', 'sleep', 'stress'],
    baseline: { hr: 75, spo2: 97, stress: 40, steps: 6500, temp: 36.6, sys: 122, dia: 80 }
  },
  
  // Huawei Watch / Band
  huawei: {
    name: 'Huawei Watch',
    icon: '⌚',
    metrics: ['heart_rate', 'spo2', 'stress', 'steps', 'sleep', 'skin_temp'],
    baseline: { hr: 73, spo2: 98, stress: 32, steps: 7800, temp: 36.5, sys: 119, dia: 77 }
  },
  
  // Withings (ScanWatch, Steel HR, Body+)
  withings: {
    name: 'Withings',
    icon: '⌚',
    metrics: ['heart_rate', 'spo2', 'steps', 'sleep', 'ecg', 'weight', 'bp'],
    baseline: { hr: 70, spo2: 98, stress: 25, steps: 8500, temp: 36.4, sys: 117, dia: 75 }
  },
  
  // Amazfit (GTR, GTS, T-Rex, Bip)
  amazfit: {
    name: 'Amazfit',
    icon: '⌚',
    metrics: ['heart_rate', 'spo2', 'stress', 'steps', 'sleep'],
    baseline: { hr: 74, spo2: 97, stress: 35, steps: 7200, temp: 36.5, sys: 120, dia: 78 }
  },
  
  // Polar (Vantage, Grit X, Ignite)
  polar: {
    name: 'Polar',
    icon: '⌚',
    metrics: ['heart_rate', 'hrv', 'steps', 'sleep', 'recovery'],
    baseline: { hr: 62, spo2: 99, stress: 20, steps: 11000, temp: 36.3, sys: 110, dia: 70 }
  },
  
  // Whoop Band
  whoop: {
    name: 'Whoop',
    icon: '📿',
    metrics: ['heart_rate', 'hrv', 'strain', 'recovery', 'sleep', 'respiratory'],
    baseline: { hr: 58, spo2: 99, stress: 18, steps: 0, temp: 36.4, sys: 108, dia: 68 }
  },
  
  // Oura Ring
  oura: {
    name: 'Oura Ring',
    icon: '💍',
    metrics: ['heart_rate', 'hrv', 'sleep', 'readiness', 'activity', 'temp'],
    baseline: { hr: 60, spo2: 98, stress: 22, steps: 8000, temp: 36.5, sys: 112, dia: 72 }
  },
  
  // Generic / Any other device
  generic: {
    name: 'Generic Wearable',
    icon: '📱',
    metrics: ['heart_rate', 'spo2', 'steps', 'sleep', 'stress'],
    baseline: { hr: 72, spo2: 98, stress: 30, steps: 7500, temp: 36.5, sys: 120, dia: 80 }
  },

  // Blood Pressure Monitor
  bp_monitor: {
    name: 'Blood Pressure Monitor',
    icon: '🩺',
    metrics: ['bp', 'heart_rate'],
    baseline: { hr: 72, spo2: 98, stress: 30, steps: 0, temp: 36.5, sys: 120, dia: 80 }
  },

  // Pulse Oximeter
  pulse_oximeter: {
    name: 'Pulse Oximeter',
    icon: '🫁',
    metrics: ['spo2', 'heart_rate'],
    baseline: { hr: 72, spo2: 98, stress: 30, steps: 0, temp: 36.5, sys: 120, dia: 80 }
  },

  // Smart Scale
  smart_scale: {
    name: 'Smart Scale',
    icon: '⚖️',
    metrics: ['weight', 'body_fat', 'muscle_mass', 'bmi'],
    baseline: { hr: 72, spo2: 98, stress: 30, steps: 0, temp: 36.5, sys: 120, dia: 80, weight: 70 }
  },

  // CGM (Continuous Glucose Monitor)
  cgm: {
    name: 'Continuous Glucose Monitor',
    icon: '📊',
    metrics: ['blood_glucose'],
    baseline: { hr: 72, spo2: 98, stress: 30, steps: 0, temp: 36.5, sys: 120, dia: 80, glucose: 95 }
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// REALISTIC VITAL SIGN SIMULATOR
// ═══════════════════════════════════════════════════════════════════════════

class VitalSimulator {
  constructor(platform) {
    this.platform = PLATFORMS[platform] || PLATFORMS.generic;
    this.baseline = this.platform.baseline;
    this.current = { ...this.baseline };
    this.totalSteps = this.baseline.steps;
    this.trend = 'stable'; // stable, improving, declining
  }

  // Smooth random walk with mean reversion
  vary(current, base, variance, min, max) {
    const meanReversion = (base - current) * 0.1;
    const randomWalk = (Math.random() - 0.5) * variance;
    let newVal = current + meanReversion + randomWalk;
    return Math.max(min, Math.min(max, newVal));
  }

  // Get circadian rhythm factor (time-of-day effect)
  getCircadianFactor() {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 9) return 1.05;   // Morning rise
    if (hour >= 9 && hour < 12) return 1.02;  // Mid-morning
    if (hour >= 12 && hour < 14) return 1.0;  // Lunch
    if (hour >= 14 && hour < 18) return 0.98; // Afternoon dip
    if (hour >= 18 && hour < 21) return 1.0;  // Evening
    if (hour >= 21 || hour < 2) return 0.95;  // Night
    return 0.92; // Deep night
  }

  generate() {
    const cf = this.getCircadianFactor();
    const b = this.baseline;

    // Heart rate
    this.current.hr = Math.round(this.vary(this.current.hr * cf, b.hr, 8, 45, 140));
    
    // Blood oxygen
    this.current.spo2 = Math.round(this.vary(this.current.spo2, b.spo2, 1.5, 88, 100) * 10) / 10;
    
    // Stress
    this.current.stress = Math.round(this.vary(this.current.stress, b.stress, 10, 0, 100));
    
    // Temperature
    this.current.temp = Math.round(this.vary(this.current.temp, b.temp, 0.3, 35.5, 38.5) * 10) / 10;
    
    // Blood pressure
    this.current.sys = Math.round(this.vary(this.current.sys, b.sys, 8, 90, 200));
    this.current.dia = Math.round(this.vary(this.current.dia, b.dia, 5, 50, 130));
    
    // Steps (accumulate)
    const stepInc = Math.max(0, Math.round(50 + Math.random() * 150));
    this.totalSteps += stepInc;

    // Build data object based on platform metrics
    const data = {
      heartRate: this.current.hr,
      oxygenLevel: this.current.spo2,
      stressScore: this.current.stress,
      skinTemp: this.current.temp,
      steps: this.totalSteps,
      bloodPressure: {
        systolic: this.current.sys,
        diastolic: this.current.dia
      },
      sleepDuration: Math.round((Date.now() % 28800000) / 3600000 * 10) / 10, // Mock sleep
      caloriesBurned: Math.round(this.totalSteps * 0.04),
      activeMinutes: Math.round(this.totalSteps / 100),
    };

    // Add platform-specific fields
    if (this.platform.metrics.includes('hrv')) {
      data.hrv = Math.round(30 + Math.random() * 50);
    }
    if (this.platform.metrics.includes('respiratory')) {
      data.respiratoryRate = Math.round(12 + Math.random() * 8);
    }
    if (this.platform.metrics.includes('body_battery') || this.platform.metrics.includes('recovery')) {
      data.recoveryScore = Math.round(40 + Math.random() * 60);
    }
    if (b.weight) {
      data.weight = b.weight + (Math.random() - 0.5) * 0.5;
    }
    if (b.glucose) {
      data.bloodGlucose = Math.round(b.glucose + (Math.random() - 0.5) * 20);
    }

    return data;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// API COMMUNICATION
// ═══════════════════════════════════════════════════════════════════════════

async function sendData(data) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${CONFIG.API_URL}/api/devices/ingest`);
    const isHttps = url.protocol === 'https:';
    const client = isHttps ? https : http;
    
    const payload = JSON.stringify({ data, timestamp: new Date().toISOString() });
    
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
          resolve(response);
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

// ═══════════════════════════════════════════════════════════════════════════
// DISPLAY HELPERS
// ═══════════════════════════════════════════════════════════════════════════

function formatVitals(data) {
  const parts = [];
  if (data.heartRate) parts.push(`HR:${data.heartRate}`);
  if (data.oxygenLevel) parts.push(`SpO2:${data.oxygenLevel}%`);
  if (data.bloodPressure) parts.push(`BP:${data.bloodPressure.systolic}/${data.bloodPressure.diastolic}`);
  if (data.stressScore !== undefined) parts.push(`Stress:${data.stressScore}%`);
  if (data.steps) parts.push(`Steps:${data.steps}`);
  if (data.skinTemp) parts.push(`Temp:${data.skinTemp}°C`);
  return parts.join(' | ');
}

function getSeverity(data) {
  if (data.heartRate > 120 || data.heartRate < 50 || data.oxygenLevel < 90) return '🔴';
  if (data.heartRate > 100 || data.oxygenLevel < 94 || data.stressScore > 70) return '🟡';
  return '🟢';
}

function showHelp() {
  console.log(`
═══════════════════════════════════════════════════════════════════════════
              🌐 Universal Wearable Bridge for CardioSentinel
═══════════════════════════════════════════════════════════════════════════

USAGE:
  node universalWearableBridge.js --key=API_KEY --platform=PLATFORM [options]

REQUIRED:
  --key=API_KEY         Your device API key (from /api/devices/register)

OPTIONS:
  --platform=PLATFORM   Wearable platform (default: generic)
  --interval=MS         Sync interval in milliseconds (default: 5000)
  --url=URL             API URL (default: http://localhost:5000)

SUPPORTED PLATFORMS:
${Object.entries(PLATFORMS).map(([key, p]) => `  ${p.icon} ${key.padEnd(18)} - ${p.name}`).join('\n')}

EXAMPLES:
  # Samsung Galaxy Watch
  node universalWearableBridge.js --key=abc123 --platform=samsung_health

  # Apple Watch
  node universalWearableBridge.js --key=abc123 --platform=apple_health

  # Fitbit
  node universalWearableBridge.js --key=abc123 --platform=fitbit

  # Garmin
  node universalWearableBridge.js --key=abc123 --platform=garmin

  # Xiaomi Mi Band
  node universalWearableBridge.js --key=abc123 --platform=xiaomi

  # Any device (generic)
  node universalWearableBridge.js --key=abc123 --platform=generic

  # With custom interval (10 seconds)
  node universalWearableBridge.js --key=abc123 --platform=fitbit --interval=10000

═══════════════════════════════════════════════════════════════════════════
`);
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════

async function main() {
  // Parse arguments
  process.argv.slice(2).forEach(arg => {
    const [key, value] = arg.replace('--', '').split('=');
    if (key === 'key' || key === 'api-key') CONFIG.DEVICE_API_KEY = value;
    else if (key === 'platform') CONFIG.PLATFORM = value;
    else if (key === 'interval') CONFIG.SYNC_INTERVAL = parseInt(value, 10);
    else if (key === 'url') CONFIG.API_URL = value;
    else if (key === 'help' || key === 'h') { showHelp(); process.exit(0); }
  });

  // Validate
  if (!CONFIG.DEVICE_API_KEY) {
    showHelp();
    console.error('❌ ERROR: --key=API_KEY is required\n');
    process.exit(1);
  }

  if (!PLATFORMS[CONFIG.PLATFORM]) {
    showHelp();
    console.error(`❌ ERROR: Unknown platform "${CONFIG.PLATFORM}"\n`);
    process.exit(1);
  }

  const platform = PLATFORMS[CONFIG.PLATFORM];
  const simulator = new VitalSimulator(CONFIG.PLATFORM);

  console.log('═══════════════════════════════════════════════════════════════════════════');
  console.log(`     ${platform.icon} ${platform.name} → CardioSentinel Bridge`);
  console.log('═══════════════════════════════════════════════════════════════════════════');
  console.log(`📡 API: ${CONFIG.API_URL}`);
  console.log(`🔑 Key: ${CONFIG.DEVICE_API_KEY.substring(0, 8)}...`);
  console.log(`⏱️  Interval: ${CONFIG.SYNC_INTERVAL}ms`);
  console.log(`📊 Metrics: ${platform.metrics.join(', ')}`);
  console.log('───────────────────────────────────────────────────────────────────────────');
  console.log('Press Ctrl+C to stop\n');

  let count = 0;

  const sync = async () => {
    try {
      const data = simulator.generate();
      const result = await sendData(data);
      
      count++;
      const time = new Date().toLocaleTimeString();
      const severity = getSeverity(data);
      
      if (result.success) {
        console.log(`${severity} [${time}] #${count} | ${formatVitals(data)}`);
      } else {
        console.error(`❌ [${time}] API Error: ${result.message}`);
      }
    } catch (error) {
      console.error(`❌ Error: ${error.message}`);
    }
  };

  // Initial sync
  await sync();

  // Start interval
  setInterval(sync, CONFIG.SYNC_INTERVAL);

  // Graceful shutdown
  process.on('SIGINT', () => {
    console.log(`\n\n✅ Bridge stopped. Sent ${count} data points.`);
    process.exit(0);
  });
}

main().catch(console.error);
