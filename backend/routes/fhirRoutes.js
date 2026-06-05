// backend/routes/fhirRoutes.js
/**
 * FHIR & ABDM Data Exchange Routes
 * RESTful endpoints for FHIR resources and ABDM integration
 */

const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const fhirController = require('../controllers/fhirController');

const router = express.Router();

// All routes require authentication
router.use(protect);

/**
 * FHIR Resource Endpoints
 * Return standard FHIR R4 formatted resources
 */

// Get patient as FHIR Patient resource
router.get('/patient/:patientId', fhirController.getFHIRPatient);

// Get patient vitals as FHIR Observation resources
router.get('/observations/:patientId', fhirController.getFHIRObservations);

// Get complete FHIR Bundle (all patient resources)
router.get('/bundle/:patientId', fhirController.getFHIRBundle);

/**
 * ABDM Integration Endpoints
 * Link records, manage consent, share data with ABDM ecosystem
 */

// Link patient health record to ABDM Health ID (ABHA)
router.post('/abdm/link', authorize('patient'), fhirController.linkToABDM);

// Create consent request for data access
router.post('/abdm/consent/request', authorize('patient'), fhirController.createConsentRequest);

// Get consent request status
router.get('/abdm/consent/:consentRequestId/status', fhirController.getConsentStatus);

// Share health data via ABDM
router.post('/abdm/share', authorize('patient'), fhirController.shareDataViaBDM);

// Fetch patient's shared health records from ABDM
router.get('/abdm/records', authorize('patient'), fhirController.fetchABDMRecords);

// Revoke consent
router.post('/abdm/consent/:consentId/revoke', authorize('patient'), fhirController.revokeConsent);

/**
 * Bulk Export Endpoints (for interoperability)
 */

// Export patient data as FHIR JSON (HIPAA-compliant)
router.get('/$export/:patientId', authorize('patient'), fhirController.getFHIRBundle);

module.exports = router;
