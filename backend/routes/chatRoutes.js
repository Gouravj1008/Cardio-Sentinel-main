/**
 * chatRoutes.js
 * Routes for patient-doctor & patient-AI conversations with real-time data integration
 */

const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { protect, authorize } = require('../middleware/auth');

// ============ CONVERSATION MANAGEMENT ============

// Start a new conversation
router.post('/conversations/start', protect, chatController.startConversation);

// Get all conversations for user
router.get('/conversations', protect, chatController.getConversations);

// Get specific conversation
router.get('/conversations/:conversationId', protect, chatController.getConversation);

// Update conversation details
router.put('/conversations/:conversationId', protect, chatController.updateConversation);

// Close/archive conversation
router.post('/conversations/:conversationId/close', protect, chatController.closeConversation);

// Search conversations
router.get('/conversations/search', protect, chatController.searchConversations);

// Get conversation statistics
router.get('/stats/conversations', protect, chatController.getConversationStats);

// ============ MESSAGING ============

// Send message (now supports file attachments via multer)
router.post('/messages', protect, chatController.chatUploadMiddleware.array('attachments', 5), chatController.sendMessage);

// Get messages in conversation
router.get('/conversations/:conversationId/messages', protect, chatController.getMessages);

// ============ AI-POWERED FEATURES ============

// Generate AI response based on message
router.post('/ai/response', protect, chatController.generateAIResponse);

// Get patient data context (for doctor or patient viewing own data)
router.get('/patients/:patientId/context', protect, chatController.getPatientDataContext);

// Get health recommendations
router.post('/recommendations', protect, authorize('doctor', 'admin'), chatController.provideHealthRecommendation);

// ============ DOCTOR INBOX & REPLY ============

// Get doctor inbox (all patient messages)
router.get('/inbox', protect, authorize('doctor', 'admin'), chatController.getDoctorInbox);

// Doctor reply to patient message (with file/image upload support)
router.post('/reply', protect, authorize('doctor', 'admin'), chatController.chatUploadMiddleware.array('attachments', 5), chatController.doctorReply);

// ============ PATIENT CONVERSATIONS ============

// Get patient's conversations and messages (including doctor replies with attachments)
router.get('/my-conversations', protect, chatController.getPatientConversations);

// ============ AI CALL AGENT ============

// AI call agent response (when doctor is unavailable)
router.post('/ai/call-agent', protect, chatController.aiCallAgentResponse);

module.exports = router;
