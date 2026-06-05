// backend/utils/fhirConverter.js
/**
 * FHIR Resource Builder & Converter
 * Converts Cardio Sentinel health data to FHIR R4 format
 * Supports: Patient, Observation, MedicationStatement, DiagnosticReport, Condition
 */

const { v4: uuidv4 } = require('uuid');

class FHIRConverter {
  /**
   * Convert Cardio Sentinel patient to FHIR Patient resource
   */
  static toFHIRPatient(user, healthRecord) {
    return {
      resourceType: 'Patient',
      id: user._id.toString(),
      meta: {
        profile: ['http://hl7.org/fhir/StructureDefinition/Patient'],
        lastUpdated: new Date().toISOString()
      },
      identifier: [
        {
          system: 'https://cardiosentinel.health/patient-id',
          value: user._id.toString()
        },
        healthRecord?.aadharNumber && {
          system: 'https://indiastack.org/aadhaar',
          value: this._maskAadhaar(healthRecord.aadharNumber)
        }
      ].filter(Boolean),
      name: [
        {
          use: 'official',
          text: user.name,
          given: user.name.split(' ').slice(0, -1),
          family: user.name.split(' ').slice(-1)[0]
        }
      ],
      gender: user.gender || 'unknown',
      birthDate: user.dateOfBirth ? user.dateOfBirth.toISOString().split('T')[0] : undefined,
      address: healthRecord?.address ? [
        {
          use: 'home',
          type: 'both',
          text: healthRecord.address.street,
          city: healthRecord.address.city,
          state: healthRecord.address.state,
          postalCode: healthRecord.address.zipCode,
          country: 'India'
        }
      ] : undefined,
      telecom: [
        {
          system: 'phone',
          value: user.phone || '',
          use: 'mobile'
        },
        {
          system: 'email',
          value: user.email,
          use: 'work'
        }
      ],
      contact: healthRecord?.emergencyContact ? [
        {
          name: { text: healthRecord.emergencyContact.name },
          telecom: [{ system: 'phone', value: healthRecord.emergencyContact.phone }],
          relationship: [{ coding: [{ code: 'emergency', display: 'Emergency Contact' }] }]
        }
      ] : undefined,
      link: [
        {
          other: { reference: `RelatedPerson/${user.doctorId}` },
          type: 'care-provider'
        }
      ]
    };
  }

  /**
   * Convert vital signs to FHIR Observation resources
   */
  static toFHIRObservations(vitals, patientId) {
    const observations = [];

    // Heart Rate
    if (vitals.heartRate !== undefined) {
      observations.push(this._createObservation(
        'heart-rate',
        'Heart Rate',
        vitals.heartRate,
        'bpm',
        'http://loinc.org',
        '8867-4',
        patientId
      ));
    }

    // Blood Pressure
    if (vitals.systolic && vitals.diastolic) {
      observations.push(this._createBPObservation(
        vitals.systolic,
        vitals.diastolic,
        patientId
      ));
    }

    // Oxygen Saturation
    if (vitals.oxygenSaturation !== undefined) {
      observations.push(this._createObservation(
        'oxygen-saturation',
        'Oxygen Saturation',
        vitals.oxygenSaturation,
        '%',
        'http://loinc.org',
        '2708-6',
        patientId
      ));
    }

    // Temperature
    if (vitals.temperature !== undefined) {
      observations.push(this._createObservation(
        'body-temperature',
        'Body Temperature',
        vitals.temperature,
        'Cel',
        'http://loinc.org',
        '8310-5',
        patientId
      ));
    }

    // BMI
    if (vitals.bmi !== undefined) {
      observations.push(this._createObservation(
        'body-mass-index',
        'Body Mass Index',
        vitals.bmi,
        'kg/m2',
        'http://loinc.org',
        '39156-5',
        patientId
      ));
    }

    // Cholesterol
    if (vitals.cholesterol !== undefined) {
      observations.push(this._createObservation(
        'cholesterol',
        'Serum Cholesterol',
        vitals.cholesterol,
        'mg/dL',
        'http://loinc.org',
        '2093-3',
        patientId
      ));
    }

    // Blood Sugar
    if (vitals.bloodSugar !== undefined) {
      observations.push(this._createObservation(
        'blood-glucose',
        'Fasting Blood Glucose',
        vitals.bloodSugar,
        'mg/dL',
        'http://loinc.org',
        '2345-7',
        patientId
      ));
    }

    return observations;
  }

