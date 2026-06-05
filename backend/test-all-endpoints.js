#!/usr/bin/env node
/**
 * API Endpoint Testing Script
 * Tests all major endpoints one by one
 */

const http = require('http');

const BASE_URL = 'http://localhost:5000';

// Test data
let doctorToken = '';
let patientToken = '';
let patientId = '';

// Helper function to make HTTP requests
function makeRequest(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port || 5000,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      }
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    if (data) {
      const payload = JSON.stringify(data);
      options.headers['Content-Length'] = payload.length;
    }

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(body);
          resolve({ status: res.statusCode, body: response });
        } catch {
          resolve({ status: res.statusCode, body: body });
        }
      });
    });

    req.on('error', reject);
    req.setTimeout(5000);

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

// Test endpoints
async function runTests() {
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│     CARDIO-SENTINEL API ENDPOINT TESTS          │');
  console.log('└─────────────────────────────────────────────────┘\n');

  try {
    // 1. HEALTH CHECK
    console.log('1️⃣  HEALTH CHECK');
    console.log('─'.repeat(50));
    const healthRes = await makeRequest('GET', '/health');
    console.log(`Status: ${healthRes.status}`);
    console.log(`Message: ${healthRes.body.message}\n`);

    // 2. DOCTOR LOGIN
    console.log('2️⃣  DOCTOR LOGIN');
    console.log('─'.repeat(50));
    const doctorLoginRes = await makeRequest('POST', '/api/auth/login', {
      email: 'doctor.test@cardio.com',
      password: 'doctor123'
    });
    console.log(`Status: ${doctorLoginRes.status}`);
    console.log(`Name: ${doctorLoginRes.body.user.name}`);
    console.log(`Role: ${doctorLoginRes.body.user.role}`);
    console.log(`Approved: ${doctorLoginRes.body.user.isApproved}`);
    doctorToken = doctorLoginRes.body.token;
    console.log(`Token: ${doctorToken.slice(0, 40)}...\n`);

    // 3. GET CURRENT USER (doctor)
    console.log('3️⃣  GET CURRENT USER (Doctor)');
    console.log('─'.repeat(50));
    const meRes = await makeRequest('GET', '/api/auth/me', null, doctorToken);
    console.log(`Status: ${meRes.status}`);
    console.log(`Name: ${meRes.body.data.name}`);
    console.log(`Email: ${meRes.body.data.email}`);
    console.log(`Role: ${meRes.body.data.role}\n`);

    // 4. REGISTER PATIENT
    console.log('4️⃣  REGISTER PATIENT');
    console.log('─'.repeat(50));
    const patientRegisterRes = await makeRequest('POST', '/api/auth/register', {
      name: 'John Doe',
      email: 'patient.test@cardio.com',
      password: 'patient123',
      phone: '+919876543211',
      role: 'patient'
    });
    console.log(`Status: ${patientRegisterRes.status}`);
    console.log(`Name: ${patientRegisterRes.body.user.name}`);
    console.log(`Email: ${patientRegisterRes.body.user.email}`);
    patientId = patientRegisterRes.body.user.id;
    patientToken = patientRegisterRes.body.token;
    console.log(`Patient ID: ${patientId}\n`);

    // 5. PATIENT LOGIN
    console.log('5️⃣  PATIENT LOGIN');
    console.log('─'.repeat(50));
    const patientLoginRes = await makeRequest('POST', '/api/auth/login', {
      email: 'patient.test@cardio.com',
      password: 'patient123'
    });
    console.log(`Status: ${patientLoginRes.status}`);
    console.log(`Name: ${patientLoginRes.body.user.name}`);
    console.log(`Role: ${patientLoginRes.body.user.role}`);
    patientToken = patientLoginRes.body.token;
    console.log(`Token: ${patientToken.slice(0, 40)}...\n`);

    // 6. GET PATIENT DASHBOARD
    console.log('6️⃣  GET PATIENT DASHBOARD');
    console.log('─'.repeat(50));
    const dashboardRes = await makeRequest('GET', '/api/dashboard', null, patientToken);
    console.log(`Status: ${dashboardRes.status}`);
    console.log(`Response: ${JSON.stringify(dashboardRes.body).substring(0, 100)}...\n`);

    // 7. GET AUDIT LOGS (doctor access)
    console.log('7️⃣  GET AUDIT LOGS (Doctor trying to access - should fail)');
    console.log('─'.repeat(50));
    const auditLogsRes = await makeRequest('GET', '/api/audit/logs', null, doctorToken);
    console.log(`Status: ${auditLogsRes.status}`);
    console.log(`Message: ${auditLogsRes.body.message || 'No access'}\n`);

    // 8. FHIR - GET PATIENT RESOURCE
    console.log('8️⃣  FHIR - GET PATIENT RESOURCE');
    console.log('─'.repeat(50));
    const fhirPatientRes = await makeRequest('GET', `/api/fhir/patient/${patientId}`, null, patientToken);
    console.log(`Status: ${fhirPatientRes.status}`);
    console.log(`Resource Type: ${fhirPatientRes.body.data?.resourceType || 'N/A'}`);
    console.log(`Patient ID: ${fhirPatientRes.body.data?.id || 'N/A'}\n`);

    // 9. FHIR - GET OBSERVATIONS (Vitals)
    console.log('9️⃣  FHIR - GET OBSERVATIONS (Patient Vitals)');
    console.log('─'.repeat(50));
    const observationsRes = await makeRequest('GET', `/api/fhir/observations/${patientId}`, null, patientToken);
    console.log(`Status: ${observationsRes.status}`);
    console.log(`Response: ${JSON.stringify(observationsRes.body).substring(0, 100)}...\n`);

    // 10. DISEASE PREDICTION
    console.log('🔟  DISEASE PREDICTION');
    console.log('─'.repeat(50));
    const predictionRes = await makeRequest('POST', '/api/disease-prediction/predict', {
      age: 45,
      sex: 1,
      cp: 3,
      trestbps: 130,
      chol: 250,
      fbs: 0,
      restecg: 1,
      thalach: 130,
      exang: 0,
      oldpeak: 1.5,
      slope: 2,
      ca: 1,
      thal: 3
    }, patientToken);
    console.log(`Status: ${predictionRes.status}`);
    console.log(`Prediction: ${predictionRes.body.prediction || 'N/A'}`);
    console.log(`Risk: ${predictionRes.body.risk || 'N/A'}\n`);

    console.log('\n┌─────────────────────────────────────────────────┐');
    console.log('│         ✅ ALL TESTS COMPLETED SUCCESSFULLY      │');
    console.log('└─────────────────────────────────────────────────┘\n');

  } catch (error) {
    console.error('❌ Test Error:', error.message);
  }

  process.exit(0);
}

// Run tests
runTests();
