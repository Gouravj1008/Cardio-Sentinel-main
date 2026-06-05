/**
 * FutureDiseasePredictionPanel.jsx
 * 
 * Comprehensive patient interface for analyzing future disease risk
 * Integrates all data sources:
 * - Real-time wearable data
 * - Clinical records
 * - Doctor prescriptions
 * - Environmental data
 * 
 * Features:
 * - One-click analysis button
 * - Real-time prediction
 * - Accuracy metrics & confidence scoring
 * - Disease risk ranking
 * - Clinical recommendations
 * - Report generation & export
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  Activity,
  Heart,
  Zap,
  TrendingUp,
  Download,
  RefreshCw,
  ChevronDown,
  CheckCircle,
  Clock,
  Gauge,
  Data,
  FileText,
  AlertTriangle,
} from 'lucide-react';
import './FutureDiseasePredictionPanel.css';

const FutureDiseasePredictionPanel = ({ patientId, token }) => {
  // State management
  const [isLoading, setIsLoading] = useState(false);
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [expandedDiseases, setExpandedDiseases] = useState({});
  const [reportGenerated, setReportGenerated] = useState(false);
  const [generatingReport, setGeneratingReport] = useState(false);

  // Color mapping for risk levels
  const getRiskColor = (riskLevel) => {
    const colors = {
      'CRITICAL': { bg: 'bg-red-950/30', border: 'border-red-500/50', text: 'text-red-400' },
      'HIGH': { bg: 'bg-orange-950/30', border: 'border-orange-500/50', text: 'text-orange-400' },
      'MODERATE': { bg: 'bg-yellow-950/30', border: 'border-yellow-500/50', text: 'text-yellow-400' },
      'LOW': { bg: 'bg-green-950/30', border: 'border-green-500/50', text: 'text-green-400' }
    };
    return colors[riskLevel] || colors['LOW'];
  };

  const getRiskIcon = (riskLevel) => {
    const icons = {
      'CRITICAL': <AlertTriangle className="w-5 h-5 text-red-500" />,
      'HIGH': <AlertCircle className="w-5 h-5 text-orange-500" />,
      'MODERATE': <Zap className="w-5 h-5 text-yellow-500" />,
      'LOW': <CheckCircle className="w-5 h-5 text-green-500" />
    };
    return icons[riskLevel] || icons['LOW'];
  };

  /**
   * MAIN ANALYSIS FUNCTION
   * Triggers comprehensive future disease prediction
   */
  const handleAnalyzeFutureDisease = async () => {
    try {
      setIsLoading(true);
      setError(null);
      setSuccessMessage(null);

      const response = await axios.post(
        '/api/disease-prediction/future-predict',
        { patientId },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success) {
        setPrediction(response.data.data);
        setSuccessMessage('✓ Analysis completed successfully');
        setReportGenerated(false);
      } else {
        setError(response.data.message || 'Analysis failed');
      }
    } catch (err) {
      console.error('Analysis error:', err);
      setError(err.response?.data?.message || 'Failed to perform analysis. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Generate PDF/JSON report
   */
  const handleGenerateReport = async () => {
    try {
      setGeneratingReport(true);
      
      const response = await axios.post(
        '/api/disease-prediction/generate-report',
        { analysisId: prediction?.analysisId },
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (response.data.success) {
        // Export as JSON
        const dataStr = JSON.stringify(response.data.data.summary, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `prediction-report-${new Date().toISOString().split('T')[0]}.json`;
        link.click();

        // Also download text report
        const textContent = response.data.data.reportContent;
        const textBlob = new Blob([textContent], { type: 'text/plain' });
        const textUrl = URL.createObjectURL(textBlob);
        const textLink = document.createElement('a');
        textLink.href = textUrl;
        textLink.download = `prediction-report-${new Date().toISOString().split('T')[0]}.txt`;
        textLink.click();

        setReportGenerated(true);
        setSuccessMessage('✓ Reports generated and downloaded');
      }
    } catch (err) {
      console.error('Report generation error:', err);
      setError('Failed to generate report');
    } finally {
      setGeneratingReport(false);
    }
  };

  const toggleDiseaseDetails = (disease) => {
    setExpandedDiseases(prev => ({
      ...prev,
      [disease]: !prev[disease]
    }));
  };

  // Render loading state
  if (isLoading) {
    return (
      <div className="future-prediction-panel loading">
        <div className="loading-spinner">
          <RefreshCw className="spinner-icon" />
          <p>Analyzing all data sources...</p>
          <div className="progress-dots">
            <span></span><span></span><span></span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="future-prediction-panel">
      {/* HEADER SECTION */}
      <div className="prediction-header">
        <div className="header-content">
          <div className="header-title-section">
            <Activity className="header-icon" />
            <div>
              <h1 className="header-title">Future Disease Prediction</h1>
              <p className="header-subtitle">
                Comprehensive analysis using real-time data from all sources
              </p>
            </div>
          </div>

          {/* ANALYZE BUTTON - PRIMARY CTA */}
          <button
            onClick={handleAnalyzeFutureDisease}
            disabled={isLoading}
            className="analyze-button"
          >
            <Heart className="button-icon" />
            <span>Analyze Now</span>
          </button>
        </div>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className="alert alert-error">
          <AlertCircle className="alert-icon" />
          <div>
            <p className="alert-title">Analysis Error</p>
            <p className="alert-message">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="alert-close"
          >
            ×
          </button>
        </div>
      )}

      {/* SUCCESS MESSAGE */}
      {successMessage && (
        <div className="alert alert-success">
          <CheckCircle className="alert-icon" />
          <p>{successMessage}</p>
        </div>
      )}

      {/* PREDICTION RESULTS */}
      {prediction && (
        <div className="prediction-results">
          {/* QUICK OVERVIEW */}
          <div className="overview-section">
            <h2 className="section-title">
              <Gauge className="title-icon" />
              Overall Risk Assessment
            </h2>

            <div className={`overall-risk-card ${getRiskColor(prediction.analysis.overallRiskLevel).bg} ${getRiskColor(prediction.analysis.overallRiskLevel).border}`}>
              <div className="risk-card-content">
                <div className="risk-indicator">
                  {getRiskIcon(prediction.analysis.overallRiskLevel)}
                  <span className="risk-level">{prediction.analysis.overallRiskLevel}</span>
                </div>
                <div className="risk-stats">
                  <div className="stat">
                    <span className="stat-label">Overall Probability</span>
                    <span className="stat-value">{prediction.analysis.overallProbability}%</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Confidence Score</span>
                    <span className="stat-value">{prediction.accuracyMetrics.confidenceScore}%</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Data Sources</span>
                    <span className="stat-value">{prediction.accuracyMetrics.dataSources}/4</span>
                  </div>
                </div>
              </div>

              <div className="risk-bar">
                <div
                  className="risk-fill"
                  style={{
                    width: `${prediction.analysis.overallProbability}%`,
                    backgroundColor: 
                      prediction.analysis.overallProbability >= 70 ? '#ef4444' :
                      prediction.analysis.overallProbability >= 50 ? '#f97316' :
                      prediction.analysis.overallProbability >= 30 ? '#eab308' :
                      '#22c55e'
                  }}
                ></div>
              </div>
            </div>
          </div>

          {/* CRITICAL CONDITIONS */}
          {prediction.analysis.criticalConditions.length > 0 && (
            <div className="critical-section">
              <h2 className="section-title critical-title">
                <AlertTriangle className="title-icon" />
                Critical Conditions Detected
              </h2>

              <div className="critical-conditions-grid">
                {prediction.analysis.criticalConditions.map((condition, idx) => (
                  <div key={idx} className="critical-card">
                    <div className="critical-header">
                      <span className="condition-name">{condition.disease}</span>
                      <span className="probability-badge">{condition.probability}%</span>
                    </div>
                    <p className="critical-action">Requires immediate medical attention</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DATA SOURCES & ACCURACY */}
          <div className="accuracy-section">
            <h2 className="section-title">
              <Data className="title-icon" />
              Data Quality & Sources
            </h2>

            <div className="accuracy-grid">
              <div className="accuracy-card">
                <Gauge className="accuracy-icon" />
                <div>
                  <p className="accuracy-label">Confidence Score</p>
                  <p className="accuracy-value">{prediction.accuracyMetrics.confidenceScore}%</p>
                  <p className="accuracy-rating">{prediction.accuracyMetrics.accuracyRating}</p>
                </div>
              </div>

              <div className="accuracy-card">
                <Data className="accuracy-icon" />
                <div>
                  <p className="accuracy-label">Data Completeness</p>
                  <p className="accuracy-value">{prediction.accuracyMetrics.dataCompletenessPercentage}%</p>
                </div>
              </div>

              <div className="accuracy-card">
                <CheckCircle className="accuracy-icon" />
                <div>
                  <p className="accuracy-label">Data Sources Used</p>
                  <p className="accuracy-value">{prediction.accuracyMetrics.dataSources}/4</p>
                  <ul className="sources-list">
                    {prediction.accuracyMetrics.dataSourcesUsed.map((source, idx) => (
                      <li key={idx}>• {source}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* DISEASE RISK BREAKDOWN */}
          <div className="disease-section">
            <h2 className="section-title">
              <TrendingUp className="title-icon" />
              Disease Risk Breakdown
            </h2>

            <div className="disease-list">
              {prediction.summary.diseasesAtRisk.map((disease, idx) => {
                const isExpanded = expandedDiseases[disease.disease];
                const riskMetrics = prediction.analysis.allRiskMetrics[disease.disease];

                return (
                  <div
                    key={idx}
                    className={`disease-card ${getRiskColor(disease.riskLevel).bg} ${getRiskColor(disease.riskLevel).border}`}
                  >
                    <button
                      className="disease-header"
                      onClick={() => toggleDiseaseDetails(disease.disease)}
                    >
                      <div className="disease-title-section">
                        {getRiskIcon(disease.riskLevel)}
                        <div>
                          <h3 className="disease-name">{disease.disease}</h3>
                          <span className="disease-risk">{disease.riskLevel}</span>
                        </div>
                      </div>
                      <div className="disease-meta">
                        <span className="disease-probability">{disease.probability}%</span>
                        <ChevronDown
                          className={`chevron ${isExpanded ? 'expanded' : ''}`}
                        />
                      </div>
                    </button>

                    {isExpanded && riskMetrics && (
                      <div className="disease-details">
                        <div className="key-factors">
                          <p className="factors-title">Key Risk Factors:</p>
                          <div className="factors-list">
                            {riskMetrics.keyFactors.slice(0, 5).map((factor, i) => (
                              <div key={i} className="factor-item">
                                <span className="factor-name">{factor.factor}</span>
                                <span className="factor-weight">
                                  {Math.round(factor.weight * 100)}% weight
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RECOMMENDATIONS */}
          {prediction.analysis.recommendations.length > 0 && (
            <div className="recommendations-section">
              <h2 className="section-title">
                <FileText className="title-icon" />
                Clinical Recommendations
              </h2>

              <div className="recommendations-list">
                {prediction.analysis.recommendations.map((rec, idx) => (
                  <div key={idx} className="recommendation-card">
                    <div className="recommendation-header">
                      <h3 className="recommendation-disease">{rec.disease}</h3>
                      <span className={`priority-badge priority-${rec.priority.toLowerCase()}`}>
                        {rec.priority}
                      </span>
                    </div>

                    {rec.clinicalActions && rec.clinicalActions.length > 0 && (
                      <div className="recommendation-section">
                        <p className="recommendation-subtitle">Clinical Actions:</p>
                        <ul className="actions-list">
                          {rec.clinicalActions.map((action, i) => (
                            <li key={i}>• {action}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {rec.lifestyle_modifications && rec.lifestyle_modifications.length > 0 && (
                      <div className="recommendation-section">
                        <p className="recommendation-subtitle">Lifestyle Modifications:</p>
                        <ul className="actions-list">
                          {rec.lifestyle_modifications.map((mod, i) => (
                            <li key={i}>• {mod}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {rec.monitoring_frequency && (
                      <div className="recommendation-section">
                        <p className="recommendation-subtitle">Monitoring Frequency:</p>
                        <p className="monitoring-frequency">{rec.monitoring_frequency}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NEXT STEPS */}
          {prediction.summary.nextSteps && prediction.summary.nextSteps.length > 0 && (
            <div className="next-steps-section">
              <h2 className="section-title">
                <Clock className="title-icon" />
                Recommended Next Steps
              </h2>

              <div className="next-steps-list">
                {prediction.summary.nextSteps.map((step, idx) => (
                  <div key={idx} className="next-step-item">
                    <span className="step-number">{idx + 1}</span>
                    <span className="step-text">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* REPORT GENERATION */}
          <div className="report-section">
            <button
              onClick={handleGenerateReport}
              disabled={generatingReport}
              className="generate-report-button"
            >
              <Download className="button-icon" />
              <span>{generatingReport ? 'Generating...' : 'Download Full Report'}</span>
            </button>
            {reportGenerated && (
              <p className="report-status">✓ Report downloaded successfully</p>
            )}
          </div>

          {/* TIMESTAMP */}
          <p className="analysis-timestamp">
            Analysis performed: {new Date(prediction.timestamp).toLocaleString()}
          </p>
        </div>
      )}

      {/* EMPTY STATE */}
      {!prediction && !isLoading && (
        <div className="empty-state">
          <Heart className="empty-icon" />
          <h2>No Analysis Yet</h2>
          <p>Click "Analyze Now" to perform a comprehensive future disease prediction</p>
          <p className="empty-info">
            This analysis combines data from wearables, clinical records, doctor prescriptions, and environmental factors
          </p>
        </div>
      )}
    </div>
  );
};

export default FutureDiseasePredictionPanel;