  /**
   * Create Blood Pressure FHIR Observation
   */
  static _createBPObservation(systolic, diastolic, patientId) {
    return {
      resourceType: 'Observation',
      id: uuidv4(),
      status: 'final',
      category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs' }] }],
      code: {
        coding: [
          { system: 'http://loinc.org', code: '85354-9', display: 'Blood Pressure Panel with all children optional' }
        ]
      },
      subject: { reference: `Patient/${patientId}` },
      effectiveDateTime: new Date().toISOString(),
      component: [
        {
          code: { coding: [{ system: 'http://loinc.org', code: '8480-6', display: 'Systolic Blood Pressure' }] },
          valueQuantity: { value: systolic, unit: 'mmHg', system: 'http://unitsofmeasure.org', code: 'mm[Hg]' }
        },
        {
          code: { coding: [{ system: 'http://loinc.org', code: '8462-4', display: 'Diastolic Blood Pressure' }] },
          valueQuantity: { value: diastolic, unit: 'mmHg', system: 'http://unitsofmeasure.org', code: 'mm[Hg]' }
        }
      ]
    };
  }

  /**
   * Create generic Observation resource
   */
  static _createObservation(id, name, value, unit, system, code, patientId) {
    return {
      resourceType: 'Observation',
      id: `${patientId}-${id}`,
      status: 'final',
      category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs' }] }],
      code: {
        coding: [{ system, code, display: name }],
        text: name
      },
      subject: { reference: `Patient/${patientId}` },
      effectiveDateTime: new Date().toISOString(),
      valueQuantity: {
        value,
        unit,
        system: 'http://unitsofmeasure.org',
        code: unit
      },
      referenceRange: [this._getReferenceRange(code, value)]
    };
  }

  /**
   * Get reference ranges for observations
   */
  static _getReferenceRange(code, value) {
    const ranges = {
      '8867-4': { low: 60, high: 100, unit: 'bpm' },           // Heart Rate
      '2708-6': { low: 95, high: 100, unit: '%' },             // SpO2
      '8310-5': { low: 36.1, high: 37.2, unit: '°C' },         // Temperature
      '39156-5': { low: 18.5, high: 24.9, unit: 'kg/m2' },     // BMI
      '2093-3': { low: 0, high: 200, unit: 'mg/dL' },          // Total Cholesterol
      '2345-7': { low: 70, high: 100, unit: 'mg/dL' }          // Blood Glucose
    };

    const range = ranges[code];
    return range ? { low: { value: range.low }, high: { value: range.high }, text: `Normal range: ${range.low}-${range.high} ${range.unit}` } : {};
  }

