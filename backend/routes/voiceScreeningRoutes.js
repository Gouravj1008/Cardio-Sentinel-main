/**
 * Voice Screening Routes
 * REST APIs for rural voice-based health screening
 * 
 * Endpoints:
 * POST   /api/voice/screening/start          - Start voice screening
 * POST   /api/voice/screening/:id/status      - Get screening status
 * POST   /api/voice/doctor/connect            - Connect to doctor via voice
 * GET    /api/voice/screenings                - Get all screenings for patient
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const RuralVoiceAssistant = require('../services/voiceRuralAssistant');
const logger = require('../utils/logger');
const VoiceScreening = require('../models/VoiceScreening');
const DoctorPatient = require('../models/DoctorPatient');
const User = require('../models/User');
const mongoose = require('mongoose');

// Initialize voice assistant
const voiceAssistant = new RuralVoiceAssistant();

const voiceNoteSchema = new mongoose.Schema(
  {
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    language: {
      type: String,
      default: 'en',
    },
    transcript: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['voice_note', 'consultation_request', 'patient_reply'],
      default: 'voice_note',
    },
  },
  { timestamps: true }
);

voiceNoteSchema.index({ patientId: 1, createdAt: -1 });
voiceNoteSchema.index({ doctorId: 1, createdAt: -1 });

const VoiceConsultationMessage =
  mongoose.models.VoiceConsultationMessage ||
  mongoose.model('VoiceConsultationMessage', voiceNoteSchema);

const ensureDoctorLinkedToPatient = async (doctorId, patientId) => {
  const link = await DoctorPatient.findOne({ doctor: doctorId, patient: patientId }).lean();
  return Boolean(link);
};

const resolvePatientByIdentifier = async (identifier) => {
  if (!identifier) return null;
  const raw = String(identifier).trim();

  if (mongoose.Types.ObjectId.isValid(raw)) {
    const byId = await User.findOne({ _id: raw, role: 'patient' }).select('_id name email phone').lean();
    if (byId) return byId;
  }

  const normalizedEmail = raw.toLowerCase();
  const byEmailOrPhone = await User.findOne({
    role: 'patient',
    $or: [{ email: normalizedEmail }, { phone: raw }],
  })
    .select('_id name email phone')
    .lean();

  return byEmailOrPhone || null;
};

/**
 * Initialize voice assistant on startup
 */
voiceAssistant.initialize().catch(err => {
  logger.error('Failed to initialize voice assistant', err);
});

/**
 * POST /api/voice/screening/start
 * Start voice screening for a patient
 * 
 * Body:
 *   - language (string): 2-letter language code (hi, ta, te, mr, bn, gu, kn, ml, pa, or, as, ur)
 */
router.post('/screening/start', protect, async (req, res) => {
  try {
    const { language = 'hi' } = req.body;
    const patientId = req.user.id;

    // Validate language
    if (!voiceAssistant.languages.includes(language)) {
      return res.status(400).json({
        error: 'Invalid language',
        supportedLanguages: voiceAssistant.languages,
      });
    }

    logger.info('Starting voice screening', { patientId, language });

    // Conduct voice screening
    const screeningResult = await voiceAssistant.conductVoiceScreening(patientId, language);

    res.json({
      success: true,
      message: 'Voice screening completed',
      data: screeningResult,
    });
  } catch (err) {
    logger.error('Voice screening error', err);
    res.status(500).json({
      error: 'Voice screening failed',
      message: err.message,
    });
  }
});

/**
 * POST /api/voice/screening/:id/status
 * Get status of a voice screening
 */
