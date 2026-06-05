#!/usr/bin/env node

/**
 * Chatbot API Test Script
 * Tests the chatbot endpoints after deployment
 * Usage: node scripts/testChatbotAPI.js
 */

const axios = require('axios');
require('dotenv').config({ path: '.env' });

const API_URL = `http://localhost:${process.env.PORT || 5000}/api/chat`;
let token = null;
let conversationId = null;
let patientId = null;

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m'
};

console.log(`
╔════════════════════════════════════════════════════════════════════╗
║                                                                    ║
║         CHATBOT API TEST SUITE                                    ║
║                                                                    ║
║         Testing endpoints & real-time features                    ║
║                                                                    ║
╚════════════════════════════════════════════════════════════════════╝

${colors.yellow}NOTE: Make sure the backend server is running (npm start)${colors.reset}
${colors.yellow}And ensure you have a valid JWT token${colors.reset}
`);

// Mock token (replace with real token if needed)
token = process.env.TEST_JWT_TOKEN || 'your_jwt_token_here';

const tests = [];

async function test(name, fn) {
  try {
    console.log(`\n${colors.blue}Testing:${colors.reset} ${name}`);
    await fn();
    console.log(`${colors.green}✅ PASS${colors.reset}`);
    tests.push({ name, status: 'PASS' });
  } catch (error) {
    console.error(`${colors.red}❌ FAIL${colors.reset}: ${error.message}`);
    tests.push({ name, status: 'FAIL' });
  }
}

async function runTests() {
  try {
    // Test 1: Server Health Check
    await test('Server is running', async () => {
      const response = await axios.get('http://localhost:5000/health');
      if (!response.data.success) throw new Error('Health check failed');
    });

    // Test 2: Create Conversation
    await test('Create conversation (patient_bot type)', async () => {
      const response = await axios.post(`${API_URL}/conversations/start`, {
        conversationType: 'patient_bot',
        topic: 'health_monitoring'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.data.conversationId) throw new Error('No conversation ID returned');
      conversationId = response.data.conversationId;
      console.log(`   📦 Conversation ID: ${conversationId}`);
    });

    // Test 3: Send Message (Symptom Inquiry)
    await test('Send message with intent recognition', async () => {
      const response = await axios.post(`${API_URL}/messages`, {
        conversationId: conversationId,
        content: 'I have been having chest pain and shortness of breath'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.data.message) throw new Error('No message returned');
      console.log(`   Intent: ${response.data.message.intent}`);
      console.log(`   Message Type: ${response.data.message.messageType}`);
    });

    // Test 4: Get Messages
    await test('Retrieve messages from conversation', async () => {
      const response = await axios.get(`${API_URL}/conversations/${conversationId}/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.data.messages || response.data.messages.length === 0) {
        throw new Error('No messages returned');
      }
      console.log(`   📬 Total messages: ${response.data.total}`);
    });

    // Test 5: Get AI Response (without storing)
    await test('Generate AI response', async () => {
      const response = await axios.post(`${API_URL}/ai/response`, {
        conversationId: conversationId,
        content: 'What is my heart rate?',
        userRole: 'patient'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.data.aiResponse) throw new Error('No AI response returned');
      console.log(`   Intent: ${response.data.intent}`);
      console.log(`   Confidence: ${(response.data.confidence * 100).toFixed(0)}%`);
    });

    // Test 6: Get Conversation Details
    await test('Retrieve conversation details', async () => {
      const response = await axios.get(`${API_URL}/conversations/${conversationId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.data.conversation) throw new Error('No conversation returned');
      console.log(`   Status: ${response.data.conversation.status}`);
      console.log(`   Messages: ${response.data.conversation.messageCount}`);
    });

    // Test 7: List All Conversations
    await test('List all conversations (paginated)', async () => {
      const response = await axios.get(`${API_URL}/conversations?limit=5`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.data.conversations) throw new Error('No conversations returned');
      console.log(`   📋 Total conversations: ${response.data.total}`);
      console.log(`   Current page: ${response.data.conversations.length} items`);
    });

  } catch (error) {
    if (error.code === 'ECONNREFUSED') {
      console.error(`
${colors.red}❌ CONNECTION FAILED${colors.reset}

The backend server is not running. Start it with:
  cd backend
  npm start

Or in a new terminal:
  node server.js
      `);
    } else if (error.response?.status === 401) {
      console.error(`
${colors.red}❌ AUTHENTICATION FAILED${colors.reset}

Valid JWT token required. You can:
1. Login and get a token from /api/auth/login
2. Or set TEST_JWT_TOKEN environment variable

Example:
  $env:TEST_JWT_TOKEN="your_token_here"
  node scripts/testChatbotAPI.js
      `);
    } else {
      console.error(`${colors.red}Test suite error:${colors.reset}`, error.message);
    }
  }

  // Summary
  console.log(`
╔════════════════════════════════════════════════════════════════════╗
║                      TEST SUMMARY                                 ║
╚════════════════════════════════════════════════════════════════════╝
  `);

  const passed = tests.filter(t => t.status === 'PASS').length;
  const failed = tests.filter(t => t.status === 'FAIL').length;
  const total = tests.length;

  console.log(`
  ✅ Passed: ${passed}/${total}
  ❌ Failed: ${failed}/${total}
  `);

  if (failed === 0 && total > 0) {
    console.log(`
${colors.green}╔════════════════════════════════════════════════════════════════════╗${colors.reset}
${colors.green}║                                                                    ║${colors.reset}
${colors.green}║         ✅ ALL TESTS PASSED - CHATBOT IS WORKING!                  ║${colors.reset}
${colors.green}║                                                                    ║${colors.reset}
${colors.green}║  Your system is ready for production deployment                   ║${colors.reset}
${colors.green}║                                                                    ║${colors.reset}
${colors.green}╚════════════════════════════════════════════════════════════════════╝${colors.reset}
    `);
  }
}

// Run all tests
runTests();
