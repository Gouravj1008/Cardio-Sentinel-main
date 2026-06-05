#!/usr/bin/env node

/**
 * Deployment Verification Script
 * Checks that all chatbot components are properly configured
 * Usage: node scripts/verifyChatbotDeployment.js
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: '.env' });

console.log(`
╔════════════════════════════════════════════════════════════════════╗
║                                                                    ║
║         CHATBOT DEPLOYMENT VERIFICATION                           ║
║                                                                    ║
║         Checking all systems before production                    ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝
`);

const checks = [];

// 1. Check environment variables
console.log('\n1️⃣  Checking Environment Variables...');
const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_SECRET',
  'PORT',
  'NODE_ENV'
];

requiredEnvVars.forEach(varName => {
  if (process.env[varName]) {
    console.log(`   ✅ ${varName}: configured`);
    checks.push({ name: `ENV: ${varName}`, status: 'PASS' });
  } else {
    console.log(`   ❌ ${varName}: MISSING`);
    checks.push({ name: `ENV: ${varName}`, status: 'FAIL' });
  }
});

// 2. Check backend files
console.log('\n2️⃣  Checking Backend Files...');
const backendFiles = [
  'models/ChatMessage.js',
  'models/Conversation.js',
  'services/chatbotService.js',
  'controllers/chatController.js',
  'routes/chatRoutes.js'
];

backendFiles.forEach(file => {
  const filePath = path.join(__dirname, '..', file);
  if (fs.existsSync(filePath)) {
    const size = fs.statSync(filePath).size;
    console.log(`   ✅ ${file}: ${(size / 1024).toFixed(1)} KB`);
    checks.push({ name: `File: ${file}`, status: 'PASS' });
  } else {
    console.log(`   ❌ ${file}: NOT FOUND`);
    checks.push({ name: `File: ${file}`, status: 'FAIL' });
  }
});

// 3. Check documentation
console.log('\n3️⃣  Checking Documentation Files...');
const docs = [
  'CHATBOT_DOCUMENTATION.md',
  'CHATBOT_QUICKSTART.md',
  'CHATBOT_TEST_SCENARIOS.md',
  'DEPLOYMENT_CHECKLIST.md'
];

const rootPath = path.join(__dirname, '..', '..');
docs.forEach(doc => {
  const docPath = path.join(rootPath, doc);
  if (fs.existsSync(docPath)) {
    const size = fs.statSync(docPath).size;
    console.log(`   ✅ ${doc}: ${(size / 1024).toFixed(1)} KB`);
    checks.push({ name: `Doc: ${doc}`, status: 'PASS' });
  } else {
    console.log(`   ❌ ${doc}: NOT FOUND`);
    checks.push({ name: `Doc: ${doc}`, status: 'FAIL' });
  }
});

// 4. Check routes registration
console.log('\n4️⃣  Checking Route Registration...');
const serverFile = path.join(__dirname, '..', 'server.js');
const serverContent = fs.readFileSync(serverFile, 'utf8');

if (serverContent.includes("require('./routes/chatRoutes')")) {
  console.log('   ✅ Chat routes registered in server.js');
  checks.push({ name: 'Route: chatRoutes', status: 'PASS' });
} else {
  console.log('   ❌ Chat routes NOT registered in server.js');
  checks.push({ name: 'Route: chatRoutes', status: 'FAIL' });
}

// 5. Check models import
console.log('\n5️⃣  Checking Model Definitions...');
try {
  require('../models/ChatMessage');
  console.log('   ✅ ChatMessage model loads successfully');
  checks.push({ name: 'Model: ChatMessage', status: 'PASS' });
} catch (e) {
  console.log(`   ❌ ChatMessage model error: ${e.message}`);
  checks.push({ name: 'Model: ChatMessage', status: 'FAIL' });
}

try {
  require('../models/Conversation');
  console.log('   ✅ Conversation model loads successfully');
  checks.push({ name: 'Model: Conversation', status: 'PASS' });
} catch (e) {
  console.log(`   ❌ Conversation model error: ${e.message}`);
  checks.push({ name: 'Model: Conversation', status: 'FAIL' });
}

// 6. Check package.json scripts
console.log('\n6️⃣  Checking NPM Scripts...');
const packageJson = require('../package.json');
const requiredScripts = ['start', 'dev'];

requiredScripts.forEach(script => {
  if (packageJson.scripts[script]) {
    console.log(`   ✅ npm run ${script}: configured`);
    checks.push({ name: `Script: npm ${script}`, status: 'PASS' });
  } else {
    console.log(`   ⚠️  npm run ${script}: not found (optional)`);
  }
});

// Summary
console.log(`
╔════════════════════════════════════════════════════════════════════╗
║                      VERIFICATION SUMMARY                         ║
╚════════════════════════════════════════════════════════════════════╝
`);

const passed = checks.filter(c => c.status === 'PASS').length;
const failed = checks.filter(c => c.status === 'FAIL').length;
const total = checks.length;

console.log(`
  ✅ Passed: ${passed}/${total}
  ❌ Failed: ${failed}/${total}
`);

if (failed === 0) {
  console.log(`
╔════════════════════════════════════════════════════════════════════╗
║                                                                    ║
║         ✅ ALL CHECKS PASSED - READY FOR DEPLOYMENT               ║
║                                                                    ║
║  Next Steps:                                                       ║
║  1. Run database setup: node scripts/setupChatbot.js              ║
║  2. Start backend: npm start                                       ║
║  3. Run tests: See CHATBOT_QUICKSTART.md                          ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝
  `);
  process.exit(0);
} else {
  console.log(`
┌────────────────────────────────────────────────────────────────────┐
│  ⚠️  Some checks failed. Review the list above and fix issues.    │
└────────────────────────────────────────────────────────────────────┘
  `);
  process.exit(1);
}
