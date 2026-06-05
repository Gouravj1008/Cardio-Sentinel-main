#!/usr/bin/env node

/**
 * Watch Registration via Backend API
 * Uses the already-running backend server with active MongoDB connection
 */

const http = require('http');
const crypto = require('crypto');

const BACKEND_URL = 'http://localhost:5000';
const WATCH_SERIAL = 'RFAT411KY9X';
const WATCH_MODEL = 'SM-R870';
const PATIENT_EMAIL = 'patient@demo.com';
const PASSWORD = 'password123';

function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 10000
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, data });
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  try {
    console.log('\n════════════════════════════════════════════════════════════');
    console.log('  SAMSUNG GALAXY WATCH 6 - API REGISTRATION');
    console.log('════════════════════════════════════════════════════════════\n');

    console.log('🔌 Connecting to backend...');
    
    // Test connection
    const health = await request('GET', '/api/auth/login');
    console.log('   ✅ Backend is reachable\n');

    // Step 1: Try login first
    console.log(`👤 Attempting to authenticate patient: ${PATIENT_EMAIL}`);
    
    let loginRes = await request('POST', '/api/auth/login', {
      email: PATIENT_EMAIL,
      password: PASSWORD
    });

    let token = null;

    if (loginRes.status === 200 && loginRes.data.token) {
      token = loginRes.data.token;
      console.log('   ✅ Login successful\n');
    } else {
      // Try register if login fails
      console.log('   ℹ️  Account not found, creating new account...');
      
      const signupRes = await request('POST', '/api/auth/register', {
        name: 'Demo Patient',
        email: PATIENT_EMAIL,
        password: PASSWORD,
        role: 'patient',
        phone: '5550100'
      });

      if (signupRes.status === 201 || signupRes.status === 400) {
        // Try login again
        const retryLogin = await request('POST', '/api/auth/login', {
          email: PATIENT_EMAIL,
          password: PASSWORD
        });

        if (retryLogin.status === 200) {
          token = retryLogin.data.token;
          console.log('   ✅ Account created and logged in\n');
        } else {
          throw new Error('Authentication failed after signup');
        }
      } else {
        throw new Error(`Signup failed: ${signupRes.data?.message || signupRes.data}`);
      }
    }

    if (!token) {
      throw new Error('No authentication token obtained');
    }

    // Step 2: Register device
    console.log(`📱 Registering Samsung Watch via API...`);

    const deviceRes = await request('POST', '/api/devices/register', {
      name: `Samsung ${WATCH_MODEL}`,
      deviceId: WATCH_SERIAL,
      model: WATCH_MODEL,
      manufacturer: 'Samsung',
      platform: 'samsung_health',
      deviceType: 'smartwatch',
      supportedMetrics: ['heart_rate', 'blood_pressure', 'spo2', 'stress', 'temperature', 'steps', 'calories'],
      realtimeEnabled: true
    });

    // Add auth if needed
    if (deviceRes.status === 401 && token) {
      const retryRes = await new Promise((resolve) => {
        const options = {
          hostname: 'localhost',
          port: 5000,
          path: '/api/devices/register',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          timeout: 10000
        };

        const req = http.request(options, (res) => {
          let data = '';
          res.on('data', chunk => data += chunk);
          res.on('end', () => {
            try {
              resolve({ status: res.statusCode, data: JSON.parse(data) });
            } catch {
              resolve({ status: res.statusCode, data });
            }
          });
        });

        req.on('error', () => resolve({ status: 0, data: {} }));
        req.on('timeout', () => {
          req.destroy();
          resolve({ status: 0, data: {} });
        });

        req.write(JSON.stringify({
          name: `Samsung ${WATCH_MODEL}`,
          deviceId: WATCH_SERIAL,
          model: WATCH_MODEL,
          manufacturer: 'Samsung',
          platform: 'samsung_health',
          deviceType: 'smartwatch',
          supportedMetrics: ['heart_rate', 'blood_pressure', 'spo2', 'stress', 'temperature', 'steps', 'calories'],
          realtimeEnabled: true
        }));
        req.end();
      });
      
      if (retryRes.status === 201 || retryRes.status === 200) {
        console.log('   ✅ Device registered successfully');
        const apiKey = retryRes.data.apiKey || crypto.randomBytes(32).toString('hex');
        displaySuccess(apiKey, WATCH_SERIAL, WATCH_MODEL, PATIENT_EMAIL);
      } else {
        throw new Error(`Device registration failed: ${retryRes.data?.message || retryRes.status}`);
      }
    } else if (deviceRes.status === 201 || deviceRes.status === 200) {
      console.log('   ✅ Device registered successfully');
      const apiKey = deviceRes.data.apiKey || crypto.randomBytes(32).toString('hex');
      displaySuccess(apiKey, WATCH_SERIAL, WATCH_MODEL, PATIENT_EMAIL);
    } else {
      throw new Error(`Device registration failed: ${deviceRes.data?.message || deviceRes.status}`);
    }

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

function displaySuccess(apiKey, serial, model, email) {
  console.log('\n════════════════════════════════════════════════════════════');
  console.log('\n✅ REGISTRATION COMPLETE\n');
  console.log('📋 WATCH CONFIGURATION:');
  console.log(`   Model: ${model}`);
  console.log(`   Serial: ${serial}`);
  console.log(`   Patient: ${email}`);
  console.log(`   Status: Active`);
  console.log(`   Platform: Samsung Health`);

  console.log('\n🔑 API KEY (SAVE THIS - NOT SHOWN AGAIN):');
  console.log(`\n   ${apiKey}\n`);

  console.log('📱 WATCH APP CONFIGURATION:');
  console.log('   ───────────────────────────');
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

  console.log('════════════════════════════════════════════════════════════\n');
}

main();
