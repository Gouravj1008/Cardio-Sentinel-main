const crypto = require('crypto');
const mongoose = require('mongoose');
const HealthRecord = require('../models/HealthRecord');
const User = require('../models/User');
const WearableData = require('../models/WearableData');
const DoctorPatient = require('../models/DoctorPatient');
const Prescription = require('../models/Prescription');
const LIVE_WATCH_MAX_AGE_MINUTES = 15;

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const otpSessions = new Map();

const normalizeIdentifier = (value) => String(value || '').trim();

const getAgeFromDob = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
};

const hashOtp = (otp) => crypto.createHash('sha256').update(String(otp)).digest('hex');

const maskEmail = (email) => {
  const raw = String(email || '').trim();
  const [name = '', domain = ''] = raw.split('@');
  if (!name || !domain) return 'masked';
  if (name.length <= 2) return `${name[0] || '*'}*@${domain}`;
  return `${name[0]}${'*'.repeat(Math.max(1, name.length - 2))}${name[name.length - 1]}@${domain}`;
};

const deriveWearableRisk = (wearable) => {
  if (!wearable?.data) return { level: 'Unknown', score: null };

  let score = 0;
  const hr = wearable.data.heartRate;
  const spo2 = wearable.data.oxygenLevel;
  const stress = wearable.data.stressScore;

  if (typeof hr === 'number') {
    if (hr < 50 || hr > 120) score += 35;
    else if (hr < 55 || hr > 110) score += 20;
  }

  if (typeof spo2 === 'number') {
    if (spo2 < 90) score += 40;
    else if (spo2 < 94) score += 20;
  }

  if (typeof stress === 'number') {
    if (stress >= 85) score += 20;
    else if (stress >= 70) score += 10;
  }

  score = Math.max(0, Math.min(100, score));
  const level = score >= 60 ? 'High' : score >= 30 ? 'Moderate' : 'Low';
  return { level, score };
};

const getFreshnessMeta = (timestamp) => {
  if (!timestamp) {
    return {
      isLive: false,
      ageMinutes: null,
      maxAllowedAgeMinutes: LIVE_WATCH_MAX_AGE_MINUTES,
      status: 'missing',
      reason: 'No watch timestamp available'
    };
  }

  const ageMs = Date.now() - new Date(timestamp).getTime();
  const ageMinutes = ageMs / (1000 * 60);
  const isLive = ageMinutes <= LIVE_WATCH_MAX_AGE_MINUTES;
  return {
    isLive,
    ageMinutes: Number(ageMinutes.toFixed(2)),
    maxAllowedAgeMinutes: LIVE_WATCH_MAX_AGE_MINUTES,
    status: isLive ? 'live' : 'stale',
    reason: isLive ? null : 'Watch data is older than 15 minutes'
  };
};

const findPatientByIdentifier = async (identifierRaw) => {
  const identifier = normalizeIdentifier(identifierRaw);
  if (!identifier) return null;

  if (mongoose.Types.ObjectId.isValid(identifier)) {
    return User.findOne({ _id: identifier, role: 'patient' });
  }

  return User.findOne({ email: identifier.toLowerCase(), role: 'patient' });
};

const doctorHasAccessToPatient = async (doctorId, patientId) => {
  const [linked, hasRecords] = await Promise.all([
    DoctorPatient.exists({ doctor: doctorId, patient: patientId }),
    HealthRecord.exists({ doctor: doctorId, patient: patientId })
  ]);
  return Boolean(linked || hasRecords);
};

