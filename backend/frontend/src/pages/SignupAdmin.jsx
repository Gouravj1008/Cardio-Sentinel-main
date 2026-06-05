import { useState } from "react";
import api from "../api/api";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

export default function SignupAdmin() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    adminAccessCode: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        password: formData.password.trim(),
        adminAccessCode: formData.adminAccessCode.trim(),
        role: "admin"
      };

      const res = await api.post("/auth/register", payload);
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setSuccess(true);
      setTimeout(() => navigate("/admin"), 800);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Admin registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-primary flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-0 -left-20 w-[40rem] h-[40rem] bg-brand-accent/10 rounded-full blur-[120px] animate-pulse-slow" />
      <div
        className="absolute bottom-0 -right-20 w-[40rem] h-[40rem] bg-amber-500/10 rounded-full blur-[120px] animate-pulse-slow"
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
          <h2 className="text-3xl font-black text-white mb-2 uppercase italic">
            Admin Sign Up
          </h2>
          <p className="text-amber-300 text-sm font-bold tracking-widest uppercase">
            Restricted admin access only
          </p>
        </div>

        <form onSubmit={handleSignup} className="space-y-5">
          <div className="space-y-2">
            <label className="text-sm font-bold tracking-wider text-slate-300 ml-1 uppercase">Full Name</label>
            <input
              name="name"
              required
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
              placeholder="Admin Name"
              value={formData.name}
              onChange={handleChange}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold tracking-wider text-slate-300 ml-1 uppercase">Email Address</label>
            <input
              name="email"
              type="email"
              required
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
              placeholder="admin@domain.com"
              value={formData.email}
              onChange={handleChange}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold tracking-wider text-slate-300 ml-1 uppercase">Phone Number</label>
            <input
              name="phone"
              type="tel"
              required
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
              placeholder="+1 (555) 000-0000"
              value={formData.phone}
              onChange={handleChange}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold tracking-wider text-slate-300 ml-1 uppercase">Password</label>
            <input
              name="password"
              type="password"
              required
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
              placeholder="••••••••"
              value={formData.password}
              onChange={handleChange}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold tracking-wider text-slate-300 ml-1 uppercase">Admin Access Code</label>
            <input
              name="adminAccessCode"
              type="password"
              required
              className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition-all"
              placeholder="Restricted code"
              value={formData.adminAccessCode}
              onChange={handleChange}
            />
          </div>

          <AnimatePresence>
            {error ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm"
              >
                {error}
              </motion.div>
            ) : null}
            {success ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-brand-success/20 border border-brand-success/30 text-brand-success px-4 py-3 rounded-xl text-sm"
              >
                Registration successful. Redirecting to admin portal...
              </motion.div>
            ) : null}
          </AnimatePresence>

          <button
            type="submit"
            disabled={loading || success}
            className="w-full py-4 bg-amber-300 text-slate-950 font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(252,211,77,0.4)] hover:-translate-y-1 active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Creating Admin Account..." : "Sign Up as Admin"}
          </button>
        </form>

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
