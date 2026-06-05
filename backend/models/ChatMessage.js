const mongoose = require('mongoose');

const ChatMessageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    senderRole: {
      type: String,
      enum: ['patient', 'doctor', 'system', 'admin'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    messageType: {
      type: String,
      enum: ['text', 'alert', 'recommendation', 'report', 'prediction', 'query', 'voice_note', 'image', 'file'],
      default: 'text',
    },
    // Attachments (images, files)
    attachments: [
      {
        fileName: String,
        fileUrl: String,
        fileType: String,       // mimetype
        fileSize: Number,       // bytes
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
    // For AI-powered responses
    isAIGenerated: {
      type: Boolean,
      default: false,
    },
    aiContext: {
      type: {
        patientRiskLevel: String,
        prediction: mongoose.Schema.Types.Mixed,
        relevantVitals: [String],
        relevantLabs: [String],
        dataUsed: [String],
        confidence: Number,
      },
      default: null,
    },
    // Intent classification for chatbot
    intent: {
      type: String,
      enum: [
        'symptom_inquiry',
        'vital_check',
        'medication_question',
        'appointment',
        'risk_assessment',
        'lifestyle_advice',
        'report_explanation',
        'general_health',
        'emergency_alert',
        'follow_up',
        'other',
      ],
      default: 'other',
    },
    // Entities extracted from message
    entities: {
      symptoms: [String],
      vitals: mongoose.Schema.Types.Mixed,
      medications: [String],
      timeframe: String,
      keywords: [String],
    },
    // Relevance scoring
    relevanceScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.5,
    },
    // References to patient data that informed the response
    referencedData: {
      healthRecords: [mongoose.Schema.Types.ObjectId],
      wearableData: [mongoose.Schema.Types.ObjectId],
      reports: [mongoose.Schema.Types.ObjectId],
      predictions: [mongoose.Schema.Types.ObjectId],
    },
    // For tracking conversation flow
    isReply: Boolean,
    replyToMessageId: mongoose.Schema.Types.ObjectId,
    reactions: {
      helpful: { type: Number, default: 0 },
      unhelpful: { type: Number, default: 0 },
      userFeedback: String,
    },
    status: {
      type: String,
      enum: ['sent', 'delivered', 'read', 'archived'],
      default: 'sent',
    },
    readAt: Date,
    editedAt: Date,
  },
  {
    timestamps: true,
    collection: 'chatmessages',
  }
);

// Indexes for efficient querying
ChatMessageSchema.index({ conversationId: 1, createdAt: -1 });
ChatMessageSchema.index({ senderId: 1, createdAt: -1 });
ChatMessageSchema.index({ intent: 1 });
ChatMessageSchema.index({ isAIGenerated: 1 });
ChatMessageSchema.index({ status: 1 });

module.exports = mongoose.model('ChatMessage', ChatMessageSchema);