const buildDoctorSafeSummary = ({ patient, latestRecord, latestWearable }) => {
  const wearableRisk = deriveWearableRisk(latestWearable);
  const ai = latestRecord?.aiAnalysis || {
    riskLevel: wearableRisk.level,
    riskScore: wearableRisk.score,
    confidence: null,
    trendDetected: null,
    riskFactors: [],
    recommendations: [],
    clinicalSummary: null,
    hybridPrediction: null
  };

  return {
    patient: {
      patientId: patient._id,
      name: patient.name,
      age: getAgeFromDob(patient.dateOfBirth) ?? 'N/A',
      gender: patient.gender || 'N/A'
    },
    riskData: {
      overallRiskLevel: ai.riskLevel || wearableRisk.level || 'Unknown',
      riskScore: ai.riskScore ?? wearableRisk.score,
      confidence: ai.confidence ?? null,
      trendDetected: ai.trendDetected ?? null,
      futurePrediction: ai.hybridPrediction || null,
      realTimeStatus: getFreshnessMeta(latestWearable?.timestamp),
      lastUpdated: latestWearable?.timestamp || latestRecord?.recordDate || null
    },
    summaryData: {
      realMeasurements: {
        heartRate: latestWearable?.data?.heartRate ?? latestRecord?.vitals?.heartRate ?? null,
        oxygenLevel: latestWearable?.data?.oxygenLevel ?? latestRecord?.vitals?.oxygenSaturation ?? null,
        bloodPressure: latestWearable?.data?.bloodPressure ?? latestRecord?.vitals?.bloodPressure ?? null,
        steps: latestWearable?.data?.steps ?? null,
        stressScore: latestWearable?.data?.stressScore ?? null,
        sleepDuration: latestWearable?.data?.sleepDuration ?? null,
        skinTemp: latestWearable?.data?.skinTemp ?? null,
        aqi: latestWearable?.data?.aqi ?? null,
        caloriesBurned: latestWearable?.data?.caloriesBurned ?? null,
        bloodSugar: latestRecord?.labResults?.bloodSugar ?? null,
        cholesterol: latestRecord?.labResults?.cholesterol?.total ?? null
      },
      riskFactors: Array.isArray(ai.riskFactors) ? ai.riskFactors.slice(0, 5) : [],
      recommendations: Array.isArray(ai.recommendations) ? ai.recommendations.slice(0, 5) : [],
      reportSummaryText: latestRecord?.reportExtract?.summaryText || ai.clinicalSummary || null
    },
    reportExtract: latestRecord?.reportExtract || null
  };
};

