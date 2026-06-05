import React, { useState, useEffect } from 'react';
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Bar } from 'recharts';
import api from '../../api/api';
import LoadingState from '../LoadingState';

export default function SystemMetrics({ metrics, riskScores }) {
  const [chartData, setChartData] = useState([]);
  const [timeRange, setTimeRange] = useState(24); // hours

  useEffect(() => {
    // Generate synthetic historical data for visualization
    if (metrics) {
      const data = Array.from({ length: 24 }, (_, i) => {
        const hour = i;
        const variance = (Math.random() - 0.5) * 10;
        return {
          time: `${hour}h`,
          heartRate: metrics.heartRate + variance,
          systolicBP: metrics.systolic + variance,
          diastolicBP: metrics.diastolic - variance,
          oxygenLevel: metrics.oxygenLevel + (Math.random() - 0.5) * 2,
          stressScore: Math.random() * 100,
        };
      });
      setChartData(data);
    }
  }, [metrics]);

  return (
    <div className="space-y-6">
      {/* Model Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {[
          { name: 'Electrical', icon: '⚡', metric: 'QT Interval', value: '410ms', status: '✓' },
          { name: 'Hemodynamic', icon: '💧', metric: 'Cardiac Output', value: '5.2 L/min', status: '✓' },
          { name: 'Mechanical', icon: '💪', metric: 'Ejection Fraction', value: `${metrics?.ejectionFraction || '40'}%`, status: '✓' },
          { name: 'Autonomic', icon: '🧠', metric: 'HRV (SDNN)', value: '48ms', status: '✓' },
          { name: 'Integration', icon: '🔄', metric: 'Overall Health', value: 'Stable', status: '✓' },
        ].map((model, idx) => (
          <div key={idx} className="glass-dark card-hover p-5 border border-cyan-500/30 rounded-2xl">
            <div className="text-3xl mb-3 animate-pulse">{model.icon}</div>
            <p className="text-sm font-bold tracking-wider text-slate-400 uppercase">{model.name}</p>
            <p className="text-xs text-slate-500 mt-1 uppercase">{model.metric}</p>
            <p className="text-xl font-bold text-cyan-400 text-shadow-glow mt-3">{model.value}</p>
          </div>
        ))}
      </div>

      {/* Heart Rate Trend */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Heart Rate Trend (24h)</h3>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorHR" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.8} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="time" stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip
              contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #06b6d4', borderRadius: '8px' }}
              labelStyle={{ color: '#06b6d4' }}
            />
            <Area type="monotone" dataKey="heartRate" stroke="#06b6d4" fillOpacity={1} fill="url(#colorHR)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Blood Pressure Tracking */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Blood Pressure (Systolic/Diastolic)</h3>
        <ResponsiveContainer width="100%" height={300}>
          <ComposedChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="time" stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip
              contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #06b6d4', borderRadius: '8px' }}
              labelStyle={{ color: '#06b6d4' }}
            />
            <Legend />
            <Line type="monotone" dataKey="systolicBP" stroke="#ef4444" strokeWidth={2} />
            <Line type="monotone" dataKey="diastolicBP" stroke="#06b6d4" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Oxygen & Stress Levels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-dark card-hover p-6 rounded-2xl">
          <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Oxygen Level Trend</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #06b6d4', borderRadius: '8px' }}
                labelStyle={{ color: '#06b6d4' }}
              />
              <Line type="monotone" dataKey="oxygenLevel" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="glass-dark card-hover p-6 rounded-2xl">
          <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Stress Score Variation</h3>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="colorStress" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip
                contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #06b6d4', borderRadius: '8px' }}
                labelStyle={{ color: '#06b6d4' }}
              />
              <Area type="monotone" dataKey="stressScore" stroke="#f59e0b" fillOpacity={1} fill="url(#colorStress)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Risk Score Comparison */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Risk Score Breakdown</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { condition: 'Atrial Fibrillation', score: riskScores?.atrialFibrillation || 0, color: 'bg-blue-500' },
            { condition: 'Heart Failure', score: riskScores?.heartFailure || 0, color: 'bg-purple-500' },
            { condition: 'Myocardial Infarction', score: riskScores?.myocardialInfarction || 0, color: 'bg-orange-500' },
            { condition: 'Sudden Cardiac Death', score: riskScores?.suddenCardiacDeath || 0, color: 'bg-red-500' },
          ].map((item, idx) => (
            <div key={idx} className="p-5 bg-slate-900/60 rounded-xl border border-slate-700/50 backdrop-blur-md">
              <p className="text-sm font-bold tracking-wide text-slate-400 mb-4">{item.condition}</p>
              <div className="relative h-32 flex items-center justify-center">
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className={`w-28 h-28 rounded-full ${item.color} opacity-20 animate-pulse`}></div>
                </div>
                <div className="relative z-10 text-center">
                  <p className="text-2xl font-bold text-white">{item.score.toFixed(1)}%</p>
                  <p className={`text-xs font-semibold ${item.score > 50 ? 'text-red-400' : item.score > 30 ? 'text-yellow-400' : 'text-green-400'
                    }`}>
                    {item.score > 50 ? 'HIGH' : item.score > 30 ? 'MODERATE' : 'LOW'}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
