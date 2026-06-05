import React, { useState } from 'react';
import { Pill, AlertCircle, CheckCircle, Loader } from 'lucide-react';
import api from '../../api/api';

const MEDICATION_LIBRARY = {
  beta_blockers: [
    { name: 'Metoprolol', dosages: [25, 50, 100, 200], targetHR: '60-80' },
    { name: 'Atenolol', dosages: [25, 50, 100], targetHR: '60-80' },
    { name: 'Carvedilol', dosages: [3.125, 6.25, 12.5, 25], targetHR: '60-80' },
  ],
  ace_inhibitors: [
    { name: 'Lisinopril', dosages: [2.5, 5, 10, 20, 40], targetBP: '<130/80' },
    { name: 'Enalapril', dosages: [2.5, 5, 10, 20], targetBP: '<130/80' },
    { name: 'Ramipril', dosages: [1.25, 2.5, 5, 10], targetBP: '<130/80' },
  ],
  statins: [
    { name: 'Atorvastatin', dosages: [10, 20, 40, 80], targetLDL: '<70' },
    { name: 'Simvastatin', dosages: [10, 20, 40], targetLDL: '<70' },
  ],
  anticoagulants: [
    { name: 'Warfarin', dosages: [2, 4, 5, 7.5, 10], targetINR: '2-3' },
    { name: 'Apixaban', dosages: [2.5, 5], targetINR: 'N/A' },
  ],
  diuretics: [
    { name: 'Furosemide', dosages: [20, 40, 80], targetBNP: '<100' },
    { name: 'Spironolactone', dosages: [12.5, 25, 50], targetK: '4.5-5.0' },
  ],
};