// @desc   Get doctor dashboard patients
// @route  GET /api/doctor/patients
// @access Private (Doctor)
exports.getDoctorPatients = async (req, res, next) => {
  try {
    const doctorId = req.user.id;
    const [links, recordsPatientIds] = await Promise.all([
      DoctorPatient.find({ doctor: doctorId }).select('patient'),
      HealthRecord.distinct('patient', { doctor: doctorId })
    ]);

    const patientIdSet = new Set([
      ...links.map((l) => String(l.patient)),
      ...recordsPatientIds.map((id) => String(id))
    ]);
    const patientIds = Array.from(patientIdSet);

    if (!patientIds.length) {
      return res.status(200).json({ success: true, count: 0, data: [] });
    }

    const objectIds = patientIds
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .map((id) => new mongoose.Types.ObjectId(id));

    const [patients, latestHealthRecords, latestWearableRecords] = await Promise.all([
      User.find({ _id: { $in: patientIds }, role: 'patient' }).select('name dateOfBirth gender email'),
      HealthRecord.aggregate([
        { $match: { patient: { $in: objectIds } } },
        { $sort: { recordDate: -1 } },
        { $group: { _id: '$patient', latestRecord: { $first: '$$ROOT' } } }
      ]),
      WearableData.aggregate([
        { $match: { patient: { $in: objectIds } } },
        { $sort: { timestamp: -1 } },
        { $group: { _id: '$patient', latestWearable: { $first: '$$ROOT' } } }
      ])
    ]);

    const latestHealthByPatientId = new Map(
      latestHealthRecords.map((item) => [String(item._id), item.latestRecord])
    );
    const latestWearableByPatientId = new Map(
      latestWearableRecords.map((item) => [String(item._id), item.latestWearable])
    );

    const dashboard = patients.map((patient) => {
      const pid = String(patient._id);
      const latestRecord = latestHealthByPatientId.get(pid);
      const latestWearable = latestWearableByPatientId.get(pid);
      const wearableRisk = deriveWearableRisk(latestWearable);

      return {
        patientId: patient._id,
        name: patient.name,
        email: patient.email || '',
        age: getAgeFromDob(patient.dateOfBirth) ?? 'N/A',
        riskScore: latestRecord?.aiAnalysis?.riskScore ?? wearableRisk.score,
        riskLevel: latestRecord?.aiAnalysis?.riskLevel || wearableRisk.level,
        confidence: latestRecord?.aiAnalysis?.confidence
          ?? latestRecord?.aiAnalysis?.hybridPrediction?.confidence
          ?? latestRecord?.aiAnalysis?.hybridPrediction?.modelAccuracy
          ?? null,
        diseaseName: latestRecord?.aiAnalysis?.hybridPrediction?.diseaseName || null,
        futurePrediction: latestRecord?.aiAnalysis?.hybridPrediction || null,
        summary: {
          heartRate: latestWearable?.data?.heartRate ?? latestRecord?.vitals?.heartRate ?? null,
          oxygenLevel: latestWearable?.data?.oxygenLevel ?? latestRecord?.vitals?.oxygenSaturation ?? null,
          steps: latestWearable?.data?.steps ?? null,
          stressScore: latestWearable?.data?.stressScore ?? null,
          aqi: latestWearable?.data?.aqi ?? null,
          temperature: latestWearable?.data?.skinTemp ?? null
        },
        realTimeStatus: getFreshnessMeta(latestWearable?.timestamp),
        updatedAt: latestWearable?.timestamp || latestRecord?.recordDate || null
      };
    });

    res.status(200).json({
      success: true,
      count: dashboard.length,
      data: dashboard
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get patient health records timeline
// @route  GET /api/doctor/patients/:patientId/timeline
// @access Private (Doctor)
exports.getPatientTimeline = async (req, res, next) => {
  try {
    const { patientId } = req.params;
    const doctorId = req.user.id;
    const { startDate, endDate, limit = 20, skip = 0 } = req.query;

    const hasAccess = await doctorHasAccessToPatient(doctorId, patientId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Doctor is not authorized for this patient'
      });
    }

    const matchQuery = { patient: patientId, doctor: doctorId };
    if (startDate || endDate) {
      matchQuery.recordDate = {};
      if (startDate) matchQuery.recordDate.$gte = new Date(startDate);
      if (endDate) matchQuery.recordDate.$lte = new Date(endDate);
    }

    const totalRecords = await HealthRecord.countDocuments(matchQuery);
    const records = await HealthRecord.find(matchQuery)
      .select('recordDate aiAnalysis reportExtract vitals labResults')
      .sort({ recordDate: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(skip))
      .lean();

    const patient = await User.findById(patientId, 'name dateOfBirth gender');

    const safeTimeline = records.map((record) => ({
      recordDate: record.recordDate,
      riskLevel: record.aiAnalysis?.riskLevel ?? null,
      riskScore: record.aiAnalysis?.riskScore ?? record.riskScore ?? null,
      confidence: record.aiAnalysis?.confidence ?? null,
      futurePrediction: record.aiAnalysis?.hybridPrediction ?? null,
      riskFactors: Array.isArray(record.aiAnalysis?.riskFactors) ? record.aiAnalysis.riskFactors.slice(0, 4) : [],
      summaryText: record.reportExtract?.summaryText || record.aiAnalysis?.clinicalSummary || null,
      realMeasurements: {
        heartRate: record.vitals?.heartRate ?? null,
        bloodPressure: record.vitals?.bloodPressure ?? null,
        oxygenSaturation: record.vitals?.oxygenSaturation ?? null,
        bloodSugar: record.labResults?.bloodSugar ?? null,
        cholesterol: record.labResults?.cholesterol?.total ?? null
      }
    }));

    res.status(200).json({
      success: true,
      count: safeTimeline.length,
      total: totalRecords,
      pagination: {
        limit: parseInt(limit),
        skip: parseInt(skip),
        hasMore: parseInt(skip) + safeTimeline.length < totalRecords
      },
      patient: {
        id: patient._id,
        name: patient.name,
        age: getAgeFromDob(patient.dateOfBirth) ?? 'N/A',
        gender: patient.gender
      },
      data: safeTimeline
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get patient risk summary
// @route  GET /api/doctor/patients/:patientId/summary
// @access Private (Doctor)
exports.getPatientSummary = async (req, res, next) => {
  try {
    const { patientId } = req.params;
    const doctorId = req.user.id;

    const hasAccess = await doctorHasAccessToPatient(doctorId, patientId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Doctor is not authorized for this patient'
      });
    }

    const [patient, latestRecord, latestWearable] = await Promise.all([
      User.findOne({ _id: patientId, role: 'patient' }).select('name dateOfBirth gender'),
      HealthRecord.findOne({ patient: patientId }).sort({ recordDate: -1 }),
      WearableData.findOne({ patient: patientId }).sort({ timestamp: -1 })
    ]);

    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    if (!latestRecord && !latestWearable) {
      return res.status(404).json({ success: false, message: 'No records found' });
    }

    res.status(200).json({
      success: true,
      data: buildDoctorSafeSummary({ patient, latestRecord, latestWearable })
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Register a new patient
// @route  POST /api/doctor/patients
// @access Private (Doctor)
exports.createPatient = async (req, res, next) => {
  try {
    const doctorId = req.user.id;
    const { patientEmail } = req.body;

    if (!patientEmail || typeof patientEmail !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'patientEmail is required'
      });
    }

    const normalizedEmail = patientEmail.trim().toLowerCase();

    // Link an existing patient account to this doctor.
    // Note: we intentionally do NOT generate any dummy/baseline vitals.
    const patientUser = await User.findOne({ email: normalizedEmail, role: 'patient' });

    if (!patientUser) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found for the provided email'
      });
    }

    await DoctorPatient.updateOne(
      { doctor: doctorId, patient: patientUser._id },
      {
        $setOnInsert: {
          doctor: doctorId,
          patient: patientUser._id,
          linkedAt: new Date(),
          linkMethod: 'manual_email'
        },
        $set: { verifiedAt: new Date() }
      },
      { upsert: true }
    );

    const result = await HealthRecord.updateMany(
      { patient: patientUser._id },
      { $set: { doctor: doctorId } }
    );

    res.status(200).json({
      success: true,
      data: {
        patientId: patientUser._id,
        linkedRecords: {
          matchedCount: result.matchedCount,
          modifiedCount: result.modifiedCount
        }
      },
      message: 'Patient linked successfully'
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Request OTP for patient linking
// @route  POST /api/doctor/patients/link/request-otp
// @access Private (Doctor)
exports.requestPatientLinkOtp = async (req, res, next) => {
  try {
    const doctorId = String(req.user.id);
    const { patientIdentifier } = req.body || {};

    if (!patientIdentifier) {
      return res.status(400).json({
        success: false,
        message: 'patientIdentifier is required (patient ID or email)'
      });
    }

    const patient = await findPatientByIdentifier(patientIdentifier);
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found for the provided identifier'
      });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const key = `${doctorId}:${String(patient._id)}`;

    otpSessions.set(key, {
      otpHash: hashOtp(otp),
      expiresAt: Date.now() + OTP_TTL_MS,
      attempts: 0
    });

    console.log(
      `[OTP] Doctor ${doctorId} requested patient link OTP for patient ${patient._id}. ` +
      `Deliver to patient contact ${patient.email}. OTP=${otp}`
    );

    const response = {
      success: true,
      message: `OTP sent to patient's registered contact (${maskEmail(patient.email)})`,
      data: {
        patientId: patient._id,
        patientName: patient.name,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000)
      }
    };

    if (process.env.NODE_ENV !== 'production') {
      response.data.debugOtp = otp;
    }

    res.status(200).json(response);
  } catch (err) {
    next(err);
  }
};

// @desc   Verify OTP and link doctor to patient
// @route  POST /api/doctor/patients/link/verify-otp
// @access Private (Doctor)
exports.verifyPatientLinkOtp = async (req, res, next) => {
  try {
    const doctorId = String(req.user.id);
    const { patientIdentifier, otp } = req.body || {};

    if (!patientIdentifier || !otp) {
      return res.status(400).json({
        success: false,
        message: 'patientIdentifier and otp are required'
      });
    }

    const patient = await findPatientByIdentifier(patientIdentifier);
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found for the provided identifier'
      });
    }

    const key = `${doctorId}:${String(patient._id)}`;
    const session = otpSessions.get(key);

    if (!session) {
      return res.status(400).json({
        success: false,
        message: 'OTP not requested or expired. Please request a new OTP.'
      });
    }

    if (Date.now() > session.expiresAt) {
      otpSessions.delete(key);
      return res.status(400).json({
        success: false,
        message: 'OTP expired. Please request a new OTP.'
      });
    }

    session.attempts += 1;
    if (session.attempts > OTP_MAX_ATTEMPTS) {
      otpSessions.delete(key);
      return res.status(429).json({
        success: false,
        message: 'Too many OTP attempts. Please request a new OTP.'
      });
    }

    if (session.otpHash !== hashOtp(otp)) {
      otpSessions.set(key, session);
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP'
      });
    }

    otpSessions.delete(key);

    await DoctorPatient.updateOne(
      { doctor: doctorId, patient: patient._id },
      {
        $setOnInsert: {
          doctor: doctorId,
          patient: patient._id,
          linkedAt: new Date(),
          linkMethod: 'otp'
        },
        $set: {
          verifiedAt: new Date()
        }
      },
      { upsert: true }
    );

    await HealthRecord.updateMany(
      { patient: patient._id },
      { $set: { doctor: doctorId } }
    );

    const [latestRecord, latestWearable] = await Promise.all([
      HealthRecord.findOne({ patient: patient._id, doctor: doctorId }).sort({ recordDate: -1 }),
      WearableData.findOne({ patient: patient._id }).sort({ timestamp: -1 })
    ]);

    res.status(200).json({
      success: true,
      message: 'Patient linked successfully after OTP verification',
      data: buildDoctorSafeSummary({ patient, latestRecord, latestWearable })
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Create doctor text prescription for a linked patient
// @route  POST /api/doctor/patients/:patientId/prescriptions/text
// @access Private (Verified Doctor)
exports.createTextPrescription = async (req, res, next) => {
  try {
    const doctorId = req.user.id;
    const { patientId } = req.params;
    const { prescriptionText } = req.body || {};

    if (!prescriptionText || String(prescriptionText).trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'prescriptionText is required and must be at least 5 characters'
      });
    }

    const patient = await User.findOne({ _id: patientId, role: 'patient' });
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    const hasAccess = await doctorHasAccessToPatient(doctorId, patientId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Doctor is not authorized for this patient'
      });
    }

    const text = String(prescriptionText).trim();
    const created = await Prescription.create({
      patientId,
      riskLevel: 'moderate',
      riskScore: 0,
      recommendations: [
        {
          category: 'manual_text',
          priority: 'normal',
          recommendation: text,
          note: text
        }
      ],
      status: 'approved',
      priority: 'ROUTINE',
      doctorId,
      doctorNotes: text,
      doctorSignature: req.user.name || 'Verified Doctor',
      approvedAt: new Date(),
      followUpRequired: false,
      auditLog: [
        {
          action: 'manual_text_prescription_created',
          user: doctorId,
          timestamp: new Date(),
          notes: 'Created from doctor dashboard text prescription form'
        }
      ]
    });

    res.status(201).json({
      success: true,
      message: 'Prescription saved and approved',
      data: {
        prescriptionId: created._id,
        patientId,
        doctorId,
        status: created.status,
        doctorNotes: created.doctorNotes,
        approvedAt: created.approvedAt
      }
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Get prescription history for a linked patient (doctor view)
// @route  GET /api/doctor/patients/:patientId/prescriptions
// @access Private (Verified Doctor)
exports.getPatientPrescriptionHistory = async (req, res, next) => {
  try {
    const doctorId = req.user.id;
    const { patientId } = req.params;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const patient = await User.findOne({ _id: patientId, role: 'patient' }).select('name');
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    const hasAccess = await doctorHasAccessToPatient(doctorId, patientId);
    if (!hasAccess) {
      return res.status(403).json({
        success: false,
        message: 'Doctor is not authorized for this patient'
      });
    }

    const prescriptions = await Prescription.find({
      patientId,
      doctorId,
      status: { $in: ['approved', 'implemented'] }
    })
      .sort({ approvedAt: -1, updatedAt: -1, generatedAt: -1 })
      .limit(limit)
      .lean();

    const data = prescriptions.map((item) => {
      const text = item.doctorNotes || item.recommendations?.[0]?.recommendation || item.recommendations?.[0]?.note || '';
      return {
        prescriptionId: String(item._id),
        status: item.status,
        approvedAt: item.approvedAt || item.updatedAt || item.generatedAt || null,
        prescriptionText: text,
        itemCount: Array.isArray(item.recommendations) ? item.recommendations.length : 0
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        patient: {
          id: String(patient._id),
          name: patient.name
        },
        items: data
      }
    });
  } catch (err) {
    next(err);
  }
};

// @desc   Update doctor's own profile
// @route  PUT /api/doctor/profile
// @access Private (Doctor)
exports.updateDoctorProfile = async (req, res, next) => {
  try {
    const doctorId = req.user.id;
    const { name, phone, gender, bloodGroup, address } = req.body;

    // Build update object with only allowed fields
    const updates = {};

    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (trimmedName.length < 1) {
        return res.status(400).json({
          success: false,
          message: 'Name cannot be empty'
        });
      }
      updates.name = trimmedName;
    }

    if (phone !== undefined) {
      updates.phone = String(phone).trim();
    }

    if (gender !== undefined) {
      const allowed = ['male', 'female', 'other'];
      const g = String(gender).trim().toLowerCase();
      if (g && !allowed.includes(g)) {
        return res.status(400).json({
          success: false,
          message: `Gender must be one of: ${allowed.join(', ')}`
        });
      }
      updates.gender = g || undefined;
    }

    if (bloodGroup !== undefined) {
      updates.bloodGroup = String(bloodGroup).trim() || undefined;
    }

    if (address !== undefined && typeof address === 'object') {
      updates.address = {
        street: String(address.street || '').trim(),
        city: String(address.city || '').trim(),
        state: String(address.state || '').trim(),
        pincode: String(address.pincode || '').trim()
      };
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields provided for update'
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      doctorId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: updatedUser
    });
  } catch (err) {
    next(err);
  }
};
