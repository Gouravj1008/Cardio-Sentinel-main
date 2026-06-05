/**
 * Wearable Device Simulator for CardioSentinel
 * 
 * Simulates realistic health data from a smartwatch/fitness tracker
 * and sends it to the backend API at configurable intervals.
 * 
 * Usage:
 *   node scripts/wearableSimulator.js [options]
 * 
 * Options:
 *   --email=user@example.com   User email to authenticate
 *   --password=password        User password
 *   --interval=3000            Data send interval in ms (default: 3000)
 *   --scenario=normal          Health scenario: normal, athletic, stressed, unhealthy, critical
 *   --duration=0               Duration in seconds (0 = run forever)
 */

const axios = require('axios');

// Configuration
const CONFIG = {
  API_BASE_URL: process.env.API_URL || 'http://localhost:5000/api',
  DEFAULT_INTERVAL: 3000, // 3 seconds
  DEFAULT_SCENARIO: 'normal',
};

// Parse command line arguments
function parseArgs() {
  const args = {
    email: null,
    password: null,
    interval: CONFIG.DEFAULT_INTERVAL,
    scenario: CONFIG.DEFAULT_SCENARIO,
    duration: 0,
  };

  process.argv.slice(2).forEach(arg => {
    const [key, value] = arg.replace('--', '').split('=');
    if (key === 'interval' || key === 'duration') {
      args[key] = parseInt(value, 10);
    } else {
      args[key] = value;
    }
  });

  return args;
}

// Health profile scenarios with baseline values and variation ranges
const HEALTH_SCENARIOS = {
  normal: {
    name: 'Normal Adult',
    description: 'Healthy adult with normal vital signs',
    baseline: {
      heartRate: { base: 72, variance: 8, min: 60, max: 85 },
      oxygenLevel: { base: 98, variance: 1, min: 96, max: 100 },
      stressScore: { base: 25, variance: 10, min: 10, max: 45 },
      skinTemp: { base: 36.5, variance: 0.3, min: 36.0, max: 37.2 },
      steps: { base: 300, variance: 200, min: 0, max: 800 }, // per interval
      bloodPressure: { 
        systolic: { base: 118, variance: 8, min: 105, max: 130 },
        diastolic: { base: 76, variance: 5, min: 65, max: 85 }
      },
      sleepQuality: 85,
    }
  },
  athletic: {
    name: 'Athletic Profile',
    description: 'Fit individual with lower resting heart rate',
    baseline: {
      heartRate: { base: 58, variance: 10, min: 48, max: 75 },
      oxygenLevel: { base: 99, variance: 0.5, min: 97, max: 100 },
      stressScore: { base: 15, variance: 8, min: 5, max: 30 },
      skinTemp: { base: 36.3, variance: 0.4, min: 35.8, max: 37.0 },
      steps: { base: 500, variance: 300, min: 100, max: 1200 },
      bloodPressure: {
        systolic: { base: 110, variance: 6, min: 100, max: 120 },
        diastolic: { base: 70, variance: 4, min: 62, max: 78 }
      },
      sleepQuality: 92,
    }
  },
  stressed: {
    name: 'High Stress Profile',
    description: 'Person under significant stress with elevated vitals',
    baseline: {
      heartRate: { base: 88, variance: 12, min: 75, max: 110 },
      oxygenLevel: { base: 97, variance: 1.5, min: 94, max: 99 },
      stressScore: { base: 72, variance: 15, min: 55, max: 95 },
      skinTemp: { base: 36.8, variance: 0.4, min: 36.2, max: 37.5 },
      steps: { base: 150, variance: 100, min: 0, max: 400 },
      bloodPressure: {
        systolic: { base: 138, variance: 10, min: 125, max: 155 },
        diastolic: { base: 88, variance: 6, min: 80, max: 98 }
      },
      sleepQuality: 55,
    }
  },
  unhealthy: {
    name: 'Unhealthy Profile',
    description: 'Sedentary individual with cardiovascular risk factors',
    baseline: {
      heartRate: { base: 82, variance: 10, min: 70, max: 100 },
      oxygenLevel: { base: 95, variance: 2, min: 92, max: 98 },
      stressScore: { base: 58, variance: 12, min: 40, max: 78 },
      skinTemp: { base: 36.7, variance: 0.5, min: 36.0, max: 37.8 },
      steps: { base: 80, variance: 60, min: 0, max: 200 },
      bloodPressure: {
        systolic: { base: 145, variance: 12, min: 130, max: 165 },
        diastolic: { base: 92, variance: 8, min: 82, max: 105 }
      },
      sleepQuality: 45,
    }
  },
  critical: {
    name: 'Critical Profile',
    description: 'Simulates dangerous vital signs requiring immediate attention',
    baseline: {
      heartRate: { base: 115, variance: 20, min: 95, max: 145 },
      oxygenLevel: { base: 91, variance: 3, min: 86, max: 95 },
      stressScore: { base: 88, variance: 10, min: 75, max: 100 },
      skinTemp: { base: 38.2, variance: 0.6, min: 37.5, max: 39.5 },
      steps: { base: 20, variance: 20, min: 0, max: 50 },
      bloodPressure: {
        systolic: { base: 175, variance: 15, min: 155, max: 200 },
        diastolic: { base: 105, variance: 10, min: 95, max: 125 }
      },
      sleepQuality: 25,
    }
  }
};

