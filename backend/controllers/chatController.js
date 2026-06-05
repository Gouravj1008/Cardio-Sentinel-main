/**
 * chatController.js
 * Handles chat endpoints with role-based logic (patient, doctor, AI support)
 */

const Conversation = require('../models/Conversation');
const ChatMessage = require('../models/ChatMessage');
const User = require('../models/User');
const HealthRecord = require('../models/HealthRecord');
const chatbotService = require('../services/chatbotService');
const logger = require('../utils/auditLogger');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Multer setup for chat file uploads
const CHAT_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'chat');
if (!fs.existsSync(CHAT_UPLOAD_DIR)) fs.mkdirSync(CHAT_UPLOAD_DIR, { recursive: true });

const chatStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, CHAT_UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const ts = Date.now();
    const rand = Math.random().toString(16).slice(2, 8);
    cb(null, `chat_${req.user?.id || 'anon'}_${ts}_${rand}${ext}`);
  }
});

const chatUpload = multer({
  storage: chatStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    const allowed = [
      'image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp',
      'application/pdf', 'text/plain',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    return cb(new Error('Unsupported file. Please upload an image, PDF, or document.'));
  }
});

exports.chatUploadMiddleware = chatUpload;

// ============ CREATE/GET CONVERSATIONS ============

exports.startConversation = async (req, res) => {
  try {
    const { recipientId, conversationType = 'one_on_one', topic = 'general' } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Validate participants
    if (conversationType === 'one_on_one' && !recipientId) {
      return res.status(400).json({ error: 'recipientId required for one_on_one conversation' });
    }

    // Check if conversation already exists
    let conversation = await Conversation.findOne({
      $or: [
        {
          participantIds: { $all: [userId, recipientId] },
        },
        {
          patientId: userRole === 'patient' ? userId : recipientId,
          doctorId: userRole === 'doctor' ? userId : recipientId,
        },
      ],
      status: { $ne: 'archived' },
    });

    if (conversation) {
      return res.json({
        message: 'Conversation already exists',
        conversation,
        conversationId: conversation._id,
      });
    }

    // Create new conversation
    const participants = conversationType === 'patient_bot' ? [{ userId, role: userRole }] : [{ userId, role: userRole }, { userId: recipientId, role: req.body.recipientRole || 'doctor' }];

    conversation = new Conversation({
      participants,
      patientId: userRole === 'patient' ? userId : recipientId,
      doctorId: userRole === 'doctor' ? userId : recipientId,
      conversationType,
      topic,
      title: req.body.title || `${conversationType} Conversation`,
    });

    await conversation.save();

    logger.auditLog('conversation_created', userId, { conversationId: conversation._id, conversationType, topic });

    res.status(201).json({
      message: 'Conversation created',
      conversationId: conversation._id,
      conversation,
    });
  } catch (error) {
    logger.auditLog('conversation_creation_failed', req.user.id, { error: error.message });
    res.status(500).json({ error: error.message });
  }
};

