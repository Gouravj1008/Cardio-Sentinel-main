// backend/routes/auditRoutes.js
/**
 * Audit Trail Management Routes
 * HIPAA-compliant audit log endpoints
 */

const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const auditController = require('../controllers/auditController');

const router = express.Router();

// All audit routes require authentication
router.use(protect);

/**
 * ADMIN/COMPLIANCE OFFICER Routes
 * Access to system-wide audit logs
 */

// Get all audit logs with filters
router.get(
  '/logs',
  authorize('admin', 'compliance_officer'),
  auditController.getAuditLogs
);

// Get compliance report for auditors
router.get(
  '/compliance-report',
  authorize('admin', 'compliance_officer'),
  auditController.getComplianceReport
);

// Verify integrity of audit logs
router.post(
  '/verify-integrity',
  authorize('admin', 'compliance_officer'),
  auditController.verifyAuditIntegrity
);

// Get security incidents
router.get(
  '/security-incidents',
  authorize('admin', 'security_officer'),
  auditController.getSecurityIncidents
);

// Get user activity
router.get(
  '/user-activity',
  authorize('admin'),
  auditController.getUserActivity
);

/**
 * PATIENT/DOCTOR Routes
 * Access to patient-specific audit trails (for transparency)
 */

// Get audit trail for specific patient
// Patient can view their own, Doctor/Admin can view if authorized
router.get(
  '/patient/:patientId/trail',
  auditController.getPatientAuditTrail
);

// Get data access summary for patient (who accessed their data, when, etc.)
router.get(
  '/data-access-summary',
  auditController.getDataAccessSummary
);

module.exports = router;