router.get('/screening/:id/status', protect, async (req, res) => {
  try {
    const VoiceScreening = require('../models/VoiceScreening');
    const screening = await VoiceScreening.findById(req.params.id);

    if (!screening) {
      return res.status(404).json({ error: 'Screening not found' });
    }

    // Check if patient owns this screening
    if (screening.patientId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    res.json({
      success: true,
      data: screening,
    });
  } catch (err) {
    logger.error('Screening status error', err);
    res.status(500).json({
      error: 'Failed to get screening status',
      message: err.message,
    });
  }
});

/**
 * POST /api/voice/doctor/connect
 * Connect patient to doctor via voice
 * 
 * Body:
 *   - doctorId (string): Doctor's user ID
 *   - language (string): Language for communication
 */
router.post('/doctor/connect', protect, async (req, res) => {
  try {
    const { doctorId, patientId, language = 'hi' } = req.body;

    let resolvedDoctorId = doctorId;
    let resolvedPatientId = patientId;

    if (req.user.role === 'doctor') {
      resolvedDoctorId = req.user.id;
      if (!resolvedPatientId) {
        return res.status(400).json({ error: 'Patient ID is required for doctor-initiated consultation' });
      }
      const linked = await ensureDoctorLinkedToPatient(resolvedDoctorId, resolvedPatientId);
      if (!linked) {
        return res.status(403).json({ error: 'Patient is not linked to this doctor' });
      }
    } else {
      resolvedPatientId = req.user.id;
      if (!resolvedDoctorId) {
        return res.status(400).json({ error: 'Doctor ID is required' });
      }
    }

    logger.info('Initiating voice consultation', {
      patientId: resolvedPatientId,
      doctorId: resolvedDoctorId,
      language,
      initiatedBy: req.user.role,
    });

    // Connect to doctor
    const connection = await voiceAssistant.connectToDoctor(
      resolvedPatientId,
      resolvedDoctorId,
      language
    );

    if (req.app?.io) {
      req.app.io.to(`patient-${resolvedPatientId}`).emit('voice:consultation-request', {
        doctorId: resolvedDoctorId,
        patientId: resolvedPatientId,
        language,
        connectionId: connection.connectionId || connection._id,
        initiatedBy: req.user.role,
        timestamp: new Date().toISOString(),
      });
    }

    res.json({
      success: true,
      message: 'Connected to doctor',
      data: connection,
    });
  } catch (err) {
    logger.error('Doctor connection error', err);
    res.status(500).json({
      error: 'Failed to connect to doctor',
      message: err.message,
    });
  }
});

/**
 * GET /api/voice/screenings
 * Get all voice screenings for authenticated patient
 * 
 * Query:
 *   - limit (number): Number of records (default: 10)
 *   - page (number): Page number (default: 1)
 *   - language (string): Filter by language
 */
router.get('/screenings', protect, async (req, res) => {
  try {
    const { limit = 10, page = 1, language } = req.query;
    const patientId = req.user.id;

    const skip = (page - 1) * limit;

    let query = { patientId };
    if (language) {
      query.language = language;
    }

    const screenings = await VoiceScreening
      .find(query)
      .limit(Number(limit))
      .skip(skip)
      .sort({ timestamp: -1 });

    const total = await VoiceScreening.countDocuments(query);

    res.json({
      success: true,
      data: screenings,
      pagination: {
        total,
        page: Number(page),
        pages: Math.ceil(total / limit),
      },
    });
  } catch (err) {
    logger.error('Get screenings error', err);
    res.status(500).json({
      error: 'Failed to get screenings',
      message: err.message,
    });
  }
});

/**
 * GET /api/voice/doctor/patients
 * List linked patients for doctor voice consultation with latest voice screening.
 */
router.get('/doctor/patients', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Only doctors can access this endpoint' });
    }

    const links = await DoctorPatient.find({ doctor: req.user.id })
      .populate('patient', 'name email')
      .lean();

    const patientIds = links
      .map((link) => String(link.patient?._id || ''))
      .filter(Boolean);

    const latestByPatient = await VoiceScreening.aggregate([
      { $match: { patientId: { $in: patientIds.map((id) => new mongoose.Types.ObjectId(id)) } } },
      { $sort: { timestamp: -1 } },
      {
        $group: {
          _id: '$patientId',
          screeningId: { $first: '$_id' },
          language: { $first: '$language' },
          riskAssessment: { $first: '$riskAssessment' },
          status: { $first: '$status' },
          timestamp: { $first: '$timestamp' },
        },
      },
    ]);

    const latestMap = new Map(latestByPatient.map((item) => [String(item._id), item]));

    const items = links
      .map((link) => {
        const patient = link.patient;
        if (!patient?._id) return null;
        const latestVoiceScreening = latestMap.get(String(patient._id));
        return {
          patientId: String(patient._id),
          name: patient.name || 'Unknown Patient',
          email: patient.email || '',
          latestVoiceScreening: latestVoiceScreening
            ? {
                _id: latestVoiceScreening.screeningId,
                language: latestVoiceScreening.language,
                riskAssessment: latestVoiceScreening.riskAssessment,
                status: latestVoiceScreening.status,
                timestamp: latestVoiceScreening.timestamp,
              }
            : null,
        };
      })
      .filter(Boolean);

    res.json({ success: true, data: items });
  } catch (err) {
    logger.error('Get doctor voice patients error', err);
    res.status(500).json({ error: 'Failed to load doctor voice patients', message: err.message });
  }
});

