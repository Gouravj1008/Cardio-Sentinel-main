import React, { useCallback, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AlertCircle, Heart, Zap, Droplets, Wind, ArrowLeft } from 'lucide-react';
import api from '../api/api';
import { io } from 'socket.io-client';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import TwinVisualization from '../components/DigitalTwin/TwinVisualization';
import SystemMetrics from '../components/DigitalTwin/SystemMetrics';
import MedicationSimulator from '../components/DigitalTwin/MedicationSimulator';
import RiskPrediction from '../components/DigitalTwin/RiskPrediction';
import ScenarioComparison from '../components/DigitalTwin/ScenarioComparison';
import ClinicalRecommendations from '../components/DigitalTwin/ClinicalRecommendations';
import { SOCKET_BASE_URL } from '../utils/runtimeConfig';

export default function DigitalTwinDashboard() {
  const { patientId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [twinData, setTwinData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStatus = useCallback(async () => {
    const statusResponse = await api.get(`/digital-twin/status/${patientId}`);
    const statusPayload = statusResponse?.data?.data || {};
    setTwinData((prev) => ({
      ...(prev || {}),
      initialized: true,
      twin: {
        id: statusPayload.digitalTwinId,
        lastUpdated: statusPayload.lastUpdated,
      },
      metrics: statusPayload.currentMetrics || {},
      riskScores: {
        atrialFibrillation: Number(statusPayload.riskScores?.atrialFibrillationRisk || 0),
        heartFailure: Number(statusPayload.riskScores?.heartFailureRisk || 0),
        myocardialInfarction: Number(statusPayload.riskScores?.miRisk || 0),
        suddenCardiacDeath: Number(statusPayload.riskScores?.scdRisk || 0),
        overallRisk: Number(statusPayload.riskScores?.overallRisk || 0),
      },
      recommendations: Array.isArray(statusPayload.recommendations) ? statusPayload.recommendations : [],
      dataQuality: statusPayload.dataQuality || null,
      validation: statusPayload.validation || null,
      subscription: statusPayload.subscription || null,
      timestamp: new Date(),
    }));
  }, [patientId]);

  // Fetch Digital Twin data on component mount
  useEffect(() => {
    const fetchTwinData = async () => {
      try {
        setLoading(true);

        const rawUser = localStorage.getItem('user');
        const user = rawUser ? JSON.parse(rawUser) : null;
        if (user?.role === 'patient') {
          const ownId = String(user?._id || user?.id || '');
          if (ownId && ownId !== String(patientId)) {
            setError('You are not authorized to view another patient digital twin');
            setLoading(false);
            return;
          }
        }

        // Initialize Digital Twin for patient
        const initResponse = await api.post(`/digital-twin/initialize/${patientId}`);

        if (initResponse.data?.success) {
          await loadStatus();
        }
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load Digital Twin');
        console.error('Digital Twin Error:', err);
      } finally {
        setLoading(false);
      }
    };

    if (patientId) {
      fetchTwinData();
    }
  }, [patientId, loadStatus]);

  // Refresh data periodically
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        await loadStatus();
      } catch (err) {
        console.error('Failed to refresh Digital Twin data:', err);
      }
    }, 15000); // Refresh every 15 seconds

    return () => clearInterval(interval);
  }, [patientId, loadStatus]);

  useEffect(() => {
    if (!patientId) return;
    const socket = io(SOCKET_BASE_URL);
    socket.on('connect', () => {
      socket.emit('subscribe:patient', patientId);
    });

    const refreshOnLive = () => {
      loadStatus().catch(() => { });
    };

    socket.on('wearable_update', refreshOnLive);
    socket.on('live_data_update', refreshOnLive);

    return () => {
      socket.off('wearable_update', refreshOnLive);
      socket.off('live_data_update', refreshOnLive);
      socket.disconnect();
    };
  }, [patientId, loadStatus]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  return (
    <div className="min-h-screen mesh-gradient p-6">
      {/* Header */}
      <div className="mb-8 glass-dark p-6 rounded-2xl relative">
        <button
          onClick={() => navigate('/dashboard')}
          className="absolute -top-4 -left-4 md:top-6 md:left-6 flex items-center gap-2 px-4 py-2 bg-slate-900 border border-cyan-500/50 hover:bg-slate-800 text-cyan-400 font-semibold rounded-lg transition-all btn-glow shadow-[0_0_15px_rgba(6,182,212,0.3)] z-10"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>
        <div className="flex items-center justify-between md:ml-40 mt-6 md:mt-0">
          <div>
            <h1 className="text-4xl font-bold text-gradient ai-glow-text flex items-center gap-3">
              <Heart className="w-10 h-10 text-red-500 animate-pulse" />
              Digital Twin Heart Simulation
            </h1>
            <p className="text-slate-400 mt-2 font-mono text-sm">
              PATIENT ID: <span className="text-cyan-400 font-semibold">{patientId}</span> |
              LAST SYNC: {twinData?.timestamp?.toLocaleTimeString()}
            </p>
          </div>
          <div className="text-right">
            <div className="inline-block px-4 py-2 bg-green-500/10 border border-green-500/50 rounded-lg animate-pulse-slow">
              <p className="text-green-400 font-semibold tracking-widest text-sm text-shadow-glow">SYSTEM ACTIVE</p>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              {twinData?.subscription?.plan?.name || 'Explorer'} · {twinData?.subscription?.tokens?.remaining ?? 0} analysis tokens
            </p>
          </div>
        </div>
      </div>

      {/* Risk Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {[
          { icon: Zap, label: 'AF Risk (24h)', value: `${twinData?.riskScores?.atrialFibrillation?.toFixed(1) || 'N/A'}%`, color: 'blue' },
          { icon: Droplets, label: 'HF Risk (24h)', value: `${twinData?.riskScores?.heartFailure?.toFixed(1) || 'N/A'}%`, color: 'purple' },
          { icon: Wind, label: 'MI Risk (24h)', value: `${twinData?.riskScores?.myocardialInfarction?.toFixed(1) || 'N/A'}%`, color: 'orange' },
          { icon: AlertCircle, label: 'SCD Risk (24h)', value: `${twinData?.riskScores?.suddenCardiacDeath?.toFixed(1) || 'N/A'}%`, color: 'red' },
        ].map((item, idx) => {
          const colorClasses = {
            blue: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
            purple: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
            orange: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
            red: 'text-red-400 bg-red-500/10 border-red-500/30',
          };
          return (
            <div key={idx} className={`glass-dark card-hover p-4 border ${colorClasses[item.color]} rounded-2xl`}>
              <div className="flex items-center gap-3">
                <item.icon className="w-6 h-6 animate-float" />
                <div>
                  <p className="text-sm font-bold tracking-wider text-slate-400 uppercase">{item.label}</p>
                  <p className="text-2xl font-bold text-shadow-glow">{item.value}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {[
          { id: 'overview', label: '📊 Overview', icon: '📊' },
          { id: 'visualization', label: '💓 Virtual Heart', icon: '💓' },
          { id: 'metrics', label: '📈 Systems Metrics', icon: '📈' },
          { id: 'medication', label: '💊 Medication Sim', icon: '💊' },
          { id: 'prediction', label: '🔮 72h Forecast', icon: '🔮' },
          { id: 'scenarios', label: '⚖️ Treatment Compare', icon: '⚖️' },
          { id: 'recommendations', label: '✓ Recommendations', icon: '✓' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-6 py-3 rounded-xl font-bold tracking-wide whitespace-nowrap transition-all btn-glow ${activeTab === tab.id
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.5)]'
              : 'glass-dark text-slate-400 hover:text-white hover:border-cyan-400/50'
              }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="space-y-6">
        {activeTab === 'overview' && (
          <OverviewTab twinData={twinData} />
        )}
        {activeTab === 'visualization' && (
          <TwinVisualization patientId={patientId} metrics={twinData?.metrics} />
        )}
        {activeTab === 'metrics' && (
          <SystemMetrics patientId={patientId} metrics={twinData?.metrics} riskScores={twinData?.riskScores} />
        )}
        {activeTab === 'medication' && (
          <MedicationSimulator patientId={patientId} onSimulationComplete={() => setActiveTab('overview')} />
        )}
        {activeTab === 'prediction' && (
          <RiskPrediction patientId={patientId} currentRisks={twinData?.riskScores} />
        )}
        {activeTab === 'scenarios' && (
          <ScenarioComparison patientId={patientId} />
        )}
        {activeTab === 'recommendations' && (
          <ClinicalRecommendations patientId={patientId} recommendations={twinData?.recommendations} validation={twinData?.validation} />
        )}
      </div>
    </div>
  );
}

// Overview Tab Component
function OverviewTab({ twinData }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Virtual Heart Status */}
      <div className="lg:col-span-2">
        <div className="glass-dark card-hover p-6 rounded-2xl">
          <h2 className="text-xl font-bold text-gradient ai-glow-text mb-4">Virtual Heart Model Status</h2>
          <div className="space-y-3">
            {[
              { name: 'Electrical Model', fields: ['heartRate'] },
              { name: 'Hemodynamic Model', fields: ['systolicBP', 'diastolicBP'] },
              { name: 'Mechanical Model', fields: ['ejectionFraction'] },
              { name: 'Oxygenation Model', fields: ['oxygenLevel'] },
              { name: 'Integration Model', fields: ['heartRate', 'systolicBP', 'diastolicBP', 'oxygenLevel', 'ejectionFraction'] },
            ].map((model, idx) => {
              const measured = model.fields.filter((field) => twinData?.dataQuality?.measuredFields?.includes(field)).length;
              const coverage = Math.round((measured / model.fields.length) * 100);
              return (
              <div key={idx} className="flex items-center justify-between p-3 bg-slate-800/50 rounded">
                <div>
                  <p className="font-semibold text-white">{model.name}</p>
                  <p className="text-sm text-slate-400">Status: {coverage > 0 ? 'Patient data available' : 'Using estimates'}</p>
                </div>
                <div className="text-right">
                  <p className="text-green-400 font-bold">{coverage}%</p>
                  <p className="text-xs text-slate-400">Measured input coverage</p>
                </div>
              </div>
            )})}
            <div className="p-3 rounded bg-amber-500/10 border border-amber-400/30 text-amber-200 text-sm">
              Validation: Not clinically validated. Coverage is not diagnostic accuracy.
            </div>
          </div>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h2 className="text-xl font-bold text-gradient ai-glow-text mb-4">Key Metrics</h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between py-2 border-b border-slate-700">
            <span className="text-slate-400">Heart Rate</span>
            <span className="text-cyan-400 font-bold">{twinData?.metrics?.heartRate || 'N/A'} bpm</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-700">
            <span className="text-slate-400">Blood Pressure</span>
            <span className="text-cyan-400 font-bold">{twinData?.metrics?.systolic}/{twinData?.metrics?.diastolic || 'N/A'} mmHg</span>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-700">
            <span className="text-slate-400">O2 Saturation</span>
            <span className="text-cyan-400 font-bold">{twinData?.metrics?.oxygenLevel || 'N/A'}%</span>
          </div>
          <div className="flex justify-between py-2">
            <span className="text-slate-400">EF Estimate</span>
            <span className="text-cyan-400 font-bold">{twinData?.metrics?.ejectionFraction || 'N/A'}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
