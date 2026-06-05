import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/api";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [mobileNumber, setMobileNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState("mobile");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [otpMeta, setOtpMeta] = useState(null);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const res = await api.post("/auth/forgot-password/request-otp", { mobileNumber });
      setOtpMeta(res.data?.data || null);
      setStep("reset");
      setSuccess(res.data?.message || "OTP sent successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (newPassword.length < 6) {
        throw new Error("Password must be at least 6 characters");
      }

      if (newPassword !== confirmPassword) {
        throw new Error("New password and confirm password do not match");
      }

      const res = await api.post("/auth/forgot-password/reset", {
        mobileNumber,
        otp,
        newPassword
      });

      setSuccess(res.data?.message || "Password reset successful.");
      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-primary flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-0 -left-20 w-[40rem] h-[40rem] bg-brand-accent/10 rounded-full blur-[120px] animate-pulse-slow" />
      <div className="absolute bottom-0 -right-20 w-[40rem] h-[40rem] bg-emerald-500/10 rounded-full blur-[120px] animate-pulse-slow" style={{ animationDelay: "2s" }} />
      <div className="neural-grid absolute inset-0 opacity-[0.1] pointer-events-none" />

      <div className="glass-dark w-full max-w-xl p-8 rounded-3xl border border-slate-800 shadow-[0_0_40px_rgba(0,0,0,0.5)] relative z-10">
        <h1 className="text-3xl font-black text-white mb-2 uppercase italic">Forgot Password</h1>
        <p className="text-slate-400 text-sm mb-6">
          Enter mobile number, verify OTP, then set a new password.
        </p>

        {error && (
          <div className="mb-4 bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 bg-brand-success/20 border border-brand-success/30 text-brand-success px-4 py-3 rounded-xl text-sm">
            {success}
          </div>
        )}

        {step === "mobile" ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-bold tracking-wider text-slate-300 uppercase">Mobile Number</label>
              <input
                type="text"
                required
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="+91xxxxxxxxxx"
                className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-brand-accent text-brand-primary font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(0,242,212,0.5)] transition-all disabled:opacity-60"
            >
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="rounded-xl border border-brand-accent/30 bg-brand-accent/10 p-3 text-xs text-brand-accent">
              OTP sent to {otpMeta?.mobileMasked || "your mobile"}. Expires in {otpMeta?.expiresInSeconds || 300}s.
              {otpMeta?.debugOtp ? <div className="mt-1 text-slate-300">Dev OTP: {otpMeta.debugOtp}</div> : null}
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold tracking-wider text-slate-300 uppercase">OTP</label>
              <input
                type="text"
                required
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="6-digit OTP"
                className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold tracking-wider text-slate-300 uppercase">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent transition-all"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-bold tracking-wider text-slate-300 uppercase">Confirm Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-brand-accent text-brand-primary font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(0,242,212,0.5)] transition-all disabled:opacity-60"
            >
              {loading ? "Resetting..." : "Reset Password"}
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("mobile");
                setOtp("");
                setNewPassword("");
                setConfirmPassword("");
                setOtpMeta(null);
                setError("");
                setSuccess("");
              }}
              className="w-full py-2 border border-slate-700 text-slate-300 rounded-xl text-sm font-bold uppercase tracking-widest hover:bg-slate-800/50 transition-all"
            >
              Change Mobile Number
            </button>
          </form>
        )}

        <p className="text-center mt-6 text-slate-400 text-sm">
          Back to <Link to="/login" className="text-brand-accent font-bold hover:text-white transition-colors">Login</Link>
        </p>
      </div>
    </div>
  );
}
