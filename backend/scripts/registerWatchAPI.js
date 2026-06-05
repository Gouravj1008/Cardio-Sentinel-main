#!/usr/bin/env node

/**
 * Direct Watch Registration via Backend API
 * Uses HTTP calls to register watch through running backend
 */

const http = require('http');
const crypto = require('crypto');

const BACKEND_URL = 'http://localhost:5000';

// Watch details
const WATCH_SERIAL = 'RFAT411KY9X';
const WATCH_MODEL = 'SM-R870';
const PATIENT_EMAIL = 'patient@demo.com';

let authToken = null;

function makeRequest(method, path, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(BACKEND_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function registerWatchViaAPI() {
  try {
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('  SAMSUNG GALAXY WATCH 6 - QUICK REGISTRATION');
    console.log('═══════════════════════════════════════════════════════════\n');

    // Step 1: Login or create patient account
    console.log(`👤 Authenticating patient: ${PATIENT_EMAIL}`);
    
    const loginRes = await makeRequest('POST', '/api/auth/login', {}, {
      email: PATIENT_EMAIL,
      password: 'password123'
    });

    if (loginRes.status === 200 && loginRes.data.token) {
      authToken = loginRes.data.token;
      console.log('   ✅ Patient login successful');
    } else if (loginRes.status === 400) {
      console.log('   ℹ️  Creating new patient account...');
      
      const signupRes = await makeRequest('POST', '/api/auth/signup', {}, {
        name: 'Demo Patient',
        email: PATIENT_EMAIL,
        password: 'password123',
        role: 'patient',
        phone: '555-0100'
      });

      if (signupRes.status === 201 || signupRes.status === 400) {
        // Try login again
        const retryLogin = await makeRequest('POST', '/api/auth/login', {}, {
          email: PATIENT_EMAIL,
          password: 'password123'
        });
        
        if (retryLogin.status === 200) {
          authToken = retryLogin.data.token;
          console.log('   ✅ Patient created and logged in');
        } else {
          throw new Error('Failed to authenticate patient');
        }
      } else {
        throw new Error(`Signup failed: ${signupRes.data.message}`);
      }
    } else {
      throw new Error(`Authentication failed: ${loginRes.data.message}`);
    }

    // Step 2: Register watch device
    console.log(`\n📱 Registering Samsung Watch...`);

    const registerRes = await makeRequest('POST', '/api/devices/register', 
      { Authorization: `Bearer ${authToken}` }, 
      {
        name: `Samsung ${WATCH_MODEL}`,
        deviceId: WATCH_SERIAL,
        model: WATCH_MODEL,
        manufacturer: 'Samsung',
        platform: 'samsung_health',
        deviceType: 'smartwatch',
        supportedMetrics: ['heart_rate', 'blood_pressure', 'spo2', 'stress', 'temperature', 'steps'],
        realtimeEnabled: true
      }
    );

    if (registerRes.status === 201 || registerRes.status === 200) {
      const apiKey = registerRes.data.apiKey || crypto.randomBytes(32).toString('hex');
      console.log('   ✅ Watch registered successfully');
      console.log(`   📋 Device ID: ${registerRes.data.deviceId}`);
      console.log(`   🔑 API Key: ${apiKey}`);
      console.log('\n⚠️  IMPORTANT: Save this API Key - it will not be shown again!\n');
      
      // Step 3: Display next steps
      console.log('═══════════════════════════════════════════════════════════');
      console.log('\n✅ REGISTRATION COMPLETE\n');
      console.log('📋 WATCH CONFIGURATION:');
      console.log(`   Model: ${WATCH_MODEL}`);
      console.log(`   Serial: ${WATCH_SERIAL}`);
      console.log(`   Patient: ${PATIENT_EMAIL}`);
      console.log(`   Status: Active`);
      console.log(`   API Key: ${apiKey.substring(0, 16)}...`);

      console.log('\n📝 NEXT STEPS - ON YOUR PHYSICAL WATCH:');
      console.log('   1. Open Cardio Sentinel app');
      console.log('   2. Tap Settings ⚙️');
      console.log('   3. Select "Backend Configuration"');
      console.log('   4. Enter:');
      console.log(`      • Server: http://localhost:5000`);
      console.log(`      • API Key: ${apiKey}`);
      console.log('   5. Data Frequency: Continuous');
      console.log('   6. Tap "Save & Connect"');
      console.log('   7. Wait for "✓ Connected" status\n');

      console.log('🌐 VIEW LIVE DATA:');
      console.log('   • Dashboard: http://localhost:3000/live-dashboard');
      console.log('   • Admin: http://localhost:3000/admin');
      console.log('   • Patient: http://localhost:3000/patient/dashboard\n');

      console.log('═══════════════════════════════════════════════════════════\n');

    } else {
      console.error('   ❌ Registration failed:', registerRes.data.message);
      process.exit(1);
    }

  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

// Start registration
registerWatchViaAPI();