/**
 * POST /api/voice/doctor/patients/link
 * Link a patient (by ObjectId/email/phone) to doctor voice screening and optionally initiate live consultation.
 */
router.post('/doctor/patients/link', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Only doctors can link patients' });
    }

    const { patientIdentifier, language = 'en', autoConnect = true } = req.body;
    if (!patientIdentifier) {
      return res.status(400).json({ error: 'patientIdentifier is required' });
    }

    const patient = await resolvePatientByIdentifier(patientIdentifier);
    if (!patient?._id) {
      return res.status(404).json({ error: 'No patient found for this identifier' });
    }

    const existingLink = await DoctorPatient.findOne({ doctor: req.user.id, patient: patient._id }).lean();
    if (!existingLink) {
      await DoctorPatient.create({
        doctor: req.user.id,
        patient: patient._id,
        linkMethod: 'manual_email',
        verifiedAt: new Date(),
      });
    }

    let connectionData = null;
    if (autoConnect) {
      connectionData = await voiceAssistant.connectToDoctor(String(patient._id), req.user.id, language);

      if (req.app?.io) {
        req.app.io.to(`patient-${String(patient._id)}`).emit('voice:consultation-request', {
          doctorId: req.user.id,
          patientId: String(patient._id),
          language,
          connectionId: connectionData.connectionId || connectionData._id,
          initiatedBy: 'doctor',
          timestamp: new Date().toISOString(),
        });
      }
    }

    res.status(201).json({
      success: true,
      message: autoConnect
        ? 'Patient linked and live consultation initiated'
        : 'Patient linked to doctor voice screening',
      data: {
        patientId: String(patient._id),
        name: patient.name || 'Unknown Patient',
        email: patient.email || '',
        phone: patient.phone || '',
        linked: true,
        connection: connectionData,
      },
    });
  } catch (err) {
    logger.error('Doctor patient link error', err);
    res.status(500).json({ error: 'Failed to link patient', message: err.message });
  }
});

/**
 * GET /api/voice/screenings/doctor-view
 * Get linked patient voice screenings for doctor dashboard.
 */
router.get('/screenings/doctor-view', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Only doctors can access this endpoint' });
    }

    const { limit = 20 } = req.query;
    const links = await DoctorPatient.find({ doctor: req.user.id }).select('patient').lean();
    const patientIds = links.map((x) => x.patient);

    const screenings = await VoiceScreening.find({ patientId: { $in: patientIds } })
      .sort({ timestamp: -1 })
      .limit(Math.min(100, Number(limit) || 20))
      .populate('patientId', 'name email')
      .lean();

    const data = screenings.map((item) => ({
      _id: item._id,
      patientId: String(item.patientId?._id || item.patientId),
      patientName: item.patientId?.name || 'Unknown Patient',
      patientEmail: item.patientId?.email || '',
      language: item.language,
      riskAssessment: item.riskAssessment,
      timestamp: item.timestamp,
      status: item.status,
    }));

    res.json({ success: true, data });
  } catch (err) {
    logger.error('Get doctor view screenings error', err);
    res.status(500).json({ error: 'Failed to load doctor-view screenings', message: err.message });
  }
});

/**
 * POST /api/voice/doctor/live-note
 * Send real-time doctor voice note (transcript) to linked patient dashboard.
 */
