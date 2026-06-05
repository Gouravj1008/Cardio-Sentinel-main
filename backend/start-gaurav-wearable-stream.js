#!/usr/bin/env node

/**
 *  🎯 Restart Wearable Data Stream for gaurav@gmail.com
 * Simple simulator that sends data every 3 seconds
 * Does NOT require MongoDB connection - uses backend API directly
 */

const http = require('http');

const API_KEY = process.env.DEVICE_API_KEY;

if (!API_KEY) {
  throw new Error('DEVICE_API_KEY environment variable is required');
}

console.log('\n╔════════════════════════════════════════════════════════════╗');
console.log('║    🏥 Restarting Wearable Data for gaurav@gmail.com       ║');
console.log('╚════════════════════════════════════════════════════════════╝\n');

function sendWearableData() {
  const data = {
    heart_rate: 70 + Math.random() * 30,      // 70-100 bpm
    spo2: 95 + Math.random() * 5,              // 95-100%
    blood_pressure: {
      systolic: 110 + Math.random() * 20,      // 110-130 mmHg
      diastolic: 70 + Math.random() * 15       // 70-85 mmHg
    },
    stress: 20 + Math.random() * 40,           // 20-60 score
    temperature: 36.5 + Math.random() * 0.8,  // 36.5-37.3°C
    steps: 5000 + Math.random() * 2000,        // 5000-7000 steps
    calories: 500 + Math.random() * 200,       // 500-700 cal
    timestamp: new Date().toISOString()
  };

  const payload = JSON.stringify(data);

  const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/devices/ingest',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Device-Key': API_KEY,
      'Content-Length': Buffer.byteLength(payload)
    },
    timeout: 5000
  };

  return new Promise((resolve) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        const success = res.statusCode === 200 || res.statusCode === 201;
        resolve({ success, status: res.statusCode, data });
      });
    });

    req.on('error', (err) => {
      resolve({ success: false, error: err.message, data });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ success: false, error: 'timeout', data });
    });

    req.write(payload);
    req.end();
  });
}

async function main() {
  console.log('📊 Dashboard: http://localhost:5174');
  console.log('🔑 API Key:   ' + API_KEY.substring(0, 8) + '...');
  console.log('⏱️  Interval:   Every 3 seconds\n');
  console.log('📤 Sending live health data...\n');
  console.log('Press Ctrl+C to stop\n');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  let count = 0;
  let successCount = 0;
  let failureCount = 0;

  const timer = setInterval(async () => {
    const result = await sendWearableData();
    count++;

    const timeStr = new Date().toLocaleTimeString('en-US', { hour12: false });
    const hr = Math.round(result.data.heart_rate);
    const o2 = result.data.spo2.toFixed(1);
    const bp1 = Math.round(result.data.blood_pressure.systolic);
    const bp2 = Math.round(result.data.blood_pressure.diastolic);
    const stress = Math.round(result.data.stress);
    const steps = Math.round(result.data.steps);

    if (result.success) {
      successCount++;
      console.log(`[${count.toString().padStart(3)}] ${timeStr} ✅ | ❤️  ${hr.toString().padStart(3)} | 🫁 ${o2}% | 🩸 ${bp1}/${bp2} | 😌 ${stress.toString().padStart(2)} | 👟 ${steps.toString().padStart(4)}`);
    } else {
      failureCount++;
      const errorMsg = result.error || `status:${result.status}`;
      console.log(`[${count.toString().padStart(3)}] ${timeStr} ❌ | Error: ${errorMsg}`);
    }

    // Summary every 10
    if (count % 10 === 0) {
      const rate = Math.round((successCount / count) * 100);
      console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      console.log(`📊 Total: ${count} | ✅ ${successCount} (${rate}%) | ❌ ${failureCount}\n`);
    }

  }, 3000); // Send every 3 seconds

  process.on('SIGINT', () => {
    clearInterval(timer);
    console.log(`\n\n╔════════════════════════════════════════════════════════════╗`);
    console.log(`║              ✅ STREAM STOPPED                             ║`);
    console.log(`╚════════════════════════════════════════════════════════════╝\n`);
    console.log(`📈 Final Stats:`);
    console.log(`   Total Packets: ${count}`);
    console.log(`   Successful:    ${successCount} ✅`);
    console.log(`   Failed:        ${failureCount} ❌`);
    console.log(`   Success Rate:  ${Math.round((successCount / count) * 100)}%\n`);
    console.log(`🎯 Live data is now available at: http://localhost:5174\n`);
    process.exit(0);
  });
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
