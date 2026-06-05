const mongoose = require('mongoose');

const ConversationSchema = new mongoose.Schema(
  {
    // Participants
    participants: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        role: {
          type: String,
          enum: ['patient', 'doctor', 'system'],
          required: true,
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
        lastReadAt: Date,
      },
    ],

    // For doctor-patient conversations
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },

    // Conversation metadata
    title: String,
    description: String,
    topic: {
      type: String,
      enum: ['general', 'diagnosis', 'treatment', 'follow_up', 'emergency', 'prescription'],
      default: 'general',
    },
    conversationType: {
      type: String,
      enum: ['one_on_one', 'patient_bot', 'doctor_bot', 'group', 'ai_support'],
      default: 'one_on_one',
    },

    // AI-powered conversation context
    aiContext: {
      isAIParticipant: {
        type: Boolean,
        default: false,
      },
      model: String, // "gpt-4", "medical-bert", etc.
      systemPrompt: String,
      knowledgeBase: [String],
      trainingDataUsed: [String],
    },

    // Patient health context
    patientHealthContext: {
      currentRiskLevel: String,
      latestPrediction: mongoose.Schema.Types.Mixed,
      activeSymptoms: [String],
      ongoingTreatments: [String],
      relevantVitals: mongoose.Schema.Types.Mixed,
      lastDataUpdate: Date,
    },

    // Conversation state
    status: {
      type: String,
      enum: ['active', 'closed', 'archived', 'flagged'],
      default: 'active',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    isUrgent: {
      type: Boolean,
      default: false,
    },

    // Message summary
    messageCount: {
      type: Number,
      default: 0,
    },
    summary: String,
    keyTopics: [String],
    actionItems: [
      {
        action: String,
        assignedTo: mongoose.Schema.Types.ObjectId,
        dueDate: Date,
        completed: Boolean,
      },
    ],

    // Tags and categorization
    tags: [String],
    category: String,

    // Performance metrics
    avgResponseTime: Number,
    avgRelevanceScore: Number,
    userSatisfraction: {
      rating: { type: Number, min: 1, max: 5 },
      feedback: String,
    },

    // Attachments/References
    attachedReports: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Report',
      },
    ],
    attachedPrescriptions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Prescription',
      },
    ],
    attachedPredictions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Prediction',
      },
    ],

    // Compliance and audit
    isCompliant: Boolean,
    consentGiven: Boolean,
    dataPrivacyAcknowledged: Boolean,
    auditLog: [
      {
        action: String,
        userId: mongoose.Schema.Types.ObjectId,
        timestamp: Date,
        details: String,
      },
    ],

    // Scheduling
    scheduledFollowUp: {
      type: Date,
      index: true,
    },
    isFollowUp: Boolean,
    followUpOf: mongoose.Schema.Types.ObjectId,
  },
  {
    timestamps: true,
    collection: 'conversations',
  }
);

// Indexes
ConversationSchema.index({ patientId: 1, doctorId: 1 });
ConversationSchema.index({ 'participants.userId': 1 });
ConversationSchema.index({ status: 1, createdAt: -1 });
ConversationSchema.index({ priority: 1, isUrgent: 1 });
ConversationSchema.index({ conversationType: 1 });

module.exports = mongoose.model('Conversation', ConversationSchema);