// Simulate natural variation with smooth transitions
class VitalSimulator {
  constructor(scenario) {
    this.scenario = HEALTH_SCENARIOS[scenario] || HEALTH_SCENARIOS.normal;
    this.currentValues = {};
    this.totalSteps = 0;
    this.startTime = Date.now();
    this.initializeValues();
  }

  initializeValues() {
    const baseline = this.scenario.baseline;
    this.currentValues = {
      heartRate: baseline.heartRate.base,
      oxygenLevel: baseline.oxygenLevel.base,
      stressScore: baseline.stressScore.base,
      skinTemp: baseline.skinTemp.base,
      systolic: baseline.bloodPressure.systolic.base,
      diastolic: baseline.bloodPressure.diastolic.base,
    };
  }

  // Generate smooth variation using weighted random walk
  smoothVariation(current, config) {
    const { base, variance, min, max } = config;
    
    // Tendency to return to baseline (mean reversion)
    const meanReversion = (base - current) * 0.1;
    
    // Random walk component
    const randomWalk = (Math.random() - 0.5) * variance * 0.5;
    
    // Combine with weighted average
    let newValue = current + meanReversion + randomWalk;
    
    // Clamp to min/max
    newValue = Math.max(min, Math.min(max, newValue));
    
    return newValue;
  }

  // Add circadian rhythm effect (time-of-day variation)
  getCircadianFactor() {
    const hour = new Date().getHours();
    // Heart rate naturally lower at night, higher during day
    if (hour >= 6 && hour < 12) return 1.05; // Morning
    if (hour >= 12 && hour < 18) return 1.02; // Afternoon
    if (hour >= 18 && hour < 22) return 0.98; // Evening
    return 0.95; // Night
  }

  // Generate next set of vital signs
  generateVitals() {
    const baseline = this.scenario.baseline;
    const circadian = this.getCircadianFactor();

    // Update each vital with smooth variation
    this.currentValues.heartRate = this.smoothVariation(
      this.currentValues.heartRate * circadian,
      baseline.heartRate
    );
    
    this.currentValues.oxygenLevel = this.smoothVariation(
      this.currentValues.oxygenLevel,
      baseline.oxygenLevel
    );
    
    this.currentValues.stressScore = this.smoothVariation(
      this.currentValues.stressScore,
      baseline.stressScore
    );
    
    this.currentValues.skinTemp = this.smoothVariation(
      this.currentValues.skinTemp,
      baseline.skinTemp
    );
    
    this.currentValues.systolic = this.smoothVariation(
      this.currentValues.systolic,
      baseline.bloodPressure.systolic
    );
    
    this.currentValues.diastolic = this.smoothVariation(
      this.currentValues.diastolic,
      baseline.bloodPressure.diastolic
    );

    // Accumulate steps
    const stepIncrement = Math.max(0, Math.round(
      baseline.steps.base + (Math.random() - 0.5) * baseline.steps.variance
    ));
    this.totalSteps += stepIncrement;

    // Calculate sleep duration based on time running
    const hoursRunning = (Date.now() - this.startTime) / (1000 * 60 * 60);
    const sleepHours = Math.min(8, hoursRunning * (baseline.sleepQuality / 100));

    return {
      heartRate: Math.round(this.currentValues.heartRate),
      oxygenLevel: Math.round(this.currentValues.oxygenLevel * 10) / 10,
      stressScore: Math.round(this.currentValues.stressScore),
      skinTemp: Math.round(this.currentValues.skinTemp * 10) / 10,
      steps: this.totalSteps,
      sleepDuration: Math.round(sleepHours * 10) / 10,
      bloodPressure: {
        systolic: Math.round(this.currentValues.systolic),
        diastolic: Math.round(this.currentValues.diastolic)
      },
      caloriesBurned: Math.round(this.totalSteps * 0.04),
      activeMinutes: Math.round(this.totalSteps / 100),
    };
  }
}

// Authentication helper
async function authenticate(email, password) {
  try {
    console.log(`\n🔐 Authenticating as ${email}...`);
    const response = await axios.post(`${CONFIG.API_BASE_URL}/auth/login`, {
      email,
      password
    });
    
    if (response.data.success && response.data.token) {
      console.log(`✅ Authentication successful!`);
      return {
        token: response.data.token,
        userId: response.data.user?.id || response.data.user?._id
      };
    }
    throw new Error('No token received');
  } catch (error) {
    console.error(`❌ Authentication failed: ${error.response?.data?.message || error.message}`);
    process.exit(1);
  }
}