router.post('/doctor/live-note', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Only doctors can send live notes' });
    }

    const { patientId, transcript, language = 'en', type = 'voice_note' } = req.body;

    if (!patientId || !transcript || !String(transcript).trim()) {
      return res.status(400).json({ error: 'patientId and transcript are required' });
    }

    const linked = await ensureDoctorLinkedToPatient(req.user.id, patientId);
    if (!linked) {
      return res.status(403).json({ error: 'Patient is not linked to this doctor' });
    }

    const message = await VoiceConsultationMessage.create({
      doctorId: req.user.id,
      patientId,
      language,
      transcript: String(transcript).trim(),
      type,
    });

    const doctor = await User.findById(req.user.id).select('name email').lean();

    const payload = {
      _id: message._id,
      doctorId: req.user.id,
      doctorName: doctor?.name || 'Doctor',
      doctorEmail: doctor?.email || '',
      patientId,
      language,
      transcript: message.transcript,
      type: message.type,
      createdAt: message.createdAt,
    };

    if (req.app?.io) {
      req.app.io.to(`patient-${patientId}`).emit('voice:doctor-message', payload);
      req.app.io.to(`doctor-${req.user.id}`).emit('voice:doctor-message-sent', payload);
    }

    res.status(201).json({ success: true, message: 'Live voice note sent', data: payload });
  } catch (err) {
    logger.error('Send live voice note error', err);
    res.status(500).json({ error: 'Failed to send live voice note', message: err.message });
  }
});

/**
 * GET /api/voice/doctor/live-notes
 * Get doctor live conversation thread (doctor notes + patient replies).
 */
router.get('/doctor/live-notes', protect, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Only doctors can access this endpoint' });
    }

    const { patientId, limit = 30 } = req.query;
    const query = { doctorId: req.user.id };
    if (patientId) {
      query.patientId = patientId;
    }

    const notes = await VoiceConsultationMessage.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(100, Number(limit) || 30))
      .populate('patientId', 'name email')
      .lean();

    const data = notes.map((note) => ({
      _id: note._id,
      doctorId: String(note.doctorId),
      patientId: String(note.patientId?._id || note.patientId),
      patientName: note.patientId?.name || 'Patient',
      patientEmail: note.patientId?.email || '',
      language: note.language,
      transcript: note.transcript,
      type: note.type,
      direction: note.type === 'patient_reply' ? 'inbound' : 'outbound',
      createdAt: note.createdAt,
    }));

    res.json({ success: true, data });
  } catch (err) {
    logger.error('Get doctor live notes error', err);
    res.status(500).json({ error: 'Failed to load doctor live notes', message: err.message });
  }
});

/**
 * GET /api/voice/patient/live-notes
 * Fetch latest doctor voice notes visible on patient dashboard.
 */
router.get('/patient/live-notes', protect, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({ error: 'Only patients can access live notes' });
    }

    const { limit = 10 } = req.query;
    const notes = await VoiceConsultationMessage.find({ patientId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(Math.min(50, Number(limit) || 10))
      .populate('doctorId', 'name email')
      .lean();

    const data = notes.map((note) => ({
      _id: note._id,
      doctorId: String(note.doctorId?._id || note.doctorId),
      doctorName: note.doctorId?.name || 'Doctor',
      doctorEmail: note.doctorId?.email || '',
      patientId: String(note.patientId),
      language: note.language,
      transcript: note.transcript,
      type: note.type,
      createdAt: note.createdAt,
    }));

    res.json({ success: true, data });
  } catch (err) {
    logger.error('Get patient live notes error', err);
    res.status(500).json({ error: 'Failed to load patient live notes', message: err.message });
  }
});

/**
 * POST /api/voice/patient/reply
 * Send patient text reply to doctor in realtime.
 */
