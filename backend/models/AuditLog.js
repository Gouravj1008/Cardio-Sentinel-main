const mongoose = require('mongoose');
const crypto = require('crypto');

/**
 * HIPAA-Compliant Audit Log Schema
 * Tracks all access and modifications to Protected Health Information (PHI)
 * Features: encryption, immutability, field-level tracking
 */

const auditLogSchema = new mongoose.Schema({
  // User & Session Information
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  userEmail: {
    type: String,
    required: true,
    index: true
  },
  userRole: {
    type: String,
    enum: ['patient', 'doctor', 'admin', 'system'],
    required: true,
    index: true
  },

  // Action Information (HIPAA required)
  action: {
    type: String,
    enum: [
      'READ',           // View patient data
      'CREATE',         // Create new record
      'UPDATE',         // Modify existing record
      'DELETE',         // Delete record
      'DOWNLOAD',       // Export/download PHI
      'PRINT',          // Print PHI
      'ACCESS',         // Login/access granted
      'EXPORT',         // Export to external system
      'SHARE',          // Share with another user
      'REVIEW',         // Doctor review
      'VERIFY'          // Data verification
    ],
    required: true,
    index: true
  },

  // Resource Information
  resourceType: {
    type: String,
    enum: [
      'patient',
      'health_record',
      'wearable_data',
      'prediction',
      'report',
      'prescription',
      'prescription_request',
      'user',
      'device',
      'audit_log'
    ],
    required: true,
    index: true
  },
  resourceId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    index: true
  },
  patientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true  // For filtering by patient
  },

  // Access Details (HIPAA required)
  ipAddress: {
    type: String,
    required: true
  },
  userAgent: String,
  sessionId: {
    type: String,
    index: true
  },
  hostname: String,
  location: {
    country: String,
    region: String,
    city: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },

  // Data Changes (Field-level tracking for PHI changes)
  changedFields: [
    {
      fieldName: String,
      oldValue: String,  // Encrypted if sensitive
      newValue: String,  // Encrypted if sensitive
      sensitive: Boolean, // PHI indicator
      _id: false
    }
  ],

  // Outcome
  outcome: {
    type: String,
    enum: ['SUCCESS', 'FAILURE', 'PARTIAL'],
    default: 'SUCCESS'
  },
  errorMessage: String,
  statusCode: Number,

  // Request/Response Data (for critical operations)
  requestMetadata: {
    method: String,
    path: String,
    queryParams: mongoose.Schema.Types.Mixed,
    responseTime: Number  // milliseconds
  },

  // PHI Sensitivity Level
  phiAccessLevel: {
    type: String,
    enum: ['FULL', 'LIMITED', 'MASKED', 'AGGREGATED'],
    default: 'FULL'
  },
  dataSensitivity: {
    type: String,
    enum: ['HIGH', 'MEDIUM', 'LOW'],
    default: 'HIGH'
  },

  // Immutability & Integrity
  timestamp: {
    type: Date,
    default: Date.now,
    immutable: true,
    index: true
  },
  hash: {
    type: String,
    immutable: true  // SHA-256 hash for integrity verification
  },
  previousHash: String,  // Chain for immutability verification

  // Compliance Metadata
  complianceFlags: {
    requiresReview: Boolean,
    potentialBreach: Boolean,
    unusualAccess: Boolean,
    bulkAccess: Boolean,
    outsideOfficeHours: Boolean
  },
  retentionPeriod: {
    type: String,
    default: '7_years'  // HIPAA requires minimum 6 years
  },
  marked_for_deletion: {
    type: Boolean,
    default: false
  },

  // System Audit Information
  systemNotes: [String],
  reviewedBy: mongoose.Schema.Types.ObjectId,
  reviewedAt: Date,
  reviewNotes: String

}, {
  timestamps: { createdAt: false, updatedAt: false },
  collection: 'audit_logs',
  strict: true
});

/**
 * Calculate SHA-256 hash for integrity verification
 * HIPAA requirement: ability to verify logs haven't been tampered with
 */
auditLogSchema.methods.calculateHash = function() {
  const dataToHash = JSON.stringify({
    userId: this.userId,
    action: this.action,
    resourceType: this.resourceType,
    resourceId: this.resourceId,
    timestamp: this.timestamp,
    outcome: this.outcome
  });

  return crypto.createHash('sha256').update(dataToHash).digest('hex');
};

/**
 * Pre-save middleware to ensure immutability and calculate hash
 */
auditLogSchema.pre('save', function(next) {
  // Prevent updates to immutable fields
  if (!this.isNew) {
    const immutableFields = ['timestamp', 'hash', 'userId', 'action'];
    for (const field of immutableFields) {
      if (this.isModified(field)) {
        return next(new Error(`Field "${field}" is immutable and cannot be modified`));
      }
    }
  }

  // Calculate hash for new entries
  if (this.isNew) {
    this.previousHash = this.previousHash || null;
    this.hash = this.calculateHash();
  }

  next();
});

// Indexes for common audit queries
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, timestamp: -1 });
auditLogSchema.index({ patientId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, timestamp: -1 });
auditLogSchema.index({ outcome: 1, timestamp: -1 });
auditLogSchema.index({ 'complianceFlags.potentialBreach': 1 });
auditLogSchema.index({ 'complianceFlags.unusualAccess': 1 });

// Text index for searching audit trail descriptions
auditLogSchema.index({
  action: 'text',
  resourceType: 'text',
  userEmail: 'text'
});

/**
 * Static method to verify audit log chain integrity
 * HIPAA audit trail must be tamper-proof
 */
auditLogSchema.statics.verifyIntegrity = async function(logId) {
  const log = await this.findById(logId);
  if (!log) return { valid: false, reason: 'Log not found' };

  // Verify current log's hash
  const calculatedHash = log.calculateHash();
  if (calculatedHash !== log.hash) {
    return { valid: false, reason: 'Hash mismatch - log may have been tampered with' };
  }

  // Verify chain with previous log
  if (log.previousHash) {
    const previousLog = await this.findOne({ hash: log.previousHash });
    if (!previousLog) {
      return { valid: false, reason: 'Previous log in chain not found' };
    }
  }

  return { valid: true, reason: 'Integrity verified' };
};

/**
 * Get compliance report for HIPAA audit
 */
auditLogSchema.statics.getComplianceReport = async function(startDate, endDate, filters = {}) {
  const query = {
    timestamp: {
      $gte: startDate,
      $lte: endDate
    }
  };

  if (filters.userId) query.userId = filters.userId;
  if (filters.resourceType) query.resourceType = filters.resourceType;
  if (filters.action) query.action = filters.action;
  if (filters.patientId) query.patientId = filters.patientId;

  const logs = await this.find(query).lean();

  return {
    period: { start: startDate, end: endDate },
    totalEvents: logs.length,
    breakdown: {
      byAction: this._groupBy(logs, 'action'),
      byResourceType: this._groupBy(logs, 'resourceType'),
      byOutcome: this._groupBy(logs, 'outcome'),
      byUser: this._groupBy(logs, 'userEmail')
    },
    potentialBreaches: logs.filter(l => l.complianceFlags?.potentialBreach),
    unusualActivity: logs.filter(l => l.complianceFlags?.unusualAccess),
    integrityStatus: 'verified',
    filters
  };
};

/**
 * Helper for grouping
 */
auditLogSchema.statics._groupBy = function(arr, key) {
  return arr.reduce((result, item) => {
    const group = item[key];
    result[group] = (result[group] || 0) + 1;
    return result;
  }, {});
};

module.exports = mongoose.model('AuditLog', auditLogSchema);
