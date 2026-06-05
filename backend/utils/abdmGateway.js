// backend/utils/abdmGateway.js
/**
 * ABDM (Ayushman Bharat Digital Mission) Gateway Integration
 * Enables data sharing with India's national health data exchange
 * 
 * Supports:
 * - PHR (Personal Health Record) linking via Health ID
 * - Data sharing via FHIR bundle exchange
 * - Consent management (ABDM Patient Consent Manager)
 * - Access control and audit logging
 */

const axios = require('axios');
const crypto = require('crypto');

class ABDMGateway {
  constructor() {
    this.baseUrl = process.env.ABDM_GATEWAY_URL || 'https://dev.ndhm.gov.in';
    this.clientId = process.env.ABDM_CLIENT_ID;
    this.clientSecret = process.env.ABDM_CLIENT_SECRET;
    this.facilityId = process.env.ABDM_FACILITY_ID;
    this.token = null;
    this.tokenExpiry = null;
  }

  /**
   * Authenticate with ABDM Gateway
   */
  async authenticate() {
    try {
      if (this.token && this.tokenExpiry > Date.now()) {
        return this.token;
      }

      const response = await axios.post(`${this.baseUrl}/auth/token`, {
        clientId: this.clientId,
        clientSecret: this.clientSecret
      });

      this.token = response.data.accessToken;
      this.tokenExpiry = Date.now() + (response.data.expiresIn * 1000);

      console.log('✓ Authenticated with ABDM Gateway');
      return this.token;
    } catch (error) {
      console.error('ABDM authentication failed:', error.message);
      throw new Error('Failed to authenticate with ABDM Gateway');
    }
  }

