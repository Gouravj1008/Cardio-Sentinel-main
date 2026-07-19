// backend/controllers/diseasePredictionController.js
// Disease prediction endpoint with persistent data storage

const HealthRecord = require('../models/HealthRecord');
const Report = require('../models/Report');
const User = require('../models/User');
const DoctorPatient = require('../models/DoctorPatient');
const diseasePredictionService = require('../services/diseasePredictionService');
const mlService = require('../services/mlService');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const PYTHON_MODEL_METADATA_PATH = path.join(__dirname, '..', 'cardio_model_metadata.json');
const LIGHTWEIGHT_MODEL_PATH = path.join(__dirname, '..', 'cardio_sentinel_ai.joblib');
const LIGHTWEIGHT_MODEL_SCRIPT = path.join(__dirname, '..', 'cardio_sentinel_ai.py');
const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const OPEN_METEO_AIR_QUALITY_URL = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 2)} ${units[unitIndex]}`;
}

function getDatasetInventory() {
  if (!fs.existsSync(DATA_DIR)) {
    return [];
  }

  return fs.readdirSync(DATA_DIR)
    .filter((fileName) => fileName.toLowerCase().endsWith('.csv'))
    .map((fileName) => {
      const absolutePath = path.join(DATA_DIR, fileName);
      const stats = fs.statSync(absolutePath);
      return {
        fileName,
        path: absolutePath,
        sizeBytes: stats.size,
        sizeLabel: formatBytes(stats.size),
        lastModified: stats.mtime
      };
    })
    .sort((a, b) => a.fileName.localeCompare(b.fileName));
}

function readModelMetadata() {
  if (!fs.existsSync(PYTHON_MODEL_METADATA_PATH)) {
    return null;
  }

  try {
    const raw = fs.readFileSync(PYTHON_MODEL_METADATA_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (_error) {
    return null;
  }
}

function normalizeStoredHeartPrediction(raw, timestamp = null) {
  if (!raw) return null;

  const metadata = readModelMetadata() || {};
  const labels = metadata.prediction_labels || {};
  const probabilityRaw = Number(raw.probability);
  const probability = Number.isFinite(probabilityRaw)
    ? (probabilityRaw > 1 ? probabilityRaw / 100 : probabilityRaw)
    : null;
  const probabilityPercent = probability == null ? null : Math.round(probability * 100);
  const prediction = String(raw.prediction);
  const diseaseName = raw.diseaseName
    || labels[prediction]
    || (prediction === '1'
      ? 'Heart Disease Reported'
      : prediction === '0'
        ? 'No Heart Disease Reported'
        : probabilityPercent != null
          ? 'Heart Disease Risk'
          : 'Prediction Unavailable');
  const riskLevel = raw.riskLevel
    || (probabilityPercent == null
      ? 'UNAVAILABLE'
      : probabilityPercent >= 80
        ? 'CRITICAL'
        : probabilityPercent >= 60
          ? 'HIGH'
          : probabilityPercent >= 40
            ? 'MODERATE'
            : 'LOW');
  const confidenceRaw = Number(raw.confidence);
  const confidence = Number.isFinite(confidenceRaw)
    ? Math.round(confidenceRaw)
    : probabilityPercent == null
      ? null
      : Math.round(Math.abs(probabilityPercent - 50) * 2);

  return {
    ...raw,
    diseaseName,
    probability,
    probabilityPercent,
    riskLevel: String(riskLevel).toUpperCase(),
    confidence,
    timestamp
  };
}

async function fetchJson(url) {
  const response = await axios.get(url, {
    timeout: 10000,
    headers: { Accept: 'application/json' }
  });
  return response.data;
}

async function resolveEnvironmentalContext(locationQuery) {
  const cleanedLocation = String(locationQuery || '').trim();
  if (!cleanedLocation) {
    throw new Error('Location is required');
  }

  const locationCandidates = Array.from(new Set([
    cleanedLocation,
    cleanedLocation.split(',')[0]?.trim()
  ].filter((value) => value && value.length >= 2)));

  let match = null;
  for (const candidate of locationCandidates) {
    const geocodeUrl = `${OPEN_METEO_GEOCODING_URL}?name=${encodeURIComponent(candidate)}&count=5&language=en&format=json`;
    const geocode = await fetchJson(geocodeUrl);
    match = Array.isArray(geocode?.results) ? geocode.results[0] : null;
    if (match) break;
  }

  if (!match) {
    throw new Error('Location not found');
  }

  const latitude = match.latitude;
  const longitude = match.longitude;

  const [airQualityResult, weatherResult] = await Promise.allSettled([
    fetchJson(
      `${OPEN_METEO_AIR_QUALITY_URL}?latitude=${latitude}&longitude=${longitude}&current=us_aqi,pm2_5,pm10&timezone=auto`
    ),
    fetchJson(
      `${OPEN_METEO_FORECAST_URL}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m&timezone=auto`
    )
  ]);

  if (airQualityResult.status !== 'fulfilled') {
    throw new Error('Air-quality provider did not return data for this location');
  }

  const airQuality = airQualityResult.value;
  const weather = weatherResult.status === 'fulfilled' ? weatherResult.value : null;
  const aqi = airQuality?.current?.us_aqi ?? null;
  if (!Number.isFinite(Number(aqi))) {
    throw new Error('AQI is currently unavailable for this location');
  }
  const ambientTemp = weather?.current?.temperature_2m ?? null;
  const humidity = weather?.current?.relative_humidity_2m ?? null;

  return {
    query: cleanedLocation,
    resolvedName: [match.name, match.admin1, match.country].filter(Boolean).join(', '),
    coordinates: {
      latitude,
      longitude
    },
    environmentalData: {
      aqi,
      pm25: airQuality?.current?.pm2_5 ?? null,
      pm10: airQuality?.current?.pm10 ?? null,
      ambientTemp,
      humidity
    },
    source: 'open-meteo'
  };
}

exports.getAvailableDatasets = async (req, res) => {
  try {
    const files = getDatasetInventory();

    res.status(200).json({
      success: true,
      data: {
        files,
        count: files.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to read dataset files'
    });
  }
};

exports.getModelStatus = async (req, res) => {
  try {
    const metadata = readModelMetadata();
    const datasets = getDatasetInventory();
    const trainedDatasetPath = metadata?.dataset_path || null;

    const activeDataset = trainedDatasetPath
      ? datasets.find((dataset) => path.resolve(dataset.path) === path.resolve(trainedDatasetPath)) || null
      : null;

    res.status(200).json({
      success: true,
      data: {
        trained: Boolean(metadata),
        accuracy: metadata?.accuracy ?? null,
        f1Score: metadata?.f1_score ?? null,
        rocAuc: metadata?.roc_auc ?? null,
        featureColumns: metadata?.feature_columns || [],
        targetColumn: metadata?.target_column || null,
        modelType: metadata?.model_type || null,
        datasetPath: trainedDatasetPath,
        activeDataset,
        availableDatasets: datasets,
        lightweightModel: {
          scriptPath: fs.existsSync(LIGHTWEIGHT_MODEL_SCRIPT) ? LIGHTWEIGHT_MODEL_SCRIPT : null,
          modelPath: fs.existsSync(LIGHTWEIGHT_MODEL_PATH) ? LIGHTWEIGHT_MODEL_PATH : null,
          modelSizeBytes: fs.existsSync(LIGHTWEIGHT_MODEL_PATH) ? fs.statSync(LIGHTWEIGHT_MODEL_PATH).size : null
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load model status'
    });
  }
};

exports.getEnvironmentalContext = async (req, res) => {
  try {
    const location = req.query.location;
    const context = await resolveEnvironmentalContext(location);

    res.status(200).json({
      success: true,
      data: context
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'Failed to fetch environmental data'
    });
  }
};

/**
 * POST /api/health/predict-disease
 * Predict future diseases based on AQI, temperature, and health data
 * Saves prediction history to user profile
 */
exports.predictFutureDisease = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { vitals = {}, wearable = {}, labs = {}, lifestyle = {} } = req.body;

    // 1. Run disease prediction
    const diseaseRisks = diseasePredictionService.predictDisease(
      vitals,
      wearable,
      labs,
      lifestyle
    );

    // 2. Get overall risk assessment
    const overallRisk = diseasePredictionService.getOverallRisk(diseaseRisks);

    // 3. Generate recommendations based on top threats
    const recommendations = [];
    overallRisk.topThreats.forEach(threat => {
      if (threat.interventions) {
        recommendations.push(...threat.interventions);
      }
    });

    // 4. Save prediction to health record
    const healthRecord = new HealthRecord({
      patient: patientId,
      recordDate: new Date(),
      vitals: vitals,
      wearable: wearable,
      labResults: labs,
      lifestyle: lifestyle,
      analysis: {
        riskScore: overallRisk.topThreats[0]?.risk || 0,
        riskLevel: overallRisk.overallRiskLevel,
        diseaseRisks: diseaseRisks,
        recommendations: recommendations,
        overallAssessment: overallRisk
      }
    });

    const savedRecord = await healthRecord.save();

    // 5. Update user profile with latest prediction
    await User.findByIdAndUpdate(
      patientId,
      {
        $set: {
          'healthProfile.latestPrediction': {
            overallRiskLevel: overallRisk.overallRiskLevel,
            topThreats: overallRisk.topThreats.map(t => t.name),
            timestamp: new Date(),
            recordId: savedRecord._id
          },
          'healthProfile.lastUpdated': new Date()
        }
      },
      { new: true }
    );

    // 6. Return comprehensive prediction
    res.status(200).json({
      success: true,
      message: 'Disease prediction completed and saved',
      data: {
        recordId: savedRecord._id,
        timestamp: new Date(),
        overallRisk: overallRisk.overallRiskLevel,
        probability: Math.max(...overallRisk.topThreats.map(t => t.probability)) || 0,
        topThreats: overallRisk.topThreats,
        allDiseaseRisks: diseaseRisks,
        recommendations: recommendations,
        requiresImmedateAttention: overallRisk.overallRiskLevel === 'Critical'
      }
    });

  } catch (error) {
    console.error('Disease prediction error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Disease prediction failed'
    });
  }
};

/**
 * POST /api/health/quick-predict
 * Quick disease prediction without saving to database
 */
exports.quickPredict = async (req, res) => {
  try {
    const { vitals = {}, wearable = {}, labs = {}, lifestyle = {} } = req.body;

    const diseaseRisks = diseasePredictionService.predictDisease(
      vitals,
      wearable,
      labs,
      lifestyle
    );

    const overallRisk = diseasePredictionService.getOverallRisk(diseaseRisks);

    res.status(200).json({
      success: true,
      data: {
        prediction: overallRisk.overallRiskLevel,
        probability: Math.max(...overallRisk.topThreats.map(t => t.probability)) || 0,
        threats: overallRisk.topThreats,
        heartDiseaseRisk: diseaseRisks.heartDisease || null,
        allDiseaseRisks: diseaseRisks,
        source: 'real-time-analysis'
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * GET /api/health/prediction-history
 * Get all prediction history saved to user profile
 */
exports.getPredictionHistory = async (req, res) => {
  try {
    const patientId = req.user.id;

    const records = await HealthRecord.find({ patient: patientId })
      .select('recordDate aiAnalysis vitals wearable createdAt')
      .sort({ recordDate: -1 })
      .limit(50)
      .lean();

    const [user, latestModelReport, latestModelRecord] = await Promise.all([
      User.findById(patientId).select('healthProfile').lean(),
      Report.findOne({ patient: patientId })
        .select('analysis.hybridPrediction uploadedAt')
        .sort({ uploadedAt: -1 })
        .lean(),
      HealthRecord.findOne({
        patient: patientId,
        'aiAnalysis.hybridPrediction': { $exists: true }
      })
        .select('aiAnalysis.hybridPrediction createdAt recordDate')
        .sort({ createdAt: -1 })
        .lean()
    ]);

    const reportPrediction = normalizeStoredHeartPrediction(
      latestModelReport?.analysis?.hybridPrediction,
      latestModelReport?.uploadedAt
    );
    const recordPrediction = normalizeStoredHeartPrediction(
      latestModelRecord?.aiAnalysis?.hybridPrediction,
      latestModelRecord?.createdAt || latestModelRecord?.recordDate
    );
    const latestHeartDiseasePrediction =
      reportPrediction && recordPrediction
        ? (new Date(reportPrediction.timestamp) >= new Date(recordPrediction.timestamp)
          ? reportPrediction
          : recordPrediction)
        : reportPrediction || recordPrediction;

    res.status(200).json({
      success: true,
      data: {
        latestPrediction: user?.healthProfile?.latestPrediction,
        latestHeartDiseasePrediction,
        history: records.map(r => ({
          recordId: r._id,
          date: r.recordDate || r.createdAt,
          riskLevel: r.aiAnalysis?.riskLevel,
          riskScore: r.aiAnalysis?.riskScore,
          topThreats: r.aiAnalysis?.riskFactors
        }))
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * GET /api/health/profile
 * Get complete health profile including all saved data
 */
exports.getHealthProfile = async (req, res) => {
  try {
    const patientId = req.user.id;

    const user = await User.findById(patientId)
      .select('name email healthProfile')
      .lean();

    const recentRecords = await HealthRecord.find({ patient: patientId })
      .select('recordDate analysis vitals wearable')
      .sort({ recordDate: -1 })
      .limit(20)
      .lean();

    const reports = await Report.find({ patient: patientId })
      .select('reportType uploadedAt analysis extractedData')
      .sort({ uploadedAt: -1 })
      .limit(10)
      .lean();

    res.status(200).json({
      success: true,
      data: {
        patient: {
          name: user.name,
          email: user.email
        },
        healthProfile: user.healthProfile,
        recentPredictions: recentRecords,
        reportHistory: reports
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * POST /api/health/save-report
 * Save report with analysis to user profile
 */
exports.saveReportToProfile = async (req, res) => {
  try {
    const patientId = req.user.id;
    const {
      reportType,
      fileName,
      fileUrl,
      extractedData = {},
      analysis = {}
    } = req.body;

    const report = new Report({
      patient: patientId,
      reportType,
      fileName,
      fileUrl,
      extractedData,
      analysis
    });

    const savedReport = await report.save();

    // Update user profile
    await User.findByIdAndUpdate(
      patientId,
      {
        $push: {
          'healthProfile.reports': {
            reportId: savedReport._id,
            type: reportType,
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );

    res.status(201).json({
      success: true,
      message: 'Report saved to profile',
      data: {
        reportId: savedReport._id,
        patient: patientId
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

/**
 * GET /api/health/disease-trends
 * Get disease risk trends over time
 */
exports.getDiseaseTrends = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { days = 90 } = req.query;

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await HealthRecord.find({
      patient: patientId,
      recordDate: { $gte: startDate }
    })
      .select('recordDate analysis')
      .sort({ recordDate: 1 })
      .lean();

    const trends = records.map(r => ({
      date: r.recordDate,
      riskLevel: r.analysis?.riskLevel,
      riskScore: r.analysis?.riskScore,
      topThreat: r.analysis?.overallAssessment?.topThreats[0]?.name
    }));

    res.status(200).json({
      success: true,
      data: {
        timeframe: `${days} days`,
        trendCount: trends.length,
        trends: trends,
        summary: {
          avgRiskScore: trends.length > 0 
            ? (trends.reduce((sum, t) => sum + (t.riskScore || 0), 0) / trends.length).toFixed(1)
            : 0,
          highRiskDays: trends.filter(t => t.riskLevel === 'High' || t.riskLevel === 'Critical').length,
          mostCommonThreat: getMostCommon(trends.map(t => t.topThreat))
        }
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

function getMostCommon(arr) {
  if (!arr.length) return null;
  const counts = arr.reduce((acc, val) => {
    if (val) acc[val] = (acc[val] || 0) + 1;
    return acc;
  }, {});
  return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
}

// ========== NEW COMPREHENSIVE PREDICTION ENGINE ENDPOINTS ==========

/**
 * POST /api/disease-prediction/comprehensive-predict
 * Combined prediction using all data sources with visualizations
 */
exports.comprehensivePrediction = async (req, res) => {
  try {
    const { patientId, includeVisualizations = true } = req.body;
    const dataAggregationService = require('../services/dataAggregationService');
    const visualizationService = require('../services/visualizationService');

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID required'
      });
    }

    // Step 1: Aggregate data from all sources
    const aggregatedData = await dataAggregationService.aggregatePatientData(patientId, {
      includeHistorical: true,
      hoursLookback: 24,
      includeEnvironmental: true
    });

    // Step 2: Generate visualizations
    let visualizations = {};
    if (includeVisualizations) {
      visualizations = visualizationService.generateDashboardData(aggregatedData);
    }

    // Step 3: Call Python service for advanced ML prediction
    const prediction = await callPythonPredictionService(aggregatedData);

    // Step 4: Generate report
    const historicalPredictions = await Report.find({ patient: patientId })
      .select('analysis')
      .limit(10)
      .lean();

    const report = {
      patientId,
      timestamp: new Date(),
      prediction,
      visualization: visualizations,
      dataQuality: aggregatedData.dataQuality,
      summary: {
        riskLevel: prediction.riskLevel,
        recommendation: prediction.recommendation,
        keyFactors: prediction.modelBreakdown?.predictions,
        consensusScore: prediction.modelBreakdown?.consensusScore
      }
    };

    // Save report to database
    const savedReport = await Report.create({
      patient: patientId,
      reportType: 'comprehensive',
      extractedData: aggregatedData,
      analysis: {
        riskScore: prediction.probability * 100,
        riskLevel: prediction.riskLevel,
        findings: prediction.recommendation,
        hybridPrediction: prediction
      }
    });

    res.status(200).json({
      success: true,
      message: 'Comprehensive prediction completed',
      data: {
        ...report,
        reportId: savedReport._id
      }
    });

  } catch (error) {
    console.error('Comprehensive prediction error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Comprehensive prediction failed'
    });
  }
};

/**
 * GET /api/disease-prediction/patient-dashboard/:patientId
 * Get unified dashboard for patient or doctor
 */
exports.getPatientDashboard = async (req, res) => {
  try {
    const { patientId } = req.params;
    const dataAggregationService = require('../services/dataAggregationService');
    const visualizationService = require('../services/visualizationService');

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID required'
      });
    }

    // Aggregate current data
    const aggregatedData = await dataAggregationService.aggregatePatientData(patientId);

    // Get latest reports
    const latestReport = await Report.findOne({ patient: patientId })
      .sort({ uploadedAt: -1 })
      .lean();

    // Generate visualization summary cards
    const summaryCards = visualizationService.generateSummaryCards(aggregatedData);

    // Generate all charts
    const charts = visualizationService.generateDashboardData(aggregatedData);

    res.status(200).json({
      success: true,
      data: {
        patientId,
        timestamp: new Date(),
        summaryCards,
        charts,
        latestReport: latestReport?.analysis,
        dataQuality: aggregatedData.dataQuality,
        patientData: {
          vitals: aggregatedData.vitals,
          clinical: aggregatedData.clinical,
          environmental: aggregatedData.environmental,
          lifestyle: aggregatedData.lifestyle
        }
      }
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load dashboard'
    });
  }
};

/**
 * POST /api/disease-prediction/doctor-view/:patientId
 * Comprehensive patient view for doctors
 */
exports.getDoctorPatientView = async (req, res) => {
  try {
    const { patientId } = req.params;
    const dataAggregationService = require('../services/dataAggregationService');
    const visualizationService = require('../services/visualizationService');

    // Verify doctor authorization
    if (req.user.role !== 'doctor' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only doctors can access patient views'
      });
    }

    // Get patient info
    const patient = await User.findById(patientId)
      .select('firstName lastName email dateOfBirth')
      .lean();

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    // Aggregate all data
    const aggregatedData = await dataAggregationService.aggregatePatientData(patientId, {
      includeHistorical: true,
      hoursLookback: 720 // 30 days for doctors
    });

    // Get prediction history
    const predictions = await Report.find({ patient: patientId })
      .select('analysis uploadedAt')
      .sort({ uploadedAt: -1 })
      .limit(20)
      .lean();

    // Generate comprehensive visualization
    const reportVis = visualizationService.generateReportVisualization(aggregatedData);

    // Generate risk assessment
    const riskFactors = aggregatedData.vitals && (
      (aggregatedData.vitals.heartRate > 100) ||
      (aggregatedData.vitals.systolic > 140) ||
      (aggregatedData.vitals.oxygenSaturation < 95)
    );

    res.status(200).json({
      success: true,
      data: {
        patient,
        currentAssessment: {
          timestamp: new Date(),
          vitals: aggregatedData.vitals,
          clinical: aggregatedData.clinical,
          environmental: aggregatedData.environmental,
          riskFactorsPresent: riskFactors
        },
        predictions: predictions.map(p => ({
          timestamp: p.uploadedAt,
          riskLevel: p.analysis?.riskLevel,
          riskScore: p.analysis?.riskScore,
          prediction: p.analysis?.hybridPrediction?.prediction,
          diseaseName: p.analysis?.hybridPrediction?.diseaseName
            || (String(p.analysis?.hybridPrediction?.prediction) === '1'
              ? 'Heart Disease Detected'
              : String(p.analysis?.hybridPrediction?.prediction) === '0'
                ? 'No Heart Disease Detected'
                : 'Prediction Unavailable')
        })),
        trends: visualizationService.generateTrendCharts(aggregatedData),
        visualization: reportVis,
        recommendations: visualizationService.generateRecommendationsList(
          predictions[0]?.analysis || {}
        ),
        dataQuality: aggregatedData.dataQuality
      }
    });

  } catch (error) {
    console.error('Doctor view error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to load doctor view'
    });
  }
};

/**
 * POST /api/disease-prediction/batch-predict
 * Predict for multiple patients (for hospital/clinic)
 */
exports.batchPredict = async (req, res) => {
  try {
    const { patientIds } = req.body;

    if (!Array.isArray(patientIds) || patientIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Patient IDs array required'
      });
    }

    const dataAggregationService = require('../services/dataAggregationService');

    // Process all predictions in parallel
    const predictions = await Promise.all(
      patientIds.map(async (pId) => {
        try {
          const data = await dataAggregationService.aggregatePatientData(pId);
          const prediction = await callPythonPredictionService(data);
          return {
            patientId: pId,
            success: true,
            prediction
          };
        } catch (error) {
          return {
            patientId: pId,
            success: false,
            error: error.message
          };
        }
      })
    );

    // Sort by risk level for priority view
    const sorted = predictions
      .filter(p => p.success)
      .sort((a, b) => {
        const riskOrder = { 'CRITICAL': 0, 'HIGH': 1, 'MODERATE': 2, 'LOW': 3 };
        return (riskOrder[a.prediction?.riskLevel] || 4) - (riskOrder[b.prediction?.riskLevel] || 4);
      });

    res.status(200).json({
      success: true,
      data: {
        totalRequested: patientIds.length,
        successful: predictions.filter(p => p.success).length,
        failed: predictions.filter(p => !p.success).length,
        predictions: sorted,
        criticalCases: sorted.filter(p => p.prediction?.riskLevel === 'CRITICAL'),
        highRiskCases: sorted.filter(p => p.prediction?.riskLevel === 'HIGH')
      }
    });

  } catch (error) {
    console.error('Batch prediction error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Batch prediction failed'
    });
  }
};

/**
 * Helper: Call Python prediction service
 */
async function callPythonPredictionService(aggregatedData) {
  const { spawn } = require('child_process');
  const path = require('path');

  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, '..', 'services', 'advancedPredictionService.py');
    const clinical = aggregatedData.clinical || {};
    const vitals = aggregatedData.vitals || {};
    const uci = clinical.uciHeartFeatures || {};
    const survey = clinical.heartDiseaseSurvey || {};
    const input = Object.keys(survey).length > 0 ? survey : {
      age: uci.age ?? clinical.age ?? vitals.age,
      sex: uci.sex ?? clinical.sex,
      cp: uci.cp ?? clinical.chestPainType,
      trestbps: uci.trestbps ?? clinical.restingBloodPressure,
      chol: uci.chol ?? clinical.cholesterol,
      fbs: uci.fbs ?? clinical.fastingBloodSugarOver120,
      restecg: uci.restecg ?? clinical.restingEcg,
      thalach: uci.thalach ?? clinical.maxHeartRate,
      exang: uci.exang ?? clinical.exerciseAngina,
      oldpeak: uci.oldpeak ?? clinical.oldpeak,
      slope: uci.slope ?? clinical.stSlope,
      ca: uci.ca ?? clinical.majorVessels,
      thal: uci.thal ?? clinical.thalassemia
    };

    const python = spawn('python', [pythonScript]);
    let output = '';
    let errorOutput = '';

    python.stdin.write(JSON.stringify(input));
    python.stdin.end();

    python.stdout.on('data', (data) => {
      output += data.toString();
    });

    python.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    python.on('close', (code) => {
      if (code !== 0) {
        return reject(new Error(errorOutput || 'Clinical model service failed'));
      }

      try {
        // Extract JSON from output
        const jsonMatch = output.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const prediction = JSON.parse(jsonMatch[0]);
          resolve(prediction);
        } else {
          reject(new Error('Clinical model returned no JSON prediction'));
        }
      } catch (parseError) {
        reject(parseError);
      }
    });
  });
}

/**
 * POST /api/disease-prediction/future-predict
 * Comprehensive future disease prediction based on ALL data sources
 * - Real-time wearable data
 * - Clinical records (BP, BMI, cholesterol, blood sugar)
 * - Doctor prescriptions & medical history
 * - Lifestyle factors
 * - Environmental data (AQI, temperature, humidity)
 * 
 * Returns accurate risk predictions with confidence metrics
 */
exports.futureDiseasePrediction = async (req, res) => {
  try {
    const patientId = req.user.id;
    const futureDiseasePredictionService = require('../services/futureDiseasePredictionService');

    // Run comprehensive prediction with all data sources
    const prediction = await futureDiseasePredictionService.predictFutureDisease(patientId, {
      environmentalData: req.body?.environmentalData || null
    });

    if (!prediction?.success) {
      return res.status(422).json({
        success: false,
        message: prediction?.message || 'Fresh live watch data and extracted report data are required before prediction.',
        data: prediction
      });
    }

    // Save analysis to health record for audit trail
    const analysisRecord = new HealthRecord({
      patient: patientId,
      recordDate: new Date(),
      aiAnalysis: {
        riskLevel: prediction.analysis.overallRiskLevel,
        riskScore: Math.round(prediction.analysis.overallProbability),
        clinicalSummary: `Comprehensive analysis of ${prediction.dataSources ? Object.values(prediction.dataSources).filter(v => v).length : 0} data sources`,
        hybridPrediction: {
          probability: prediction.analysis.overallProbability / 100,
          prediction: 'multi_source_ensemble',
          diseaseName: prediction.analysis.diseaseName,
          riskLevel: prediction.analysis.overallRiskLevel,
          confidence: prediction.accuracyMetrics.confidenceScore,
          source: 'futureDiseasePredictionService',
          modelAccuracy: prediction.accuracyMetrics.confidenceScore
        }
      }
    });

    await analysisRecord.save();

    // Update user profile with latest analysis
    await User.findByIdAndUpdate(
      patientId,
      {
        $set: {
          'healthProfile.latestPrediction': {
            overallRiskLevel: prediction.analysis.overallRiskLevel,
            timestamp: new Date(),
            recordId: analysisRecord._id,
            confidenceScore: prediction.accuracyMetrics.confidenceScore,
            dataSourcesUsed: prediction.accuracyMetrics.dataSourcesUsed
          },
          'healthProfile.lastUpdated': new Date()
        }
      },
      { new: true }
    );

    if (req.app.io) {
      const updatePayload = {
        patientId: String(patientId),
        timestamp: prediction.timestamp || new Date().toISOString(),
        analysis: prediction.analysis,
        accuracyMetrics: prediction.accuracyMetrics
      };
      const linkedDoctors = await DoctorPatient.find({ patient: patientId }).select('doctor').lean();
      linkedDoctors.forEach((link) => {
        req.app.io.to(`doctor-${String(link.doctor)}`).emit('patient_prediction_update', updatePayload);
      });
    }

    res.status(200).json({
      success: true,
      message: 'Comprehensive future disease prediction completed',
      data: {
        analysisId: analysisRecord._id,
        timestamp: prediction.timestamp,
        ...prediction
      }
    });

  } catch (error) {
    console.error('Future disease prediction error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Future disease prediction failed',
      error: error.message
    });
  }
};

/**
 * GET /api/disease-prediction/live-model-status
 * Get status of live ML future disease model
 * Reports whether the trained model is present and loaded
 */
exports.getLiveModelStatus = async (req, res) => {
  try {
    const modelStatusService = require('../services/modelStatusService');
    
    // Get full model status
    const status = modelStatusService.getFullModelStatus();
    
    // Get optional normalized model metrics if available
    const liveMetrics = status.liveModel.metrics || modelStatusService.getLiveModelMetrics();
    
    res.status(200).json({
      success: true,
      data: {
        timestamp: status.timestamp,
        liveModel: {
          present: status.liveModel.present,
          loaded: status.liveModel.loaded,
          status: status.liveModel.present ? 'READY' : 'NOT_FOUND',
          metadata: status.liveModel.metadata,
          metrics: liveMetrics ? {
            modelType: liveMetrics.modelType,
            threshold: liveMetrics.threshold,
            trainingRows: liveMetrics.trainingRows,
            trainingAccuracy: liveMetrics.crossValidation?.accuracy,
            testingAccuracy: liveMetrics.test?.accuracy,
            precision: liveMetrics.test?.precision,
            recall: liveMetrics.test?.recall,
            f1Score: liveMetrics.test?.f1Score,
            rocAuc: liveMetrics.test?.rocAuc,
            averagePrecision: liveMetrics.test?.averagePrecision,
            validationRocAuc: liveMetrics.validation?.rocAuc,
            validationAveragePrecision: liveMetrics.validation?.averagePrecision,
            validationThresholdF1: liveMetrics.validation?.thresholdF1,
            positiveClassRatio: liveMetrics.positiveClassRatio,
            featureCount: liveMetrics.featureCount,
            featureColumns: liveMetrics.features,
            strategy: liveMetrics.strategy,
            sourceBreakdown: liveMetrics.sourceBreakdown,
            syntheticDataUsed: liveMetrics.syntheticDataUsed,
            longitudinalData: typeof liveMetrics.strategy === 'string'
              ? liveMetrics.strategy.toLowerCase().includes('longitudinal')
              : false,
            lastTrainedAt: liveMetrics.lastTrainedAt
          } : null,
          lastCheckTime: status.liveModel.lastCheckTime,
          loadAttempts: status.liveModel.loadAttempts,
          errorMessage: status.liveModel.lastError
        },
        legacyModel: status.legacyModel,
        readiness: status.readiness,
        apiCapabilities: {
          mlEnhancedPredictions: status.liveModel.present,
          probabilityBlending: status.liveModel.present ? '60% rule-based + 40% ML' : '100% rule-based',
          fallbackEnabled: true
        }
      }
    });

  } catch (error) {
    console.error('Error fetching live model status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch live model status',
      error: error.message
    });
  }
};

/**
 * GET /api/disease-prediction/analysis-history
 * Get patient's prediction analysis history
 */
exports.getPredictionAnalysisHistory = async (req, res) => {
  try {
    const patientId = req.user.id;
    const limit = parseInt(req.query.limit) || 10;

    const history = await HealthRecord.find({
      patient: patientId,
      'aiAnalysis.riskLevel': { $exists: true }
    })
      .select('recordDate aiAnalysis')
      .sort({ recordDate: -1 })
      .limit(limit);

    res.status(200).json({
      success: true,
      count: history.length,
      data: history.map(record => ({
        analysisDate: record.recordDate,
        riskLevel: record.aiAnalysis?.riskLevel,
        riskScore: record.aiAnalysis?.riskScore,
        modelAccuracy: record.aiAnalysis?.hybridPrediction?.modelAccuracy,
        summary: record.aiAnalysis?.clinicalSummary
      }))
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch analysis history',
      error: error.message
    });
  }
};

/**
 * POST /api/disease-prediction/generate-report
 * Generate comprehensive prediction report for patient
 * Includes PDF export, risk scores, recommendations
 */
exports.generatePredictionReport = async (req, res) => {
  try {
    const patientId = req.user.id;
    const { analysisId } = req.body;
    const futureDiseasePredictionService = require('../services/futureDiseasePredictionService');

    // Get the analysis
    let analysis;
    if (analysisId) {
      analysis = await HealthRecord.findById(analysisId);
      if (!analysis) {
        return res.status(404).json({ success: false, message: 'Analysis not found' });
      }
    } else {
      // Generate fresh analysis
      analysis = await futureDiseasePredictionService.predictFutureDisease(patientId);
    }

    const user = await User.findById(patientId);

    // Generate report summary
    const reportSummary = {
      patientName: user?.name,
      patientEmail: user?.email,
      reportDate: new Date(),
      analysisType: 'Comprehensive Future Disease Prediction',
      dataSources: analysis.dataSources || {},
      
      // Risk Assessment Summary
      overallRiskLevel: analysis.analysis?.overallRiskLevel,
      overallProbability: analysis.analysis?.overallProbability,
      
      // Top Conditions at Risk
      topConditions: analysis.analysis?.criticalConditions || [],
      
      // All Disease Risks
      allRiskMetrics: analysis.analysis?.allRiskMetrics || {},
      
      // Recommendations
      recommendations: analysis.analysis?.recommendations || [],
      
      // Accuracy Metrics
      accuracyMetrics: analysis.accuracyMetrics || {},
      
      // Next Steps
      nextSteps: analysis.summary?.nextSteps || [],
      
      // Data Quality
      dataCompletenessPercentage: analysis.accuracyMetrics?.dataCompletenessPercentage,
      confidenceScore: analysis.accuracyMetrics?.confidenceScore
    };

    // Build report content
    const reportContent = buildReportContent(reportSummary);

    res.status(200).json({
      success: true,
      message: 'Prediction report generated',
      data: {
        summary: reportSummary,
        reportContent,
        exportFormats: ['pdf', 'json', 'html']
      }
    });

  } catch (error) {
    console.error('Report generation error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate report',
      error: error.message
    });
  }
};

function buildReportContent(summary) {
  return `
