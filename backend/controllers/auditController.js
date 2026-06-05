// backend/controllers/auditController.js
/**
 * Audit Trail Management Controller
 * Handles HIPAA-compliant audit log retrieval, reporting, and compliance verification
 */

const HIPAACompliantAuditLogger = require('../utils/hipaaAuditLogger');
const AuditLog = require('../models/AuditLog');

/**
 * GET /api/audit/logs
 * Retrieve audit logs with filters
 * ADMIN/COMPLIANCE OFFICER only
 */
exports.getAuditLogs = async (req, res) => {
  try {
    const {
      userId,
      action,
      resourceType,
      startDate,
      endDate,
      limit = 100,
      skip = 0
    } = req.query;

    // Build filter query
    const filters = {};
    if (userId) filters.userId = userId;
    if (action) filters.action = action;
    if (resourceType) filters.resourceType = resourceType;
    if (startDate || endDate) {
      filters.timestamp = {};
      if (startDate) filters.timestamp.$gte = new Date(startDate);
      if (endDate) filters.timestamp.$lte = new Date(endDate);
    }

    // Execute query
    const logs = await HIPAACompliantAuditLogger.queryAuditLogs(
      filters,
      {
        limit: Math.min(parseInt(limit), 500),
        skip: parseInt(skip),
        sort: { timestamp: -1 }
      }
    );

    const total = await AuditLog.countDocuments(filters);

    res.json({
      success: true,
      data: {
        logs,
        pagination: {
          total,
          limit: parseInt(limit),
          skip: parseInt(skip)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch audit logs'
    });
  }
};

/**
 * GET /api/audit/patient/:patientId/trail
 * Get complete audit trail for patient access
 * PATIENT owns this, DOCTOR/ADMIN can access if authorized
 */
exports.getPatientAuditTrail = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { startDate, endDate, limit = 100 } = req.query;

    // Check authorization: patient can see their own trail, doctors/admins can see if they have access
    if (req.user.id !== patientId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized to view this patient\'s audit trail'
      });
    }

    const trail = await HIPAACompliantAuditLogger.getPatientAuditTrail(patientId, {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      limit: Math.min(parseInt(limit), 500)
    });

    res.json({
      success: true,
      data: {
        patientId,
        totalEvents: trail.length,
        events: trail
      }
    });
  } catch (error) {
    console.error('Error fetching patient audit trail:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch patient audit trail'
    });
  }
};

/**
 * GET /api/audit/compliance-report
 * Generate compliance report for auditors
 * COMPLIANCE OFFICER only
 */
exports.getComplianceReport = async (req, res) => {
  try {
    const {
      startDate,
      endDate,
      userId,
      resourceType,
      includeBreaches = true
    } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'startDate and endDate are required'
      });
    }

    const filters = {};
    if (userId) filters.userId = userId;
    if (resourceType) filters.resourceType = resourceType;

    const report = await HIPAACompliantAuditLogger.generateComplianceReport(
      new Date(startDate),
      new Date(endDate),
      filters
    );

    // Add security breach analysis if requested
    if (includeBreaches === 'true') {
      report.securityIncidents = {
        potentialBreaches: report.potentialBreaches?.length || 0,
        unusualActivity: report.unusualActivity?.length || 0,
        logsRequiringReview: report.potentialBreaches?.concat(report.unusualActivity || []) || []
      };
    }

    res.json({
      success: true,
      data: report
    });
  } catch (error) {
    console.error('Error generating compliance report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate compliance report'
    });
  }
};

/**
 * POST /api/audit/verify-integrity
 * Verify integrity of audit logs for compliance verification
 * COMPLIANCE OFFICER only
 */
exports.verifyAuditIntegrity = async (req, res) => {
  try {
    const { logIds = [] } = req.body;

    if (!logIds || logIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'logIds array is required'
      });
    }

    const results = await Promise.all(
      logIds.map(logId => HIPAACompliantAuditLogger.verifyAuditIntegrity(logId))
    );

    const allValid = results.every(r => r.valid);

    res.json({
      success: true,
      data: {
        allValid,
        results: results.map((r, i) => ({
          logId: logIds[i],
          valid: r.valid,
          reason: r.reason
        }))
      }
    });
  } catch (error) {
    console.error('Error verifying audit integrity:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify audit integrity'
    });
  }
};

