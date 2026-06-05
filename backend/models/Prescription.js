/**
 * Prescription Model
 * Stores AI-generated medical recommendations for doctor approval
 */

const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  deviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
    required: false,
    index: true
  },
  riskLevel: {
    type: String,
    enum: ['critical', 'high', 'moderate', 'mild', 'healthy'],
    required: true,
    index: true
  },
  riskScore: {
    type: Number,
    min: 0,
    max: 100,
    required: true
  },
  vitals: {
    heartRate: Number,
    bloodPressure: {
      systolic: Number,
      diastolic: Number
    },
    spo2: Number,
    stress: Number,
    temperature: Number,
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  recommendations: [{
    category: String,
    priority: {
      type: String,
      enum: ['critical', 'high', 'normal']
    },
    recommendation: String,
    action: mongoose.Schema.Types.Mixed,
    duration: String,
    riskFactor: String,
    note: String
  }],
  diagnosticFactors: [{
    factor: String,
    impact: Number,
    weight: Number
  }],
  generatedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  status: {
    type: String,
    enum: ['pending_review', 'approved', 'rejected', 'implemented'],
    default: 'pending_review',
    index: true
  },
  priority: {
    type: String,
    enum: ['IMMEDIATE', 'URGENT', 'IMPORTANT', 'ROUTINE', 'MAINTAIN'],
    default: 'ROUTINE'
  },
  doctorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  doctorNotes: String,
  doctorSignature: String,
  approvedAt: Date,
  rejectionReason: String,
  rejectedAt: Date,
  
  // Implementation tracking
  implementationStatus: {
    type: String,
    enum: ['not_started', 'in_progress', 'completed'],
    default: 'not_started'
  },
  patientFeedback: String,
  followUpRequired: {
    type: Boolean,
    default: true
  },
  nextReviewDate: Date,
  
  // Medical compliance
  hipaaCompliant: {
    type: Boolean,
    default: true
  },
  dataEncrypted: {
    type: Boolean,
    default: true
  },
  auditLog: [{
    action: String,
    user: mongoose.Schema.Types.ObjectId,
    timestamp: Date,
    notes: String
  }]
}, {
  timestamps: true,
  collection: 'prescriptions'
});

// Indices for performance
prescriptionSchema.index({ patientId: 1, generatedAt: -1 });
prescriptionSchema.index({ deviceId: 1, riskLevel: 1 });
prescriptionSchema.index({ status: 1, priority: 1 });
prescriptionSchema.index({ doctorId: 1, status: 1 });

// Virtual fields
prescriptionSchema.virtual('ageInDays').get(function() {
  return Math.floor((Date.now() - this.generatedAt) / (1000 * 60 * 60 * 24));
});

prescriptionSchema.virtual('isPending').get(function() {
  return this.status === 'pending_review';
});

prescriptionSchema.virtual('requiresImmediateAction').get(function() {
  return this.priority === 'IMMEDIATE' || this.priority === 'URGENT';
});

// Methods
prescriptionSchema.methods.approve = async function(doctorId, doctorNotes = '') {
  this.status = 'approved';
  this.doctorId = doctorId;
  this.doctorNotes = doctorNotes;
  this.approvedAt = new Date();
  this.auditLog.push({
    action: 'approved',
    user: doctorId,
    timestamp: new Date(),
    notes: doctorNotes
  });
  return this.save();
};

prescriptionSchema.methods.reject = async function(doctorId, reason = '') {
  this.status = 'rejected';
  this.doctorId = doctorId;
  this.rejectionReason = reason;
  this.rejectedAt = new Date();
  this.auditLog.push({
    action: 'rejected',
    user: doctorId,
    timestamp: new Date(),
    notes: reason
  });
  return this.save();
};

prescriptionSchema.methods.markImplemented = async function() {
  this.status = 'implemented';
  this.implementationStatus = 'completed';
  this.auditLog.push({
    action: 'marked_implemented',
    timestamp: new Date()
  });
  return this.save();
};

prescriptionSchema.methods.updatePatientFeedback = async function(feedback) {
  this.patientFeedback = feedback;
  this.auditLog.push({
    action: 'patient_feedback_added',
    timestamp: new Date(),
    notes: feedback
  });
  return this.save();
};

// Middleware to add audit trail
prescriptionSchema.pre('save', function(next) {
  if (!this.auditLog) {
    this.auditLog = [];
  }
  next();
});

const Prescription = mongoose.model('Prescription', prescriptionSchema);

module.exports = Prescription;