FUTURE DISEASE PREDICTION ANALYSIS REPORT
==========================================

Patient Name: ${summary.patientName}
Patient Email: ${summary.patientEmail}
Report Date: ${new Date(summary.reportDate).toLocaleString()}

---EXECUTIVE SUMMARY---

Overall Risk Level: ${summary.overallRiskLevel}
Overall Risk Probability: ${summary.overallProbability}%

Data Quality Metrics:
- Completeness: ${summary.dataCompletenessPercentage}%
- Confidence Score: ${summary.confidenceScore}%
- Data Sources Used: ${summary.dataSources ? Object.values(summary.dataSources).filter(v => v).length : 0}/4

---CRITICAL CONDITIONS---

${summary.topConditions.map(c => `• ${c.disease}: ${c.probability}% probability`).join('\n')}

---DISEASE RISK ASSESSMENT---

${Object.entries(summary.allRiskMetrics).filter(([_, m]) => m.riskLevel !== 'LOW').map(([disease, metrics]) => `
${disease.toUpperCase()}:
  - Risk Level: ${metrics.riskLevel}
  - Probability: ${Math.round(metrics.probability * 100)}%
  - Key Risk Factors:
${metrics.keyFactors.slice(0, 3).map(f => `    * ${f.factor} (Weight: ${f.weight * 100}%)`).join('\n')}
`).join('\n')}

---CLINICAL RECOMMENDATIONS---

${summary.recommendations.map(rec => `
${rec.disease.toUpperCase()} (Priority: ${rec.priority}):
- Risk Probability: ${rec.riskProbability}%
- Clinical Actions:
${rec.clinicalActions?.map(a => `  * ${a}`).join('\n') || '  * None'}
- Lifestyle Modifications:
${rec.lifestyle_modifications?.map(m => `  * ${m}`).join('\n') || '  * None'}
- Monitoring Frequency: ${rec.monitoring_frequency}
`).join('\n')}

---NEXT STEPS---

${summary.nextSteps.map((step, i) => `${i + 1}. ${step}`).join('\n')}

---IMPORTANT NOTES---

This analysis is based on available patient data including:
${Object.entries(summary.dataSources).filter(([_, v]) => v).map(([k, v]) => `• ${k}`).join('\n')}

For critical conditions, immediate medical consultation is recommended.
Regular monitoring and follow-up appointments are essential for optimal health management.

Generated by Cardio Sentinel AI System
  `;
}
