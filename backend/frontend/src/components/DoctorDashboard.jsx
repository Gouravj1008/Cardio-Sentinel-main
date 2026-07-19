/**
 * DoctorDashboard.jsx
 * Comprehensive view for doctors to manage and monitor multiple patients
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td
} from 'recharts';
import './DoctorDashboard.css';

const DoctorDashboard = () => {
  const [loading, setLoading] = useState(false);
  const [patients, setPatients] = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientDetails, setPatientDetails] = useState(null);
  const [filterRisk, setFilterRisk] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchPatientsForDoctor();
  }, []);

  const fetchPatientsForDoctor = async () => {
    try {
      setLoading(true);
      // Fetch list of patients assigned to this doctor
      const response = await axios.get('/api/patients/my-patients', {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });

      const patientIds = response.data.data.map(p => p._id);

      // Get predictions for all patients
      const predictionsResponse = await axios.post(
        '/api/disease-prediction/batch-predict',
        { patientIds },
        { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } }
      );

      setPatients(predictionsResponse.data.data.predictions);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load patients');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPatientDetails = async (patientId) => {
    try {
      const response = await axios.post(
        `/api/disease-prediction/doctor-view/${patientId}`,
        {},
        { headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } }
      );

      setSelectedPatient(patientId);
      setPatientDetails(response.data.data);
    } catch (err) {
      console.error('Error fetching details:', err);
    }
  };

  // Filter patients
  const filteredPatients = patients
    .filter(p => {
      if (filterRisk !== 'all' && p.prediction?.riskLevel !== filterRisk) return false;
      if (
        searchTerm &&
        !p.patientId.toLowerCase().includes(searchTerm.toLowerCase())
      )
        return false;
      return true;
    })
    .sort((a, b) => {
      const riskOrder = { 'CRITICAL': 0, 'HIGH': 1, 'MODERATE': 2, 'LOW': 3 };
      return (riskOrder[a.prediction?.riskLevel] || 4) - (riskOrder[b.prediction?.riskLevel] || 4);
    });

  return (
    <div className="doctor-dashboard">
      <header className="doctor-header">
        <h1>👨‍⚕️ Doctor's Patient Management Dashboard</h1>
        <p>Monitor and manage patient cardiac risk assessments in real-time</p>
      </header>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="dashboard-container">
        {/* Left Panel: Patient List */}
        <div className="patient-list-panel">
          <div className="panel-header">
            <h2>Patients Under Care ({filteredPatients.length})</h2>
            <button
              className="refresh-btn"
              onClick={fetchPatientsForDoctor}
              disabled={loading}
            >
              🔄 Refresh
            </button>
          </div>

          {/* Filters */}
          <div className="filters">
            <input
              type="text"
              placeholder="Search patient ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />

            <select
              value={filterRisk}
              onChange={(e) => setFilterRisk(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Risk Levels</option>
              <option value="CRITICAL">🔴 Critical</option>
              <option value="HIGH">🟠 High</option>
              <option value="MODERATE">🟡 Moderate</option>
              <option value="LOW">🟢 Low</option>
            </select>
          </div>

          {/* Patient Cards */}
          <div className="patient-cards">
            {filteredPatients.map((patient) => (
              <div
                key={patient.patientId}
                className={`patient-card ${
                  selectedPatient === patient.patientId ? 'active' : ''
                } risk-${patient.prediction?.riskLevel?.toLowerCase()}`}
                onClick={() => fetchPatientDetails(patient.patientId)}
              >
                <div className="patient-risk-indicator">
                  {getRiskBadge(patient.prediction?.riskLevel)}
                </div>
                <div className="patient-info">
                  <p className="patient-id">{patient.patientId}</p>
                  <p className="patient-risk">
                    {patient.prediction?.riskLevel || 'Unknown'}
                  </p>
                  <p className="patient-confidence">
                    {patient.prediction?.diseaseName || 'Prediction Unavailable'}
                  </p>
                  <p className="patient-confidence">
                    Confidence: {patient.prediction?.confidence?.toFixed(0)}%
                  </p>
                </div>
                <div className="patient-arrow">→</div>
              </div>
            ))}
          </div>

          {/* Summary Stats */}
          <div className="stats-section">
            <div className="stat-card">
              <p className="stat-label">Critical Cases</p>
              <p className="stat-value">
                {filteredPatients.filter(p => p.prediction?.riskLevel === 'CRITICAL').length}
              </p>
            </div>
            <div className="stat-card">
              <p className="stat-label">High Risk</p>
              <p className="stat-value">
                {filteredPatients.filter(p => p.prediction?.riskLevel === 'HIGH').length}
              </p>
            </div>
            <div className="stat-card">
              <p className="stat-label">Moderate</p>
              <p className="stat-value">
                {filteredPatients.filter(p => p.prediction?.riskLevel === 'MODERATE').length}
              </p>
            </div>
            <div className="stat-card">
              <p className="stat-label">Low Risk</p>
              <p className="stat-value">
                {filteredPatients.filter(p => p.prediction?.riskLevel === 'LOW').length}
              </p>
            </div>
          </div>
        </div>

        {/* Right Panel: Patient Details */}
        <div classname="patient-details-panel">
          {selectedPatient && patientDetails ? (
            <div className="details-content">
              {/* Patient Header */}
              <div className="detail-header">
                <div className="patient-identity">
                  <h2>
                    {patientDetails.patient?.firstName} {patientDetails.patient?.lastName}
                  </h2>
                  <p className="patient-email">{patientDetails.patient?.email}</p>
                  <p className="patient-dob">
                    Age: {calculateAge(patientDetails.patient?.dateOfBirth)}
                  </p>
                </div>
                <div className={`risk-badge ${patientDetails.currentAssessment?.riskFactorsPresent ? 'warning' : 'safe'}`}>
                  <p className="badge-value">
                    {patientDetails.predictions?.[0]?.riskLevel || 'Unknown'}
                  </p>
                  <p className="badge-label">Current Risk</p>
                </div>
              </div>

              {/* Tabs */}
              <div className="detail-tabs">
                <DetailTabsContent patientDetails={patientDetails} />
              </div>

              {/* Action Buttons */}
              <div className="detail-actions">
                <button className="action-btn primary">
                  📧 Send Assessment to Patient
                </button>
                <button className="action-btn">
                  📋 Print Report
                </button>
                {patientDetails.currentAssessment?.riskFactorsPresent && (
                  <button className="action-btn danger">
                    ⚠️ Schedule Urgent Follow-up
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="no-selection">
              <p>Select a patient to view detailed assessment</p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom: Risk Distribution Chart */}
      {filteredPatients.length > 0 && (
        <div className="bottom-section">
          <div className="chart-card">
            <h3>Risk Distribution Across All Patients</h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={getRiskDistribution(filteredPatients)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label
                >
                  {getRiskDistribution(filteredPatients).map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-card">
            <h3>Time-based Predictions (Last 30 Days)</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart
                data={generateTrendData(filteredPatients)}
                margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="critical" stroke="#FF6B6B" />
                <Line type="monotone" dataKey="high" stroke="#FF922B" />
                <Line type="monotone" dataKey="moderate" stroke="#FFD43B" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
};

// Detail Tabs Content Component
function DetailTabsContent({ patientDetails }) {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <>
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
          className={`tab-btn ${activeTab === 'trends' ? 'active' : ''}`}
          onClick={() => setActiveTab('trends')}
        >
          📈 Trends
        </button>
        <button
          className={`tab-btn ${activeTab === 'recommendations' ? 'active' : ''}`}
          onClick={() => setActiveTab('recommendations')}
        >
          💊 Recommendations
        </button>
      </div>

      <div className="tab-content-area">
        {activeTab === 'overview' && (
          <div className="overview-content">
            <h3>Current Assessment Summary</h3>
            <div className="assessment-grid">
              <div className="assessment-card">
                <p className="label">Predicted Condition</p>
                <p className="value">
                  {patientDetails.predictions?.[0]?.diseaseName || 'Prediction Unavailable'}
                </p>
              </div>
              <div className="assessment-card">
                <p className="label">Risk Score</p>
                <p className="value">
                  {patientDetails.predictions?.[0]?.riskScore?.toFixed(1) || '--'}%
                </p>
              </div>
              <div className="assessment-card">
                <p className="label">Confidence</p>
                <p className="value">
                  {((
                    patientDetails.currentAssessment?.vitals?.heartRate > 100
                      ? 0.75
                      : 0.25
                  ) * 100).toFixed(0)}%
                </p>
              </div>
              <div className="assessment-card">
                <p className="label">Data Quality</p>
                <p className="value">
                  {patientDetails.dataQuality?.overallScore?.toFixed(0) || '--'}%
                </p>
              </div>
            </div>

            {/* Key Risk Factors */}
            <h4>Key Risk Factors</h4>
            <div className="risk-factors-list">
              {patientDetails.currentAssessment?.vitals?.heartRate > 100 && (
                <div className="risk-factor elevated">
                  <span className="icon">❤️</span>
                  <span className="text">
                    Elevated Heart Rate: {patientDetails.currentAssessment.vitals.heartRate} bpm
                  </span>
                </div>
              )}
              {patientDetails.currentAssessment?.vitals?.systolic > 140 && (
                <div className="risk-factor elevated">
                  <span className="icon">🩸</span>
                  <span className="text">
                    High Blood Pressure: {patientDetails.currentAssessment.vitals.systolic} mmHg
                  </span>
                </div>
              )}
              {patientDetails.currentAssessment?.vitals?.oxygenSaturation < 95 && (
                <div className="risk-factor critical">
                  <span className="icon">💨</span>
                  <span className="text">
                    Low Oxygen: {patientDetails.currentAssessment.vitals.oxygenSaturation}%
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'vitals' && (
          <div className="vitals-grid">
            <VitalCard
              label="Heart Rate"
              value={patientDetails.currentAssessment?.vitals?.heartRate}
              unit="bpm"
              range="60-100"
            />
            <VitalCard
              label="Blood Pressure"
              value={`${patientDetails.currentAssessment?.vitals?.systolic}/${patientDetails.currentAssessment?.vitals?.diastolic}`}
              unit="mmHg"
              range="<120/80"
            />
            <VitalCard
              label="Oxygen"
              value={patientDetails.currentAssessment?.vitals?.oxygenSaturation}
              unit="%"
              range="95-100"
            />
            <VitalCard
              label="BMI"
              value={patientDetails.currentAssessment?.vital?.bmi}
              unit="kg/m²"
              range="18.5-24.9"
            />
          </div>
        )}

        {activeTab === 'trends' && (
          <div className="trends-section">
            {patientDetails.trends?.heartRateTrend && (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={patientDetails.trends.heartRateTrend.data}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="timestamp" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" stroke="#FF6B6B" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        )}

        {activeTab === 'recommendations' && (
          <div className="recommendations-section">
            <RecommendationsList recommendations={patientDetails.recommendations} />
          </div>
        )}
      </div>
    </>
  );
}

// Helper Components
function VitalCard({ label, value, unit, range }) {
  return (
    <div className="vital-card">
      <p className="label">{label}</p>
      <p className="value">
        {value || '--'} <span className="unit">{unit}</span>
      </p>
      <p className="range">Healthy: {range}</p>
    </div>
  );
}

function RecommendationsList({ recommendations }) {
  return (
    <ul className="recommendations-list">
      {recommendations?.urgent?.map((rec, idx) => (
        <li key={idx} className="recommendation urgent">
          🔴 <strong>Urgent:</strong> {rec}
        </li>
      ))}
      {recommendations?.important?.map((rec, idx) => (
        <li key={idx} className="recommendation important">
          🟠 {rec}
        </li>
      ))}
      {recommendations?.routine?.map((rec, idx) => (
        <li key={idx} className="recommendation routine">
          🟡 {rec}
        </li>
      ))}
    </ul>
  );
}

// Helper Functions
function getRiskBadge(level) {
  const badges = {
    'CRITICAL': '🔴',
    'HIGH': '🟠',
    'MODERATE': '🟡',
    'LOW': '🟢'
  };
  return badges[level] || '⚪';
}

function getRiskDistribution(patients) {
  const distribution = {
    CRITICAL: patients.filter(p => p.prediction?.riskLevel === 'CRITICAL').length,
    HIGH: patients.filter(p => p.prediction?.riskLevel === 'HIGH').length,
    MODERATE: patients.filter(p => p.prediction?.riskLevel === 'MODERATE').length,
    LOW: patients.filter(p => p.prediction?.riskLevel === 'LOW').length
  };

  return [
    { name: 'Critical', value: distribution.CRITICAL, color: '#FF6B6B' },
    { name: 'High', value: distribution.HIGH, color: '#FF922B' },
    { name: 'Moderate', value: distribution.MODERATE, color: '#FFD43B' },
    { name: 'Low', value: distribution.LOW, color: '#51CF66' }
  ].filter(d => d.value > 0);
}

function generateTrendData(patients) {
  // Mock trend data - in real implementation, would come from database
  return [
    { date: 'Day 1', critical: 2, high: 5, moderate: 8 },
    { date: 'Day 2', critical: 3, high: 6, moderate: 7 },
    { date: 'Day 3', critical: 2, high: 5, moderate: 9 },
    { date: 'Day 4', critical: 4, high: 7, moderate: 6 }
  ];
}

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return '--';
  const today = new Date();
  let age = today.getFullYear() - new Date(dateOfBirth).getFullYear();
  const monthDiff = today.getMonth() - new Date(dateOfBirth).getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < new Date(dateOfBirth).getDate())) {
    age--;
  }
  return age;
}

export default DoctorDashboard;
