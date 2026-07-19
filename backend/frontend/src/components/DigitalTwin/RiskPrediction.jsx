import React, { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, TrendingUp } from 'lucide-react';
import api from '../../api/api';

const CONDITIONS = [
  { id: 'atrialFibrillation', name: 'Atrial Fibrillation', color: '#3b82f6' },
  { id: 'acuteHeartFailure', currentId: 'heartFailure', name: 'Heart Failure', color: '#8b5cf6' },
  { id: 'myocardialInfarction', name: 'Myocardial Infarction', color: '#f97316' },
  { id: 'suddenCardiacDeath', name: 'Sudden Cardiac Death', color: '#ef4444' },
];

export default function RiskPrediction({ patientId, currentRisks }) {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedCondition, setSelectedCondition] = useState('atrialFibrillation');

  useEffect(() => {
    const fetchPredictions = async () => {
      try {
        setLoading(true);
        const response = await api.get(`/digital-twin/predict-decompensation/${patientId}`);
        setPayload(response.data?.data || null);
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load risk predictions');
      } finally {
        setLoading(false);
      }
    };
    if (patientId) fetchPredictions();
  }, [patientId]);

  const selected = CONDITIONS.find((condition) => condition.id === selectedCondition);
  const conditionData = payload?.predictions?.[selectedCondition] || null;
  const forecastData = useMemo(() => {
    if (!conditionData) return [];
    return [
      { time: 'Now', risk: Number(conditionData.riskScore || 0) },
      { time: '24h', risk: Number(conditionData.riskAt24h || 0) },
      { time: '48h', risk: Number(conditionData.riskAt48h || 0) },
      { time: '72h', risk: Number(conditionData.riskAt72h || 0) },
    ];
  }, [conditionData]);

  if (loading) {
    return <div className="glass-dark p-6 rounded-2xl text-cyan-300">Running token-metered forecast analysis...</div>;
  }

  if (error) {
    return (
      <div className="glass-dark p-6 border border-rose-500/40 rounded-2xl text-rose-200">
        <AlertTriangle className="inline w-5 h-5 mr-2" />{error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="glass-dark p-6 rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-xl font-bold text-gradient">72-Hour Heuristic Forecast</h3>
            <p className="text-xs text-amber-300 mt-1">Not clinically validated. Confidence represents input coverage, not diagnostic accuracy.</p>
          </div>
          {payload?.tokenReceipt && (
            <span className="text-xs text-cyan-300">{payload.tokenReceipt.tokensUsed} token used · {payload.tokenReceipt.tokensRemaining} left</span>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {CONDITIONS.map((condition) => {
            const currentKey = condition.currentId || condition.id;
            return (
              <button
                key={condition.id}
                onClick={() => setSelectedCondition(condition.id)}
                className={`p-4 rounded-xl border ${selectedCondition === condition.id ? 'border-cyan-400 bg-cyan-500/15' : 'border-slate-700'}`}
              >
                <div className="text-sm text-slate-300">{condition.name}</div>
                <div className="text-xl font-black mt-1" style={{ color: condition.color }}>
                  {Number(currentRisks?.[currentKey] || 0).toFixed(1)}%
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="glass-dark p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient mb-5 flex items-center gap-2">
          <TrendingUp className="w-5 h-5" /> {selected?.name}
        </h3>
        <ResponsiveContainer width="100%" height={340}>
          <AreaChart data={forecastData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="time" stroke="#94a3b8" />
            <YAxis domain={[0, 100]} stroke="#94a3b8" />
            <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: `1px solid ${selected?.color}` }} />
            <Area dataKey="risk" stroke={selected?.color} fill={selected?.color} fillOpacity={0.2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Metric label="Current" value={forecastData[0]?.risk} />
        <Metric label="Peak in window" value={forecastData.length ? Math.max(...forecastData.map((point) => point.risk)) : null} />
        <Metric label="Input coverage" value={payload?.dataQuality?.completeness} />
      </div>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="glass-dark p-5 rounded-xl">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-3xl text-cyan-300 font-black mt-2">{value == null ? 'N/A' : `${Number(value).toFixed(1)}%`}</div>
    </div>
  );
}
