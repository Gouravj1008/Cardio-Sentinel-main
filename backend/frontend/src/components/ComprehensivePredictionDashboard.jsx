/**
 * ComprehensivePredictionDashboard.jsx
 * Main prediction dashboard with integrated data visualization
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  RadarChart,
  Radar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  Area,
  AreaChart
} from 'recharts';
import './ComprehensivePredictionDashboard.css';

const ComprehensivePredictionDashboard = ({ patientId }) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchComprehensivePrediction();
  }, [patientId]);

  const fetchComprehensivePrediction = async () => {
    try {
      setLoading(true);
      const response = await axios.post(
        '/api/disease-prediction/comprehensive-predict',
        { patientId, includeVisualizations: true },
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );

      setData(response.data.data);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load prediction');
      console.error('Prediction error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner"></div>
        <p>Loading comprehensive analysis...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-error">
        <div className="error-icon">⚠️</div>
        <p>{error}</p>
        <button onClick={fetchComprehensivePrediction} className="retry-btn">
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="comprehensive-dashboard">
      <header className="dashboard-header">
        <h1>🏥 Comprehensive Health Prediction</h1>
        <p>Real-time analysis combining watch data, temperature, AQI, and clinical records</p>
        <div className="timestamp">{new Date(data?.timestamp).toLocaleString()}</div>
      </header>

      {/* Tab Navigation */}
      <div className="tab-navigation">
        <button
          className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          📊 Overview
        </button>
        <button
          className={`tab-btn ${activeTab === 'vitals' ? 'active' : ''}`}
          onClick={() => setActiveTab('vitals')}
        >
          ❤️ Vitals
        </button>
        <button
          className={`tab-btn ${activeTab === 'environmental' ? 'active' : ''}`}
          onClick={() => setActiveTab('environmental')}
        >
          🌍 Environment
        </button>
        <button
          className={`tab-btn ${activeTab === 'prediction' ? 'active' : ''}`}
          onClick={() => setActiveTab('prediction')}
        >
          🎯 Prediction
        </button>
        <button
          className={`tab-btn ${activeTab === 'recommendations' ? 'active' : ''}`}
          onClick={() => setActiveTab('recommendations')}
        >
          💊 Recommendations
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="tab-content overview">
          <div className="summary-cards-grid">
            {data?.visualization?.vitalsOverview && (
              <div className="card vitals-card">
                <h3>Vital Signs Overview</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <RadarChart data={prepareRadarData(data.visualization.vitalsOverview)}>
                    <Radar
                      name="Your Data"
                      dataKey="value"
                      stroke="#FF6B6B"
                      fill="#FF6B6B"
                      fillOpacity={0.6}
                    />
                    <Radar
                      name="Healthy Range"
                      dataKey="healthy"
                      stroke="#51CF66"
                      fill="#51CF66"
                      fillOpacity={0.2}
                    />
                    <Tooltip />
                    <Legend />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}

            {data?.visualization?.riskGauge && (
              <div className="card risk-gauge-card">
                <h3>Overall Risk Assessment</h3>
                <RiskGaugeChart
                  value={data.visualization.riskGauge.value}
                  description={data.visualization.riskGauge.description}
                />
              </div>
            )}
          </div>

          {/* Combined Risk Chart */}
          {data?.visualization?.combinedRiskBarChart && (
            <div className="card full-width">
              <h3>Risk Factors Breakdown</h3>
              <ResponsiveContainer width="100%" height={350}>
                <ComposedChart
                  data={data.visualization.combinedRiskBarChart.components}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 150 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="name" width={140} />
                  <Tooltip />
                  <Bar dataKey="score" fill="#FF6B6B" name="Risk Score" />
                  <Bar dataKey="weight" fill="#FFD43B" name="Weight" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Data Quality */}
          {data?.dataQuality && (
            <div className="card data-quality">
              <h3>Data Quality & Sources</h3>
              <div className="quality-score">
                <div className="score-circle">
                  {data.dataQuality.overallScore.toFixed(0)}%
                </div>
                <div className="quality-matrix">
                  {data.dataQuality.components &&
                    Object.entries(data.dataQuality.components).map(([key, value]) => (
                      <div key={key} className="quality-item">
                        <span className="label">{formatKey(key)}</span>
                        <div className="progress-bar">
                          <div
                            className="progress-fill"
                            style={{ width: `${value}%` }}
                          ></div>
                        </div>
                        <span className="value">{value}%</span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Vitals Tab */}
      {activeTab === 'vitals' && (
        <div className="tab-content vitals">
          <div className="vitals-grid">
            {renderVitalCard('❤️ Heart Rate', data?.patientData?.vitals?.heartRate, 'bpm', '60-100')}
            {renderVitalCard('🩸 Blood Pressure', `${data?.patientData?.vitals?.systolic}/${data?.patientData?.vitals?.diastolic}`, 'mmHg', '<120/80')}
            {renderVitalCard('💨 Oxygen', data?.patientData?.vitals?.oxygenSaturation, '%', '95-100')}
            {renderVitalCard('🌡️ Temperature', data?.patientData?.vitals?.temperature, '°C', '36.5-37.5')}
          </div>

          {/* Trend Charts */}
          {data?.visualization?.trendLines && (
            <div className="trends-section">
              {data.visualization.trendLines.heartRateTrend && (
                <div className="card">
                  <h3>Heart Rate Trend (24h)</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <LineChart
                      data={data.visualization.trendLines.heartRateTrend.data.map(d => ({
                        time: new Date(d.timestamp).toLocaleTimeString(),
                        value: d.value
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="time" />
                      <YAxis domain={[40, 140]} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#FF6B6B"
                        dot={false}
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {data.visualization.trendLines.stressTrend && (
                <div className="card">
                  <h3>Stress Level Trend (24h)</h3>
                  <ResponsiveContainer width="100%" height={250}>
                    <AreaChart
                      data={data.visualization.trendLines.stressTrend.data.map(d => ({
                        time: new Date(d.timestamp).toLocaleTimeString(),
                        value: d.value
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="time" />
                      <YAxis />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="value"
                        fill="#B197FC"
                        stroke="#7950F2"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Environmental Tab */}
      {activeTab === 'environmental' && (
        <div className="tab-content environmental">
          <div className="env-grid">
            {renderEnvCard('🌡️ Temperature', data?.patientData?.environmental?.temperature, '°C')}
            {renderEnvCard('💧 Humidity', data?.patientData?.environmental?.humidity, '%')}
            {renderEnvCard('😷 AQI', data?.patientData?.environmental?.aqi, 'index')}
            {renderEnvCard('🏭 PM2.5', data?.patientData?.environmental?.pm25, 'µg/m³')}
          </div>

          {/* Environmental Impact Chart */}
          {data?.visualization?.environmentalImpact && (
            <div className="card full-width">
              <h3>Environmental Factors Impact on Cardiovascular Health</h3>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={data.visualization.environmentalImpact.datasets[0]?.data || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#4C6EF5" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {/* Prediction Tab */}
      {activeTab === 'prediction' && (
        <div className="tab-content prediction">
          <div className="prediction-summary">
            <div className={`risk-banner ${data?.prediction?.riskLevel?.toLowerCase()}`}>
              <div className="risk-icon">
                {getRiskIcon(data?.prediction?.riskLevel)}
              </div>
              <div className="risk-content">
                <h2>Risk Level: {data?.prediction?.riskLevel}</h2>
                <p className="confidence">
                  Confidence: {data?.prediction?.confidence?.toFixed(1)}%
                </p>
                <p className="probability">
                  Disease Probability: {(data?.prediction?.probability * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Model Breakdown */}
            {data?.prediction?.modelBreakdown && (
              <div className="card">
                <h3>Algorithm Consensus</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart
                    data={Object.entries(data.prediction.modelBreakdown.probabilities).map(
                      ([name, prob]) => ({
                        algorithm: formatAlgorithmName(name),
                        probability: (prob * 100).toFixed(1),
                        prediction: data.prediction.modelBreakdown.predictions[name]
                      })
                    )}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="algorithm" angle={-45} textAnchor="end" height={80} />
                    <YAxis domain={[0, 100]} label={{ value: 'Probability %', angle: -90, position: 'insideLeft' }} />
                    <Tooltip />
                    <Bar dataKey="probability" fill="#FF6B6B" />
                  </BarChart>
                </ResponsiveContainer>
                <p className="consensus">
                  Consensus Score: {data.prediction.modelBreakdown.consensusScore?.toFixed(1)}%
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recommendations Tab */}
      {activeTab === 'recommendations' && (
        <div className="tab-content recommendations">
          <div className="recommendation-box">
            <h3>🎯 Recommendation</h3>
            <p className="main-recommendation">
              {data?.prediction?.recommendation}
            </p>
          </div>

          {/* Action Items */}
          <div className="card">
            <h3>📋 Next Steps</h3>
            <ul className="action-list">
              {getRecommendationActions(data?.prediction?.riskLevel).map((action, idx) => (
                <li key={idx} className="action-item">
                  <span className="action-icon">{action.icon}</span>
                  <div className="action-content">
                    <p className="action-title">{action.title}</p>
                    <p className="action-desc">{action.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Doctor Notification */}
          {['HIGH', 'CRITICAL'].includes(data?.prediction?.riskLevel) && (
            <div className="card alert">
              <h3>⚠️ Doctor Notification</h3>
              <p>This assessment has been shared with your healthcare provider for review.</p>
              <button className="contact-doctor">Contact Doctor Now</button>
            </div>
          )}
        </div>
      )}

      {/* Refresh Button */}
      <div className="dashboard-footer">
        <button
          onClick={fetchComprehensivePrediction}
          disabled={loading}
          className="refresh-btn"
        >
          🔄 Refresh Analysis
        </button>
      </div>
    </div>
  );
};

// Helper Components
function RiskGaugeChart({ value, description }) {
  const getColor = (val) => {
    if (val < 25) return '#51CF66';
    if (val < 50) return '#FFD43B';
    if (val < 75) return '#FF922B';
    return '#FF6B6B';
  };

  return (
    <div className="gauge-wrapper">
      <svg className="gauge" viewBox="0 0 200 120">
        <defs>
          <linearGradient id="gaugeGradient">
            <stop offset="0%" stopColor="#51CF66" />
            <stop offset="33%" stopColor="#FFD43B" />
            <stop offset="66%" stopColor="#FF922B" />
            <stop offset="100%" stopColor="#FF6B6B" />
          </linearGradient>
        </defs>
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="url(#gaugeGradient)"
          strokeWidth="20"
          strokeLinecap="round"
        />
        <line
          x1="100"
          y1="100"
          x2="100"
          y2="30"
          stroke={getColor(value)}
          strokeWidth="3"
          transform={`rotate(${(value / 100) * 180 - 90} 100 100)`}
        />
        <circle cx="100" cy="100" r="6" fill={getColor(value)} />
        <text x="100" y="110" textAnchor="middle" fontSize="24" fontWeight="bold">
          {value.toFixed(0)}
        </text>
      </svg>
      <p className="gauge-description">{description}</p>
    </div>
  );
}

// Helper Functions
function renderVitalCard(label, value, unit, range) {
  return (
    <div className="vital-card">
      <div className="vital-label">{label}</div>
      <div className="vital-value">
        {value || '--'} <span className="unit">{unit}</span>
      </div>
      <div className="vital-range">Healthy: {range}</div>
    </div>
  );
}

function renderEnvCard(label, value, unit) {
  return (
    <div className="env-card">
      <div className="env-label">{label}</div>
      <div className="env-value">
        {value || '--'} <span className="unit">{unit}</span>
      </div>
    </div>
  );
}

function getRiskIcon(level) {
  const icons = {
    'LOW': '🟢',
    'MODERATE': '🟡',
    'HIGH': '🟠',
    'CRITICAL': '🔴'
  };
  return icons[level] || '⚪';
}

function getRecommendationActions(riskLevel) {
  const actions = {
    'CRITICAL': [
      {
        icon: '🚑',
        title: 'Seek Immediate Care',
        description: 'Visit nearest emergency department or call ambulance'
      },
      {
        icon: '📞',
        title: 'Contact Cardiologist',
        description: 'Schedule urgent consultation with heart specialist'
      },
      {
        icon: '💊',
        title: 'Review Medications',
        description: 'Verify all medications are being taken as prescribed'
      }
    ],
    'HIGH': [
      {
        icon: '📅',
        title: 'Schedule Doctor Appointment',
        description: 'Book appointment with healthcare provider within 1 week'
      },
      {
        icon: '❤️',
        title: 'Increase Monitoring',
        description: 'Check vital signs 2-3 times daily'
      },
      {
        icon: '🏃',
        title: 'Lifestyle Modifications',
        description: 'Reduce stress, increase exercise, improve diet'
      }
    ],
    'MODERATE': [
      {
        icon: '📋',
        title: 'Book Checkup',
        description: 'Schedule general health checkup within 2 weeks'
      },
      {
        icon: '🔍',
        title: 'Additional Testing',
        description: 'Consider ECG or blood tests for better assessment'
      },
      {
        icon: '🌱',
        title: 'Health Improvements',
        description: 'Focus on diet and exercise improvements'
      }
    ],
    'LOW': [
      {
        icon: '✅',
        title: 'Maintain Current Status',
        description: 'Continue current healthy lifestyle'
      },
      {
        icon: '📊',
        title: 'Regular Monitoring',
        description: 'Periodic health checkups recommended'
      }
    ]
  };

  return actions[riskLevel] || actions['LOW'];
}

function formatKey(key) {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (str) => str.toUpperCase());
}

function formatAlgorithmName(name) {
  const names = {
    'rf': 'Random Forest',
    'xgb': 'XGBoost',
    'svm': 'Support Vector Machine',
    'gb': 'Gradient Boosting',
    'nn': 'Neural Network'
  };
  return names[name] || name.toUpperCase();
}

function prepareRadarData(radarChart) {
  if (radarChart.labels && radarChart.datasets) {
    return radarChart.labels.map((label, i) => ({
      name: label,
      value: radarChart.datasets[0].data[i],
      healthy: radarChart.datasets[1]?.data[i] || 70
    }));
  }
  return [];
}

export default ComprehensivePredictionDashboard;
