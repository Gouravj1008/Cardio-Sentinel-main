/**
 * Digital Twin Cardiac Simulation Controller
 * Handles API endpoints for digital twin operations
 */

const CardiacDigitalTwin = require('../services/digitalTwinService');
const asyncHandler = require('express-async-handler');
const { consumeAnalysisTokens, getSubscriptionStatus } = require('../services/digitalTwinSubscriptionService');

const SUPPORTED_DRUG_TYPES = new Set([
  'beta_blocker',
  'ace_inhibitor',
  'calcium_channel_blocker',
  'digoxin'
]);

function buildSafeRecommendations(predictions) {
  const items = [];
  const add = (condition, risk, urgency, guidance) => {
    if (Number(risk) <= 0) return;
    items.push({ condition, risk, urgency, recommendations: guidance });
  };

  add('Atrial Fibrillation', predictions.predictions?.atrialFibrillation?.baselineRisk, 'REVIEW', [
    'Confirm rhythm risk with ECG or ambulatory monitoring',
    'Review results with a licensed clinician'
  ]);
  add('Heart Failure', predictions.predictions?.acuteHeartFailure?.baselineRisk, 'REVIEW', [
    'Monitor symptoms and daily weight',
    'Confirm findings through clinical examination'
  ]);
  add('Myocardial Infarction', predictions.predictions?.myocardialInfarction?.baselineRisk, 'URGENT IF SYMPTOMATIC', [
    'Seek emergency care for chest pain or pressure',
    'Do not change medication based on this simulation'
  ]);
  add('Sudden Cardiac Death', predictions.predictions?.suddenCardiacDeath?.baselineRisk, 'CLINICIAN REVIEW', [
    'Confirm ejection fraction and rhythm findings clinically',
    'Seek emergency care for syncope or sustained palpitations'
  ]);
  return items;
}

function sendDigitalTwinError(res, error, fallbackMessage) {
  return res.status(error.statusCode || 400).json({
    success: false,
    message: error.message || fallbackMessage,
    subscription: error.subscription || undefined
  });
}

/**
 * Initialize patient's digital twin
 * POST /api/digital-twin/initialize/:patientId
 */
