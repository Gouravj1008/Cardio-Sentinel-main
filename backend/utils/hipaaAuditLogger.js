// backend/utils/hipaaAuditLogger.js
/**
 * HIPAA-Compliant Audit Logging System
 * Features:
 * - Field-level PHI tracking and encryption
 * - Immutable audit trail with hash verification
 * - Compliance anomaly detection
 * - Automatic access control enforcement
 */

const crypto = require('crypto');
const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');

// Sensitive field patterns that require encryption
const SENSITIVE_FIELDS = [
  'password', 'ssn', 'socialSecurityNumber', 'creditCard',
  'bloodPressure', 'bloodSugar', 'cholesterol', 'medicalHistory',
  'diagnosis', 'prescription', 'geneticData', 'mentalHealth',
  'substanceAbuse', 'hivStatus', 'zipCode', 'address'
];

// PHI (Protected Health Information) categories
const PHI_CATEGORIES = {
  VITAL_SIGNS: ['heartRate', 'bloodPressure', 'oxygenLevel', 'temperature'],
  MEDICAL_DATA: ['diagnosis', 'prescription', 'labResults', 'medicalHistory'],
  PERSONAL_INFO: ['name', 'dateOfBirth', 'address', 'phoneNumber', 'email'],
  DEVICE_DATA: ['wearableData', 'deviceSyncData']
};

class HIPAACompliantAuditLogger {
  static _toValidObjectId(value, fallback = null) {
    if (value && mongoose.Types.ObjectId.isValid(value)) {
      return new mongoose.Types.ObjectId(value);
    }
    if (fallback && mongoose.Types.ObjectId.isValid(fallback)) {
      return new mongoose.Types.ObjectId(fallback);
    }
    return new mongoose.Types.ObjectId();
  }

  /**
   * Log an audit event with HIPAA compliance
   * @param {Object} auditData - Audit event details
   * @param {string} auditData.user - User ID
   * @param {string} auditData.action - Action performed (READ, CREATE, UPDATE, DELETE, etc.)
   * @param {string} auditData.resourceType - Type of resource accessed
   * @param {string} auditData.resourceId - ID of resource accessed
   * @param {Object} auditData.req - Express request object
   * @param {Object} auditData.changedData - Original and modified data (for UPDATE)
   * @param {string} auditData.patientId - Patient ID (if accessing patient data)
   * @param {string} auditData.purpose - Purpose of access (TREATMENT, PAYMENT, OPERATIONS, etc.)
   * @returns {Promise<Object>} Saved audit log
   */
  static async logAudit(auditData) {
    try {
      const {
        user,
        action,
        resourceType,
        resourceId,
        req,
        changedData = {},
        patientId,
        purpose = 'TREATMENT',
        metadata = {}
      } = auditData;

      // Extract request information
      const ipAddress = this._extractIp(req);
      const userAgent = req.get('user-agent') || 'Unknown';
      const sessionId = req.sessionID || req.headers['x-session-id'];

      // Get user details for audit trail
      const userData = await User.findById(user).select('email role').lean().catch(() => null);
      const userEmail = userData?.email || 'unknown@system.local';
      const userRole = userData?.role || 'system';

      const safeUserId = this._toValidObjectId(user);
      const safePatientId = patientId ? this._toValidObjectId(patientId) : null;
      const safeResourceId = this._toValidObjectId(resourceId, safePatientId || safeUserId);

      // Detect compliance flags
      const complianceFlags = this._detectComplianceAnomalies(
        action,
        resourceType,
        ipAddress,
        new Date(),
        patientId
      );

      // Track field-level changes for PHI
      const changedFields = this._trackChangedFields(changedData, action);

      // Build audit entry
      const auditEntry = {
        userId: safeUserId,
        userEmail,
        userRole,
        action,
        resourceType,
        resourceId: safeResourceId,
        patientId: safePatientId,
        ipAddress,
        userAgent,
        sessionId,
        hostname: req.hostname,
        location: req.geoLocation || {},
        changedFields,
        outcome: 'SUCCESS',
        statusCode: 200,
        requestMetadata: {
          method: req.method,
          path: req.originalUrl || req.url,
          responseTime: req.responseTime || 0
        },
        phiAccessLevel: this._determinePHIAccessLevel(resourceType, action),
        dataSensitivity: this._calculateDataSensitivity(resourceType, changedFields),
        complianceFlags,
        retentionPeriod: '7_years'
      };

      // Encrypt sensitive fields if present
      if (changedFields.length > 0) {
        auditEntry.changedFields = changedFields.map(field => ({
          ...field,
          sensitive: SENSITIVE_FIELDS.includes(field.fieldName),
          oldValue: field.sensitive ? this._encryptValue(field.oldValue) : field.oldValue,
          newValue: field.sensitive ? this._encryptValue(field.newValue) : field.newValue
        }));
      }

      // Save to database
      const savedLog = await AuditLog.create(auditEntry);

      // Optional console logging for audit entries (stored DB audit remains enabled).
      const auditConsoleEnabled = String(process.env.HIPAA_AUDIT_CONSOLE || '').toLowerCase() === 'true';
      if (process.env.NODE_ENV === 'development' && auditConsoleEnabled) {
        console.log('[HIPAA AUDIT]', {
          user: userEmail,
          action,
          resource: resourceType,
          timestamp: new Date().toISOString(),
          compliance: complianceFlags
        });
      }

      // Alert if potential security issue
      if (complianceFlags.potentialBreach || complianceFlags.unusualAccess) {
        await this._alertSecurityTeam(savedLog);
      }

      return savedLog;

    } catch (error) {
      console.error('Audit logging error:', error.message);
      // Ensure audit logging doesn't block main operations
      // But log the error for investigation
      console.error('CRITICAL: Audit logging failed -', error);
      return null;
    }
  }

