// backend/models/Report.js
// Persistent user reports linked to patient profile

const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  reportType: {
    type: String,
    enum: ['ecg', 'blood', 'echo', 'general', 'comprehensive'],
    required: true
  },
  fileName: String,
  fileUrl: String,
  filePath: String,
  extractedData: {
    // ECG fields
    heartRhythm: String,
    prIntervalMs: Number,
    qrsDurationMs: Number,
    qtIntervalMs: Number,
    qtcIntervalMs: Number,
    stSegmentChanges: String,
    stSegmentLocation: String,

    // Blood test fields
    cholesterol: {
      total: Number,
      ldl: Number,
      hdl: Number,
      triglycerides: Number
    },
    hba1c: Number,
    bloodSugar: Number,
    troponin: Number,
    bnp: Number,
    crp: Number,
    creatinine: Number,

    // Echo fields
    efPercent: Number,
    valveFindings: [String],
    wallMotion: String,
    chamberDimensions: {
      lvEdd: Number,
      lvEsd: Number,
      laSize: Number,
      raSize: Number
    }
  },
  analysis: {
    riskScore: Number,
    riskLevel: String,
    findings: [String],
    recommendations: [String],
    summaryText: String,
    hybridPrediction: {
      probability: Number,
      prediction: String,
      diseaseName: String,
      riskLevel: String,
      confidence: Number,
      source: String,
      modelAccuracy: Number
    }
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Index for easy retrieval
reportSchema.index({ patient: 1, uploadedAt: -1 });

module.exports = mongoose.model('Report', reportSchema);