router.post('/patient/reply', protect, async (req, res) => {
  try {
    if (req.user.role !== 'patient') {
      return res.status(403).json({ error: 'Only patients can send replies' });
    }

    const { doctorId, message, language = 'en' } = req.body;
    if (!doctorId || !message || !String(message).trim()) {
      return res.status(400).json({ error: 'doctorId and message are required' });
    }

    const linked = await ensureDoctorLinkedToPatient(doctorId, req.user.id);
    if (!linked) {
      return res.status(403).json({ error: 'You are not linked to this doctor' });
    }

    const note = await VoiceConsultationMessage.create({
      doctorId,
      patientId: req.user.id,
      language,
      transcript: String(message).trim(),
      type: 'patient_reply',
    });

    const patient = await User.findById(req.user.id).select('name email').lean();
    const payload = {
      _id: note._id,
      doctorId,
      patientId: req.user.id,
      patientName: patient?.name || 'Patient',
      patientEmail: patient?.email || '',
      language: note.language,
      transcript: note.transcript,
      type: note.type,
      createdAt: note.createdAt,
    };

    if (req.app?.io) {
      req.app.io.to(`doctor-${doctorId}`).emit('voice:patient-message', payload);
      req.app.io.to(`patient-${req.user.id}`).emit('voice:patient-message-sent', payload);
    }

    res.status(201).json({ success: true, message: 'Reply sent', data: payload });
  } catch (err) {
    logger.error('Patient reply error', err);
    res.status(500).json({ error: 'Failed to send patient reply', message: err.message });
  }
});

/**
 * GET /api/voice/supported-languages
 * Get list of supported languages
 */
router.get('/supported-languages', (req, res) => {
  const languageNames = {
    hi: 'Hindi',
    mr: 'Marathi',
    te: 'Telugu',
    ta: 'Tamil',
    bn: 'Bengali',
    gu: 'Gujarati',
    kn: 'Kannada',
    ml: 'Malayalam',
    pa: 'Punjabi',
    or: 'Odia',
    as: 'Assamese',
    ur: 'Urdu',
  };

  res.json({
    success: true,
    languages: voiceAssistant.languages.map(code => ({
      code,
      name: languageNames[code],
    })),
  });
});

/**
 * POST /api/voice/screening/save-response
 * Save voice response during screening (for real-time handling)
 * 
 * Body:
 *   - screeningId (string): Screening session ID
 *   - questionKey (string): Question being answered
 *   - response (string): Voice response text
 *   - confidence (number): Confidence of speech recognition
 */
router.post('/screening/save-response', protect, async (req, res) => {
  try {
    const { screeningId, questionKey, response, confidence } = req.body;
    const patientId = req.user.id;

    logger.info('Saving screening response', {
      patientId,
      screeningId,
      questionKey,
      confidence,
    });

    // Save response to session/cache
    // This allows real-time tracking of screening progress
    const VoiceScreeningResponse = require('../models/VoiceScreeningResponse');
    
    const responseRecord = new VoiceScreeningResponse({
      screeningId,
      patientId,
      questionKey,
      response,
      confidence,
      timestamp: new Date(),
    });

    await responseRecord.save();

    res.json({
      success: true,
      message: 'Response saved',
      data: responseRecord,
    });
  } catch (err) {
    logger.error('Save response error', err);
    res.status(500).json({
      error: 'Failed to save response',
      message: err.message,
    });
  }
});

/**
 * POST /api/voice/screening/complete
 * Mark screening as complete and generate report
 * 
 * Body:
 *   - screeningId (string): Screening session ID
 */
router.post('/screening/complete', protect, async (req, res) => {
  try {
    const { screeningId } = req.body;
    const patientId = req.user.id;

    const VoiceScreening = require('../models/VoiceScreening');
    const screening = await VoiceScreening.findById(screeningId);

    if (!screening || screening.patientId.toString() !== patientId) {
      return res.status(404).json({ error: 'Screening not found' });
    }

    // Update screening status
    screening.status = 'completed';
    screening.completedAt = new Date();
    await screening.save();

    // Generate health report based on screening
    const clinicalRiskService = require('../services/clinicalRiskService');
    const healthReport = await clinicalRiskService.generateVoiceScreeningReport(screening);

    res.json({
      success: true,
      message: 'Screening completed',
      data: {
        screening,
        report: healthReport,
      },
    });
  } catch (err) {
    logger.error('Complete screening error', err);
    res.status(500).json({
      error: 'Failed to complete screening',
      message: err.message,
    });
  }
});

module.exports = router;
