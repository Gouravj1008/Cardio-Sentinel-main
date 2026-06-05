/**
 * MongoDB Connection Testing Script
 * Tests connection, lists databases, and creates collections if needed
 */

const mongoose = require('mongoose');
const dns = require('dns');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = 'cardio-sentinel';

if (dns.getServers().some((server) => server === '127.0.0.1' || server === '::1')) {
  dns.setServers(['1.1.1.1', '8.8.8.8', '8.8.4.4']);
}

console.log('\n========================================');
console.log('   MongoDB Connection Test');
console.log('========================================\n');

if (!MONGODB_URI) {
  console.error('❌ ERROR: MONGODB_URI is not defined in .env file');
  process.exit(1);
}

console.log('📋 Configuration:');
console.log(`   Database: ${DB_NAME}`);
console.log(`   URI (redacted): mongodb+srv://***@cluster0.zyvknvp.mongodb.net/cardio-sentinel`);
console.log();

// Test connection
async function testConnection() {
  try {
    console.log('🔌 Attempting to connect to MongoDB...');
    
    const connection = await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 5000,
    });

    console.log('✅ MongoDB Connection: SUCCESS\n');

    // Get admin connection to check server status
    const admin = connection.connection.db.admin();
    
    // Test server ping
    console.log('🔍 Testing server ping...');
    const ping = await admin.ping();
    console.log('✅ Server Ping: SUCCESS\n');

    // Get server info
    console.log('📊 Server Information:');
    const info = await admin.serverInfo();
    console.log(`   Version: ${info.version}`);
    if (info.os) {
      console.log(`   Operating System: ${info.os.type || 'Unknown'} ${info.os.release || ''}`.trim());
    }
    console.log();

    // List databases
    console.log('📂 Available Databases:');
    const databases = await admin.listDatabases();
    databases.databases.forEach(db => {
      const sizeGB = (db.sizeOnDisk / (1024 * 1024 * 1024)).toFixed(3);
      console.log(`   • ${db.name} (${sizeGB} GB)`);
    });
    console.log();

    // Connect to the specific database
    const db = connection.connection.db;
    
    // List collections
    console.log('📦 Collections in "cardio-sentinel":');
    const collections = await db.listCollections().toArray();
    
    if (collections.length === 0) {
      console.log('   (No collections yet)');
      console.log('\n⚠️  NOTE: Run "node scripts/setupChatbot.js" to create collections');
    } else {
      for (const collection of collections) {
        const stats = await db.command({ collStats: collection.name });
        const sizeKB = (stats.size / 1024).toFixed(2);
        const docCount = stats.count;
        console.log(`   • ${collection.name}`);
        console.log(`     - Documents: ${docCount}`);
        console.log(`     - Size: ${sizeKB} KB`);
      }
    }
    console.log();

    // Check indexes
    console.log('🔑 Checking Indexes:');
    const chatMessagesExists = collections.some(c => c.name === 'chatmessages');
    const conversationsExists = collections.some(c => c.name === 'conversations');
    
    if (chatMessagesExists) {
      const indexes = await db.collection('chatmessages').listIndexes().toArray();
      console.log('   Chat Messages Indexes:');
      indexes.forEach((idx, i) => {
        console.log(`     ${i + 1}. ${JSON.stringify(idx.key)}`);
      });
    }
    
    if (conversationsExists) {
      const indexes = await db.collection('conversations').listIndexes().toArray();
      console.log('   Conversations Indexes:');
      indexes.forEach((idx, i) => {
        console.log(`     ${i + 1}. ${JSON.stringify(idx.key)}`);
      });
    }
    console.log();

    // Summary
    console.log('========================================');
    console.log('✅ CONNECTION STATUS: HEALTHY');
    console.log('========================================\n');

    console.log('📝 Next Steps:');
    if (collections.length === 0) {
      console.log('   1. Run: node scripts/setupChatbot.js');
      console.log('   2. Then: npm start');
      console.log('   3. Test: node scripts/testChatbotAPI.js');
    } else {
      console.log('   1. Run: npm start');
      console.log('   2. Test: node scripts/testChatbotAPI.js');
    }
    console.log();

    await mongoose.disconnect();
    process.exit(0);

  } catch (error) {
    console.error('\n❌ MongoDB Connection: FAILED');
    console.error(`\n📍 Error Details:`);
    console.error(`   Code: ${error.code || 'UNKNOWN'}`);
    console.error(`   Message: ${error.message}`);
    console.error();

    // Provide troubleshooting help
    console.log('🔧 Troubleshooting Steps:\n');

    if (error.message.includes('ECONNREFUSED') || error.message.includes('ERR_TLS_CERT_ALTNAME_INVALID')) {
      console.log('   1. Check if MongoDB Atlas cluster is active:');
      console.log('      • Visit: https://account.mongodb.com/');
      console.log('      • Click: Clusters');
      console.log('      • Check: Cluster0 status should be "Available"');
      console.log();
      console.log('   2. Verify IP Whitelist in MongoDB Atlas:');
      console.log('      • Go to: Network Access > IP Whitelist');
      console.log('      • Add your current IP or use 0.0.0.0/0 (not recommended)');
      console.log();
      console.log('   3. Test connection string locally:');
      console.log('      • Download mongosh from: https://www.mongodb.com/try/download/shell');
      console.log('      • Run: mongosh "mongodb+srv://gouravv1008_db_user:***@cluster0.zyvknvp.mongodb.net/cardio-sentinel"');
      console.log();
    } else if (error.message.includes('authentication failed')) {
      console.log('   1. Verify credentials in .env:');
      console.log('      • MONGODB_URI should have correct username and password');
      console.log();
      console.log('   2. Reset MongoDB user password:');
      console.log('      • Go to: https://account.mongodb.com/');
      console.log('      • Click: Database Access');
      console.log('      • Find user: gouravv1008_db_user');
      console.log('      • Click: Edit > Change Password');
      console.log('      • Update .env with new password');
      console.log();
    }

    console.log('   4. Common Issues:');
    console.log('      • Network timeout: Check your internet connection');
    console.log('      • Cluster not running: Start the cluster in MongoDB Atlas');
    console.log('      • Wrong URI: Copy URI directly from MongoDB Atlas "Connect" button');
    console.log();

    console.log('========================================');
    console.log('❌ CONNECTION STATUS: FAILED');
    console.log('========================================\n');

    if (error.stack) {
      console.log('📋 Full Stack Trace:');
      console.log(error.stack);
      console.log();
    }

    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

testConnection();