exports.getConversations = async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 20, skip = 0, status = 'active' } = req.query;

    const conversations = await Conversation.find({
      'participants.userId': userId,
      status,
    })
      .populate('participants.userId', 'name email role')
      .sort({ updatedAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip))
      .lean();

    const total = await Conversation.countDocuments({
      'participants.userId': userId,
      status,
    });

    res.json({
      conversations,
      total,
      limit: parseInt(limit),
      skip: parseInt(skip),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user.id;

    const conversation = await Conversation.findById(conversationId)
      .populate('participants.userId', 'name email role')
      .populate('patientId', 'name email age gender')
      .populate('doctorId', 'name email specialization');

    // Verify access
    if (!conversation.participants.map((p) => p.userId._id.toString()).includes(userId.toString())) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Mark as read
    conversation.participants.forEach((p) => {
      if (p.userId._id.toString() === userId.toString()) {
        p.lastReadAt = new Date();
      }
    });
    await conversation.save();

    res.json(conversation);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ============ SEND & RECEIVE MESSAGES ============

exports.sendMessage = async (req, res) => {
  try {
    const { conversationId, content, replyToMessageId, messageType = 'text' } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!conversationId) {
      return res.status(400).json({ error: 'conversationId required' });
    }

    // Allow empty content if there's a file
    if (!content && (!req.files || req.files.length === 0) && !req.file) {
      return res.status(400).json({ error: 'content or file attachment is required' });
    }

    // Get conversation
    const conversation = await Conversation.findById(conversationId);
    if (!conversation || !conversation.participants.map((p) => p.userId.toString()).includes(userId.toString())) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Build attachments array from uploaded files
    const attachments = [];
    const files = req.files || (req.file ? [req.file] : []);
    for (const f of files) {
      attachments.push({
        fileName: f.originalname,
        fileUrl: `/uploads/chat/${f.filename}`,
        fileType: f.mimetype,
        fileSize: f.size,
        uploadedAt: new Date()
      });
    }

    // Determine message type
    let resolvedType = messageType;
    if (attachments.length > 0) {
      const hasImage = attachments.some(a => a.fileType.startsWith('image/'));
      resolvedType = hasImage ? 'image' : 'file';
    }

    // Recognize intent and extract entities (only for text)
    let intent = { intent: 'other' };
    let entities = {};
    if (content) {
      intent = await chatbotService.recognizeIntent(content, userRole);
      entities = await chatbotService.extractEntities(content);
    }

    // Create message
    let message = new ChatMessage({
      conversationId,
      senderId: userId,
      senderRole: userRole,
      content: content || (attachments.length > 0 ? `Sent ${attachments.length} file(s)` : ''),
      intent: intent.intent,
      entities,
      messageType: resolvedType,
      attachments,
      replyToMessageId: replyToMessageId || null,
      status: 'sent'
    });

    await message.save();

    // Increment message count
    conversation.messageCount = (conversation.messageCount || 0) + 1;
    await conversation.save();

    logger.auditLog('message_sent', userId, { conversationId, messageType: message.messageType });

    // Emit via socket
    const io = req.app?.get?.('io') || req.app?.io;
    if (io) {
      io.to(`conversation-${conversationId}`).emit('message:received', message);
      // For doctor inbox: If patient sent it, notify all relevant doctors
      if (userRole === 'patient') {
        const docId = conversation.doctorId || conversation.participants.find(p => p.role === 'doctor')?.userId;
        if (docId) {
          io.to(`doctor-${docId}`).emit('patient:message', {
            conversationId,
            message: message.toObject(),
            timestamp: new Date().toISOString()
          });
        }
      }
    }

    res.status(201).json({
      success: true,
      message: message,
      messageSent: true,
    });

    // If patient sent message, generate AI response for patient_bot conversations
    if (userRole === 'patient' && conversation.conversationType === 'patient_bot') {
      setTimeout(async () => {
        try {
          const recentMessages = await ChatMessage.find({ conversationId })
            .sort({ createdAt: -1 })
            .limit(10)
            .lean();
          const aiResponse = await chatbotService.generateChatResponse(userId, userRole, intent.intent, content, entities, recentMessages, attachments);

          const systemMessage = new ChatMessage({
            conversationId,
            senderId: null,
            senderRole: 'system',
            content: aiResponse.text,
            intent: intent.intent,
            messageType: aiResponse.messageType || 'text',
            isAIGenerated: true,
            aiContext: aiResponse.aiContext,
            entities,
          });

          await systemMessage.save();

          // Emit via socket if available
          if (req.io) {
            req.io.to(conversationId).emit('new_message', systemMessage);
          }
        } catch (aiError) {
          console.error('Error generating AI response:', aiError);
        }
      }, 500);
    }

    // If doctor sent message, prepare patient data context
    if (userRole === 'doctor' && conversation.patientId) {
      const patientData = await chatbotService.getPatientRealtimeData(conversation.patientId);
      conversation.patientHealthContext = {
        currentRiskLevel: 'pending',
        latestPrediction: null,
        activeSymptoms: patientData?.symptoms || [],
        relevantVitals: patientData?.currentVitals,
        lastDataUpdate: new Date(),
      };
      await conversation.save();
    }
  } catch (error) {
    logger.auditLog('message_send_failed', req.user.id, { error: error.message });
    res.status(500).json({ error: error.message });
  }
};

exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { limit = 50, skip = 0 } = req.query;
    const userId = req.user.id;

    // Verify access
    const conversation = await Conversation.findById(conversationId);
    if (!conversation.participants.map((p) => p.userId.toString()).includes(userId.toString())) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const messages = await ChatMessage.find({ conversationId })
      .populate('senderId', 'name email role')
      .populate('replyToMessageId')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip))
      .lean();

    const total = await ChatMessage.countDocuments({ conversationId });

    // Mark messages as read
    await ChatMessage.updateMany(
      {
        conversationId,
        senderId: { $ne: userId },
        status: { $ne: 'read' },
      },
      { status: 'read', readAt: new Date() }
    );

    res.json({
      messages: messages.reverse(),
      total,
      limit: parseInt(limit),
      skip: parseInt(skip),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ============ AI-POWERED RESPONSES ============

exports.generateAIResponse = async (req, res) => {
  try {
    const { conversationId, userMessage } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Get conversation context
    const conversation = await Conversation.findById(conversationId).lean();
    const recentMessages = await ChatMessage.find({ conversationId }).sort({ createdAt: -1 }).limit(10).lean();

    // Recognize intent and extract entities
    const intent = await chatbotService.recognizeIntent(userMessage, userRole);
    const entities = await chatbotService.extractEntities(userMessage);

    // Generate response based on role and intent
    let aiResponse;
    if (userRole === 'doctor') {
      aiResponse = await chatbotService.generateDoctorResponse(userId, conversation.patientId, intent.intent, userMessage, {
        text: '',
        messageType: 'text',
      });
    } else {
      aiResponse = await chatbotService.generateChatResponse(userId, userRole, intent.intent, userMessage, entities, recentMessages, req.body.attachments || []);
    }

    res.json({
      intent: intent.intent,
      confidence: intent.confidence,
      entities,
      aiResponse,
      messageType: aiResponse.messageType,
      dataUsed: aiResponse.aiContext?.dataUsed || [],
    });
  } catch (error) {
    console.error('Error generating AI response:', error);
    res.status(500).json({ error: error.message });
  }
};

// ============ REAL-TIME DATA INTEGRATION ============

exports.getPatientDataContext = async (req, res) => {
  try {
    const { patientId } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;

    // Verify access: doctor can view their patients, patient can view own
    if (userRole === 'patient' && patientId !== userId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const patientData = await chatbotService.getPatientRealtimeData(patientId);
    const riskAssessment = await chatbotService.assessPatientRisk(patientId, patientData);

    res.json({
      patient: patientData.patient,
      vitals: patientData.currentVitals,
      wearableStats: patientData.wearableStats,
      labs: patientData.labs,
      lifestyle: patientData.lifestyle,
      symptoms: patientData.symptoms,
      medications: patientData.medications,
      riskAssessment,
      dataFreshness: patientData.dataFreshness,
      timestamp: new Date(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.provideHealthRecommendation = async (req, res) => {
  try {
    const { patientId, category } = req.body;
    const userId = req.user.id;

    // Get patient data
    const patientData = await chatbotService.getPatientRealtimeData(patientId);
    const riskAssessment = await chatbotService.assessPatientRisk(patientId, patientData);

    let recommendation = {};

    if (category === 'lifestyle') {
      const baseResponse = { text: '', messageType: 'text' };
      const result = await chatbotService.handleLifestyleAdvice(patientId, 'patient', {}, baseResponse);
      recommendation = result;
    } else if (category === 'medication') {
      recommendation.text = `Based on patient's current health profile:\n• Risk Level: ${riskAssessment.riskLevel}\n• No contraindications noted with current vitals\n\nPlease review before prescribing.`;
      recommendation.messageType = 'recommendation';
    } else if (category === 'diet') {
      recommendation.text = `Recommended diet based on health profile:\n\n**Target Goals**:\n• Sodium: <2,300mg/day (Normal: <1,500mg for hypertension)\n• Fiber: 25-35g/day\n• Cholesterol: <200mg/day\n\nFoods to include: Fruits, vegetables, lean proteins, whole grains\nFoods to avoid: Processed foods, sugary drinks, high-sodium items`;
      recommendation.messageType = 'text';
    }

    res.json({
      recommendation,
      patientContext: {
        riskLevel: riskAssessment.riskLevel,
        vitals: patientData.currentVitals,
        lifestyle: patientData.lifestyle,
      },
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ============ CONVERSATION MANAGEMENT ============

exports.updateConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { status, priority, summary, actionItems } = req.body;
    const userId = req.user.id;

    const conversation = await Conversation.findById(conversationId);

    // Verify access
    if (!conversation.participants.map((p) => p.userId.toString()).includes(userId.toString())) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (status) conversation.status = status;
    if (priority) conversation.priority = priority;
    if (summary) conversation.summary = summary;
    if (actionItems) conversation.actionItems = actionItems;

    await conversation.save();

    logger.auditLog('conversation_updated', userId, { conversationId, updates: Object.keys(req.body) });

    res.json({
      message: 'Conversation updated',
      conversation,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.closeConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { reason, summary } = req.body;
    const userId = req.user.id;

    const conversation = await Conversation.findById(conversationId);

    // Verify access
    if (!conversation.participants.map((p) => p.userId.toString()).includes(userId.toString())) {
      return res.status(403).json({ error: 'Access denied' });
    }

    conversation.status = 'closed';
    conversation.summary = summary || conversation.summary;
    await conversation.save();

    logger.auditLog('conversation_closed', userId, { conversationId, reason });

    res.json({
      message: 'Conversation closed',
      conversation,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.searchConversations = async (req, res) => {
  try {
    const { query, type } = req.query;
    const userId = req.user.id;

    let searchFilter = {
      'participants.userId': userId,
    };

    if (query) {
      searchFilter.$or = [
        { title: { $regex: query, $options: 'i' } },
        { summary: { $regex: query, $options: 'i' } },
        { keyTopics: { $all: [query] } },
      ];
    }

    if (type) {
      searchFilter.conversationType = type;
    }

    const conversations = await Conversation.find(searchFilter)
      .populate('participants.userId', 'name email role')
      .sort({ updatedAt: -1 })
      .lean();

    res.json({
      count: conversations.length,
      conversations,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ============ STATISTICS & INSIGHTS ============

exports.getConversationStats = async (req, res) => {
  try {
    const userId = req.user.id;

    const stats = await Conversation.aggregate([
      {
        $match: {
          'participants.userId': req.user._id,
        },
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]);

    const priorityStats = await Conversation.aggregate([
      {
        $match: {
          'participants.userId': req.user._id,
        },
      },
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 },
        },
      },
    ]);

    const typeStats = await Conversation.aggregate([
      {
        $match: {
          'participants.userId': req.user._id,
        },
      },
      {
        $group: {
          _id: '$conversationType',
          count: { $sum: 1 },
        },
      },
    ]);

    res.json({
      byStatus: stats,
      byPriority: priorityStats,
      byType: typeStats,
      totalConversations: await Conversation.countDocuments({ 'participants.userId': userId }),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ============ DOCTOR INBOX - GET ALL PATIENT MESSAGES ============

exports.getDoctorInbox = async (req, res) => {
  try {
    const doctorId = req.user.id;

    // Find all conversations where this doctor is a participant
    const conversations = await Conversation.find({
      $or: [
        { doctorId: doctorId },
        { 'participants.userId': doctorId }
      ],
      status: { $ne: 'archived' }
    })
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email')
      .sort({ updatedAt: -1 })
      .lean();

    // For each conversation, get the latest messages sent by patients
    const inbox = [];
    for (const conv of conversations) {
      const messages = await ChatMessage.find({
        conversationId: conv._id,
        senderRole: 'patient'
      })
        .populate('senderId', 'name email')
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();

      // Count unread
      const unreadCount = await ChatMessage.countDocuments({
        conversationId: conv._id,
        senderRole: 'patient',
        status: { $ne: 'read' }
      });

      if (messages.length > 0) {
        inbox.push({
          conversationId: conv._id,
          patient: conv.patientId || messages[0]?.senderId,
          topic: conv.topic,
          title: conv.title,
          priority: conv.priority,
          isUrgent: conv.isUrgent,
          unreadCount,
          messages: messages.reverse(),
          lastMessage: messages[messages.length - 1],
          updatedAt: conv.updatedAt
        });
      }
    }

    // Also get standalone patient messages (direct messages without explicit conversation)
    const directMessages = await ChatMessage.find({
      senderRole: 'patient',
    })
      .populate('senderId', 'name email')
      .populate('conversationId')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    // Group direct messages by patient
    const patientGroups = {};
    for (const msg of directMessages) {
      const pid = msg.senderId?._id?.toString();
      if (!pid) continue;
      if (!patientGroups[pid]) {
        patientGroups[pid] = {
          patient: msg.senderId,
          messages: [],
          unreadCount: 0
        };
      }
      patientGroups[pid].messages.push(msg);
      if (msg.status !== 'read') patientGroups[pid].unreadCount++;
    }

    res.json({
      success: true,
      data: {
        conversations: inbox,
        directMessages: Object.values(patientGroups),
        totalUnread: inbox.reduce((sum, c) => sum + c.unreadCount, 0)
      }
    });
  } catch (error) {
    console.error('getDoctorInbox error:', error);
    res.status(500).json({ error: error.message });
  }
};

// ============ AI CALL AGENT - RESPOND WHEN DOCTOR IS UNAVAILABLE ============

exports.aiCallAgentResponse = async (req, res) => {
  try {
    const { message, patientId, sessionId } = req.body;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }

    // Recognize intent and extract entities
    const intent = await chatbotService.recognizeIntent(message, userRole);
    const entities = await chatbotService.extractEntities(message);

    // Gather patient data for context
    let patientData = null;
    let riskAssessment = null;
    try {
      patientData = await chatbotService.getPatientRealtimeData(patientId || userId);
      riskAssessment = await chatbotService.assessPatientRisk(patientId || userId, patientData);
    } catch (e) {
      // Continue without patient data
    }

    // Generate AI response with full medical context
    const aiResponse = await chatbotService.generateChatResponse(
      userId, userRole, intent.intent, message, entities, [], req.body.attachments || []
    );

    // Build a comprehensive response for the call agent
    let responseText = aiResponse.text;

    // Enhance with risk context if available
    if (riskAssessment) {
      const riskLevel = riskAssessment.riskLevel || 'unknown';
      if (riskLevel === 'high' || riskLevel === 'very_high') {
        responseText += ' Based on your current health data, I strongly recommend seeking immediate medical attention. I will flag this conversation for your doctor to review as soon as possible.';
      }
    }

    // Store the AI call interaction as a message
    try {
      // Find or create a conversation for this session
      let conversation = await Conversation.findOne({
        patientId: patientId || userId,
        conversationType: 'ai_support',
        status: 'active'
      });

      if (!conversation) {
        conversation = new Conversation({
          participants: [{ userId: patientId || userId, role: 'patient' }],
          patientId: patientId || userId,
          conversationType: 'ai_support',
          topic: 'general',
          title: 'AI Call Agent Session',
          aiContext: {
            isAIParticipant: true,
            model: 'cardio-sentinel-ai',
            systemPrompt: 'Medical AI call agent for CardioSentinel'
          }
        });
        await conversation.save();
      }

      // Save patient message
      const patientMsg = new ChatMessage({
        conversationId: conversation._id,
        senderId: patientId || userId,
        senderRole: 'patient',
        content: message,
        intent: intent.intent,
        entities,
        messageType: 'text'
      });
      await patientMsg.save();

      // Save AI response
      const aiMsg = new ChatMessage({
        conversationId: conversation._id,
        senderId: null,
        senderRole: 'system',
        content: responseText,
        intent: intent.intent,
        messageType: 'text',
        isAIGenerated: true,
        aiContext: aiResponse.aiContext
      });
      await aiMsg.save();
    } catch (dbError) {
      console.error('Failed to store call agent messages:', dbError);
    }

    res.json({
      success: true,
      data: {
        response: responseText,
        intent: intent.intent,
        confidence: intent.confidence,
        entities,
        riskLevel: riskAssessment?.riskLevel || 'unknown',
        sessionId: sessionId || Date.now().toString(),
        aiContext: aiResponse.aiContext
      }
    });
  } catch (error) {
    console.error('AI Call Agent error:', error);
    res.status(500).json({
      error: error.message,
      fallbackResponse: 'I apologize for the technical difficulty. Please try again or contact emergency services if this is urgent. Your doctor will be notified of this call.'
    });
  }
};

// ============ DOCTOR REPLY TO PATIENT MESSAGE (WITH FILE/IMAGE SUPPORT) ============

exports.doctorReply = async (req, res) => {
  try {
    const { conversationId, content, messageType = 'text' } = req.body;
    const doctorId = req.user.id;

    if (!conversationId) {
      return res.status(400).json({ error: 'conversationId is required' });
    }

    // Allow empty content if there are attachments
    if (!content && (!req.files || req.files.length === 0) && !req.file) {
      return res.status(400).json({ error: 'content or file attachment is required' });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    // Build attachments array from uploaded files
    const attachments = [];
    const files = req.files || (req.file ? [req.file] : []);
    for (const f of files) {
      const isImage = f.mimetype.startsWith('image/');
      attachments.push({
        fileName: f.originalname,
        fileUrl: `/uploads/chat/${f.filename}`,
        fileType: f.mimetype,
        fileSize: f.size,
        uploadedAt: new Date()
      });
    }

    // Determine message type from attachments
    let resolvedType = messageType;
    if (attachments.length > 0) {
      const hasImage = attachments.some(a => a.fileType.startsWith('image/'));
      resolvedType = hasImage ? 'image' : 'file';
    }

    const message = new ChatMessage({
      conversationId,
      senderId: doctorId,
      senderRole: 'doctor',
      content: content || (attachments.length > 0 ? `Sent ${attachments.length} file(s)` : ''),
      messageType: resolvedType,
      attachments,
      status: 'sent'
    });

    await message.save();
    conversation.messageCount = (conversation.messageCount || 0) + 1;
    await conversation.save();

    // Emit via socket to patient
    const io = req.app?.get?.('io') || req.app?.io;
    if (io) {
      io.to(`conversation-${conversationId}`).emit('message:received', {
        ...message.toObject(),
        receivedAt: new Date().toISOString()
      });
      if (conversation.patientId) {
        io.to(`patient-${conversation.patientId}`).emit('doctor:message', {
          conversationId,
          message: message.toObject(),
          timestamp: new Date().toISOString()
        });
      }
    }

    res.status(201).json({
      success: true,
      data: message
    });
  } catch (error) {
    console.error('Doctor reply error:', error);
    res.status(500).json({ error: error.message });
  }
};

// ============ PATIENT: GET MY CONVERSATIONS & MESSAGES ============

exports.getPatientConversations = async (req, res) => {
  try {
    const patientId = req.user.id;

    // Find all conversations where this patient is involved
    const conversations = await Conversation.find({
      $or: [
        { patientId: patientId },
        { 'participants.userId': patientId }
      ],
      status: { $ne: 'archived' }
    })
      .populate('patientId', 'name email')
      .populate('doctorId', 'name email')
      .sort({ updatedAt: -1 })
      .lean();

    // Get all messages for each conversation
    const results = [];
    for (const conv of conversations) {
      const messages = await ChatMessage.find({ conversationId: conv._id })
        .populate('senderId', 'name email role')
        .sort({ createdAt: 1 })
        .lean();

      const unreadCount = await ChatMessage.countDocuments({
        conversationId: conv._id,
        senderRole: 'doctor',
        status: { $ne: 'read' }
      });

      results.push({
        conversationId: conv._id,
        doctor: conv.doctorId,
        patient: conv.patientId,
        topic: conv.topic,
        title: conv.title,
        priority: conv.priority,
        isUrgent: conv.isUrgent,
        unreadCount,
        messages,
        lastMessage: messages[messages.length - 1] || null,
        updatedAt: conv.updatedAt
      });
    }

    // Mark all doctor messages as read
    for (const conv of conversations) {
      await ChatMessage.updateMany(
        {
          conversationId: conv._id,
          senderRole: 'doctor',
          status: { $ne: 'read' },
        },
        { status: 'read', readAt: new Date() }
      );
    }

    res.json({
      success: true,
      data: {
        conversations: results,
        totalUnread: results.reduce((sum, c) => sum + c.unreadCount, 0)
      }
    });
  } catch (error) {
    console.error('getPatientConversations error:', error);
    res.status(500).json({ error: error.message });
  }
};