  /**
   * Log an access violation or security event
   */
  static async logSecurityEvent(securityData) {
    const auditData = {
      ...securityData,
      action: 'SECURITY_EVENT'
    };

    return this.logAudit(auditData);
  }

  /**
   * Extract client IP address (handles proxies)
   */
  static _extractIp(req) {
    return (
      req.headers['x-forwarded-for']?.split(',')[0].trim() ||
      req.headers['x-real-ip'] ||
      req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      '0.0.0.0'
    );
  }

  /**
   * Track changes at field level for PHI modifications
   */
  static _trackChangedFields(changedData, action) {
    if (action !== 'UPDATE' || !changedData.oldData || !changedData.newData) {
      return [];
    }

    const changes = [];
    const oldData = changedData.oldData;
    const newData = changedData.newData;

    // Compare all fields
    for (const key in newData) {
      if (oldData[key] !== newData[key]) {
        changes.push({
          fieldName: key,
          oldValue: oldData[key] ? String(oldData[key]).substring(0, 100) : null,
          newValue: newData[key] ? String(newData[key]).substring(0, 100) : null,
          sensitive: SENSITIVE_FIELDS.includes(key)
        });
      }
    }

    return changes;
  }

  /**
   * Detect compliance anomalies and unusual access patterns
   */
  static _detectComplianceAnomalies(action, resourceType, ipAddress, timestamp, patientId) {
    const flags = {
      requiresReview: false,
      potentialBreach: false,
      unusualAccess: false,
      bulkAccess: false,
      outsideOfficeHours: false
    };

    // Flag high-risk actions
    if (['DELETE', 'EXPORT', 'DOWNLOAD', 'PRINT'].includes(action)) {
      flags.requiresReview = true;
    }

    // Flag bulk data access
    if (action === 'READ' && resourceType === 'health_record') {
      // Could indicate bulk access - flagged for review
      flags.bulkAccess = true;
    }

    // Flag access outside office hours
    const hour = timestamp.getHours();
    const day = timestamp.getDay();
    if ((hour < 7 || hour > 19) && day !== 0 && day !== 6) {
      flags.outsideOfficeHours = true;
    }

    // Flag access from unusual locations (would need geolocation service)
    // This is a placeholder for future implementation

    return flags;
  }

  /**
   * Determine PHI access level based on action and resource
   */
  static _determinePHIAccessLevel(resourceType, action) {
    if (action === 'READ') {
      return 'FULL';  // Full read access
    }
    if (action === 'DOWNLOAD' || action === 'EXPORT') {
      return 'MASKED'; // Masked export
    }
    if (action === 'AGGREGATED') {
      return 'AGGREGATED'; // De-identified aggregate data
    }
    return 'LIMITED';
  }

  /**
   * Calculate data sensitivity based on resource type
   */
  static _calculateDataSensitivity(resourceType, changedFields) {
    if (['health_record', 'prescription', 'prediction'].includes(resourceType)) {
      return 'HIGH';
    }
    if (changedFields.some(f => f.sensitive)) {
      return 'HIGH';
    }
    if (['user', 'patient'].includes(resourceType)) {
      return 'MEDIUM';
    }
    return 'LOW';
  }

  /**
   * Encrypt sensitive values (for display in logs)
   * Note: In production, use a proper encryption key from environment
   */
  static _encryptValue(value) {
    if (!value) return null;
    
    const algorithm = 'aes-256-cbc';
    const key = crypto.scryptSync(process.env.ENCRYPTION_KEY || 'default-key-change-this', 'salt', 32);
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(String(value), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    return `${iv.toString('hex')}:${encrypted}`;
  }

  /**
   * Alert security team of potential breaches
   */
  static async _alertSecurityTeam(auditLog) {
    // TODO: Implement email/Slack alert
    console.warn('⚠️  SECURITY ALERT: Unusual access detected', {
      user: auditLog.userEmail,
      action: auditLog.action,
      resource: auditLog.resourceType,
      time: auditLog.timestamp,
      flags: auditLog.complianceFlags
    });
  }

  /**
   * Query audit logs with HIPAA compliance checks
   */
  static async queryAuditLogs(filters = {}, options = {}) {
    const {
      limit = 100,
      skip = 0,
      sort = { timestamp: -1 }
    } = options;

    try {
      const logs = await AuditLog
        .find(filters)
        .limit(limit)
        .skip(skip)
        .sort(sort)
        .lean();

      return logs;
    } catch (error) {
      console.error('Error querying audit logs:', error);
      return [];
    }
  }

  /**
   * Get audit trail for specific patient (for compliance review)
   */
  static async getPatientAuditTrail(patientId, options = {}) {
    const {
      startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // Last 90 days
      endDate = new Date(),
      limit = 500
    } = options;

    return this.queryAuditLogs(
      {
        patientId,
        timestamp: {
          $gte: startDate,
          $lte: endDate
        }
      },
      { limit, sort: { timestamp: -1 } }
    );
  }

  /**
   * Verify audit log integrity for compliance verification
   */
  static async verifyAuditIntegrity(logId) {
    return AuditLog.verifyIntegrity(logId);
  }

  /**
   * Generate compliance report for auditors
   */
  static async generateComplianceReport(startDate, endDate, filters = {}) {
    return AuditLog.getComplianceReport(startDate, endDate, filters);
  }
}

module.exports = HIPAACompliantAuditLogger;