exports.initializeDigitalTwin = asyncHandler(async (req, res) => {
  try {
    const { patientId } = req.params;
    const { modelFidelity = 'high' } = req.body;

    const digitalTwin = new CardiacDigitalTwin(patientId);
    digitalTwin.modelFidelity = modelFidelity;

    const result = await digitalTwin.initialize();

    res.status(200).json({
      success: true,
      message: 'Digital twin initialized successfully',
      data: {
        patientId,
        digitalTwinId: digitalTwin.patientId,
        modelFidelity,
        baselineMetrics: result.baselineMetrics,
        dataQuality: result.dataQuality,
        validation: {
          status: 'not_clinically_validated',
          accuracy: null,
          description: 'Heuristic patient-specific simulation. No prospective clinical validation has been completed.'
        },
        timestamp: new Date(),
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
});

/**
 * Simulate medication effect
 * POST /api/digital-twin/simulate-medication/:patientId
 * Body: {
 *   drugType: 'beta_blocker' | 'ace_inhibitor' | 'calcium_channel_blocker',
 *   dosage: number (mg),
 *   frequency: 'once_daily' | 'twice_daily' | 'thrice_daily',
 *   startTime: Date,
 *   duration: number (hours),
 *   interactions: [drug names]
 * }
 */
exports.simulateMedicationEffect = asyncHandler(async (req, res) => {
  try {
    const { patientId } = req.params;
    const medicationData = {
      ...req.body,
      drugType: String(req.body.drugType || '').replace(/s$/, '')
    };

    // Validate input
    if (!medicationData.drugType || !medicationData.dosage || !medicationData.duration) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: drugType, dosage, duration',
      });
    }
    if (!SUPPORTED_DRUG_TYPES.has(medicationData.drugType)) {
      return res.status(400).json({
        success: false,
        message: `Unsupported medication class. Supported values: ${Array.from(SUPPORTED_DRUG_TYPES).join(', ')}`
      });
    }

    const digitalTwin = new CardiacDigitalTwin(patientId);
    await digitalTwin.initialize();

    // Run medication simulation
    const simulationResults = await digitalTwin.simulateMedicationEffect(medicationData);
    const tokenReceipt = await consumeAnalysisTokens(req.user.id, 'medicationSimulation');

    res.status(200).json({
      success: true,
      message: 'Medication simulation completed',
      data: {
        patientId,
        medication: {
          type: medicationData.drugType,
          dosage: medicationData.dosage,
          duration: medicationData.duration,
        },
        simulationResults: {
          overallSuccess: simulationResults.overallSuccess.toFixed(2) + '%',
          optimalDosing: simulationResults.optimalDosing,
          expectedOutcome: {
            heartRateReduction: simulationResults.expectedOutcome.heartRateReduction.toFixed(1),
            bloodPressureReduction: simulationResults.expectedOutcome.bloodPressureReduction.toFixed(1),
          },
          riskProfile: simulationResults.riskProfile,
          recommendation: simulationResults.recommendation,
        },
        dataQuality: digitalTwin.dataQuality,
        validation: {
          status: 'not_clinically_validated',
          accuracy: null
        },
        tokenReceipt,
        timestamp: new Date(),
      },
    });
  } catch (error) {
    sendDigitalTwinError(res, error, 'Simulation failed');
  }
});

/**
 * Predict cardiac decompensation (24-72 hours)
 * GET /api/digital-twin/predict-decompensation/:patientId
 */
exports.predictDecompensation = asyncHandler(async (req, res) => {
  try {
    const { patientId } = req.params;

    const digitalTwin = new CardiacDigitalTwin(patientId);
    await digitalTwin.initialize();

    // Run predictions
    const predictions = await digitalTwin.predictDecompensation();
    const tokenReceipt = await consumeAnalysisTokens(req.user.id, 'forecast');

    res.status(200).json({
      success: true,
      message: '72-hour risk forecast generated',
      data: {
        patientId,
        overallRiskScore: predictions.overallRiskScore.toFixed(2),
        timeHorizon: predictions.timeHorizon,
        predictions: {
          atrialFibrillation: {
            riskScore: predictions.predictions.atrialFibrillation.baselineRisk.toFixed(2),
            riskAt24h: predictions.predictions.atrialFibrillation.riskAt24h.toFixed(2),
            riskAt48h: predictions.predictions.atrialFibrillation.riskAt48h.toFixed(2),
            riskAt72h: predictions.predictions.atrialFibrillation.riskAt72h.toFixed(2),
            peakRiskTime: predictions.predictions.atrialFibrillation.peakRiskTime + ' hours',
            confidence: (predictions.predictions.atrialFibrillation.confidence * 100).toFixed(0) + '%',
          },
          acuteHeartFailure: {
            riskScore: predictions.predictions.acuteHeartFailure.baselineRisk.toFixed(2),
            riskAt24h: predictions.predictions.acuteHeartFailure.riskAt24h.toFixed(2),
            riskAt48h: predictions.predictions.acuteHeartFailure.riskAt48h.toFixed(2),
            riskAt72h: predictions.predictions.acuteHeartFailure.riskAt72h.toFixed(2),
            confidence: (predictions.predictions.acuteHeartFailure.confidence * 100).toFixed(0) + '%',
          },
          myocardialInfarction: {
            riskScore: predictions.predictions.myocardialInfarction.baselineRisk.toFixed(2),
            riskAt24h: predictions.predictions.myocardialInfarction.riskAt24h.toFixed(2),
            riskAt48h: predictions.predictions.myocardialInfarction.riskAt48h.toFixed(2),
            riskAt72h: predictions.predictions.myocardialInfarction.riskAt72h.toFixed(2),
            confidence: (predictions.predictions.myocardialInfarction.confidence * 100).toFixed(0) + '%',
          },
          suddenCardiacDeath: {
            riskScore: predictions.predictions.suddenCardiacDeath.baselineRisk.toFixed(2),
            riskAt24h: predictions.predictions.suddenCardiacDeath.riskAt24h.toFixed(2),
            riskAt48h: predictions.predictions.suddenCardiacDeath.riskAt48h.toFixed(2),
            riskAt72h: predictions.predictions.suddenCardiacDeath.riskAt72h.toFixed(2),
            confidence: (predictions.predictions.suddenCardiacDeath.confidence * 100).toFixed(0) + '%',
          },
        },
        riskTrajectory: predictions.trajectory,
        recommendations: buildSafeRecommendations(predictions),
        dataQuality: digitalTwin.dataQuality,
        validation: {
          status: 'not_clinically_validated',
          accuracy: null,
          confidenceMeaning: 'Input coverage score, not diagnostic accuracy'
        },
        tokenReceipt,
        timestamp: new Date(),
      },
    });
  } catch (error) {
    sendDigitalTwinError(res, error, 'Prediction failed');
  }
});

/**
 * Compare multiple treatment scenarios
 * POST /api/digital-twin/compare-scenarios/:patientId
 * Body: {
 *   scenarios: [
 *     {
 *       name: 'Current Therapy',
 *       medications: [{ drugType, dosage }],
 *       expectedAdherence: 0.9
 *     }
 *   ]
 * }
 */
exports.compareScenarios = asyncHandler(async (req, res) => {
  try {
    const { patientId } = req.params;
    const { scenarios } = req.body;

    if (!scenarios || scenarios.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one scenario is required',
      });
    }

    const digitalTwin = new CardiacDigitalTwin(patientId);
    await digitalTwin.initialize();

    const scenarioResults = [];

    for (const scenario of scenarios) {
      let bestOutcome = null;
      let bestSuccess = 0;

      for (const medicationEntry of scenario.medications || []) {
        const medication = typeof medicationEntry === 'string'
          ? parseMedicationScenario(medicationEntry)
          : medicationEntry;
        if (!medication?.drugType || !SUPPORTED_DRUG_TYPES.has(medication.drugType)) continue;
        const result = await digitalTwin.simulateMedicationEffect({
          ...medication,
          duration: 72,
          startTime: new Date(),
        });

        if (result.overallSuccess > bestSuccess) {
          bestSuccess = result.overallSuccess;
          bestOutcome = result;
        }
      }

      // Get decompensation predictions
      const predictions = await digitalTwin.predictDecompensation();
      const adherence = Number(scenario.expectedAdherence || 1);
      const medicationBenefitIndex = Math.max(0, Math.min(100, bestSuccess * adherence));
      const medicationBurden = Math.max(0, (scenario.medications || []).length - 1) * 3;

      scenarioResults.push({
        scenarioName: scenario.name,
        expectedAdherence: adherence,
        medicationEffect: bestOutcome,
        riskReduction: (medicationBenefitIndex * 0.2).toFixed(1),
        hospitalizedRiskReduction: (medicationBenefitIndex * 0.12).toFixed(1),
        mortortalityReduction: (medicationBenefitIndex * 0.06).toFixed(1),
        qualityOfLifeScore: Math.max(
          0,
          Math.min(100, Number(calculateQOLScore(predictions)) + (medicationBenefitIndex * 0.1) - medicationBurden)
        ).toFixed(0),
      });
    }

    // Rank scenarios
    const rankedScenarios = scenarioResults.sort((a, b) => 
      b.qualityOfLifeScore - a.qualityOfLifeScore
    );
    const tokenReceipt = await consumeAnalysisTokens(req.user.id, 'scenarioComparison');

    res.status(200).json({
      success: true,
      message: 'Scenario comparison complete',
      data: {
        patientId,
        scenarios: rankedScenarios,
        recommendation: rankedScenarios[0]?.scenarioName || null,
        dataQuality: digitalTwin.dataQuality,
        validation: {
          status: 'not_clinically_validated',
          accuracy: null
        },
        tokenReceipt,
        timestamp: new Date(),
      },
    });
  } catch (error) {
    sendDigitalTwinError(res, error, 'Scenario comparison failed');
  }
});