  /**
   * Link patient health record to ABDM Health ID
   * User must have created an ABHA (Ayushman Bharat Health Account) number
   */
  async linkHealthRecord(patientData, abhaNumber) {
    try {
      const token = await this.authenticate();

      const payload = {
        abhaNumber: abhaNumber,  // 14-digit Health ID
        demographicData: {
          firstName: patientData.name.split(' ')[0],
          lastName: patientData.name.split(' ').slice(-1)[0],
          dateOfBirth: patientData.dateOfBirth,
          gender: patientData.gender,
          mobile: patientData.phone
        },
        facilityId: this.facilityId,
        facilityName: process.env.FACILITY_NAME || 'Cardio Sentinel Clinic'
      };

      const response = await axios.post(
        `${this.baseUrl}/phd/record/link`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      console.log('✓ Health record linked to ABHA:', abhaNumber);

      return {
        success: true,
        abhaNumber,
        linkedAt: new Date(),
        phrId: response.data.phrId  // PHR (Personal Health Record) ID for future access
      };
    } catch (error) {
      console.error('Failed to link health record:', error.message);
      throw new Error('Could not link health record to ABHA number');
    }
  }

  /**
   * Share patient health data via FHIR bundle through ABDM
   */
  async shareHealthData(patientId, fhirBundle, consentId) {
    try {
      const token = await this.authenticate();

      const payload = {
        patientId,
        consentId,  // ABDM Consent Manager ID
        dataBundle: fhirBundle,
        dataClassification: [
          'Vital Signs',
          'Lab Results',
          'Prescriptions',
          'Clinical Notes',
          'Medical History'
        ],
        purpose: 'Patient Care',
        sharedAt: new Date().toISOString()
      };

      // Sign the payload for integrity verification
      const signature = this._generateSignature(payload);

      const response = await axios.post(
        `${this.baseUrl}/phd/share/bundle`,
        { ...payload, signature },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      console.log('✓ Health data shared via ABDM');

      return {
        success: true,
        dataExchangeId: response.data.dataExchangeId,
        timestamp: new Date(),
        status: 'SHARED'
      };
    } catch (error) {
      console.error('Failed to share health data:', error.message);
      throw new Error('Could not share health data via ABDM');
    }
  }

  /**
   * Create consent request for data access
   * Initieves the ABDM Consent Manager flow
   */
  async createConsentRequest(patientAbhaNumber, requesterType, purpose, dataCategoriescode) {
    try {
      const token = await this.authenticate();

      const requestId = `CS-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

      const payload = {
        requestId,
        abhaNumber: patientAbhaNumber,
        requester: {
          type: requesterType,  // 'HIE' (Health Information Exchange), 'HIP' (Health Information Provider)
          id: this.facilityId,
          name: process.env.FACILITY_NAME || 'Cardio Sentinel'
        },
        hip: {
          id: this.facilityId,
          name: process.env.FACILITY_NAME
        },
        purpose: {
          code: 'TREATMENT',  // TREATMENT, PAYMENT, OPERATIONS, etc.
          text: purpose
        },
        accessPeriod: {
          from: new Date().toISOString(),
          to: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()  // 1 year
        },
        dataClassifications: dataCategoriescode || [
          'Vital Signs',
          'Lab Results',
          'Prescriptions'
        ],
        permissionStatus: 'PENDING',
        requiredFields: ['All']
      };

      const response = await axios.post(
        `${this.baseUrl}/consent/request/create`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      console.log('✓ Consent request created:', requestId);

      return {
        success: true,
        consentRequestId: requestId,
        status: 'INITIATED',
        consentManagerUrl: response.data.consentManagerUrl,  // URL for patient to approve consent
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)  // Expires in 30 days
      };
    } catch (error) {
      console.error('Failed to create consent request:', error.message);
      throw new Error('Could not create consent request');
    }
  }

  /**
   * Check consent status
   */
  async getConsentStatus(consentRequestId) {
    try {
      const token = await this.authenticate();

      const response = await axios.get(
        `${this.baseUrl}/consent/request/${consentRequestId}/status`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      return {
        consentRequestId,
        status: response.data.status,  // INITIATED, APPROVED, DENIED, EXPIRED
        approvedAt: response.data.approvedAt,
        consentId: response.data.consentId  // Use to share data if APPROVED
      };
    } catch (error) {
      console.error('Failed to check consent status:', error.message);
      return null;
    }
  }

  /**
   * Fetch patient health records from ABDM (if they have shared data from other providers)
   */
  async fetchPatientRecords(patientAbhaNumber, dataCategories = ['all']) {
    try {
      const token = await this.authenticate();

      const response = await axios.get(
        `${this.baseUrl}/phd/records`,
        {
          params: {
            abhaNumber: patientAbhaNumber,
            categories: dataCategories.join(',')
          },
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      console.log('✓ Fetched patient records from ABDM');

      return {
        success: true,
        records: response.data.records || [],
        totalRecords: response.data.totalRecords
      };
    } catch (error) {
      console.error('Failed to fetch patient records:', error.message);
      return { success: false, records: [] };
    }
  }

  /**
   * Revoke consent for data access
   */
  async revokeConsent(consentId) {
    try {
      const token = await this.authenticate();

      await axios.post(
        `${this.baseUrl}/consent/${consentId}/revoke`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      console.log('✓ Consent revoked:', consentId);

      return {
        success: true,
        consentId,
        revokedAt: new Date(),
        status: 'REVOKED'
      };
    } catch (error) {
      console.error('Failed to revoke consent:', error.message);
      throw new Error('Could not revoke consent');
    }
  }

  /**
   * Validate ABHA (Health ID) number
   */
  async validateABHA(abhaNumber) {
    try {
      const token = await this.authenticate();

      const response = await axios.post(
        `${this.baseUrl}/health-id/verify`,
        { healthId: abhaNumber },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      return {
        valid: response.data.isValid,
        name: response.data.patientName,
        dateOfBirth: response.data.dob,
        gender: response.data.gender
      };
    } catch (error) {
      console.error('ABHA validation failed:', error.message);
      return { valid: false };
    }
  }

  /**
   * Create digital signature for data integrity
   */
  _generateSignature(data) {
    const dataString = JSON.stringify(data);
    const signature = crypto
      .createHmac('sha256', this.clientSecret)
      .update(dataString)
      .digest('hex');
    return signature;
  }

  /**
   * Verify signature of received data
   */
  _verifySignature(data, receivedSignature) {
    const calculatedSignature = this._generateSignature(data);
    return calculatedSignature === receivedSignature;
  }

  /**
   * Log data access for audit trail
   */
  async logDataAccess(patientAbhaNumber, action, dataType, outcome) {
    try {
      const token = await this.authenticate();

      await axios.post(
        `${this.baseUrl}/audit/log`,
        {
          timestamp: new Date().toISOString(),
          patientId: patientAbhaNumber,
          action,
          dataType,
          outcome,
          facility: this.facilityId
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (error) {
      console.error('Failed to log data access:', error.message);
      // Don't throw - audit logging shouldn't block main operations
    }
  }
}

module.exports = new ABDMGateway();
