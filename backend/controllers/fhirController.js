// backend/controllers/fhirController.js
/**
 * FHIR & ABDM Data Exchange Controller
 * Handles FHIR resource generation and ABDM gateway integration
 */

const FHIRConverter = require('../utils/fhirConverter');
const ABDMGateway = require('../utils/abdmGateway');
const HealthRecord = require('../models/HealthRecord');
const User = require('../models/User');
const HIPAACompliantAuditLogger = require('../utils/hipaaAuditLogger');

/**
 * GET /api/fhir/patient/:patientId
 * Get patient data in FHIR Patient resource format
 */
exports.getFHIRPatient = async (req, res) => {
  try {
    const { patientId } = req.params;

    // Check authorization
    if (req.user.id !== patientId && req.user.role !== 'admin' && req.user.role !== 'doctor') {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    const user = await User.findById(patientId);
    const healthRecord = await HealthRecord.findOne({ patient: patientId });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const fhirPatient = FHIRConverter.toFHIRPatient(user, healthRecord);

    // Log this access
    await HIPAACompliantAuditLogger.logAudit({
      user: req.user.id,
      action: 'READ',
      resourceType: 'patient',
      resourceId: patientId,
      req,
      patientId
    });

    res.json({ success: true, data: fhirPatient });
  } catch (error) {
    console.error('Error fetching FHIR patient:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch patient data' });
  }
};

/**
 * GET /api/fhir/observations/:patientId
 * Get patient vitals as FHIR Observation resources
 */
exports.getFHIRObservations = async (req, res) => {
  try {
    const { patientId } = req.params;

    const healthRecord = await HealthRecord.findOne({ patient: patientId });
    if (!healthRecord) {
      return res.status(404).json({ success: false, message: 'No health record found' });
    }

    const observations = FHIRConverter.toFHIRObservations(
      {
        heartRate: healthRecord.heartRate,
        systolic: healthRecord.bloodPressureSystolic,
        diastolic: healthRecord.bloodPressureDiastolic,
        oxygenSaturation: healthRecord.oxygenSaturation,
        temperature: healthRecord.temperature,
        bmi: healthRecord.bmi,
        cholesterol: healthRecord.cholesterol,
        bloodSugar: healthRecord.bloodSugar
      },
      patientId
    );

    res.json({ success: true, data: observations });
  } catch (error) {
    console.error('Error fetching FHIR observations:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch observations' });
  }
};

/**
 * GET /api/fhir/bundle/:patientId
 * Get complete FHIR bundle for patient (all resources)
 */
exports.getFHIRBundle = async (req, res) => {
  try {
    const { patientId } = req.params;

    const user = await User.findById(patientId);
    const healthRecord = await HealthRecord.findOne({ patient: patientId });

    if (!user) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    // Gather all FHIR resources
    const resources = [];

    // Add Patient resource
    resources.push(FHIRConverter.toFHIRPatient(user, healthRecord));

    // Add Observations (vitals)
    if (healthRecord) {
      const observations = FHIRConverter.toFHIRObservations(
        {
          heartRate: healthRecord.heartRate,
          systolic: healthRecord.bloodPressureSystolic,
          diastolic: healthRecord.bloodPressureDiastolic,
          oxygenSaturation: healthRecord.oxygenSaturation,
          temperature: healthRecord.temperature,
          bmi: healthRecord.bmi,
          cholesterol: healthRecord.cholesterol,
          bloodSugar: healthRecord.bloodSugar
        },
        patientId
      );
      resources.push(...observations);

      // Add Conditions if diagnosed
      if (healthRecord.conditions && healthRecord.conditions.length > 0) {
        healthRecord.conditions.forEach(condition => {
          resources.push(FHIRConverter.toFHIRCondition(condition, patientId));
        });
      }

      // Add MedicationStatements if prescribed
      if (healthRecord.medications && healthRecord.medications.length > 0) {
        healthRecord.medications.forEach(medication => {
          resources.push(FHIRConverter.toFHIRMedicationStatement(medication, patientId));
        });
      }
    }

    // Create FHIR Document Bundle
    const bundle = FHIRConverter.createBundle(resources, 'document');

    res.json({ success: true, data: bundle });
  } catch (error) {
    console.error('Error creating FHIR bundle:', error);
    res.status(500).json({ success: false, message: 'Failed to create FHIR bundle' });
  }
};

/**
 * POST /api/fhir/abdm/link
 * Link patient health record to ABDM Health ID (ABHA)
 */
