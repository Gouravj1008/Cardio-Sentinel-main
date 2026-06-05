// backend/models/VoiceScreeningResponse.js
const mongoose = require('mongoose');

const voiceScreeningResponseSchema = new mongoose.Schema({
  screeningId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'VoiceScreening',
    required: true,
    index: true
  },
  
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // The question that was asked
  questionKey: {
    type: String,
    required: true,
    enum: [
      'greeting_response',
      'chest_pain',
      'chest_pain_severity',
      'breathlessness',
      'breathlessness_severity',
      'palpitations',
      'palpitations_severity',
      'swelling',
      'swelling_severity',
      'dizziness',
      'dizziness_severity',
      'fatigue',
      'fatigue_severity',
      'medical_history',
      'current_medications',
      'family_history'
    ]
  },
  
  // Raw response from voice recognition
  response: {
    type: String,
    required: true
  },
  
  // Processed/interpreted response
  processedResponse: {
    type: mongoose.Schema.Types.Mixed, // Can be boolean, string, or object
    required: true
  },
  
  // Speech recognition confidence (0-1)
  confidence: {
    type: Number,
    min: 0,
    max: 1,
    required: true
  },
  
  // Duration of voice input in seconds
  duration: Number,
  
  // Audio metadata
  audio: {
    format: String, // e.g., 'opus', 'wav', 'mp3'
    duration: Number, // seconds
    sampleRate: Number, // Hz
    channels: Number,
    bitrate: Number, // kbps
    fileSize: Number, // bytes
    storagePath: String // Cloud storage URL
  },
  
  // Whether response was clarified with follow-up
  requiresClarification: {
    type: Boolean,
    default: false
  },
  
  clarificationAttempts: {
    type: Number,
    default: 0
  },
  
  // Timestamp of response
  timestamp: {
    type: Date,
    default: Date.now,
    index: true
  },
  
  // Language used for this response
  language: {
    type: String,
    enum: ['hi', 'mr', 'te', 'ta', 'bn', 'gu', 'kn', 'ml', 'pa', 'or', 'as', 'ur'],
    required: true
  },
  
  // Session info
  sessionId: String
});

// Compound index for efficient queries
voiceScreeningResponseSchema.index({ screeningId: 1, timestamp: 1 });
voiceScreeningResponseSchema.index({ patientId: 1, timestamp: -1 });

module.exports = mongoose.model('VoiceScreeningResponse', voiceScreeningResponseSchema);