  /**
   * Convert health conditions to FHIR Condition resources
   */
  static toFHIRCondition(condition, patientId) {
    const conditionCodes = {
      'heart_disease': '38341003',
      'hypertension': '59621000',
      'diabetes': '73211009',
      'hyperlipidemia': '66100002',
      'afib': '49436004'
    };

    return {
      resourceType: 'Condition',
      id: `${patientId}-${condition.type}`,
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: condition.active ? 'active' : 'resolved' }] },
      verificationStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-ver-status', code: 'confirmed' }] },
      code: {
        coding: [
          { system: 'http://snomed.info/sct', code: conditionCodes[condition.type] || condition.type, display: this._getConditionName(condition.type) }
        ]
      },
      subject: { reference: `Patient/${patientId}` },
      onsetDateTime: condition.onsetDate?.toISOString(),
      recordedDate: new Date().toISOString()
    };
  }

  /**
   * Convert predictions to FHIR RiskAssessment
   */
  static toFHIRRiskAssessment(prediction, patientId) {
    const severityMap = {
      'CRITICAL': 'high',
      'HIGH': 'high',
      'MODERATE': 'medium',
      'LOW': 'low'
    };

    return {
      resourceType: 'RiskAssessment',
      id: uuidv4(),
      status: 'final',
      subject: { reference: `Patient/${patientId}` },
      occurrenceDateTime: new Date().toISOString(),
      prediction: [
        {
          outcome: { coding: [{ system: 'http://snomed.info/sct', code: '38341003', display: 'Heart Disease' }] },
          probabilityDecimal: prediction.probability,
          rationale: `Risk prediction based on ML ensemble: ${prediction.recommendation}`
        }
      ],
      riskLevel: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/risk-level', code: severityMap[prediction.riskLevel] }] },
      note: [{ text: prediction.clinicalImplications?.join('; ') }]
    };
  }

  /**
   * Convert prescription to FHIR MedicationStatement
   */
  static toFHIRMedicationStatement(prescription, patientId) {
    return {
      resourceType: 'MedicationStatement',
      id: prescription._id?.toString() || uuidv4(),
      status: prescription.active ? 'active' : 'completed',
      medicationCodeableConcept: {
        coding: [{ system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: prescription.medicationCode || '1191', display: prescription.medicationName }]
      },
      subject: { reference: `Patient/${patientId}` },
      effectivePeriod: {
        start: prescription.startDate?.toISOString(),
        end: prescription.endDate?.toISOString()
      },
      dosage: [
        {
          text: `${prescription.dosage} ${prescription.unit}`,
          route: { coding: [{ system: 'http://snomed.info/sct', code: prescription.route || '26643006', display: prescription.routeName || 'Oral' }] },
          timing: { repeat: { frequency: prescription.frequency || 1, period: 1, periodUnit: prescription.frequencyUnit || 'd' } }
        }
      ],
      reason: [{ coding: [{ system: 'http://snomed.info/sct', display: prescription.indication }] }]
    };
  }

  /**
   * Convert diagnostic report to FHIR DiagnosticReport
   */
  static toFHIRDiagnosticReport(report, observations, patientId) {
    return {
      resourceType: 'DiagnosticReport',
      id: report._id?.toString() || uuidv4(),
      status: 'final',
      category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/diagnostic-service-sections', code: 'CAD', display: 'Cardiology' }] }],
      code: { coding: [{ system: 'http://loinc.org', code: '11490-0', display: 'Cardiovascular Assessment' }] },
      subject: { reference: `Patient/${patientId}` },
      issued: new Date().toISOString(),
      result: observations.map(obs => ({ reference: `Observation/${obs.id}` })),
      conclusion: report.findings?.join('; '),
      conclusionCode: [{ coding: [{ system: 'http://snomed.info/sct', display: 'Cardiac Assessment' }] }]
    };
  }

  /**
   * Mask Aadhaar number for privacy (first 8 digits hidden)
   */
  static _maskAadhaar(aadhar) {
    return aadhar?.replace(/\d(?=\d{4})/g, '*') || '';
  }

  /**
   * Get FHIR Condition name from code
   */
  static _getConditionName(type) {
    const names = {
      'heart_disease': 'Coronary Heart Disease',
      'hypertension': 'Essential Hypertension',
      'diabetes': 'Type 2 Diabetes Mellitus',
      'hyperlipidemia': 'Pure Hypercholesterolemia',
      'afib': 'Atrial Fibrillation'
    };
    return names[type] || type;
  }

  /**
   * Create FHIR Bundle (collection of resources)
   */
  static createBundle(resources, bundleType = 'document') {
    return {
      resourceType: 'Bundle',
      id: uuidv4(),
      type: bundleType,
      timestamp: new Date().toISOString(),
      entry: resources.map(resource => ({
        fullUrl: `urn:uuid:${resource.id}`,
        resource
      }))
    };
  }

  /**
   * Extract FHIR Observation back to Cardio Sentinel format
   */
  static fromFHIRObservation(observation) {
    const code = observation.code?.coding?.[0]?.code;
    const value = observation.valueQuantity?.value;

    const mapping = {
      '8867-4': { field: 'heartRate', value },
      '2708-6': { field: 'oxygenSaturation', value },
      '8310-5': { field: 'temperature', value },
      '39156-5': { field: 'bmi', value },
      '2093-3': { field: 'cholesterol', value },
      '2345-7': { field: 'bloodSugar', value }
    };

    const mapped = mapping[code];
    return mapped ? { [mapped.field]: value } : {};
  }
}

module.exports = FHIRConverter;