export default function MedicationSimulator({ patientId, onSimulationComplete }) {
  const [selectedClass, setSelectedClass] = useState('beta_blockers');
  const [selectedDrug, setSelectedDrug] = useState(MEDICATION_LIBRARY[selectedClass][0]);
  const [dosage, setDosage] = useState(MEDICATION_LIBRARY[selectedClass][0].dosages[0]);
  const [duration, setDuration] = useState(72);
  const [simulating, setSimulating] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  const handleClassChange = (e) => {
    const newClass = e.target.value;
    setSelectedClass(newClass);
    setSelectedDrug(MEDICATION_LIBRARY[newClass][0]);
    setDosage(MEDICATION_LIBRARY[newClass][0].dosages[0]);
  };

  const handleDrugChange = (e) => {
    const drugName = e.target.value;
    const drug = MEDICATION_LIBRARY[selectedClass].find(d => d.name === drugName);
    setSelectedDrug(drug);
    setDosage(drug.dosages[0]);
  };

  const handleSimulate = async (e) => {
    e.preventDefault();

    try {
      setSimulating(true);
      setError(null);

      const response = await api.post(`/digital-twin/simulate-medication/${patientId}`, {
        drugType: selectedClass,
        drugName: selectedDrug.name,
        dosage: dosage,
        duration: duration,
        frequency: 'once_daily', // Could make this configurable
      });

      setResults(response.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Simulation failed. Please try again.');
      console.error('Medication simulation error:', err);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Medication Selection Form */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6 flex items-center gap-2">
          <Pill className="w-6 h-6 text-cyan-400" />
          Medication Effect Simulator
        </h3>

        <form onSubmit={handleSimulate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Drug Class Selection */}
            <div>
              <label className="block text-sm text-slate-400 mb-2">Drug Class</label>
              <select
                value={selectedClass}
                onChange={handleClassChange}
                className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white focus:outline-none focus:border-cyan-500"
              >
                <option value="beta_blockers">Beta Blockers</option>
                <option value="ace_inhibitors">ACE Inhibitors</option>
                <option value="statins">Statins</option>
                <option value="anticoagulants">Anticoagulants</option>
                <option value="diuretics">Diuretics</option>
              </select>
            </div>

            {/* Drug Selection */}
            <div>
              <label className="block text-sm text-slate-400 mb-2">Medication</label>
              <select
                value={selectedDrug.name}
                onChange={handleDrugChange}
                className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white focus:outline-none focus:border-cyan-500"
              >
                {MEDICATION_LIBRARY[selectedClass].map((drug, idx) => (
                  <option key={idx} value={drug.name}>{drug.name}</option>
                ))}
              </select>
            </div>

            {/* Dosage Selection */}
            <div>
              <label className="block text-sm text-slate-400 mb-2">Dosage (mg)</label>
              <select
                value={dosage}
                onChange={(e) => setDosage(parseFloat(e.target.value))}
                className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white focus:outline-none focus:border-cyan-500"
              >
                {selectedDrug.dosages.map((dose, idx) => (
                  <option key={idx} value={dose}>{dose}</option>
                ))}
              </select>
            </div>

            {/* Duration Selection */}
            <div>
              <label className="block text-sm text-slate-400 mb-2">Simulation Duration</label>
              <select
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value))}
                className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded text-white focus:outline-none focus:border-cyan-500"
              >
                <option value={24}>24 hours</option>
                <option value={72}>72 hours</option>
                <option value={168}>7 days</option>
                <option value={720}>30 days</option>
              </select>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="bg-red-500/20 border border-red-500 p-4 rounded-lg flex items-start gap-2">
              <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-red-400">Simulation Error</p>
                <p className="text-sm text-red-300 mt-1">{error}</p>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={simulating}
            className="w-full px-6 py-4 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 disabled:from-slate-800 disabled:to-slate-800 text-slate-950 font-bold rounded-xl transition-all flex items-center justify-center gap-2 btn-glow mt-2"
          >
            {simulating ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                Running Simulation...
              </>
            ) : (
              <>
                <Pill className="w-5 h-5" />
                Simulate Medication Effect (1000 trials)
              </>
            )}
          </button>
        </form>
      </div>

      {/* Results Display */}
      {results && (
        <div className="space-y-6">
          {/* Success Summary */}
          <div className="glass-dark p-6 border border-green-500/50 rounded-2xl bg-green-950/20 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-green-500 to-transparent animate-pulse-slow"></div>
            <div className="flex items-start gap-4">
              <CheckCircle className="w-8 h-8 text-green-400 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h4 className="text-xl font-bold text-green-400 mb-2">Simulation Complete</h4>
                <p className="text-sm text-green-300 mb-3">
                  {results.trials} Monte Carlo trials analyzed for {selectedDrug.name} {dosage}mg over {duration}h
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-slate-800/50 p-3 rounded">
                    <p className="text-xs text-slate-400">Success Rate</p>
                    <p className="text-2xl font-bold text-green-400">{results.successRate?.toFixed(1)}%</p>
                  </div>
                  <div className="bg-slate-800/50 p-3 rounded">
                    <p className="text-xs text-slate-400">Adverse Events</p>
                    <p className="text-2xl font-bold text-orange-400">{results.adverseEventRate?.toFixed(1)}%</p>
                  </div>
                  <div className="bg-slate-800/50 p-3 rounded">
                    <p className="text-xs text-slate-400">Confidence Level</p>
                    <p className="text-2xl font-bold text-cyan-400">{results.confidence?.toFixed(1)}%</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Expected Outcomes */}
          <div className="glass-dark card-hover p-6 rounded-2xl">
            <h4 className="text-xl font-bold text-gradient ai-glow-text mb-6">Expected Outcomes</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {results.expectedOutcomes && Object.entries(results.expectedOutcomes).map(([metric, value], idx) => (
                <div key={idx} className="p-4 bg-slate-900/60 rounded-xl border border-slate-700/50">
                  <p className="text-sm text-slate-400 mb-2 capitalize">{metric.replace(/_/g, ' ')}</p>
                  <p className="text-2xl font-bold text-shadow-glow">{typeof value === 'number' ? value.toFixed(1) : value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Risk Assessment */}
          <div className="glass-dark card-hover p-6 rounded-2xl">
            <h4 className="text-xl font-bold text-gradient ai-glow-text mb-6">Risk Assessment</h4>
            <div className="space-y-3">
              {results.riskAssessment && Object.entries(results.riskAssessment).map(([risk, level], idx) => {
                const levelColor = level === 'LOW' ? 'text-green-400' :
                  level === 'MODERATE' ? 'text-yellow-400' :
                    'text-red-400';
                return (
                  <div key={idx} className="flex items-center justify-between p-3 bg-slate-800/50 rounded">
                    <p className="text-sm text-slate-400 capitalize">{risk.replace(/_/g, ' ')}</p>
                    <span className={`font-semibold ${levelColor}`}>{level}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Clinical Recommendation */}
          <div className="glass-dark p-6 border border-blue-500/50 rounded-2xl bg-blue-950/20 relative overflow-hidden mt-4">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent animate-pulse-slow"></div>
            <h4 className="text-lg font-bold text-blue-400 mb-3 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Clinical Recommendation
            </h4>
            <p className="text-sm text-blue-200 leading-relaxed">
              {results.clinicalRecommendation || 'Based on the simulation results, this medication appears to be appropriate for this patient. Monitor for the identified risks and adjust dosage if needed.'}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              onClick={() => {
                setResults(null);
                setError(null);
              }}
              className="px-6 py-3 glass-dark hover:bg-slate-800 text-white font-semibold rounded-xl border border-slate-600 transition-all font-bold tracking-wide"
            >
              Run Another Simulation
            </button>
            <button
              onClick={() => {
                // Save simulation results to backend
                onSimulationComplete?.();
              }}
              className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-400 hover:to-emerald-400 text-slate-950 font-bold tracking-wide rounded-xl transition-all shadow-[0_0_15px_rgba(16,185,129,0.3)]"
            >
              Accept & Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
