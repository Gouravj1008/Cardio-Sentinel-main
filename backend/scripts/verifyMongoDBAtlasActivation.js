#!/usr/bin/env node
/**
 * MongoDB Atlas Post-Activation Verification
 * Run this after activating your MongoDB Atlas cluster to verify everything works
 */

const mongoose = require('mongoose');
require('dotenv').config();

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(color, ...args) {
  console.log(color, ...args, colors.reset);
}

const MONGODB_URI = process.env.MONGODB_URI;

async function checkConnection() {
  console.clear();
  log(colors.cyan, '\n╔═══════════════════════════════════════════╗');
  log(colors.cyan, '║   MongoDB Atlas Post-Activation Check    ║');
  log(colors.cyan, '╚═══════════════════════════════════════════╝\n');

  if (!MONGODB_URI) {
    log(colors.red, '❌ ERROR: MONGODB_URI not found in .env');
    process.exit(1);
  }

  try {
    // Test 1: Connection
    log(colors.blue, '📡 TEST 1: Connecting to MongoDB Atlas...');
    const connection = await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 5000,
      retryWrites: true,
    });
    log(colors.green, '   ✅ Connection successful');

    // Test 2: Ping
    log(colors.blue, '\n📡 TEST 2: Pinging MongoDB server...');
    const admin = connection.connection.db.admin();
    await admin.ping();
    log(colors.green, '   ✅ Server is responding');

    // Test 3: Server info
    log(colors.blue, '\n📡 TEST 3: Getting server information...');
    const info = await admin.serverInfo();
    log(colors.green, `   ✅ MongoDB version: ${info.version}`);

    // Test 4: Database access
    log(colors.blue, '\n📡 TEST 4: Accessing cardio-sentinel database...');
    const db = connection.connection.db;
    const collections = await db.listCollections().toArray();
    log(colors.green, `   ✅ Database accessible (${collections.length} collections)`);

    // Test 5: Collections status
    log(colors.blue, '\n📡 TEST 5: Checking required collections...');
    const chatMessagesExists = collections.some(c => c.name === 'chatmessages');
    const conversationsExists = collections.some(c => c.name === 'conversations');
    
    if (chatMessagesExists && conversationsExists) {
      log(colors.green, '   ✅ Both required collections exist');
      log(colors.yellow, '      → chatmessages collection: FOUND');
      log(colors.yellow, '      → conversations collection: FOUND');
    } else {
      log(colors.yellow, '   ⚠️  Collections not yet created');
      if (!chatMessagesExists) {
        log(colors.yellow, '      → chatmessages: Not found (will be created by setupChatbot.js)');
      }
      if (!conversationsExists) {
        log(colors.yellow, '      → conversations: Not found (will be created by setupChatbot.js)');
      }
    }

    // Summary
    log(colors.cyan, '\n╔═══════════════════════════════════════════╗');
    log(colors.green, '║     ✅ ALL TESTS PASSED                   ║');
    log(colors.cyan, '║   MongoDB Atlas Is Ready!                ║');
    log(colors.cyan, '╚═══════════════════════════════════════════╝\n');

    log(colors.blue, '📝 Next Steps:\n');
    
    if (!chatMessagesExists || !conversationsExists) {
      log(colors.yellow, '1️⃣  Initialize database collections:');
      log(colors.cyan, '    cd backend');
      log(colors.cyan, '    node scripts/setupChatbot.js\n');
    }
    
    log(colors.yellow, chatMessagesExists && conversationsExists ? '1️⃣' : '2️⃣', ' Start the backend server:');
    log(colors.cyan, '    npm start\n');
    
    log(colors.yellow, chatMessagesExists && conversationsExists ? '2️⃣' : '3️⃣', ' Test API endpoints (in another terminal):');
    log(colors.cyan, '    $env:TEST_JWT_TOKEN="your_jwt_token"');
    log(colors.cyan, '    node scripts/testChatbotAPI.js\n');

    await mongoose.disconnect();
    process.exit(0);

  } catch (error) {
    log(colors.red, '\n❌ CONNECTION FAILED\n');
    log(colors.yellow, `Error: ${error.message}\n`);

    // Provide specific troubleshooting
    if (error.message.includes('ECONNREFUSED')) {
      log(colors.yellow, '🔧 Cluster Appears to Be Paused\n');
      log(colors.cyan, 'Solution:');
      log(colors.cyan, '1. Go to: https://account.mongodb.com/');
      log(colors.cyan, '2. Click: Clusters');
      log(colors.cyan, '3. Find Cluster0 and click: Resume');
      log(colors.cyan, '4. Wait 2-3 minutes for it to start');
      log(colors.cyan, '5. Run this script again\n');
    } else if (error.message.includes('authentication')) {
      log(colors.yellow, '🔧 Authentication Failed\n');
      log(colors.cyan, 'Solution:');
      log(colors.cyan, '1. Verify MONGODB_URI in .env file');
      log(colors.cyan, '2. Check username/password are correct');
      log(colors.cyan, '3. Reset password in MongoDB Atlas if needed:');
      log(colors.cyan, '   → Security → Database Access → Edit User');
      log(colors.cyan, '4. Update .env with new password\n');
    } else if (error.message.includes('IP')) {
      log(colors.yellow, '🔧 IP Whitelist Issue\n');
      log(colors.cyan, 'Solution:');
      log(colors.cyan, '1. Go to: https://account.mongodb.com/');
      log(colors.cyan, '2. Click: Security → Network Access');
      log(colors.cyan, '3. Click: Add IP Address');
      log(colors.cyan, '4. Choose: Add Current IP Address (or 0.0.0.0/0)');
      log(colors.cyan, '5. Wait 1-2 minutes and try again\n');
    }

    log(colors.yellow, '📖 Documentation:');
    log(colors.cyan, 'Read: MONGODB_ATLAS_ACTIVATION_GUIDE.md\n');

    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

// Run the check
checkConnection();
