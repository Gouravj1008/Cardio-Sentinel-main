import React from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ErrorState({ message }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-blue-950 to-slate-950 p-6 flex items-center justify-center">
      <div className="max-w-lg w-full">
        <div className="glass p-8 border border-red-500/30 rounded-lg bg-red-500/10">
          <div className="flex items-start gap-4">
            <AlertTriangle className="w-8 h-8 text-red-400 flex-shrink-0 mt-1" />
            <div>
              <h2 className="text-2xl font-bold text-red-400 mb-2">Error</h2>
              <p className="text-red-300 mb-4">{message || 'An unexpected error occurred. Please try again.'}</p>
              <button
                onClick={() => window.history.back()}
                className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition-all"
              >
                Go Back
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
