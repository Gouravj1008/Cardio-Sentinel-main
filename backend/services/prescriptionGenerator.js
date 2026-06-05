/**
 * Prescription Generator Engine
 * Generates medical recommendations based on real cardiovascular data
 * Medical Grade - For Doctor Review and Approval
 */

const Prescription = require('../models/Prescription');
const generateDoctorAlert = require('./alertService').generateDoctorAlert;

class PrescriptionGenerator {
  constructor() {
    this.riskLevels = {
      critical: { score: 80, emoji: '🔴', actions: 'IMMEDIATE' },
      high: { score: 60, emoji: '🟠', actions: 'URGENT' },
      moderate: { score: 40, emoji: '🟡', actions: 'IMPORTANT' },
      mild: { score: 20, emoji: '🟢', actions: 'ROUTINE' },
      healthy: { score: 0, emoji: '✅', actions: 'MAINTAIN' }
    };
  }

  /**
   * Generate prescription based on real-time data and ML prediction
   */
  async generatePrescription(patientId, deviceId, realTimeData, mlPrediction) {
    try {
      const riskLevel = this.assessRiskLevel(mlPrediction.riskScore);
      const recommendations = this.buildRecommendations(realTimeData, mlPrediction);

      const prescription = new Prescription({
        patientId,
        deviceId,
        riskLevel: riskLevel.level,
        riskScore: mlPrediction.riskScore,
        vitals: {
          heartRate: realTimeData.heart_rate,
          bloodPressure: realTimeData.blood_pressure,
          spo2: realTimeData.spo2,
          stress: realTimeData.stress,
          temperature: realTimeData.temperature
        },
        recommendations,
        diagnosticFactors: mlPrediction.dominantFactors,
        generatedAt: new Date(),
        status: 'pending_review',
        doctorNotes: '',
        approvedAt: null,
        priority: riskLevel.actions
      });

      await prescription.save();

      // Alert doctor if critical
      if (riskLevel.level === 'critical' || riskLevel.level === 'high') {
        await generateDoctorAlert(patientId, {
          type: 'HIGH_RISK_PRESCRIPTION',
          title: `High Risk Detected - Patient ${patientId}`,
          message: `Risk Score: ${mlPrediction.riskScore}/100 (${riskLevel.level})`,
          prescriptionId: prescription._id,
          requiresImmediateAction: riskLevel.level === 'critical'
        });
      }

      return {
        success: true,
        prescription: prescription._id,
        riskLevel: riskLevel.level,
        riskScore: mlPrediction.riskScore,
        recommendations,
        requiresImmediateAction: riskLevel.level === 'critical'
      };
    } catch (error) {
      console.error('Prescription generation error:', error);
      throw error;
    }
  }

  /**
   * Assess risk level from ML prediction score
   */
  assessRiskLevel(riskScore) {
    if (riskScore >= 80) {
      return {
        level: 'critical',
        ...this.riskLevels.critical,
        expectedAction: 'Immediate hospitalization or emergency intervention'
      };
    } else if (riskScore >= 60) {
      return {
        level: 'high',
        ...this.riskLevels.high,
        expectedAction: 'Urgent same-day doctor consultation'
      };
    } else if (riskScore >= 40) {
      return {
        level: 'moderate',
        ...this.riskLevels.moderate,
        expectedAction: 'Schedule doctor appointment within 3 days'
      };
    } else if (riskScore >= 20) {
      return {
        level: 'mild',
        ...this.riskLevels.mild,
        expectedAction: 'Monitor closely, follow lifestyle recommendations'
      };
    } else {
      return {
        level: 'healthy',
        ...this.riskLevels.healthy,
        expectedAction: 'Maintain current lifestyle, regular check-ups'
      };
    }
  }

