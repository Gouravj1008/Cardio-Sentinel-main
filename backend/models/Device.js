// backend/models/Device.js
const mongoose = require('mongoose');
const crypto = require('crypto');

const deviceSchema = new mongoose.Schema({
  // Owner of the device
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Device identification
  name: {
    type: String,
    required: true,
    trim: true
  },
  deviceId: {
    type: String,
    unique: true,
    sparse: true
  },
  
  // Platform/manufacturer
  platform: {
    type: String,
    enum: ['samsung_health', 'apple_health', 'google_fit', 'fitbit', 'garmin', 'xiaomi', 'huawei', 'withings', 'generic'],
    default: 'generic'
  },
  
  // Device type
  deviceType: {
    type: String,
    enum: ['smartwatch', 'fitness_band', 'smart_ring', 'bp_monitor', 'glucometer', 'pulse_oximeter', 'smart_scale', 'ecg_monitor', 'cgm', 'other'],
    default: 'smartwatch'
  },
  
  // Model information
  manufacturer: String,
  model: String,
  firmwareVersion: String,
  
  // API Key for device authentication (hashed)
  apiKey: {
    type: String,
    select: false
  },
  apiKeyPrefix: String, // First 8 chars for identification
  
  // Connection status
  isActive: {
    type: Boolean,
    default: true
  },
  lastSeen: Date,
  lastDataReceived: Date,
  
  // Supported metrics
  supportedMetrics: [{
    type: String,
    enum: ['heart_rate', 'blood_pressure', 'spo2', 'steps', 'calories', 'sleep', 'stress', 'temperature', 'blood_glucose', 'ecg', 'hrv', 'respiratory_rate', 'weight', 'body_fat']
  }],
  
  // Sync configuration
  syncInterval: {
    type: Number,
    default: 300 // 5 minutes in seconds
  },
  realtimeEnabled: {
    type: Boolean,
    default: true
  },
  
  // Platform-specific credentials (encrypted)
  platformCredentials: {
    accessToken: String,
    refreshToken: String,
    tokenExpiry: Date,
    userId: String
  }
}, {
  timestamps: true
});

// Generate API key for device
deviceSchema.methods.generateApiKey = function() {
  const apiKey = crypto.randomBytes(32).toString('hex');
  this.apiKey = crypto.createHash('sha256').update(apiKey).digest('hex');
  this.apiKeyPrefix = apiKey.substring(0, 8);
  return apiKey; // Return unhashed key to show user once
};

// Verify API key
deviceSchema.methods.verifyApiKey = function(providedKey) {
  const hash = crypto.createHash('sha256').update(providedKey).digest('hex');
  return this.apiKey === hash;
};

// Update last seen
deviceSchema.methods.updateLastSeen = function() {
  this.lastSeen = new Date();
  return this.save();
};

// Index for efficient queries
deviceSchema.index({ patient: 1, platform: 1 });
deviceSchema.index({ apiKeyPrefix: 1 });

module.exports = mongoose.model('Device', deviceSchema);
