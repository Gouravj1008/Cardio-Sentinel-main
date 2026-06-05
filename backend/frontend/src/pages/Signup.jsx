import { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

export default function Signup() {
  const [error, setError] = useState("");

  return (
    <div className="min-h-screen bg-brand-primary flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-0 -left-20 w-[40rem] h-[40rem] bg-brand-accent/10 rounded-full blur-[120px] animate-pulse-slow" />
      <div
        className="absolute bottom-0 -right-20 w-[40rem] h-[40rem] bg-emerald-500/10 rounded-full blur-[120px] animate-pulse-slow"
        style={{ animationDelay: "2s" }}
      />
      <div className="neural-grid absolute inset-0 opacity-[0.1] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="glass-dark w-full max-w-md p-10 rounded-[2rem] shadow-[0_0_40px_rgba(0,0,0,0.5)] border border-slate-800 relative z-10 ring-1 ring-white/5"
      >
        <div className="text-center mb-8">
          <h2 className="text-3xl font-black text-white mb-2 uppercase italic drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">
            Create Account
          </h2>
          <p className="text-brand-accent text-sm font-bold tracking-widest uppercase">
            Join the CardioSentinel AI Network
          </p>
        </div>

        <AnimatePresence>
          {error ? (
            <motion.div
              key="signup-error"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm mb-4"
            >
              {error}
            </motion.div>
          ) : null}
        </AnimatePresence>

        <div className="space-y-3">
          <Link
            to="/signup/admin"
            className="block w-full py-4 bg-amber-300 text-slate-950 font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(252,211,77,0.4)] transition-all cursor-pointer text-center"
          >
            Sign up as Admin
          </Link>
          <Link
            to="/signup/doctor"
            className="block w-full py-4 bg-slate-900/50 text-white font-bold rounded-xl border border-slate-700 hover:bg-slate-800 hover:border-slate-600 transition-all cursor-pointer text-center"
          >
            Sign up as Doctor
          </Link>
          <Link
            to="/signup/patient"
            className="block w-full py-4 bg-brand-accent text-brand-primary font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(0,242,212,0.5)] transition-all cursor-pointer text-center"
          >
            Sign up as Patient
          </Link>
        </div>

        <p className="text-center mt-8 text-slate-400 text-sm font-medium">
          Already have an account?{" "}
          <Link to="/login" className="text-brand-accent font-bold hover:text-white transition-colors">
            Sign In
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
