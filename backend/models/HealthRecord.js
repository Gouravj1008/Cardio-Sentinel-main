// backend/models/HealthRecord.js
const mongoose = require('mongoose');

const healthRecordSchema = new mongoose.Schema({
  patient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  doctor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  recordDate: {
    type: Date,
    default: Date.now
  },
  vitals: {
    bloodPressure: {
      systolic: Number,
      diastolic: Number
    },
    heartRate: Number,
    temperature: Number,
    weight: Number,
    height: Number,
    bmi: Number,
    oxygenSaturation: Number
  },
  labResults: {
    bloodSugar: Number,
    hba1c: Number,
    cholesterol: {
      total: Number,
      ldl: Number,
      hdl: Number,
      triglycerides: Number
    },
    hemoglobin: Number
  },
  wearable: {
    steps: Number,
    sleepHours: Number,
    stressScore: Number,
    aqi: Number,
    ambientTemp: Number,
    humidity: Number,
    altitude: Number
  },
  lifestyle: {
    smokingStatus: { type: String, enum: ['never', 'former', 'current'], default: 'never' },
    diabetesStatus: { type: String, enum: ['no', 'pre', 'yes'], default: 'no' },
    familyHistory: { type: Boolean, default: false },
    activityLevel: { type: String, enum: ['sedentary', 'light', 'moderate', 'very'], default: 'light' }
  },
  symptoms: [String],
  diagnosis: String,
  medications: [{
    name: String,
    dosage: String,
    frequency: String,
    startDate: Date,
    endDate: Date
  }],
  notes: String,
  attachments: [{
    filename: String,
    fileUrl: String,
    fileType: String,
    uploadDate: Date
  }],
  // Extracted biomarkers/findings from uploaded ECG/Blood/Echo reports.
  // Stored as a best-effort structure (some uploads are incomplete).
  reportExtract: {
    reportType: String,
    extractedAt: {
      type: Date,
      default: Date.now
    },
    ocrUsed: {
      type: Boolean,
      default: false
    },
    // Arbitrary extracted fields keyed by report type.
    fields: {
      type: mongoose.Schema.Types.Mixed
    },
    rawText: String,
    summaryText: String
  },
  riskScore: {
    type: Number,
    min: 0,
    max: 100
  },
  aiAnalysis: {
    riskLevel: String,
    riskScore: Number,
    trendDetected: String,
    riskFactors: [String],
    recommendations: [String],
    confidence: Number,
    clinicalSummary: String,
    hybridPrediction: {
      probability: Number,
      prediction: String,
      riskLevel: String,
      source: String,
      modelAccuracy: Number
    },
    doctorReviewNote: String
  }
}, {
  timestamps: true
});

// Calculate BMI
healthRecordSchema.pre('save', function(next) {
  if (this.vitals.weight && this.vitals.height) {
    const heightInMeters = this.vitals.height / 100;
    this.vitals.bmi = (this.vitals.weight / (heightInMeters * heightInMeters)).toFixed(2);
  }
  next();
});

module.exports = mongoose.model('HealthRecord', healthRecordSchema);
