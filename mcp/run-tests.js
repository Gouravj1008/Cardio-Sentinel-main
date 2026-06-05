#!/usr/bin/env node

/**
 * CardioSentinel Page Testing - Automated Test Runner
 * Connects to MCP server and runs all page tests
 */

const http = require('http');

const MCP_URL = 'http://localhost:3001';

function makeJsonRpcCall(method, params = {}) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      jsonrpc: '2.0',
      method,
      params,
      id: Math.random()
    });

    const options = {
      hostname: 'localhost',
      port: 3001,
      path: '/',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(body);
          resolve(response);
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function runTests() {
  console.log('\n🚀 CardioSentinel Page Testing Suite');
  console.log('═'.repeat(60));

  try {
    // Check if server is running
    console.log('\n✅ Connecting to MCP Server...');
    const healthReq = http.get('http://localhost:3001/health', (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', async () => {
        try {
          console.log(`✅ MCP Server is running\n`);
          
          // Run all tests
          console.log('📝 Running Tests...\n');

          // Test 1: Login Page
          console.log('1️⃣  Testing Login Page (/login)');
          console.log('─'.repeat(60));
          let result = await makeJsonRpcCall('tools/call', {
            name: 'test_login_page',
            arguments: { verbose: true }
          });
          if (result.result?.success) {
            console.log('✅ LOGIN PAGE TEST PASSED');
            const checks = result.result.result.checks;
            console.log(`   • Page Loads: ${checks.pageLoads ? '✅' : '❌'}`);
            console.log(`   • Has Email Input: ${checks.hasEmailInput ? '✅' : '❌'}`);
            console.log(`   • Has Password Input: ${checks.hasPasswordInput ? '✅' : '❌'}`);
            console.log(`   • Has Login Button: ${checks.hasLoginButton ? '✅' : '❌'}`);
            console.log(`   • Has Validation: ${checks.hasValidation ? '✅' : '❌'}`);
          } else {
            console.log('❌ LOGIN PAGE TEST FAILED:', result.result?.error);
          }

          // Test 2: Index Page
          console.log('\n2️⃣  Testing Index Page (/index)');
          console.log('─'.repeat(60));
          result = await makeJsonRpcCall('tools/call', {
            name: 'test_index_page',
            arguments: { verbose: true }
          });
          if (result.result?.success) {
            console.log('✅ INDEX PAGE TEST PASSED');
            const checks = result.result.result.checks;
            console.log(`   • Page Loads: ${checks.pageLoads ? '✅' : '❌'}`);
            console.log(`   • Has Auth Logic: ${checks.hasAuthLogic ? '✅' : '❌'}`);
            console.log(`   • Has Redirect: ${checks.hasRedirect ? '✅' : '❌'}`);
            console.log(`   • Has Loading State: ${checks.hasLoadingState ? '✅' : '❌'}`);
          } else {
            console.log('❌ INDEX PAGE TEST FAILED:', result.result?.error);
          }

          // Test 3: Dashboard Page
          console.log('\n3️⃣  Testing Dashboard Page (/)');
          console.log('─'.repeat(60));
          result = await makeJsonRpcCall('tools/call', {
            name: 'test_dashboard_page',
            arguments: { verbose: true }
          });
          if (result.result?.success) {
            console.log('✅ DASHBOARD PAGE TEST PASSED');
            const checks = result.result.result.checks;
            console.log(`   • Page Loads: ${checks.pageLoads ? '✅' : '❌'}`);
            console.log(`   • Has Heart Model: ${checks.hasHeartModel ? '✅' : '❌'}`);
            console.log(`   • Has React: ${checks.hasReact ? '✅' : '❌'}`);
            console.log(`   • Has Styles: ${checks.hasStyles ? '✅' : '❌'}`);
            console.log(`   • Has Vite: ${checks.hasVite ? '✅' : '❌'}`);
          } else {
            console.log('❌ DASHBOARD PAGE TEST FAILED:', result.result?.error);
          }

          // Test 4: Backend API
          console.log('\n4️⃣  Testing Backend API');
          console.log('─'.repeat(60));
          result = await makeJsonRpcCall('tools/call', {
            name: 'test_backend_api',
            arguments: {
              email: 'demo@cardio.com',
              password: 'demo123'
            }
          });
          if (result.result?.success) {
            console.log('✅ BACKEND API TEST PASSED');
            const login = result.result.result.endpoints.login;
            console.log(`   • Login Endpoint: ${login.statusCode === 200 ? '✅' : '⚠️'} [${login.statusCode}]`);
            console.log(`   • Has Token: ${login.hasToken ? '✅' : '❌'}`);
            console.log(`   • Has User: ${login.hasUser ? '✅' : '❌'}`);
            console.log(`   • URL: ${login.url}`);
          } else {
            console.log('⚠️  BACKEND API TEST WARNING:', result.result?.error);
          }

          // Summary
          console.log('\n' + '═'.repeat(60));
          console.log('📊 Test Summary');
          console.log('═'.repeat(60));

          result = await makeJsonRpcCall('tools/call', {
            name: 'get_test_results',
            arguments: {}
          });

          const summary = result.result?.summary;
          console.log(`\n✅ Login Page: ${summary.results.login?.status === 'success' ? 'PASSED' : 'FAILED'}`);
          console.log(`✅ Index Page: ${summary.results.index?.status === 'success' ? 'PASSED' : 'FAILED'}`);
          console.log(`✅ Dashboard Page: ${summary.results.dashboard?.status === 'success' ? 'PASSED' : 'FAILED'}`);
          console.log(`✅ Backend API: ${summary.results.api?.status === 'success' ? 'PASSED' : 'WARNING'}`);

          console.log('\n🎯 Frontend URL: ' + summary.viteUrl);
          console.log('🎯 Backend API: ' + summary.backendApi);
          console.log('\n✨ All tests completed!\n');

        } catch (e) {
          console.error('❌ Error:', e.message);
          process.exit(1);
        }
      });
    });

    healthReq.on('error', () => {
      console.error('❌ Cannot connect to MCP Server at localhost:3001');
      console.error('   Make sure the server is running: npm run start\n');
      process.exit(1);
    });

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

runTests();
