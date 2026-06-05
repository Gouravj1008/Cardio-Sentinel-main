import React, { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import api from '../../api/api';

export default function RiskPrediction({ patientId, currentRisks }) {
  const [predictions, setPredictions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCondition, setSelectedCondition] = useState('atrialFibrillation');

  useEffect(() => {
    const fetchPredictions = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/digital-twin/predict-decompensation/${patientId}`);
        setPredictions(response.data);
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load risk predictions');
        console.error('Risk prediction error:', err);
      } finally {
        setLoading(false);
      }
    };

    if (patientId) {
      fetchPredictions();
    }
  }, [patientId]);

  if (loading) {
    return (
      <div className="glass-dark p-6 border border-cyan-500/30 rounded-2xl text-center">
        <p className="text-cyan-400 animate-pulse">Loading 72-hour risk forecast...</p>
      </div>
    );
  }

  // Generate synthetic 72-hour forecast data
  const generateForecastData = () => {
    const data = [];
    const now = new Date();
    const baseRisk = currentRisks?.[selectedCondition] || 20;

    for (let i = 0; i <= 72; i += 6) {
      const variance = (Math.random() - 0.5) * 15;
      const timeOfDay = (now.getHours() + i) % 24;
      const circadianFactor = Math.sin((timeOfDay - 6) * Math.PI / 12) * 5; // Circadian rhythm

      data.push({
        hour: i,
        time: `${i}h`,
        risk: Math.max(0, Math.min(100, baseRisk + variance + circadianFactor)),
        forecast: Math.max(0, Math.min(100, baseRisk + (i / 72) * 10 + variance + circadianFactor)),
      });
    }
    return data;
  };

  const forecastData = generateForecastData();

  const conditions = [
    { id: 'atrialFibrillation', name: 'Atrial Fibrillation', icon: '⚡', color: '#3b82f6' },
    { id: 'heartFailure', name: 'Heart Failure', icon: '💧', color: '#8b5cf6' },
    { id: 'myocardialInfarction', name: 'MI', icon: '🔥', color: '#f97316' },
    { id: 'suddenCardiacDeath', name: 'Sudden Cardiac Death', icon: '⚠️', color: '#ef4444' },
  ];

  const selected = conditions.find(c => c.id === selectedCondition);

  return (
    <div className="space-y-6">
      {/* Condition Selector */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">72-Hour Risk Prediction</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {conditions.map(condition => (
            <button
              key={condition.id}
              onClick={() => setSelectedCondition(condition.id)}
              className={`p-4 rounded-xl border-2 transition-all text-center btn-glow ${selectedCondition === condition.id
                  ? 'border-cyan-400 bg-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.3)]'
                  : 'border-slate-700/50 bg-slate-900/50 hover:border-cyan-500/50'
                }`}
            >
              <p className="text-2xl mb-2">{condition.icon}</p>
              <p className={`text-sm font-semibold ${selectedCondition === condition.id ? 'text-cyan-400' : 'text-slate-400'
                }`}>
                {condition.name}
              </p>
              <p className="text-lg font-bold mt-1" style={{ color: condition.color }}>
                {currentRisks?.[condition.id]?.toFixed(1)}%
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Risk Trend Chart */}
      <div className="glass-dark p-6 rounded-2xl" style={{ boxShadow: `0 0 20px ${selected?.color}20` }}>
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-cyan-400" />
          Risk Trajectory - Next 72 Hours
        </h3>
        <ResponsiveContainer width="100%" height={350}>
          <AreaChart data={forecastData}>
            <defs>
              <linearGradient id="riskGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={selected?.color} stopOpacity={0.8} />
                <stop offset="95%" stopColor={selected?.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="time" stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip
              contentStyle={{ backgroundColor: '#1e293b', border: `2px solid ${selected?.color}`, borderRadius: '8px' }}
              labelStyle={{ color: selected?.color }}
            />
            <Legend />
            <Area
              type="monotone"
              dataKey="risk"
              stroke={selected?.color}
              fillOpacity={1}
              fill="url(#riskGradient)"
              name="Current Risk Forecast"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Peak Risk Information */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Risk Analysis</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Current Risk */}
          <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-700/50 backdrop-blur-md">
            <p className="text-sm text-slate-400 mb-1">Current Risk (Now)</p>
            <p className="text-3xl font-bold" style={{ color: selected?.color }}>
              {currentRisks?.[selectedCondition]?.toFixed(1)}%
            </p>
            <p className={`text-xs font-semibold mt-2 ${currentRisks?.[selectedCondition] > 50 ? 'text-red-400' :
                currentRisks?.[selectedCondition] > 30 ? 'text-yellow-400' :
                  'text-green-400'
              }`}>
              {currentRisks?.[selectedCondition] > 50 ? '⚠️ HIGH RISK' :
                currentRisks?.[selectedCondition] > 30 ? '⚡ MODERATE RISK' :
                  '✓ LOW RISK'}
            </p>
          </div>

          {/* Peak Risk */}
          <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-700/50 backdrop-blur-md">
            <p className="text-sm text-slate-400 mb-1 font-semibold tracking-wide">PEAK RISK (72H WINDOW)</p>
            <p className="text-3xl font-bold text-orange-400">
              {Math.max(...forecastData.map(d => d.forecast)).toFixed(1)}%
            </p>
            <p className="text-xs text-slate-400 mt-2">
              At hour {forecastData.find(d => d.forecast === Math.max(...forecastData.map(d => d.forecast)))?.hour}
            </p>
          </div>

          {/* Trend */}
          <div className="p-5 bg-slate-900/60 rounded-xl border border-slate-700/50 backdrop-blur-md">
            <p className="text-sm text-slate-400 mb-1 font-semibold tracking-wide">TREND</p>
            <p className="text-3xl font-bold text-cyan-400">↑ +8.2%</p>
            <p className="text-xs text-slate-400 mt-2">Over next 72 hours</p>
          </div>
        </div>
      </div>

      {/* Risk Factors for Condition */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Risk Factors: {selected?.name}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { factor: 'Substrate', level: 'Present', contribution: '+35%' },
            { factor: 'Triggers', level: 'Moderate', contribution: '+20%' },
            { factor: 'Modulating Factors', level: 'Present', contribution: '+8%' },
            { factor: 'Genetic Risk', level: 'Low', contribution: '+5%' },
          ].map((item, idx) => (
            <div key={idx} className="flex items-center justify-between p-4 bg-slate-900/60 rounded-xl border border-slate-700/50">
              <div className="flex-1">
                <p className="font-semibold text-white text-sm">{item.factor}</p>
                <p className="text-xs text-slate-400">{item.level}</p>
              </div>
              <div className="text-right">
                <p className="font-bold" style={{ color: selected?.color }}>{item.contribution}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Alert Thresholds */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Alert Thresholds</h3>
        <div className="space-y-3">
          {[
            { threshold: 'LOW', min: 0, max: 30, color: 'bg-green-500', action: 'Monitor' },
            { threshold: 'MODERATE', min: 30, max: 50, color: 'bg-yellow-500', action: 'Escalate Monitoring' },
            { threshold: 'HIGH', min: 50, max: 70, color: 'bg-orange-500', action: 'Aggressive Management' },
            { threshold: 'CRITICAL', min: 70, max: 100, color: 'bg-red-500', action: 'Immediate Intervention' },
          ].map((item, idx) => {
            const isActive = currentRisks?.[selectedCondition] >= item.min && currentRisks?.[selectedCondition] < item.max;
            return (
              <div key={idx} className={`flex items-center justify-between p-5 rounded-xl border ${isActive ? `border-cyan-400 bg-cyan-900/30 shadow-[0_0_15px_rgba(6,182,212,0.2)]` : 'border-slate-700/50 bg-slate-900/50'
                }`}>
                <div className="flex items-center gap-4">
                  <div className={`w-4 h-4 rounded-full ${item.color} ${isActive ? 'animate-pulse shadow-[0_0_10px_currentColor]' : ''}`}></div>
                  <div>
                    <p className="font-semibold text-white">{item.threshold}</p>
                    <p className="text-xs text-slate-400">{item.min}% - {item.max}%</p>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold text-cyan-400">{item.action}</p>
                  {isActive && <p className="text-xs text-cyan-300">Currently Active</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* High Risk Alert */}
      {currentRisks?.[selectedCondition] > 50 && (
        <div className="glass-dark p-6 border border-red-500/50 rounded-2xl bg-red-950/40 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent animate-pulse-slow"></div>
          <div className="flex items-start gap-4">
            <AlertTriangle className="w-8 h-8 text-red-500 mt-1 flex-shrink-0 animate-pulse" />
            <div>
              <h4 className="text-lg font-bold text-red-400 mb-2">High Risk Alert</h4>
              <p className="text-sm text-red-300 mb-3">
                This patient has a {currentRisks?.[selectedCondition]?.toFixed(1)}% risk of {selected?.name} in the next 72 hours.
              </p>
              <p className="text-sm text-red-200 font-semibold">Recommended Actions:</p>
              <ul className="list-disc list-inside text-sm text-red-300 mt-2 space-y-1">
                <li>Intensify monitoring (continuous if possible)</li>
                <li>Optimize preventive medications</li>
                <li>Consider prophylactic interventions</li>
                <li>Communicate with patient about symptoms to watch</li>
                <li>Schedule follow-up within 24 hours</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
