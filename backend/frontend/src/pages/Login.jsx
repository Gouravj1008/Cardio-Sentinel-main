import { useEffect, useMemo, useState } from "react";
import api from "../api/api";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { getGoogleClientId, loadGoogleIdentity } from "../utils/googleIdentity";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const googleClientId = useMemo(() => {
    return getGoogleClientId();
  }, []);

  const resolveRedirect = (user, destination) => {
    if (destination) {
      navigate(destination);
      return;
    }

    if (user.role === "doctor") {
      if (user.isApproved !== true) throw new Error("Doctor account is not approved yet");
      navigate("/dashboard");
      return;
    }

    if (user.role === "admin") {
      navigate("/admin");
      return;
    }

    if (user.profileCompleted) navigate("/patient-portal");
    else navigate("/patient-portal/profile");
  };

  const handlePasswordLogin = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await api.post("/auth/login", {
        email: email.trim().toLowerCase(),
        password: password.trim()
      });
      localStorage.setItem("token", res.data.token);
      const user = res.data?.user || {};
      localStorage.setItem("user", JSON.stringify(user));
      resolveRedirect(user, res.data?.destination);
    } catch (err) {
      const backendMessage = err?.response?.data?.message;
      if (backendMessage) {
        setError(backendMessage);
        return;
      }

      const errMsg = String(err?.message || "");
      const looksLikeNetwork =
        /network error|failed to fetch|econn|timeout|xhr|fetch/i.test(errMsg);

      if (looksLikeNetwork) {
        setError("Backend server is not reachable. Start backend on http://localhost:5000.");
      } else if (errMsg) {
        setError(errMsg);
      } else {
        setError("Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    setLoading(true);
    try {
      await loadGoogleIdentity();

      if (!googleClientId) {
        throw new Error("Google client id is not configured. Set VITE_GOOGLE_CLIENT_ID.");
      }

      if (!window.google?.accounts?.id) {
        throw new Error("Google Identity Services not initialized");
      }

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          try {
            const idToken = response?.credential;
            if (!idToken) throw new Error("Google did not return an id_token");

            const emailRes = await api.post("/auth/google-email", { idToken });
            const roleFromBackend = emailRes.data?.role;
            if (!roleFromBackend) {
              throw new Error("Unable to determine account role for Google login");
            }

            const res = await api.post("/auth/google", { idToken, role: roleFromBackend });
            localStorage.setItem("token", res.data.token);
            const user = res.data.user || {};
            localStorage.setItem("user", JSON.stringify(user));
            resolveRedirect(user, res.data?.destination);
          } catch (err) {
            setError(err?.response?.data?.message || err?.message || "Google login failed");
          } finally {
            setLoading(false);
          }
        }
      });

      // Show Google account chooser / consent.
      window.google.accounts.id.prompt((notification) => {
        if (
          notification.isNotDisplayed?.() ||
          notification.isSkippedMoment?.() ||
          notification.isDismissedMoment?.()
        ) {
          setLoading(false);
        }
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Google login failed");
      setLoading(false);
    }
  };

  useEffect(() => {
    // Best-effort: preload the Google script for snappier UX.
    loadGoogleIdentity().catch(() => {});
  }, []);

  useEffect(() => {
    const doctorPending = searchParams.get("doctorPending") === "1";
    if (doctorPending) {
      setError(
        "Doctor account submitted. Please wait for approval before accessing the dashboard."
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-brand-primary flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute top-0 -left-20 w-[40rem] h-[40rem] bg-brand-accent/10 rounded-full blur-[120px] animate-pulse-slow" />
      <div
        className="absolute bottom-0 -right-20 w-[40rem] h-[40rem] bg-emerald-500/10 rounded-full blur-[120px] animate-pulse-slow"
        style={{ animationDelay: "2s" }}
      />
      <div className="neural-grid absolute inset-0 opacity-[0.1] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-4 z-10 flex items-center gap-2"
      >
        <div className="w-10 h-10 rounded-xl glass-dark border border-brand-accent/50 flex items-center justify-center shadow-[0_0_15px_rgba(0,242,212,0.3)]">
          <svg className="w-5 h-5 text-brand-accent animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
          </svg>
        </div>
        <h1 className="text-xl font-black text-white tracking-tight italic uppercase">CardioSentinel</h1>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="glass-dark w-full max-w-md p-5 sm:p-6 rounded-2xl shadow-[0_0_40px_rgba(0,0,0,0.5)] border border-slate-800 relative z-10 ring-1 ring-white/5"
      >
        <div className="text-center mb-5">
          <h2 className="text-2xl font-black text-white mb-2 uppercase italic drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">
            Welcome Back
          </h2>
          <p className="text-brand-accent text-xs font-bold tracking-widest uppercase">Doctor, Patient, Admin</p>
        </div>

        <div className="flex flex-col gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="glass-dark bg-slate-900/30 p-4 rounded-xl border border-slate-800"
          >
            <h3 className="text-lg font-black text-white mb-2">Unified Access</h3>
            <p className="text-slate-300 text-xs mb-4">
              Enter your credentials once. Access is routed automatically by your account role.
            </p>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full py-3 bg-slate-900/50 text-white font-bold rounded-xl border border-slate-700 hover:bg-slate-800 hover:border-slate-600 transition-all flex items-center justify-center gap-3 active:scale-95 shadow-sm disabled:opacity-60"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              {loading ? "Connecting..." : "Sign in with Google"}
            </button>

            <div className="relative flex items-center py-3">
              <div className="flex-grow border-t border-slate-700"></div>
              <span className="flex-shrink-0 mx-4 text-slate-500 text-xs uppercase font-bold tracking-widest">
                Or
              </span>
              <div className="flex-grow border-t border-slate-700"></div>
            </div>
          </motion.div>

          {/* Shared Email/Password inputs for the password flow */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="glass-dark bg-slate-900/30 p-4 rounded-xl border border-slate-800"
          >
            <div className="flex flex-col gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold tracking-wider text-slate-300 ml-1 uppercase">Email Address</label>
                <input
                  type="email"
                  required
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent transition-all"
                  placeholder="you@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-300 ml-1">Password</label>
                <input
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2.5 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent/50 focus:border-brand-accent transition-all"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-3 rounded-xl text-sm"
              >
                {error}
              </motion.div>
            )}

            <div className="mt-5">
              <button
                type="button"
                disabled={loading}
                onClick={handlePasswordLogin}
                className="w-full py-3 bg-brand-accent text-brand-primary font-black uppercase tracking-widest rounded-xl hover:shadow-[0_0_20px_rgba(0,242,212,0.5)] hover:-translate-y-1 active:scale-95 transition-all cursor-pointer disabled:opacity-60 relative overflow-hidden group border border-transparent"
              >
                <span className="relative z-10 group-hover:text-brand-primary transition-colors duration-300">
                  {loading ? "Authenticating..." : "Sign in"}
                </span>
              </button>
            </div>

            <p className="text-right mt-3 text-sm">
              <Link to="/forgot-password" className="text-brand-accent font-bold hover:text-white transition-colors">
                Forgot password?
              </Link>
            </p>

            <p className="text-center mt-4 text-slate-400 text-sm font-medium">
              New to CardioSentinel AI?{" "}
              <Link to="/signup" className="text-brand-accent font-bold hover:text-white transition-colors">
                Create Account
              </Link>
            </p>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
