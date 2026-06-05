const fs = require('fs');
const path = require('path');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const { createWorker } = require('tesseract.js');

const User = require('../models/User');
const Report = require('../models/Report');
const WearableData = require('../models/WearableData');
const HealthRecord = require('../models/HealthRecord');
const mlService = require('../services/mlService');
const clinicalRiskService = require('../services/clinicalRiskService');
const { sendEmail } = require('../services/emailService');

const ensureUploadDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
};

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'reports');
ensureUploadDir(UPLOAD_DIR);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const reportType = String(req.body?.reportType || 'report').trim().toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase() || '';
    const safeExt = ext.replace('.', '');
    const ts = Date.now();
    const rand = Math.random().toString(16).slice(2);
    cb(null, `patient_${req.user.id}_${reportType}_${ts}_${rand}.${safeExt || 'bin'}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/pdf',
      'text/csv',
      'application/csv',
      'image/png',
      'image/jpeg',
      'image/jpg'
    ];
    if (allowed.includes(file.mimetype)) return cb(null, true);
    return cb(new Error('Unsupported file type. Please upload PDF, CSV, or an image.'));
  }
});

const isFilled = (v) => v !== undefined && v !== null && String(v).trim().length > 0;

const parseCsvKeyValue = (raw) => {
  // Best-effort: parse "key,value" or "key: value" styles.
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const kv = {};

  for (const line of lines) {
    if (/[:]/.test(line) && !line.includes(',')) {
      const idx = line.indexOf(':');
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (key && value) kv[key] = value;
      continue;
    }

    const parts = line.split(',').map((p) => p.trim());
    if (parts.length >= 2) {
      const key = parts[0];
      const value = parts.slice(1).join(','); // in case value contains commas
      if (key && value) kv[key] = value;
    }
  }

  return kv;
};

const extractFieldsFromText = (reportType, text) => {
  const t = String(text || '');
  const fields = {};

  const pickNumber = (regex) => {
    const m = t.match(regex);
    if (!m) return null;
    const num = parseFloat(m[1]);
    return Number.isFinite(num) ? num : null;
  };

  if (reportType === 'ecg' || reportType === 'ekg') {
    const heartRhythm =
      (t.match(/sinus\s+rhythm/i)?.[0] ||
        t.match(/atrial\s+fibrillation/i)?.[0] ||
        t.match(/ventricular\s+fibrillation/i)?.[0] ||
        t.match(/bradycardia/i)?.[0] ||
        t.match(/tachycardia/i)?.[0] ||
        null) || undefined;

    const pr = pickNumber(/PR\s*(?:interval)?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)\s*(ms|msec)?/i);
    const qrs = pickNumber(/QRS\s*(?:duration)?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)\s*(ms|msec)?/i);
    const qt = pickNumber(/QT\s*(?:interval)?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)\s*(ms|msec)?/i);
    const qtc = pickNumber(/QTc\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)\s*(ms|msec)?/i);

    // ST segment changes (best-effort keyword extraction)
    // Examples we try to catch:
    // - "ST elevation"
    // - "ST depression"
    // - "ST-T changes"
    const stElevation = Boolean(t.match(/ST\s*elevation/i) || t.match(/STEMI/i));
    const stDepression = Boolean(t.match(/ST\s*depression/i));
    const stChanges = stElevation
      ? "ST elevation"
      : stDepression
        ? "ST depression"
        : t.match(/ST[\s-]*T\s*changes/i)
          ? "ST-T changes"
          : null;
    const stLocation =
      (t.match(/(inferior|anterior|lateral|septal|posterior)\s*wall/i)?.[0] ||
        t.match(/V[1-9][0-9]?|lead\s*[A-Z]+/i)?.[0] ||
        null);

    fields.heartRhythm = heartRhythm;
    if (pr != null) fields.prIntervalMs = pr;
    if (qrs != null) fields.qrsDurationMs = qrs;
    if (qt != null) fields.qtIntervalMs = qt;
    if (qtc != null) fields.qtcIntervalMs = qtc;
    if (stChanges) fields.stSegmentChanges = stChanges;
    if (stLocation) fields.stSegmentLocation = stLocation;
  }

  if (reportType === 'blood') {
    // Lipid panel
    const totalChol = pickNumber(/total\s*chol(?:esterol)?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const ldl = pickNumber(/LDL\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const hdl = pickNumber(/HDL\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const tg = pickNumber(/trig(?:lycerides)?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);

    if (totalChol != null || ldl != null || hdl != null || tg != null) {
      fields.cholesterol = {
        total: totalChol ?? undefined,
        ldl: ldl ?? undefined,
        hdl: hdl ?? undefined,
        triglycerides: tg ?? undefined
      };
    }

    // Glycemic
    const hba1c = pickNumber(/HbA1c\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const bloodSugar = pickNumber(/(?:blood\s*sugar|glucose)\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (hba1c != null) fields.hba1c = hba1c;
    if (bloodSugar != null) fields.bloodSugar = bloodSugar;

    // Biomarkers (best-effort)
    const troponin = pickNumber(/troponin\s*(?:t|i)?\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const bnp = pickNumber(/\bBNP\b\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (troponin != null) fields.troponin = troponin;
    if (bnp != null) fields.bnp = bnp;

    // CRP and Creatinine
    const crp = pickNumber(/CRP\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    // Common alternative names: "C-reactive protein"
    const crpAlt = pickNumber(/C[-\s]*reactive\s*protein\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const creatinine = pickNumber(/creatinine\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);

    if (crp != null) fields.crp = crp;
    else if (crpAlt != null) fields.crp = crpAlt;
    if (creatinine != null) fields.creatinine = creatinine;
  }

  if (reportType === 'echo') {
    const ef = pickNumber(/EF\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)\s*%/i);
    if (ef != null) fields.efPercent = ef;

    // valves / findings: keep short phrases when found
    const valveMentions = [];
    const valveRegexes = [
      /aortic\s+regurgitation/i,
      /aortic\s+stenosis/i,
      /mitral\s+regurgitation/i,
      /mitral\s+stenosis/i,
      /tricuspid\s+regurgitation/i,
      /pulmonic\s+regurgitation/i
    ];
    for (const r of valveRegexes) {
      const m = t.match(r);
      if (m?.[0]) valveMentions.push(m[0]);
    }
    if (valveMentions.length) fields.valveFindings = valveMentions;

    // Wall motion (best-effort keyword extraction)
    const wallMotion =
      (t.match(/wall\s*motion\s*abnormalit/i)?.[0] ||
        t.match(/hypokinesia|akinesia|dyskinesia/i)?.[0] ||
        t.match(/RWMA/i)?.[0] ||
        null) || null;

    if (wallMotion) fields.wallMotion = wallMotion;

    // Chamber dimensions (best-effort extraction of common measurements)
    const lvEdd = pickNumber(/LVEDD\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i) ?? pickNumber(/LV\s*EDD\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const lvEsd = pickNumber(/LVESD\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i) ?? pickNumber(/LV\s*ESD\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const laSize = pickNumber(/LA\s*(?:size|diameter)\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);
    const raSize = pickNumber(/RA\s*(?:size|diameter)\s*[:=]?\s*([0-9]+(?:\.[0-9]+)?)/i);

    const chamberDimensions = {
      lvEdd,
      lvEsd,
      laSize,
      raSize
    };

    if (Object.values(chamberDimensions).some((v) => v != null)) {
      fields.chamberDimensions = chamberDimensions;
    }
  }

  // Fallback: store any prominent numbers for doctor visibility.
  fields._extractionSummary = {
    hasHeartData: Object.keys(fields).some((k) => ['heartRhythm', 'prIntervalMs', 'qrsDurationMs', 'qtIntervalMs', 'qtcIntervalMs'].includes(k)),
    hasBloodPanel: Object.keys(fields).some((k) => ['hba1c', 'bloodSugar', 'cholesterol', 'troponin', 'bnp', 'crp', 'creatinine'].includes(k)),
    hasEcho: Object.keys(fields).some((k) => ['efPercent', 'valveFindings', 'wallMotion', 'chamberDimensions'].includes(k))
  };

  return fields;
};

const maybeRunOcrForImage = async (buffer) => {
  const worker = await createWorker('eng');
  try {
    const res = await worker.recognize(buffer);
    return res?.data?.text ? String(res.data.text) : '';
  } finally {
    await worker.terminate();
  }
};

const getLatestWearableForPatient = async (patientId) => {
  const latest = await WearableData.findOne({ patient: patientId, synced: true })
    .sort({ timestamp: -1 })
    .exec();
  return latest || null;
};

const getLatestHealthRecordForPatient = async (patientId) => {
  const latest = await HealthRecord.findOne({ patient: patientId })
    .sort({ recordDate: -1, createdAt: -1 })
    .exec();
  return latest || null;
};

const formatValue = (value, fallback = '-') => {
  if (value === undefined || value === null || value === '') return fallback;
  if (Array.isArray(value)) return value.length ? value.join(', ') : fallback;
  if (typeof value === 'object') {
    return Object.entries(value)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ') || fallback;
  }
  return String(value);
};

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const buildReportEmail = ({ patient, report, note }) => {
  const fields = report.extractedData || {};
  const analysis = report.analysis || {};
  const lines = [
    `Hello ${patient.name || 'Patient'},`,
    '',
    `Your ${String(report.reportType || 'medical').toUpperCase()} report summary is ready.`,
    '',
    `Risk Level: ${formatValue(analysis.riskLevel)}`,
    `Risk Score: ${formatValue(analysis.riskScore)}`,
    `Clinical Summary: ${formatValue(analysis.summaryText)}`,
    '',
    'Extracted Report Data:',
    `Heart Rhythm: ${formatValue(fields.heartRhythm)}`,
    `PR Interval: ${formatValue(fields.prIntervalMs)} ms`,
    `QRS Duration: ${formatValue(fields.qrsDurationMs)} ms`,
    `QTc Interval: ${formatValue(fields.qtcIntervalMs)} ms`,
    `ST Segment: ${formatValue(fields.stSegmentChanges)}`,
    `Cholesterol: ${formatValue(fields.cholesterol)}`,
    `HbA1c: ${formatValue(fields.hba1c)}`,
    `Blood Sugar: ${formatValue(fields.bloodSugar)}`,
    `Troponin: ${formatValue(fields.troponin)}`,
    `BNP: ${formatValue(fields.bnp)}`,
    `CRP: ${formatValue(fields.crp)}`,
    `Creatinine: ${formatValue(fields.creatinine)}`,
    `EF Percent: ${formatValue(fields.efPercent)}`,
    `Valve Findings: ${formatValue(fields.valveFindings)}`,
    `Wall Motion: ${formatValue(fields.wallMotion)}`,
    `Chamber Dimensions: ${formatValue(fields.chamberDimensions)}`,
    '',
    'Recommendations:',
    ...(Array.isArray(analysis.recommendations) && analysis.recommendations.length
      ? analysis.recommendations.map((item) => `- ${item}`)
      : ['- Please review this report with your clinician.']),
    '',
    note ? `Care Team Note: ${note}` : '',
    '',
    'This AI-assisted summary is informational and does not replace clinician interpretation.'
  ].filter((line) => line !== null);

  const text = lines.join('\n');
  const html = text
    .split('\n')
    .map((line) => {
      if (!line) return '<br />';
      if (line.startsWith('- ')) return `<li>${escapeHtml(line.slice(2))}</li>`;
      return `<p>${escapeHtml(line)}</p>`;
    })
    .join('');

  return {
    subject: `CardioSentinel ${String(report.reportType || 'medical').toUpperCase()} Report Summary`,
    text,
    html
  };
};

exports.uploadMiddleware = upload;

exports.uploadReport = async (req, res, next) => {
  try {
    const patientId = req.user.id;
    const { reportType } = req.body || {};

    const normalized = String(reportType || '').trim().toLowerCase();
    const normalizedReportType =
      normalized === 'ekg' ? 'ecg' : normalized === 'ecg' ? 'ecg' : normalized === 'blood' ? 'blood' : normalized === 'echo' ? 'echo' : '';

    if (!['ecg', 'blood', 'echo'].includes(normalizedReportType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid reportType. Use one of: ecg, blood, echo'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Report file is required'
      });
    }

    const fileBuffer = fs.readFileSync(req.file.path);

    let extractedText = '';
    let ocrUsed = false;

    if (req.file.mimetype === 'application/pdf') {
      const parsed = await pdfParse(fileBuffer);
      extractedText = parsed?.text ? String(parsed.text) : '';
      // OCR for PDFs is complex; we only store a best-effort text parse here.
      // If extractedText is nearly empty, doctor can still see rawText + extraction summary.
    } else if (['image/png', 'image/jpeg', 'image/jpg'].includes(req.file.mimetype)) {
      extractedText = await maybeRunOcrForImage(fileBuffer);
      ocrUsed = true;
    } else if (['text/csv', 'application/csv'].includes(req.file.mimetype)) {
      extractedText = fileBuffer.toString('utf8');
    } else {
      extractedText = fileBuffer.toString('utf8');
    }

    let extractedFields =
      normalizedReportType === 'blood' && ['text/csv', 'application/csv'].includes(req.file.mimetype)
        ? (() => {
            const kv = parseCsvKeyValue(extractedText);
            // Map common CSV header variants into our expected field names.
            const normalizeKey = (k) => String(k || '').toLowerCase().replace(/\s+/g, '');
            const fields = { rawCsv: kv };

            const getNum = (v) => {
              const n = parseFloat(String(v).replace(/[^\d.]/g, ''));
              return Number.isFinite(n) ? n : null;
            };

            for (const [key, value] of Object.entries(kv)) {
              const nk = normalizeKey(key);

              if (nk.includes('hbai') || nk.includes('hba1c')) {
                const n = getNum(value);
                if (n != null) fields.hba1c = n;
              } else if (nk.includes('bloodsugar') || nk.includes('glucose')) {
                const n = getNum(value);
                if (n != null) fields.bloodSugar = n;
              } else if (nk.includes('totchol') || (nk.includes('total') && nk.includes('chol'))) {
                const n = getNum(value);
                fields.cholesterol = fields.cholesterol || {};
                if (n != null) fields.cholesterol.total = n;
              } else if (nk.includes('ldl')) {
                const n = getNum(value);
                fields.cholesterol = fields.cholesterol || {};
                if (n != null) fields.cholesterol.ldl = n;
              } else if (nk.includes('hdl')) {
                const n = getNum(value);
                fields.cholesterol = fields.cholesterol || {};
                if (n != null) fields.cholesterol.hdl = n;
              } else if (nk.includes('trig')) {
                const n = getNum(value);
                fields.cholesterol = fields.cholesterol || {};
                if (n != null) fields.cholesterol.triglycerides = n;
              } else if (nk.includes('crp') || nk.includes('creactiveprotein')) {
                const n = getNum(value);
                if (n != null) fields.crp = n;
              } else if (nk.includes('creatinine')) {
                const n = getNum(value);
                if (n != null) fields.creatinine = n;
              } else if (nk.includes('troponin')) {
                const n = getNum(value);
                if (n != null) fields.troponin = n;
              } else if (nk.includes('bnp')) {
                const n = getNum(value);
                if (n != null) fields.bnp = n;
              }
            }

            return fields;
          })()
        : extractFieldsFromText(normalizedReportType, extractedText);

    const latestWearable = await getLatestWearableForPatient(patientId);
    const latestHealthRecord = await getLatestHealthRecordForPatient(patientId);

    const mergedSnapshot = clinicalRiskService.mergePatientContext({
      latestRecord: latestHealthRecord,
      latestWearable,
      extractedFields,
      reportType: normalizedReportType,
      requestBody: req.body || {}
    });

    const hybridAssessment = await clinicalRiskService.getHybridPrediction(mergedSnapshot);
    const summaryText = clinicalRiskService.buildSummaryText({
      snapshot: mergedSnapshot,
      extractedFields,
      reportType: normalizedReportType,
      hybridPrediction: hybridAssessment.futurePrediction,
      ruleAnalysis: hybridAssessment.ruleAnalysis
    });

    const vitals = mergedSnapshot.vitals;
    const labResults = mergedSnapshot.labResults;
    const wearableForRecord = mergedSnapshot.wearable;
    const aiAnalysis = {
      ...hybridAssessment.ruleAnalysis,
      clinicalSummary: summaryText,
      hybridPrediction: hybridAssessment.futurePrediction,
      doctorReviewNote:
        'This summary is AI-assisted and should support, not replace, clinician interpretation.'
    };

    const healthRecord = await HealthRecord.create({
      patient: patientId,
      // doctor will be attached later when the doctor links the patient.
      doctor: null,
      recordDate: new Date(),
      attachments: [
        {
          filename: req.file.originalname,
          fileUrl: req.file.path,
          fileType: req.file.mimetype,
          uploadDate: new Date()
        }
      ],
      vitals: {
        bloodPressure: vitals.bloodPressure,
        heartRate: vitals.heartRate,
        temperature: vitals.temperature,
        bmi: vitals.bmi,
        oxygenSaturation: vitals.oxygenSaturation
      },
      labResults,
      wearable: {
        steps: wearableForRecord.steps,
        sleepHours: wearableForRecord.sleepHours,
        stressScore: wearableForRecord.stressScore
      },
      // Store parsed report fields for doctor review and AI context.
      reportExtract: {
        reportType: normalizedReportType,
        extractedAt: new Date(),
        ocrUsed,
        fields: extractedFields,
        rawText: extractedText?.slice(0, 20000),
        summaryText
      },
      riskScore: aiAnalysis?.riskScore,
      aiAnalysis: aiAnalysis
    });

    const savedReport = await Report.create({
      patient: patientId,
      reportType: normalizedReportType,
      fileName: req.file.originalname,
      fileUrl: req.file.path,
      filePath: req.file.path,
      extractedData: extractedFields,
      analysis: {
        riskScore: aiAnalysis.riskScore,
        riskLevel: aiAnalysis.riskLevel,
        findings: aiAnalysis.riskFactors,
        recommendations: aiAnalysis.recommendations,
        summaryText,
        hybridPrediction: hybridAssessment.futurePrediction
      }
    });

    await User.findByIdAndUpdate(
      patientId,
      {
        $set: {
          'healthProfile.latestPrediction': {
            overallRiskLevel: aiAnalysis.riskLevel,
            topThreats: aiAnalysis.riskFactors?.slice(0, 3) || [],
            timestamp: new Date(),
            recordId: healthRecord._id,
            source: 'report_augmented_prediction'
          },
          'healthProfile.lastUpdated': new Date()
        },
        $push: {
          'healthProfile.reports': {
            reportId: savedReport._id,
            type: normalizedReportType,
            timestamp: new Date()
          }
        }
      }
    );

    res.status(201).json({
      success: true,
      data: {
        recordId: healthRecord._id,
        reportId: savedReport._id,
        reportType: normalizedReportType,
        reportExtract: healthRecord.reportExtract,
        mergedSnapshot,
        futureDiseaseRisk: hybridAssessment.futurePrediction,
        clinicalRisk: {
          riskScore: aiAnalysis.riskScore,
          riskLevel: aiAnalysis.riskLevel,
          confidence: aiAnalysis.confidence,
          trendDetected: aiAnalysis.trendDetected,
          riskFactors: aiAnalysis.riskFactors,
          recommendations: aiAnalysis.recommendations
        },
        summaryText
      },
      message: 'Report uploaded, extracted, merged with patient data, and re-predicted successfully'
    });
  } catch (err) {
    next(err);
  }
};

exports.emailReport = async (req, res, next) => {
  try {
    const { reportId, patientEmail, note } = req.body || {};

    if (!reportId) {
      return res.status(400).json({
        success: false,
        message: 'reportId is required'
      });
    }

    const report = await Report.findById(reportId).populate('patient', 'name email role').exec();
    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    const isPatientOwner =
      req.user.role === 'patient' && String(report.patient?._id) === String(req.user._id);
    const canSend = isPatientOwner || ['doctor', 'admin'].includes(req.user.role);

    if (!canSend) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to email this report'
      });
    }

    const to = String(patientEmail || report.patient?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return res.status(400).json({
        success: false,
        message: 'A valid patientEmail is required'
      });
    }

    const email = buildReportEmail({
      patient: report.patient || {},
      report,
      note: String(note || '').trim()
    });

    const info = await sendEmail({
      to,
      subject: email.subject,
      text: email.text,
      html: email.html
    });

    res.status(200).json({
      success: true,
      message: `Report summary emailed to ${to}`,
      data: {
        reportId: report._id,
        patientEmail: to,
        messageId: info.messageId || null
      }
    });
  } catch (err) {
    next(err);
  }
};
