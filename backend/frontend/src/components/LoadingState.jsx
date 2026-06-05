import React from 'react';
import { Loader } from 'lucide-react';

export default function LoadingState() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-b from-slate-950 via-blue-950 to-slate-950">
      <div className="text-center">
        <div className="mb-4 flex justify-center">
          <Loader className="w-12 h-12 text-cyan-400 animate-spin" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Loading</h2>
        <p className="text-slate-400">Analyzing your cardiac data...</p>
      </div>
    </div>
  );
}
