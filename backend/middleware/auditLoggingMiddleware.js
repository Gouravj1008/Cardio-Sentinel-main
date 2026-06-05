// backend/middleware/auditLoggingMiddleware.js
/**
 * Automatic Audit Logging Middleware
 * Automatically logs all API calls that access or modify PHI
 */

const HIPAACompliantAuditLogger = require('../utils/hipaaAuditLogger');

// Routes where audit logging should be enabled
const AUDITED_ROUTES = [
  { pattern: /^\/api\/health\//, action: 'READ', resourceType: 'health_record' },
  { pattern: /^\/api\/patient\//, action: 'READ', resourceType: 'patient' },
  { pattern: /^\/api\/disease-prediction\/predict/, action: 'READ', resourceType: 'prediction' },
  { pattern: /^\/api\/wearable\/ingest/, action: 'CREATE', resourceType: 'wearable_data' },
  { pattern: /^\/api\/reports\/upload/, action: 'CREATE', resourceType: 'report' },
  { pattern: /^\/api\/prescriptions/, action: 'SHARE', resourceType: 'prescription' },
  { pattern: /^\/api\/doctor\//, action: 'READ', resourceType: 'patient' },
  { pattern: /^\/api\/admin\/users/, action: 'READ', resourceType: 'user' }
];

/**
 * Middleware to wrap response and log audit trail
 */
const auditLoggingMiddleware = (req, res, next) => {
  // Check if this route should be audited
  const shouldAudit = AUDITED_ROUTES.some(route => route.pattern.test(req.originalUrl));

  if (!shouldAudit) {
    return next();
  }

  // Store original response json method
  const originalJson = res.json;

  // Override json method to log after response
  res.json = function(data) {
    // Only log successful requests
    if (res.statusCode >= 200 && res.statusCode < 300) {
      // Extract audit information from request
      const auditInfo = _extractAuditInfo(req, res);

      // Log asynchronously (don't block response)
      (async () => {
        try {
          await HIPAACompliantAuditLogger.logAudit({
            user: req.user?.id || req.headers['x-system-user'],
            action: auditInfo.action,
            resourceType: auditInfo.resourceType,
            resourceId: auditInfo.resourceId,
            req,
            patientId: auditInfo.patientId,
            changedData: auditInfo.changedData
          });
        } catch (error) {
          console.error('Failed to log audit trail:', error);
        }
      })();
    }

    // Call original json method
    return originalJson.call(this, data);
  };

  next();
};

/**
 * Extract audit information from request
 */
function _extractAuditInfo(req, res) {
  const info = {
    action: 'READ',
    resourceType: 'unknown',
    resourceId: null,
    patientId: null,
    changedData: null
  };

  const route = req.originalUrl;
  const method = req.method;

  // Determine action based on HTTP method
  if (method === 'POST') {
    info.action = 'CREATE';
  } else if (method === 'PUT' || method === 'PATCH') {
    info.action = 'UPDATE';
    if (req.body?.oldData && req.body?.newData) {
      info.changedData = {
        oldData: req.body.oldData,
        newData: req.body.newData
      };
    }
  } else if (method === 'DELETE') {
    info.action = 'DELETE';
  }

  // Determine resource type based on route
  if (route.includes('/health/')) {
    info.resourceType = 'health_record';
    info.patientId = req.params.patientId || req.user?.id;
  } else if (route.includes('/patient/')) {
    info.resourceType = 'patient';
    info.patientId = req.params.patientId || req.user?.id;
  } else if (route.includes('/wearable/')) {
    info.resourceType = 'wearable_data';
    info.patientId = req.params.patientId || req.user?.id;
  } else if (route.includes('/disease-prediction/')) {
    info.resourceType = 'prediction';
    info.patientId = req.params.patientId || req.user?.id;
  } else if (route.includes('/reports/')) {
    info.resourceType = 'report';
    info.patientId = req.params.patientId || req.user?.id;
  } else if (route.includes('/prescriptions/')) {
    info.resourceType = 'prescription';
  } else if (route.includes('/doctor/')) {
    info.resourceType = 'patient';
    info.patientId = req.params.patientId;
  }

  // Extract resource ID
  if (req.params.id) {
    info.resourceId = req.params.id;
  } else if (req.body?._id) {
    info.resourceId = req.body._id;
  }

  return info;
}

module.exports = auditLoggingMiddleware;
