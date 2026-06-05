// backend/models/VoiceScreening.js
const mongoose = require('mongoose');

const voiceScreeningSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  language: {
    type: String,
    enum: ['hi', 'mr', 'te', 'ta', 'bn', 'gu', 'kn', 'ml', 'pa', 'or', 'as', 'ur'],
    required: true
  },
  
  symptoms: {
    chest_pain: { type: Boolean, default: false },
    chest_pain_severity: { type: String, enum: ['mild', 'moderate', 'severe'], default: null },
    
    breathlessness: { type: Boolean, default: false },
    breathlessness_severity: { type: String, enum: ['mild', 'moderate', 'severe'], default: null },
    
    palpitations: { type: Boolean, default: false },
    palpitations_severity: { type: String, enum: ['mild', 'moderate', 'severe'], default: null },
    
    swelling: { type: Boolean, default: false },
    swelling_severity: { type: String, enum: ['mild', 'moderate', 'severe'], default: null },
    
    dizziness: { type: Boolean, default: false },
    dizziness_severity: { type: String, enum: ['mild', 'moderate', 'severe'], default: null },
    
    fatigue: { type: Boolean, default: false },
    fatigue_severity: { type: String, enum: ['mild', 'moderate', 'severe'], default: null },
  },
  
  riskAssessment: {
    riskScore: {
      type: Number,
      min: 0,
      max: 1,
      required: true
    },
    category: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      required: true
    },
    recommendations: [String],
    followUpRequired: Boolean,
    estimatedTimeToFollowUp: String, // e.g., "Immediately", "Within 24 hours", "Within 1 week"
  },
  
  familyInvolvementRecommended: {
    type: Boolean,
    default: false
  },
  
  status: {
    type: String,
    enum: ['in_progress', 'completed', 'archived'],
    default: 'in_progress'
  },
  
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  
  completedAt: Date,
  
  // For tracking speech recognition quality
  audioQuality: {
    noiseLevel: Number, // 0-100
    clarity: Number, // 0-100
    frequency: Number // Hz
  },
  
  // Network conditions during screening
  networkInfo: {
    bandwidth: Number, // kbps
    latency: Number, // ms
    packetLoss: Number // percentage
  },
  
  // Notes from patient or doctor
  notes: String,
  
  // Medical history used for assessment
  medicalHistory: {
    existingConditions: [String],
    currentMedications: [String],
    recentHospitalization: Boolean,
    recentSurgery: Boolean
  }
});

// Index for fast queries
voiceScreeningSchema.index({ patientId: 1, timestamp: -1 });
voiceScreeningSchema.index({ language: 1 });
voiceScreeningSchema.index({ status: 1 });

module.exports = mongoose.model('VoiceScreening', voiceScreeningSchema);