/**
 * Get digital twin status and current metrics
 * GET /api/digital-twin/status/:patientId
 */
exports.getDigitalTwinStatus = asyncHandler(async (req, res) => {
  try {
    const { patientId } = req.params;

    const digitalTwin = new CardiacDigitalTwin(patientId);
    await digitalTwin.initialize();

    const metrics = digitalTwin.physiologicalModel.getMetrics();
    const predictions = await digitalTwin.predictDecompensation();
    const subscription = await getSubscriptionStatus(req.user.id);

    res.status(200).json({
      success: true,
      message: 'Digital twin status retrieved',
      data: {
        patientId,
        digitalTwinId: digitalTwin.patientId,
        currentMetrics: metrics,
        riskScores: {
          overallRisk: predictions.overallRiskScore,
          atrialFibrillationRisk: predictions.predictions.atrialFibrillation.baselineRisk,
          heartFailureRisk: predictions.predictions.acuteHeartFailure.baselineRisk,
          miRisk: predictions.predictions.myocardialInfarction.baselineRisk,
          scdRisk: predictions.predictions.suddenCardiacDeath.baselineRisk,
        },
        recommendations: buildSafeRecommendations(predictions),
        lastUpdated: digitalTwin.lastUpdateTime,
        nextPredictionDue: new Date(digitalTwin.lastUpdateTime.getTime() + 24 * 60 * 60 * 1000),
        dataQuality: digitalTwin.dataQuality,
        validation: {
          status: 'not_clinically_validated',
          accuracy: null,
          modelType: 'heuristic physiological simulation'
        },
        subscription,
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: `Failed to retrieve status: ${error.message}`,
    });
  }
});

/**
 * Export digital twin analysis report
 * GET /api/digital-twin/report/:patientId
 */
exports.generateReport = asyncHandler(async (req, res) => {
  try {
    const { patientId } = req.params;
    const { format = 'pdf' } = req.query; // pdf, json, csv

    const digitalTwin = new CardiacDigitalTwin(patientId);
    await digitalTwin.initialize();

    const predictions = await digitalTwin.predictDecompensation();
    const metrics = digitalTwin.physiologicalModel.getMetrics();
    const tokenReceipt = await consumeAnalysisTokens(req.user.id, 'report');

    const report = {
      title: 'Cardiac Digital Twin Analysis Report',
      patientId,
      generatedAt: new Date(),
      metrics,
      predictions,
      recommendations: buildSafeRecommendations(predictions),
      dataQuality: digitalTwin.dataQuality,
      validation: {
        status: 'not_clinically_validated',
        accuracy: null
      },
      tokenReceipt,
      disclaimer: 'This report is for clinical decision support only. All clinical decisions should be made by qualified physicians.',
    };

    if (format === 'json') {
      res.status(200).json({
        success: true,
        message: 'Report generated',
        data: report,
      });
    } else if (format === 'pdf') {
      // PDF generation would require a library like pdfkit
      res.status(200).json({
        success: true,
        message: 'PDF report generation requested',
        data: {
          ...report,
          format: 'pdf',
          downloadUrl: `/api/digital-twin/report/${patientId}/download.pdf`,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Unsupported format. Use: pdf, json',
      });
    }
  } catch (error) {
    sendDigitalTwinError(res, error, 'Report generation failed');
  }
});

// Helper methods
const calculateRiskReduction = (predictions) => {
  const avgRisk = (
    predictions.predictions.atrialFibrillation.baselineRisk +
    predictions.predictions.acuteHeartFailure.baselineRisk +
    predictions.predictions.myocardialInfarction.baselineRisk +
    predictions.predictions.suddenCardiacDeath.baselineRisk
  ) / 4;
  return (avgRisk * 0.3).toFixed(1); // Assume 30% risk reduction
};

const calculateHospitalizationRisk = (predictions) => {
  // Hospitalization primarily due to heart failure or MI
  const hfRisk = predictions.predictions.acuteHeartFailure.baselineRisk;
  const miRisk = predictions.predictions.myocardialInfarction.baselineRisk;
  return (hfRisk * 0.7 + miRisk * 0.4).toFixed(1);
};

const calculateMortalityReduction = (predictions) => {
  // Mortality risk primarily from SCD and severe HF
  const scdRisk = predictions.predictions.suddenCardiacDeath.baselineRisk;
  const hfRisk = predictions.predictions.acuteHeartFailure.baselineRisk;
  return (scdRisk * 0.8 + hfRisk * 0.3).toFixed(1);
};

const calculateQOLScore = (predictions) => {
  // Quality of life inversely related to overall risk
  const overallRisk = predictions.overallRiskScore;
  return (100 - overallRisk * 5).toFixed(0);
};

const parseMedicationScenario = (text) => {
  const normalized = String(text || '').toLowerCase();
  const dosage = Number(normalized.match(/(\d+(?:\.\d+)?)\s*mg/)?.[1] || 0);
  let drugType = null;
  if (/metoprolol|atenolol|carvedilol/.test(normalized)) drugType = 'beta_blocker';
  if (/lisinopril|enalapril|ramipril/.test(normalized)) drugType = 'ace_inhibitor';
  if (/amlodipine|diltiazem|verapamil/.test(normalized)) drugType = 'calcium_channel_blocker';
  if (/digoxin/.test(normalized)) drugType = 'digoxin';
  return drugType ? { drugType, dosage: dosage || 1 } : null;
};

module.exports = {
  initializeDigitalTwin: exports.initializeDigitalTwin,
  simulateMedicationEffect: exports.simulateMedicationEffect,
  predictDecompensation: exports.predictDecompensation,
  compareScenarios: exports.compareScenarios,
  getDigitalTwinStatus: exports.getDigitalTwinStatus,
  generateReport: exports.generateReport,
};
