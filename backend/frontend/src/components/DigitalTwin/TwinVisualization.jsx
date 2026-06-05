import React, { useState, useEffect } from 'react';
import { Zap, Heart, Wind, AlertTriangle } from 'lucide-react';

export default function TwinVisualization({ patientId, metrics }) {
  const [animationState, setAnimationState] = useState('normal');

  // Animate heart based on heart rate
  useEffect(() => {
    const heartRate = metrics?.heartRate || 70;
    const beatDuration = (60 / heartRate) * 1000; // ms per beat

    const interval = setInterval(() => {
      setAnimationState(prev => prev === 'normal' ? 'beat' : 'normal');
    }, beatDuration / 2);

    return () => clearInterval(interval);
  }, [metrics?.heartRate]);

  const getHeartColor = (value) => {
    const systolic = metrics?.systolic || 120;
    const diastolic = metrics?.diastolic || 80;

    if (systolic > 150 || diastolic > 100) return '#ef4444'; // Red
    if (systolic > 130 || diastolic > 85) return '#f59e0b'; // Orange
    return '#06b6d4'; // Cyan
  };

  return (
    <div className="space-y-6">
      {/* Main 3D-style Heart Visualization */}
      <div className="glass-dark card-hover p-8 rounded-2xl">
        <h3 className="text-2xl font-bold text-gradient ai-glow-text mb-8 text-center tracking-wide">Virtual Heart Model</h3>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Heart SVG Visualization */}
          <div className="flex-1 flex items-center justify-center">
            <svg width="280" height="320" viewBox="0 0 280 320" className="drop-shadow-lg">
              <defs>
                <filter id="glow">
                  <feGaussianBlur stdDeviation="3" result="coloredBlur" />
                  <feMerge>
                    <feMergeNode in="coloredBlur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <linearGradient id="heartGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={getHeartColor(metrics?.systolic)} stopOpacity="1" />
                  <stop offset="100%" stopColor={getHeartColor(metrics?.diastolic)} stopOpacity="0.6" />
                </linearGradient>
              </defs>

              {/* Chambers */}
              <g filter="url(#glow)">
                {/* Right Atrium */}
                <ellipse cx="80" cy="100" rx="35" ry="45"
                  fill={animationState === 'beat' ? 'rgba(6,182,212,0.9)' : 'rgba(6,182,212,0.6)'}
                  stroke="#06b6d4" strokeWidth="2"
                  style={{
                    transition: 'all 0.3s ease',
                    opacity: animationState === 'beat' ? 1 : 0.7,
                    r: animationState === 'beat' ? 37 : 35,
                  }}
                />

                {/* Left Atrium */}
                <ellipse cx="200" cy="100" rx="35" ry="45"
                  fill={animationState === 'beat' ? 'rgba(6,182,212,0.9)' : 'rgba(6,182,212,0.6)'}
                  stroke="#06b6d4" strokeWidth="2"
                  style={{
                    transition: 'all 0.3s ease',
                    opacity: animationState === 'beat' ? 1 : 0.7,
                  }}
                />

                {/* Right Ventricle */}
                <path d="M 60 160 Q 90 220 80 280 Q 70 240 50 200 Z"
                  fill={animationState === 'beat' ? 'rgba(6,182,212,0.85)' : 'rgba(6,182,212,0.5)'}
                  stroke="url(#heartGradient)" strokeWidth="2"
                  style={{ transition: 'all 0.4s ease' }}
                />

                {/* Left Ventricle */}
                <path d="M 220 160 Q 190 220 200 280 Q 210 240 230 200 Z"
                  fill={animationState === 'beat' ? 'rgba(6,182,212,0.85)' : 'rgba(6,182,212,0.5)'}
                  stroke="url(#heartGradient)" strokeWidth="2"
                  style={{ transition: 'all 0.4s ease' }}
                />

                {/* Septum */}
                <line x1="140" y1="100" x2="140" y2="280"
                  stroke="#06b6d4" strokeWidth="1" opacity="0.5"
                />
              </g>

              {/* Damage/Risk Indicator (if needed) */}
              {(metrics?.riskLevel === 'HIGH' || metrics?.riskLevel === 'CRITICAL') && (
                <circle cx="140" cy="200" r="120" fill="none" stroke="#ef4444" strokeWidth="2"
                  strokeDasharray="8 4" opacity="0.5"
                  style={{
                    animation: 'pulse 2s infinite'
                  }}
                />
              )}
            </svg>
          </div>

          {/* Cardiac Parameters Panel */}
          <div className="flex-1 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Heart Rate */}
              <div className="bg-slate-900/60 p-5 rounded-xl border border-cyan-500/30 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-2">
                  <Heart className="w-5 h-5 text-red-500 animate-pulse" />
                  <p className="text-sm font-semibold tracking-wide text-slate-400">HEART RATE</p>
                </div>
                <p className="text-3xl font-bold text-cyan-400 text-shadow-glow">{metrics?.heartRate || 'N/A'}</p>
                <p className="text-xs text-cyan-500/50 uppercase tracking-widest mt-1">bpm</p>
                <div className="mt-3 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 shadow-[0_0_10px_rgba(6,182,212,0.8)]"
                    style={{ width: `${Math.min((metrics?.heartRate || 70) / 120 * 100, 100)}%` }}
                  />
                </div>
              </div>

              {/* Systolic BP */}
              <div className="bg-slate-900/60 p-5 rounded-xl border border-red-500/30 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-5 h-5 text-red-500" />
                  <p className="text-sm font-semibold tracking-wide text-slate-400">SYSTOLIC BP</p>
                </div>
                <p className="text-3xl font-bold text-red-500 text-shadow-glow">{metrics?.systolic || 'N/A'}</p>
                <p className="text-xs text-red-500/50 uppercase tracking-widest mt-1">mmHg</p>
                <p className={`text-xs font-bold mt-2 tracking-wide ${metrics?.systolic > 140 ? 'text-red-400' :
                    metrics?.systolic > 130 ? 'text-yellow-400' :
                      'text-green-400'
                  }`}>
                  {metrics?.systolic > 140 ? '⚠️ HIGH' :
                    metrics?.systolic > 130 ? '⚠️ ELEVATED' :
                      '✓ NORMAL'}
                </p>
              </div>

              {/* Diastolic BP */}
              <div className="bg-slate-900/60 p-5 rounded-xl border border-orange-500/30 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-2">
                  <Wind className="w-5 h-5 text-orange-500" />
                  <p className="text-sm font-semibold tracking-wide text-slate-400">DIASTOLIC BP</p>
                </div>
                <p className="text-3xl font-bold text-orange-500 text-shadow-glow">{metrics?.diastolic || 'N/A'}</p>
                <p className="text-xs text-orange-500/50 uppercase tracking-widest mt-1">mmHg</p>
                <p className={`text-xs font-bold mt-2 tracking-wide ${metrics?.diastolic > 100 ? 'text-red-400' :
                    metrics?.diastolic > 85 ? 'text-yellow-400' :
                      'text-green-400'
                  }`}>
                  {metrics?.diastolic > 100 ? '⚠️ HIGH' :
                    metrics?.diastolic > 85 ? '⚠️ ELEVATED' :
                      '✓ NORMAL'}
                </p>
              </div>

              {/* O2 Saturation */}
              <div className="bg-slate-900/60 p-5 rounded-xl border border-green-500/30 backdrop-blur-md">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-5 h-5 text-green-500" />
                  <p className="text-sm font-semibold tracking-wide text-slate-400">O₂ SATURATION</p>
                </div>
                <p className="text-3xl font-bold text-green-500 text-shadow-glow">{metrics?.oxygenLevel || 'N/A'}%</p>
                <p className="text-xs text-green-500/50 uppercase tracking-widest mt-1">SpO₂</p>
                <p className={`text-xs font-bold mt-2 tracking-wide ${metrics?.oxygenLevel < 94 ? 'text-red-400' : 'text-green-400'
                  }`}>
                  {metrics?.oxygenLevel < 94 ? '⚠️ LOW' : '✓ NORMAL'}
                </p>
              </div>
            </div>

            {/* Ejection Fraction Progress */}
            <div className="bg-slate-900/60 p-5 rounded-xl border border-cyan-500/30 backdrop-blur-md">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold tracking-wide text-slate-400">EJECTION FRACTION</p>
                <p className="text-2xl font-bold text-cyan-400 text-shadow-glow">{metrics?.ejectionFraction || '40'}%</p>
              </div>
              <div className="h-4 bg-slate-800 rounded-full overflow-hidden shadow-inner">
                <div
                  className={`h-full transition-all shadow-[0_0_10px_currentColor] ${metrics?.ejectionFraction > 50 ? 'bg-green-500' :
                      metrics?.ejectionFraction > 40 ? 'bg-yellow-500' :
                        'bg-red-500'
                    }`}
                  style={{ width: `${metrics?.ejectionFraction || 40}%` }}
                />
              </div>
              <p className="text-xs font-semibold tracking-wide text-slate-500 mt-3 uppercase">
                {metrics?.ejectionFraction > 50 ? 'Normal Capacity' :
                  metrics?.ejectionFraction > 40 ? 'Reduced Capacity' :
                    'Severely Reduced Capacity'}
              </p>
            </div>

            {/* Cardiac Status Alert */}
            {(metrics?.riskLevel === 'HIGH' || metrics?.riskLevel === 'CRITICAL') && (
              <div className="bg-red-500/20 border border-red-500 p-3 rounded-lg flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-red-400 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-red-400">Abnormal Pattern Detected</p>
                  <p className="text-xs text-red-300 mt-1">Recommend escalated monitoring</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Additional Cardiac Metrics */}
      <div className="glass-dark card-hover p-6 rounded-2xl">
        <h3 className="text-xl font-bold text-gradient ai-glow-text mb-6">Advanced Cardiac Metrics</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 bg-slate-900/60 rounded-xl border border-slate-700/50 backdrop-blur-md">
            <p className="text-sm font-semibold tracking-wide text-slate-400 mb-2">CARDIAC OUTPUT</p>
            <p className="text-3xl font-bold text-cyan-400 text-shadow-glow">{(metrics?.heartRate * 70 / 1000).toFixed(2)}</p>
            <p className="text-xs tracking-widest text-cyan-500/50 uppercase mt-1">L/min</p>
          </div>
          <div className="p-6 bg-slate-900/60 rounded-xl border border-slate-700/50 backdrop-blur-md">
            <p className="text-sm font-semibold tracking-wide text-slate-400 mb-2">STROKE VOLUME</p>
            <p className="text-3xl font-bold text-cyan-400 text-shadow-glow">70</p>
            <p className="text-xs tracking-widest text-cyan-500/50 uppercase mt-1">mL</p>
          </div>
          <div className="p-6 bg-slate-900/60 rounded-xl border border-slate-700/50 backdrop-blur-md">
            <p className="text-sm font-semibold tracking-wide text-slate-400 mb-2">SYSTEMIC RESISTANCE</p>
            <p className="text-3xl font-bold text-cyan-400 text-shadow-glow">1.2</p>
            <p className="text-xs tracking-widest text-cyan-500/50 uppercase mt-1">Wood Units</p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { r: 120; opacity: 0.5; }
          50% { r: 130; opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}