/**
 * GET /api/audit/data-access-summary
 * Get summary of data access for specific patient/record
 * Used for patient transparency (GDPR/HIPAA compliance)
 */
exports.getDataAccessSummary = async (req, res) => {
  try {
    const { patientId, resourceId } = req.query;

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'patientId is required'
      });
    }

    // Authorization check
    if (req.user.id !== patientId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized'
      });
    }

    const filters = { patientId };
    if (resourceId) filters.resourceId = resourceId;

    const logs = await HIPAACompliantAuditLogger.queryAuditLogs(filters, {
      limit: 1000
    });

    // Summarize access patterns
    const summary = {
      patientId,
      totalAccess: logs.length,
      accessByAction: {},
      accessByUser: {},
      accessByResourceType: {},
      unusualAccess: logs.filter(l => l.complianceFlags?.unusualAccess),
      lastAccess: logs[0]?.timestamp
    };

    logs.forEach(log => {
      // Group by action
      summary.accessByAction[log.action] = (summary.accessByAction[log.action] || 0) + 1;
      
      // Group by user
      summary.accessByUser[log.userEmail] = (summary.accessByUser[log.userEmail] || 0) + 1;
      
      // Group by resource type
      summary.accessByResourceType[log.resourceType] = (summary.accessByResourceType[log.resourceType] || 0) + 1;
    });

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error('Error generating data access summary:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate data access summary'
    });
  }
};

/**
 * GET /api/audit/user-activity
 * Get activity log for specific user
 * ADMIN only (privacy protected)
 */
exports.getUserActivity = async (req, res) => {
  try {
    const { userId, limit = 100, skip = 0 } = req.query;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'userId is required'
      });
    }

    const logs = await HIPAACompliantAuditLogger.queryAuditLogs(
      { userId },
      {
        limit: Math.min(parseInt(limit), 500),
        skip: parseInt(skip),
        sort: { timestamp: -1 }
      }
    );

    // Group activity by date
    const activityByDate = {};
    logs.forEach(log => {
      const date = log.timestamp.toISOString().split('T')[0];
      if (!activityByDate[date]) activityByDate[date] = [];
      activityByDate[date].push({
        action: log.action,
        resource: log.resourceType,
        timestamp: log.timestamp,
        outcome: log.outcome
      });
    });

    res.json({
      success: true,
      data: {
        userId,
        totalEvents: logs.length,
        activityByDate
      }
    });
  } catch (error) {
    console.error('Error fetching user activity:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user activity'
    });
  }
};

/**
 * GET /api/audit/security-incidents
 * Get security incidents and anomalies for investigation
 * SECURITY OFFICER only
 */
exports.getSecurityIncidents = async (req, res) => {
  try {
    const { startDate, endDate, limit = 100 } = req.query;

    const filters = {
      $or: [
        { 'complianceFlags.potentialBreach': true },
        { 'complianceFlags.unusualAccess': true },
        { 'complianceFlags.requiresReview': true },
        { outcome: 'FAILURE' }
      ]
    };

    if (startDate || endDate) {
      filters.timestamp = {};
      if (startDate) filters.timestamp.$gte = new Date(startDate);
      if (endDate) filters.timestamp.$lte = new Date(endDate);
    }

    const incidents = await AuditLog
      .find(filters)
      .limit(Math.min(parseInt(limit), 500))
      .sort({ timestamp: -1 })
      .lean();

    res.json({
      success: true,
      data: {
        totalIncidents: incidents.length,
        incidents,
        requiresAttention: incidents.filter(i => i.complianceFlags?.potentialBreach)
      }
    });
  } catch (error) {
    console.error('Error fetching security incidents:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch security incidents'
    });
  }
};
