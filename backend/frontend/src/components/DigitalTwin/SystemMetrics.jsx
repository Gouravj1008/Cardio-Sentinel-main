import React, { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../../api/api';

export default function SystemMetrics({ patientId, metrics, riskScores }) {
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const response = await api.get(`/wearable/history/${patientId}?hours=24&limit=96`);
        const rows = Array.isArray(response.data?.data) ? response.data.data : [];
        setChartData(rows.slice().reverse().map((row) => ({
          time: new Date(row.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          heartRate: row.heartRate ?? null,
          oxygenLevel: row.oxygenSaturation ?? null,
          stressScore: row.stressScore ?? null,
        })));
      } catch {
        setChartData([]);
      }
    };
    if (patientId) loadHistory();
  }, [patientId]);

  const cards = [
    ['Heart Rate', metrics?.heartRate != null ? `${metrics.heartRate} bpm` : 'Unavailable'],
    ['Blood Pressure', metrics?.systolic != null ? `${metrics.systolic}/${metrics.diastolic} mmHg` : 'Unavailable'],
    ['SpO2', metrics?.oxygenLevel != null ? `${metrics.oxygenLevel}%` : 'Unavailable'],
    ['Ejection Fraction', metrics?.ejectionFraction != null ? `${metrics.ejectionFraction}%` : 'Estimated'],
    ['Model Type', 'Heuristic'],
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        {cards.map(([label, value]) => (
          <div key={label} className="glass-dark p-5 border border-cyan-500/30 rounded-2xl">
            <p className="text-xs font-bold text-slate-400 uppercase">{label}</p>
            <p className="text-xl font-bold text-cyan-300 mt-3">{value}</p>
          </div>
        ))}
      </div>

      {chartData.length === 0 ? (
        <div className="glass-dark p-8 rounded-2xl text-slate-400">No measured wearable history is available for this period.</div>
      ) : (
        <>
          <Chart title="Measured Heart Rate (24h)">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="time" stroke="#94a3b8" />
              <YAxis stroke="#94a3b8" />
              <Tooltip contentStyle={{ backgroundColor: '#0f172a' }} />
              <Area dataKey="heartRate" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.15} />
            </AreaChart>
          </Chart>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Chart title="Measured Oxygen Saturation">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a' }} />
                <Line dataKey="oxygenLevel" stroke="#10b981" dot={false} />
              </LineChart>
            </Chart>
            <Chart title="Measured Stress Score">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="time" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ backgroundColor: '#0f172a' }} />
                <Area dataKey="stressScore" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.15} />
              </AreaChart>
            </Chart>
          </div>
        </>
      )}

      <div className="glass-dark p-6 rounded-2xl">
        <h3 className="text-lg font-bold text-white mb-4">Heuristic Risk Scores</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ['Atrial Fibrillation', riskScores?.atrialFibrillation],
            ['Heart Failure', riskScores?.heartFailure],
            ['Myocardial Infarction', riskScores?.myocardialInfarction],
            ['Sudden Cardiac Death', riskScores?.suddenCardiacDeath],
          ].map(([label, score]) => (
            <div key={label} className="p-4 border border-slate-700 rounded-xl">
              <div className="text-xs text-slate-400">{label}</div>
              <div className="text-2xl text-cyan-300 font-black mt-2">{Number(score || 0).toFixed(1)}%</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Chart({ title, children }) {
  return (
    <div className="glass-dark p-6 rounded-2xl">
      <h3 className="text-lg font-bold text-white mb-5">{title}</h3>
      <ResponsiveContainer width="100%" height={280}>{children}</ResponsiveContainer>
    </div>
  );
}
