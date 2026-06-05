// backend/frontend/src/pages/DiseasePrediction.jsx
// Comprehensive disease prediction page with AQI, temperature, and health data integration

import React, { useState, useEffect } from 'react';
import {
  Heart,
  Activity,
  Wind,
  Thermometer,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Clock,
  ArrowRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../api/api';
import PatientPortal from './PatientPortal';

const DISEASE_COLORS = {
  copd: { bg: '#fef3c7', border: '#f59e0b', text: '#d97706' },
  asthma: { bg: '#e0e7ff', border: '#6366f1', text: '#4f46e5' },
  heartDisease: { bg: '#fee2e2', border: '#ef4444', text: '#dc2626' },
  hypertension: { bg: '#fecaca', border: '#f87171', text: '#ef4444' },
  diabetes: { bg: '#fecdd3', border: '#f43f5e', text: '#e11d48' },
  stroke: { bg: '#dbeafe', border: '#3b82f6', text: '#1d4ed8' },
  pneumonia: { bg: '#c7d2fe', border: '#818cf8', text: '#6366f1' },
  heatStroke: { bg: '#ffedd5', border: '#fb923c', text: '#ea580c' }
};

const REQUIRED_PARAMETER_CARDS = [
  {
    title: 'Vital Measurements',
    description: 'Real measured vitals required by the live future-risk model.',
    color: 'from-red-500/20 to-pink-500/10',
    border: 'border-red-500/20',
    fields: [
      'Heart Rate',
      'Systolic Blood Pressure',
      'Diastolic Blood Pressure',
      'Oxygen Saturation',
      'BMI'
    ]
  },
  {
    title: 'Lab Measurements',
    description: 'Real values from blood reports or verified lab entry.',
    color: 'from-blue-500/20 to-cyan-500/10',
    border: 'border-blue-500/20',
    fields: [
      'Total Cholesterol',
      'Blood Sugar'
    ]
  },
  {
    title: 'Patient Context',
    description: 'Documented patient history fields required to complete prediction.',
    color: 'from-violet-500/20 to-indigo-500/10',
    border: 'border-violet-500/20',
    fields: [
      'Age',
      'Smoking Status',
      'Family History',
      'Activity Level'
    ]
  }
];

export default function DiseasePrediction() {
  const [modelStatus, setModelStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [form, setForm] = useState({
    // Vitals
    systolic: 120,
    diastolic: 80,
    heartRate: 70,
    temperature: 36.8,
    oxygenSaturation: 98,
    bmi: 24,

    // Labs
    cholesterol: 180,
    ldl: 110,
    hdl: 50,
    bloodSugar: 95,
    hba1c: 5.2,

    // Lifestyle
    age: 45,
    smoking: 'never',
    diabetes: 'no',
    familyHistory: false,
    activityLevel: 'moderate',

    // Wearable
    steps: 7000,
    sleep: 7,
    stress: 30,

    // Environmental
    aqi: 50,
    ambientTemp: 25,
    humidity: 60,
    altitude: 100
  });

  const [predictions, setPredictions] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadModelStatus = async () => {
      setStatusLoading(true);
      setStatusError('');

      try {
        const response = await api.get('/disease-prediction/model-status');
        setModelStatus(response.data?.data || null);
      } catch (err) {
        setStatusError(err.response?.data?.message || 'Failed to load dataset and accuracy info');
      } finally {
        setStatusLoading(false);
      }
    };

    loadModelStatus();
  }, []);

  const handleInputChange = (field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const predictDisease = async () => {
    setLoading(true);
    setError('');
    setPredictions(null);

    try {
      const response = await api.post('/disease-prediction/predict-disease', {
        vitals: {
          bloodPressure: {
            systolic: parseFloat(form.systolic),
            diastolic: parseFloat(form.diastolic)
          },
          heartRate: parseFloat(form.heartRate),
          temperature: parseFloat(form.temperature),
          oxygenSaturation: parseFloat(form.oxygenSaturation),
          bmi: parseFloat(form.bmi)
        },
        wearable: {
          aqi: parseFloat(form.aqi),
          ambientTemp: parseFloat(form.ambientTemp),
          humidity: parseFloat(form.humidity),
          altitude: parseFloat(form.altitude),
          steps: parseFloat(form.steps),
          sleepHours: parseFloat(form.sleep),
          stressScore: parseFloat(form.stress)
        },
        labs: {
          cholesterol: {
            total: parseFloat(form.cholesterol),
            ldl: parseFloat(form.ldl),
            hdl: parseFloat(form.hdl)
          },
          bloodSugar: parseFloat(form.bloodSugar),
          hba1c: parseFloat(form.hba1c)
        },
        lifestyle: {
          age: parseInt(form.age),
          smoking: form.smoking,
          diabetesStatus: form.diabetes,
          familyHistory: form.familyHistory,
          activityLevel: form.activityLevel
        }
      });

      setPredictions(response.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Prediction failed');
    } finally {
      setLoading(false);
    }
  };

  const getRiskColor = (probability) => {
    if (probability >= 0.8) return { label: 'Critical', color: '#dc2626' };
    if (probability >= 0.6) return { label: 'High', color: '#ea580c' };
    if (probability >= 0.4) return { label: 'Moderate', color: '#f59e0b' };
    return { label: 'Low', color: '#10b981' };
  };

  return (
    <PatientPortal>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-3xl font-black text-white">Future Disease Prediction</h2>
          <p className="text-sm text-slate-400">Using AI + AQI + Temperature + Health Data</p>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-5">
            <div className="text-xs uppercase tracking-wide text-emerald-300 font-bold mb-2">Current Accuracy</div>
            <div className="text-4xl font-black text-white">
              {statusLoading ? '...' : modelStatus?.accuracy != null ? `${Math.round(modelStatus.accuracy * 100)}%` : 'N/A'}
            </div>
            <div className="text-sm text-emerald-100/80 mt-2">
              {modelStatus?.modelType || 'Train the model to see accuracy'}
            </div>
          </div>

          <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 p-5">
            <div className="text-xs uppercase tracking-wide text-cyan-300 font-bold mb-2">Active Dataset</div>
            <div className="text-lg font-bold text-white break-all">
              {statusLoading ? 'Loading...' : modelStatus?.activeDataset?.fileName || modelStatus?.datasetPath || 'Not trained yet'}
            </div>
            <div className="text-sm text-cyan-100/80 mt-2">
              {modelStatus?.activeDataset?.sizeLabel || 'No trained dataset connected'}
            </div>
          </div>

          <div className="rounded-2xl border border-violet-500/20 bg-violet-500/10 p-5">
            <div className="text-xs uppercase tracking-wide text-violet-300 font-bold mb-2">Dataset Files</div>
            <div className="text-4xl font-black text-white">
              {statusLoading ? '...' : modelStatus?.availableDatasets?.length ?? 0}
            </div>
            <div className="text-sm text-violet-100/80 mt-2">
              CSV datasets connected from the project `data` folder
            </div>
          </div>
        </div>

        {statusError && (
          <div className="bg-red-500/20 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl">
            {statusError}
          </div>
        )}

        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-lg font-bold text-white">Connected Dataset Files</h3>
              <p className="text-sm text-slate-400">All CSV datasets available for training inside the project.</p>
            </div>
            {modelStatus?.targetColumn ? (
              <div className="text-xs text-slate-400">
                Target: <span className="text-slate-200">{modelStatus.targetColumn}</span>
              </div>
            ) : null}
          </div>

          {statusLoading ? (
            <div className="text-slate-400 text-sm">Loading dataset files...</div>
          ) : modelStatus?.availableDatasets?.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {modelStatus.availableDatasets.map((dataset) => {
                const isActive = modelStatus.activeDataset?.path === dataset.path;
                return (
                  <div
                    key={dataset.path}
                    className={`rounded-xl border px-4 py-3 ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-slate-700 bg-slate-950/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm font-bold text-white break-all">{dataset.fileName}</div>
                      {isActive ? (
                        <span className="text-[10px] px-2 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                          Active
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-400 mt-2">Size: {dataset.sizeLabel}</div>
                    <div className="text-xs text-slate-500 mt-1 break-all">{dataset.path}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-slate-400 text-sm">No CSV datasets found in the project data folder.</div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {REQUIRED_PARAMETER_CARDS.map((card) => (
            <div
              key={card.title}
              className={`rounded-2xl border ${card.border} bg-gradient-to-br ${card.color} p-5`}
            >
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle size={16} className="text-emerald-400" />
                <h3 className="text-sm font-black text-white uppercase tracking-wide">{card.title}</h3>
              </div>
              <p className="text-xs text-slate-300 mb-4">{card.description}</p>
              <div className="space-y-2">
                {card.fields.map((field) => (
                  <div
                    key={field}
                    className="rounded-lg border border-white/10 bg-slate-950/30 px-3 py-2 text-sm text-slate-100"
                  >
                    {field}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          Prediction uses only real measurements. If any required field is missing, the backend will reject the prediction instead of guessing values. Example or random values are useful only for UI testing and do not represent medical accuracy.
        </div>

        {error && (
          <div className="bg-red-500/20 border border-red-500/30 text-red-400 px-4 py-3 rounded-xl">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Input Section */}
          <div className="lg:col-span-2 space-y-4">
            {/* Vitals */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Heart size={20} className="text-red-400" />
                Vital Signs
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <InputField
                  label="Systolic BP (mmHg)"
                  type="number"
                  value={form.systolic}
                  onChange={(v) => handleInputChange('systolic', v)}
                  min={80}
                  max={220}
                />
                <InputField
                  label="Diastolic BP (mmHg)"
                  type="number"
                  value={form.diastolic}
                  onChange={(v) => handleInputChange('diastolic', v)}
                  min={50}
                  max={140}
                />
                <InputField
                  label="Heart Rate (bpm)"
                  type="number"
                  value={form.heartRate}
                  onChange={(v) => handleInputChange('heartRate', v)}
                  min={30}
                  max={200}
                />
                <InputField
                  label="O₂ Saturation (%)"
                  type="number"
                  value={form.oxygenSaturation}
                  onChange={(v) => handleInputChange('oxygenSaturation', v)}
                  min={70}
                  max={100}
                />
                <InputField
                  label="Temperature (°C)"
                  type="number"
                  value={form.temperature}
                  onChange={(v) => handleInputChange('temperature', v)}
                  step="0.1"
                  min={35}
                  max={40}
                />
                <InputField
                  label="BMI"
                  type="number"
                  value={form.bmi}
                  onChange={(v) => handleInputChange('bmi', v)}
                  step="0.1"
                  min={10}
                  max={50}
                />
              </div>
            </div>

            {/* Labs */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <TrendingUp size={20} className="text-blue-400" />
                Lab Results
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <InputField
                  label="Total Cholesterol (mg/dL)"
                  type="number"
                  value={form.cholesterol}
                  onChange={(v) => handleInputChange('cholesterol', v)}
                  min={100}
                  max={400}
                />
                <InputField
                  label="LDL (mg/dL)"
                  type="number"
                  value={form.ldl}
                  onChange={(v) => handleInputChange('ldl', v)}
                  min={40}
                  max={300}
                />
                <InputField
                  label="HDL (mg/dL)"
                  type="number"
                  value={form.hdl}
                  onChange={(v) => handleInputChange('hdl', v)}
                  min={20}
                  max={120}
                />
                <InputField
                  label="Blood Sugar (mg/dL)"
                  type="number"
                  value={form.bloodSugar}
                  onChange={(v) => handleInputChange('bloodSugar', v)}
                  min={60}
                  max={400}
                />
                <InputField
                  label="HbA1c (%)"
                  type="number"
                  value={form.hba1c}
                  onChange={(v) => handleInputChange('hba1c', v)}
                  step="0.1"
                  min={4}
                  max={14}
                />
              </div>
            </div>

            {/* Environmental & Wearable */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800">
              <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Wind size={20} className="text-cyan-400" />
                Environmental & Wearable
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <InputField
                  label="AQI (Air Quality Index)"
                  type="number"
                  value={form.aqi}
                  onChange={(v) => handleInputChange('aqi', v)}
                  min={0}
                  max={500}
                />
                <InputField
                  label="Ambient Temp (°C)"
                  type="number"
                  value={form.ambientTemp}
                  onChange={(v) => handleInputChange('ambientTemp', v)}
                  step="0.1"
                  min={-10}
                  max={55}
                />
                <InputField
                  label="Humidity (%)"
                  type="number"
                  value={form.humidity}
                  onChange={(v) => handleInputChange('humidity', v)}
                  min={10}
                  max={100}
                />
                <InputField
                  label="Altitude (m)"
                  type="number"
                  value={form.altitude}
                  onChange={(v) => handleInputChange('altitude', v)}
                  step="50"
                  min={0}
                  max={5000}
                />
                <InputField
                  label="Daily Steps"
                  type="number"
                  value={form.steps}
                  onChange={(v) => handleInputChange('steps', v)}
                  step="100"
                  min={0}
                  max={50000}
                />
                <InputField
                  label="Sleep (hours)"
                  type="number"
                  value={form.sleep}
                  onChange={(v) => handleInputChange('sleep', v)}
                  step="0.5"
                  min={2}
                  max={12}
                />
              </div>
            </div>

            {/* Lifestyle */}
            <div className="p-6 rounded-2xl bg-slate-900/40 border border-slate-800">
              <h3 className="text-lg font-bold text-white mb-4">Lifestyle</h3>
              <div className="grid grid-cols-2 gap-4">
                <InputField
                  label="Age (years)"
                  type="number"
                  value={form.age}
                  onChange={(v) => handleInputChange('age', v)}
                  min={18}
                  max={100}
                />
                <select
                  value={form.smoking}
                  onChange={(e) => handleInputChange('smoking', e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                >
                  <option value="never">Never Smoked</option>
                  <option value="former">Former Smoker</option>
                  <option value="current">Current Smoker</option>
                </select>
                <select
                  value={form.diabetes}
                  onChange={(e) => handleInputChange('diabetes', e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm"
                >
                  <option value="no">No Diabetes</option>
                  <option value="pre">Pre-Diabetes</option>
                  <option value="yes">Type 2 Diabetes</option>
                </select>
                <label className="flex items-center gap-2 text-white text-sm bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.familyHistory}
                    onChange={(e) => handleInputChange('familyHistory', e.target.checked)}
                  />
                  Family History of Heart Disease
                </label>
              </div>
            </div>

            {/* Predict Button */}
            <motion.button
              onClick={predictDisease}
              disabled={loading}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full py-4 bg-gradient-to-r from-red-500 to-pink-500 text-white font-bold rounded-xl hover:shadow-lg disabled:opacity-50"
            >
              {loading ? '🔄 Analysing...' : '🎯 Predict Future Diseases'}
            </motion.button>
          </div>

          {/* Results Section */}
          <div className="lg:col-span-1">
            {predictions ? (
              <div className="sticky top-6 space-y-4">
                {/* Overall Risk */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-6 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700"
                >
                  <h4 className="text-sm font-bold text-slate-400 mb-2">OVERALL RISK</h4>
                  <div className="text-3xl font-black text-white mb-2">
                    {predictions.overallRisk}
                  </div>
                  <div className="text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-400 to-pink-600 mb-4">
                    {Math.round(predictions.probability * 100)}%
                  </div>
                </motion.div>

                {/* Top Threats */}
                <div className="space-y-3">
                  <h4 className="text-sm font-bold text-slate-400">TOP THREATS</h4>
                  {predictions.topThreats?.map((threat, idx) => {
                    const colors = DISEASE_COLORS[threat.name] || { bg: '#f3f4f6', border: '#d1d5db', text: '#6b7280' };
                    const riskColor = getRiskColor(threat.probability);
                    return (
                      <motion.div
                        key={`threat-${idx}`}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        style={{
                          backgroundColor: colors.bg,
                          borderColor: colors.border,
                          borderWidth: '1px'
                        }}
                        className="p-4 rounded-xl"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div style={{ color: colors.text }} className="font-bold capitalize">
                            {threat.name.replace(/([A-Z])/g, ' $1').trim()}
                          </div>
                          <div style={{ color: riskColor.color }} className="font-bold text-sm">
                            {riskColor.label}
                          </div>
                        </div>
                        <div className="w-full bg-gray-300 rounded-full h-2 mb-2">
                          <div
                            style={{
                              width: `${threat.risk}%`,
                              backgroundColor: riskColor.color
                            }}
                            className="h-2 rounded-full"
                          />
                        </div>
                        <div style={{ color: colors.text }} className="text-xs opacity-75">
                          Risk Score: {threat.risk.toFixed(0)}/100
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Recommendations */}
                {predictions.recommendations?.length > 0 && (
                  <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30">
                    <h5 className="text-sm font-bold text-blue-400 mb-3">💡 Recommendations</h5>
                    <ul className="space-y-2 text-xs text-blue-300">
                      {predictions.recommendations.slice(0, 5).map((rec, idx) => (
                        <li key={`rec-${idx}`} className="flex gap-2">
                          <ArrowRight size={14} className="flex-shrink-0 mt-0.5" />
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Save Indicator */}
                <div className="p-3 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-xs flex items-center gap-2">
                  <CheckCircle size={16} />
                  Saved to your health profile
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-800/50 border border-slate-700 text-center">
                <AlertTriangle size={32} className="mx-auto text-slate-500 mb-2 opacity-50" />
                <p className="text-slate-400 text-sm">Enter health data and click Predict to see disease risk analysis</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </PatientPortal>
  );
}

function InputField({ label, type = 'number', value, onChange, ...props }) {
  return (
    <div>
      <label className="block text-xs font-bold text-slate-400 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value)}
        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-slate-600"
        {...props}
      />
    </div>
  );
}