  /**
   * Build medical recommendations from data analysis
   */
  buildRecommendations(vitals, prediction) {
    const recommendations = [];

    // Heart Rate Analysis
    if (vitals.heart_rate > 100) {
      recommendations.push({
        category: 'Cardiovascular',
        priority: 'high',
        recommendation: 'Heart rate elevated - Reduce stress and increase relaxation',
        action: 'Practice deep breathing exercises, meditation for 10 minutes',
        duration: 'Multiple times daily',
        riskFactor: 'Tachycardia'
      });
    }

    if (vitals.heart_rate < 60 && vitals.heart_rate > 40) {
      recommendations.push({
        category: 'Cardiovascular',
        priority: 'normal',
        recommendation: 'Bradycardia detected - Monitor closely',
        action: 'Ensure adequate physical activity',
        duration: 'Daily',
        riskFactor: 'Bradycardia'
      });
    }

    // Blood Pressure Analysis
    if (vitals.blood_pressure) {
      const sys = vitals.blood_pressure.systolic;
      const dia = vitals.blood_pressure.diastolic;

      if (sys >= 140 || dia >= 90) {
        recommendations.push({
          category: 'Blood Pressure',
          priority: 'critical',
          recommendation: 'Blood pressure is HIGH - Requires immediate attention',
          action: 'Contact your doctor immediately. Reduce salt intake, manage stress.',
          duration: 'Emergency if symptoms present',
          riskFactor: 'Stage 2 Hypertension'
        });
      } else if (sys >= 130 || dia >= 80) {
        recommendations.push({
          category: 'Blood Pressure',
          priority: 'high',
          recommendation: 'Blood pressure is elevated',
          action: 'Increase exercise, reduce sodium, manage stress',
          duration: '3-6 months monitoring'
        });
      }
    }

    // O2 Saturation
    if (vitals.spo2 < 95) {
      recommendations.push({
        category: 'Respiratory',
        priority: 'high',
        recommendation: 'Oxygen saturation is LOW',
        action: 'Seek immediate medical attention if difficulty breathing',
        duration: 'Urgent if symptoms present',
        riskFactor: 'Hypoxemia'
      });
    }

    // Stress Management
    if (vitals.stress > 70) {
      recommendations.push({
        category: 'Mental Health',
        priority: 'high',
        recommendation: 'Stress level is HIGH - Major risk factor',
        action: 'Stress management therapy, yoga, exercise 30 min daily',
        duration: 'Ongoing'
      });
    }

    // Medication Recommendations
    if (prediction.riskScore >= 60) {
      recommendations.push({
        category: 'Medication',
        priority: 'high',
        recommendation: 'Medication review recommended',
        action: 'Consult cardiologist for potential medication adjustment',
        duration: 'Within 7 days',
        note: 'Do not start/stop medication without doctor approval'
      });
    }

    // Lifestyle Modifications
    recommendations.push({
      category: 'Lifestyle',
      priority: 'normal',
      recommendation: 'Heart-healthy lifestyle changes',
      actions: [
        'Exercise: 30 minutes moderate activity, 5 days/week',
        'Diet: Mediterranean diet, low sodium',
        'Sleep: 7-9 hours per night',
        'Avoid: Smoking, excessive alcohol, trans fats',
        'Monitor: Regular health check-ins every 3 months'
      ]
    });

    // Follow-up Schedule
    const followUpDays = this.calculateFollowUpDays(prediction.riskScore);
    recommendations.push({
      category: 'Follow-up',
      priority: 'normal',
      recommendation: 'Schedule follow-up appointment',
      action: `Doctor review in ${followUpDays} days`,
      duration: `Next appointment: ${new Date(Date.now() + followUpDays * 24 * 60 * 60 * 1000).toDateString()}`
    });

    return recommendations;
  }

  /**
   * Calculate follow-up days based on risk score
   */
  calculateFollowUpDays(riskScore) {
    if (riskScore >= 80) return 1; // Critical: Next day
    if (riskScore >= 60) return 3; // High: 3 days
    if (riskScore >= 40) return 7; // Moderate: 1 week
    if (riskScore >= 20) return 14; // Mild: 2 weeks
    return 30; // Healthy: Monthly
  }

  /**
   * Validate prescription before doctor review
   */
  async validatePrescription(prescription) {
    const validations = [];

    // Check data completeness
    if (!prescription.vitals.heartRate) validations.push('Heart rate missing');
    if (!prescription.vitals.bloodPressure) validations.push('Blood pressure missing');

    // Check recommendation coherence
    if (prescription.recommendations.length === 0) {
      validations.push('No recommendations generated');
    }

    return {
      isValid: validations.length === 0,
      issues: validations
    };
  }

  /**
   * Get prescription statistics for dashboard
   */
  async getPrescriptionStats(deviceId) {
    const stats = {
      totalGenerated: await Prescription.countDocuments({ deviceId }),
      pending: await Prescription.countDocuments({ deviceId, status: 'pending_review' }),
      approved: await Prescription.countDocuments({ deviceId, status: 'approved' }),
      critical: await Prescription.countDocuments({ deviceId, riskLevel: 'critical' }),
      averageRiskScore: 0
    };

    const riskScores = await Prescription.find({ deviceId }).select('riskScore').limit(100);
    if (riskScores.length > 0) {
      const sum = riskScores.reduce((a, b) => a + b.riskScore, 0);
      stats.averageRiskScore = (sum / riskScores.length).toFixed(1);
    }

    return stats;
  }
}

module.exports = new PrescriptionGenerator();