exports.linkToABDM = async (req, res) => {
  try {
    const { patientId } = req.user.id;
    const { abhaNumber } = req.body;

    if (!abhaNumber) {
      return res.status(400).json({ success: false, message: 'ABHA number required' });
    }

    const user = await User.findById(patientId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    // Validate ABHA number with ABDM
    const validation = await ABDMGateway.validateABHA(abhaNumber);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: 'Invalid ABHA number' });
    }

    // Link health record to ABDM
    const result = await ABDMGateway.linkHealthRecord(user, abhaNumber);

    // Store ABHA number in user profile
    await User.findByIdAndUpdate(patientId, {
      $set: { abhaNumber, phrId: result.phrId, abdmLinkedAt: new Date() }
    });

    res.json({
      success: true,
      message: 'Health record linked to ABHA',
      data: result
    });
  } catch (error) {
    console.error('Error linking to ABDM:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/fhir/abdm/consent/request
 * Create consent request for data access via ABDM
 */
exports.createConsentRequest = async (req, res) => {
  try {
    const { abhaNumber, requesterType, purpose, dataCategories } = req.body;

    if (!abhaNumber) {
      return res.status(400).json({ success: false, message: 'ABHA number required' });
    }

    const result = await ABDMGateway.createConsentRequest(
      abhaNumber,
      requesterType || 'HIP',
      purpose || 'Patient Care',
      dataCategories
    );

    res.json({
      success: true,
      message: 'Consent request initiated',
      data: result
    });
  } catch (error) {
    console.error('Error creating consent request:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/fhir/abdm/consent/:consentRequestId/status
 * Check status of consent request
 */
exports.getConsentStatus = async (req, res) => {
  try {
    const { consentRequestId } = req.params;

    const status = await ABDMGateway.getConsentStatus(consentRequestId);

    if (!status) {
      return res.status(404).json({ success: false, message: 'Consent request not found' });
    }

    res.json({ success: true, data: status });
  } catch (error) {
    console.error('Error fetching consent status:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch consent status' });
  }
};

/**
 * POST /api/fhir/abdm/share
 * Share patient health data via ABDM
 */
exports.shareDataViaBDM = async (req, res) => {
  try {
    const { patientId } = req.user.id;
    const { consentId } = req.body;

    if (!consentId) {
      return res.status(400).json({ success: false, message: 'Consent ID required' });
    }

    // Get complete FHIR bundle for patient
    const user = await User.findById(patientId);
    const healthRecord = await HealthRecord.findOne({ patient: patientId });

    const resources = [];
    resources.push(FHIRConverter.toFHIRPatient(user, healthRecord));

    if (healthRecord) {
      const observations = FHIRConverter.toFHIRObservations(
        {
          heartRate: healthRecord.heartRate,
          systolic: healthRecord.bloodPressureSystolic,
          diastolic: healthRecord.bloodPressureDiastolic,
          oxygenSaturation: healthRecord.oxygenSaturation,
          temperature: healthRecord.temperature,
          bmi: healthRecord.bmi,
          cholesterol: healthRecord.cholesterol,
          bloodSugar: healthRecord.bloodSugar
        },
        patientId
      );
      resources.push(...observations);
    }

    const bundle = FHIRConverter.createBundle(resources);

    // Share via ABDM
    const result = await ABDMGateway.shareHealthData(patientId, bundle, consentId);

    res.json({
      success: true,
      message: 'Health data shared via ABDM',
      data: result
    });
  } catch (error) {
    console.error('Error sharing data via ABDM:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/fhir/abdm/records
 * Fetch patient's health records from ABDM
 */
exports.fetchABDMRecords = async (req, res) => {
  try {
    const { patientId } = req.user.id;
    const { dataCategories = 'all' } = req.query;

    const user = await User.findById(patientId);
    if (!user?.abhaNumber) {
      return res.status(400).json({ success: false, message: 'No ABHA number linked' });
    }

    const result = await ABDMGateway.fetchPatientRecords(
      user.abhaNumber,
      typeof dataCategories === 'string' ? [dataCategories] : dataCategories
    );

    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Error fetching ABDM records:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/fhir/abdm/consent/:consentId/revoke
 * Revoke consent for data access
 */
exports.revokeConsent = async (req, res) => {
  try {
    const { consentId } = req.params;

    const result = await ABDMGateway.revokeConsent(consentId);

    res.json({
      success: true,
      message: 'Consent revoked',
      data: result
    });
  } catch (error) {
    console.error('Error revoking consent:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
