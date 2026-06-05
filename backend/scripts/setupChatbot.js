#!/usr/bin/env node

/**
 * Chatbot Setup Script
 * Initializes MongoDB collections and indexes for chat system
 * Usage: node scripts/setupChatbot.js
 */

const mongoose = require('mongoose');
require('dotenv').config({ path: '.env' });

const MONGODB_URI = process.env.MONGODB_URI;

console.log(`
╔════════════════════════════════════════════════════════════════════╗
║                                                                    ║
║         CARDIO SENTINEL CHATBOT SETUP                             ║
║                                                                    ║
║         Initializing MongoDB Collections & Indexes                ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝
`);

async function setupChatbot() {
  try {
    // Connect to MongoDB
    console.log('📡 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB successfully\n');

    // Import models (this will create collections and indexes)
    console.log('📋 Loading Chat Models...');
    const ChatMessage = require('../models/ChatMessage');
    const Conversation = require('../models/Conversation');
    console.log('✅ Models loaded\n');

    // Create indexes
    console.log('🔧 Creating database indexes...\n');

    // ChatMessage indexes
    console.log('  Creating ChatMessage indexes:');
    await ChatMessage.collection.createIndex({ conversationId: 1, createdAt: -1 });
    console.log('    ✅ conversationId + createdAt');
    
    await ChatMessage.collection.createIndex({ senderId: 1, createdAt: -1 });
    console.log('    ✅ senderId + createdAt');
    
    await ChatMessage.collection.createIndex({ intent: 1 });
    console.log('    ✅ intent');
    
    await ChatMessage.collection.createIndex({ isAIGenerated: 1 });
    console.log('    ✅ isAIGenerated');
    
    await ChatMessage.collection.createIndex({ status: 1 });
    console.log('    ✅ status\n');

    // Conversation indexes
    console.log('  Creating Conversation indexes:');
    await Conversation.collection.createIndex({ doctorId: 1, patientId: 1 });
    console.log('    ✅ doctorId + patientId');
    
    await Conversation.collection.createIndex({ 'participants.userId': 1 });
    console.log('    ✅ participants.userId');
    
    await Conversation.collection.createIndex({ status: 1, createdAt: -1 });
    console.log('    ✅ status + createdAt');
    
    await Conversation.collection.createIndex({ priority: 1, createdAt: -1 });
    console.log('    ✅ priority + createdAt\n');

    // Verify collections
    console.log('✓ Verifying collections created...\n');
    
    const chatMessageCount = await ChatMessage.countDocuments();
    console.log(`  📦 chatmessages collection: ${chatMessageCount} documents`);

    const conversationCount = await Conversation.countDocuments();
    console.log(`  📦 conversations collection: ${conversationCount} documents\n`);

    // Show indexes
    console.log('📑 Verifying indexes created...\n');
    
    const chatMessageIndexes = await ChatMessage.collection.getIndexes();
    console.log('  ChatMessage indexes:');
    Object.keys(chatMessageIndexes).forEach((idx) => {
      console.log(`    ✅ ${idx}`);
    });

    const conversationIndexes = await Conversation.collection.getIndexes();
    console.log('\n  Conversation indexes:');
    Object.keys(conversationIndexes).forEach((idx) => {
      console.log(`    ✅ ${idx}`);
    });

    console.log(`
╔════════════════════════════════════════════════════════════════════╗
║                                                                    ║
║         ✅ CHATBOT SETUP COMPLETE                                 ║
║                                                                    ║
║  Your chatbot system is ready!                                    ║
║                                                                    ║
║  Next Steps:                                                       ║
║  1. Start backend: npm start                                       ║
║  2. Test endpoints: See CHATBOT_QUICKSTART.md                     ║
║  3. Review DEPLOYMENT_CHECKLIST.md before production              ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝
    `);

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Setup failed:', error.message);
    console.error('\nTroubleshooting:');
    console.error('1. Verify MONGODB_URI in .env is correct');
    console.error('2. Check MongoDB connection: mongosh "your_uri"');
    console.error('3. Ensure MongoDB is running and accessible');
    process.exit(1);
  }
}

// Run setup
setupChatbot();
