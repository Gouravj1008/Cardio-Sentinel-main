import React, { useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import api from '../../api/api';

export default function ClinicalRecommendations({ patientId, recommendations = [], validation }) {
  const [message, setMessage] = useState('');

  const generateReport = async () => {
    try {
      const response = await api.get(`/digital-twin/report/${patientId}?format=json`);
      const blob = new Blob([JSON.stringify(response.data?.data || {}, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `digital-twin-${patientId}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage(`Report generated. ${response.data?.data?.tokenReceipt?.tokensRemaining ?? 0} tokens remaining.`);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Report generation failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-dark p-6 rounded-2xl border border-amber-400/30">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-amber-300" />
          <div>
            <h3 className="text-xl font-bold text-amber-200">Decision-Support Recommendations</h3>
            <p className="text-sm text-amber-100/80 mt-1">
              {validation?.status === 'not_clinically_validated'
                ? 'This heuristic simulation is not clinically validated and must not prescribe or change medication.'
                : 'A licensed clinician must review every recommendation.'}
            </p>
          </div>
        </div>
      </div>

      {recommendations.length === 0 ? (
        <div className="glass-dark p-8 rounded-2xl text-slate-400">
          No patient-specific recommendation threshold was triggered by the current analysis.
        </div>
      ) : (
        recommendations.map((group, index) => (
          <div key={`${group.condition}-${index}`} className="glass-dark p-6 rounded-2xl">
            <div className="flex justify-between gap-3">
              <h4 className="text-lg font-bold text-white">{group.condition}</h4>
              <span className="text-xs text-amber-300">{group.urgency}</span>
            </div>
            <div className="text-sm text-slate-400 mt-1">Heuristic risk: {Number(group.risk || 0).toFixed(1)}%</div>
            <ul className="mt-4 space-y-2">
              {(group.recommendations || []).map((item) => (
                <li key={item} className="text-sm text-slate-200 border-l-2 border-cyan-400 pl-3">{item}</li>
              ))}
            </ul>
          </div>
        ))
      )}

      <button onClick={generateReport} className="px-5 py-3 rounded-xl bg-cyan-500 text-slate-950 font-black flex items-center gap-2">
        <Download size={16} /> Generate JSON Analysis Report (1 token)
      </button>
      {message && <div className="text-sm text-slate-300">{message}</div>}
    </div>
  );
}
