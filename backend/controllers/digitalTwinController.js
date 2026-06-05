/**
 * Digital Twin Cardiac Simulation Controller
 * Handles API endpoints for digital twin operations
 */

const CardiacDigitalTwin = require('../services/digitalTwinService');
const asyncHandler = require('express-async-handler');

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
    const medicationData = req.body;

    // Validate input
    if (!medicationData.drugType || !medicationData.dosage || !medicationData.duration) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: drugType, dosage, duration',
      });
    }

    const digitalTwin = new CardiacDigitalTwin(patientId);
    await digitalTwin.initialize();

    // Run medication simulation
    const simulationResults = await digitalTwin.simulateMedicationEffect(medicationData);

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
        timestamp: new Date(),
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: `Simulation failed: ${error.message}`,
    });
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
        recommendations: predictions.recommendations,
        timestamp: new Date(),
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: `Prediction failed: ${error.message}`,
    });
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

      for (const medication of scenario.medications || []) {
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

      scenarioResults.push({
        scenarioName: scenario.name,
        expectedAdherence: scenario.expectedAdherence || 1.0,
        medicationEffect: bestOutcome,
        riskReduction: calculateRiskReduction(predictions),
        hospitalizedRiskReduction: calculateHospitalizationRisk(predictions),
        mortortalityReduction: calculateMortalityReduction(predictions),
        qualityOfLifeScore: calculateQOLScore(predictions),
      });
    }

    // Rank scenarios
    const rankedScenarios = scenarioResults.sort((a, b) => 
      b.qualityOfLifeScore - a.qualityOfLifeScore
    );

    res.status(200).json({
      success: true,
      message: 'Scenario comparison complete',
      data: {
        patientId,
        scenarios: rankedScenarios,
        recommendation: rankedScenarios[0].scenarioName,
        timestamp: new Date(),
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: `Scenario comparison failed: ${error.message}`,
    });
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
        lastUpdated: digitalTwin.lastUpdateTime,
        nextPredictionDue: new Date(digitalTwin.lastUpdateTime.getTime() + 24 * 60 * 60 * 1000),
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

    const report = {
      title: 'Cardiac Digital Twin Analysis Report',
      patientId,
      generatedAt: new Date(),
      metrics,
      predictions,
      recommendations: predictions.recommendations,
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
    res.status(400).json({
      success: false,
      message: `Report generation failed: ${error.message}`,
    });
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

module.exports = {
  initializeDigitalTwin: exports.initializeDigitalTwin,
  simulateMedicationEffect: exports.simulateMedicationEffect,
  predictDecompensation: exports.predictDecompensation,
  compareScenarios: exports.compareScenarios,
  getDigitalTwinStatus: exports.getDigitalTwinStatus,
  generateReport: exports.generateReport,
};
