import React, { useState } from 'react';
import { AlertCircle, Loader } from 'lucide-react';
import api from '../../api/api';

const INITIAL_SCENARIOS = [
  { id: 1, name: 'Current Therapy', medications: ['Lisinopril 10mg', 'Carvedilol 12.5mg'], selected: true },
  { id: 2, name: 'Intensified Therapy', medications: ['Lisinopril 20mg', 'Carvedilol 25mg'], selected: true },
  { id: 3, name: 'Alternative Approach', medications: ['Enalapril 10mg', 'Metoprolol 50mg'], selected: false },
];

export default function ScenarioComparison({ patientId }) {
  const [scenarios, setScenarios] = useState(INITIAL_SCENARIOS);
  const [comparing, setComparing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const handleCompare = async () => {
    try {
      setComparing(true);
      setError(null);
      const response = await api.post(`/digital-twin/compare-scenarios/${patientId}`, {
        scenarios: scenarios.filter((scenario) => scenario.selected),
      });
      setResults(response.data?.data || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Comparison failed');
    } finally {
      setComparing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="glass-dark p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient mb-2">Treatment Scenario Comparison</h3>
        <p className="text-sm text-amber-300 mb-5">Heuristic comparison only. It does not estimate real mortality, cost, or life expectancy.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {scenarios.map((scenario) => (
            <button
              key={scenario.id}
              onClick={() => setScenarios((current) => current.map((item) => item.id === scenario.id ? { ...item, selected: !item.selected } : item))}
              className={`text-left p-5 rounded-xl border ${scenario.selected ? 'border-cyan-400 bg-cyan-500/10' : 'border-slate-700'}`}
            >
              <div className="text-white font-bold">{scenario.name}</div>
              {scenario.medications.map((medication) => <div key={medication} className="text-xs text-slate-400 mt-2">{medication}</div>)}
            </button>
          ))}
        </div>
        {error && <div className="mt-4 text-rose-300 flex gap-2"><AlertCircle size={18} />{error}</div>}
        <button
          onClick={handleCompare}
          disabled={comparing || scenarios.filter((scenario) => scenario.selected).length < 2}
          className="mt-5 w-full p-4 rounded-xl bg-cyan-500 disabled:bg-slate-700 text-slate-950 font-black"
        >
          {comparing ? <><Loader className="inline w-5 h-5 animate-spin mr-2" />Analyzing</> : 'Compare Selected Scenarios (3 tokens)'}
        </button>
      </div>

      {results && (
        <div className="glass-dark p-6 rounded-2xl">
          <div className="flex justify-between gap-3 mb-5">
            <h3 className="text-xl font-bold text-white">Returned Heuristic Results</h3>
            <span className="text-xs text-cyan-300">{results.tokenReceipt?.tokensRemaining ?? 0} tokens left</span>
          </div>
          <div className="space-y-3">
            {(results.scenarios || []).map((scenario, index) => (
              <div key={`${scenario.scenarioName}-${index}`} className="p-4 rounded-xl border border-slate-700">
                <div className="flex justify-between">
                  <strong className="text-white">{index + 1}. {scenario.scenarioName}</strong>
                  <span className="text-cyan-300">QOL heuristic {scenario.qualityOfLifeScore}</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3 text-xs text-slate-300">
                  <span>Risk reduction: {scenario.riskReduction}%</span>
                  <span>Hospitalization index: {scenario.hospitalizedRiskReduction}%</span>
                  <span>Mortality index: {scenario.mortortalityReduction}%</span>
                  <span>Adherence: {Math.round(Number(scenario.expectedAdherence || 0) * 100)}%</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-sm text-amber-200">Top heuristic scenario: {results.recommendation || 'None'}. Clinician review is required.</div>
        </div>
      )}
    </div>
  );
}