// Send wearable data to API
async function sendWearableData(token, userId, data) {
  try {
    const response = await axios.post(
      `${CONFIG.API_BASE_URL}/wearable/ingest`,
      {
        patientId: userId,
        deviceId: 'simulator-001',
        deviceType: 'smartwatch',
        data
      },
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      }
    );
    return response.data.success;
  } catch (error) {
    console.error(`❌ Failed to send data: ${error.response?.data?.message || error.message}`);
    return false;
  }
}

// Format vital signs for display
function formatVitals(vitals) {
  return `HR: ${vitals.heartRate} bpm | SpO2: ${vitals.oxygenLevel}% | ` +
         `BP: ${vitals.bloodPressure.systolic}/${vitals.bloodPressure.diastolic} | ` +
         `Stress: ${vitals.stressScore}% | Temp: ${vitals.skinTemp}°C | ` +
         `Steps: ${vitals.steps}`;
}

// Severity indicator based on vitals
function getSeverityIndicator(vitals) {
  let severity = 'normal';
  
  if (vitals.heartRate > 120 || vitals.heartRate < 50) severity = 'critical';
  else if (vitals.heartRate > 100 || vitals.heartRate < 55) severity = 'warning';
  
  if (vitals.oxygenLevel < 90) severity = 'critical';
  else if (vitals.oxygenLevel < 94) severity = 'warning';
  
  if (vitals.bloodPressure.systolic > 180 || vitals.bloodPressure.diastolic > 120) severity = 'critical';
  else if (vitals.bloodPressure.systolic > 140 || vitals.bloodPressure.diastolic > 90) severity = 'warning';
  
  const icons = { normal: '💚', warning: '💛', critical: '❤️' };
  return icons[severity];
}

// Main simulator function
async function runSimulator() {
  const args = parseArgs();
  
  console.log('═══════════════════════════════════════════════════════════');
  console.log('       🏥 CardioSentinel Wearable Simulator');
  console.log('═══════════════════════════════════════════════════════════');
  
  // Validate required arguments
  if (!args.email || !args.password) {
    console.log('\n📋 Usage: node scripts/wearableSimulator.js --email=user@email.com --password=pass\n');
    console.log('Options:');
    console.log('  --email       User email (required)');
    console.log('  --password    User password (required)');
    console.log('  --interval    Send interval in ms (default: 3000)');
    console.log('  --scenario    Health scenario (default: normal)');
    console.log('                Options: normal, athletic, stressed, unhealthy, critical');
    console.log('  --duration    Duration in seconds, 0 = forever (default: 0)');
    console.log('\nExamples:');
    console.log('  node scripts/wearableSimulator.js --email=patient@test.com --password=123456');
    console.log('  node scripts/wearableSimulator.js --email=patient@test.com --password=123456 --scenario=stressed');
    console.log('  node scripts/wearableSimulator.js --email=patient@test.com --password=123456 --interval=5000 --duration=60\n');
    process.exit(1);
  }

  // Validate scenario
  if (!HEALTH_SCENARIOS[args.scenario]) {
    console.error(`❌ Invalid scenario: ${args.scenario}`);
    console.log('Available scenarios:', Object.keys(HEALTH_SCENARIOS).join(', '));
    process.exit(1);
  }

  // Authenticate
  const { token, userId } = await authenticate(args.email, args.password);
  
  // Initialize simulator
  const simulator = new VitalSimulator(args.scenario);
  const scenario = HEALTH_SCENARIOS[args.scenario];
  
  console.log(`\n📊 Scenario: ${scenario.name}`);
  console.log(`   ${scenario.description}`);
  console.log(`⏱️  Interval: ${args.interval}ms`);
  console.log(`⏳ Duration: ${args.duration > 0 ? args.duration + 's' : 'Unlimited'}`);
  console.log(`👤 Patient ID: ${userId}`);
  console.log('\n───────────────────────────────────────────────────────────');
  console.log('Press Ctrl+C to stop\n');

  let sendCount = 0;
  const startTime = Date.now();

  // Main loop
  const interval = setInterval(async () => {
    // Check duration limit
    if (args.duration > 0 && (Date.now() - startTime) / 1000 >= args.duration) {
      console.log(`\n✅ Duration limit reached. Sent ${sendCount} data points.`);
      clearInterval(interval);
      process.exit(0);
    }

    // Generate and send vitals
    const vitals = simulator.generateVitals();
    const success = await sendWearableData(token, userId, vitals);
    
    if (success) {
      sendCount++;
      const severity = getSeverityIndicator(vitals);
      const timestamp = new Date().toLocaleTimeString();
      console.log(`${severity} [${timestamp}] #${sendCount} | ${formatVitals(vitals)}`);
    }
  }, args.interval);

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log(`\n\n🛑 Simulator stopped. Sent ${sendCount} data points.`);
    clearInterval(interval);
    process.exit(0);
  });
}

// Run
runSimulator().catch(console.error);
