import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Activity, AlertTriangle, ShieldCheck, ArrowRight, ActivitySquare, HeartPulse, Download, Search, Calendar, User as UserIcon, Settings, MessageCircle, Mic, MicOff, Volume2, ChevronDown, ChevronUp, Clock, Send, Paperclip, Image as ImageIcon, FileText, X } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { io } from "socket.io-client";
import AIAgentWidget from "../components/AIAgentWidget";
import PatientMessagesInbox from "../components/PatientMessagesInbox";
import { getFreshnessTone, getRiskTone, normalizeFutureDiseaseRisk } from "../utils/liveRisk";
import { filterPrescriptions, exportToPDF, exportToCSV } from "../utils/exportPrescriptions";
import { SOCKET_BASE_URL, resolveBackendUrl } from "../utils/runtimeConfig";

const normalizeLinkedPatientSummary = (payload) => {
  if (!payload) return null;

  const patient = payload.patient || {};
  const riskData = payload.riskData || {};
  const summaryData = payload.summaryData || {};
  const realMeasurements = summaryData.realMeasurements || {};

  return {
    patientId: String(patient.patientId || ""),
    name: patient.name || "Unknown Patient",
    age: patient.age ?? "N/A",
    gender: patient.gender || "N/A",
    riskLevel: riskData.overallRiskLevel || "Unknown",
    riskScore: typeof riskData.riskScore === "number" ? riskData.riskScore : null,
    confidence: typeof riskData.confidence === "number" ? riskData.confidence : null,
    lastUpdated: riskData.lastUpdated ? new Date(riskData.lastUpdated).toLocaleString() : "N/A",
    realTimeStatus: riskData.realTimeStatus || null,
    futureDiseaseRisk: normalizeFutureDiseaseRisk(riskData.futurePrediction),
    measurements: {
      heartRate: realMeasurements.heartRate ?? null,
      oxygenLevel: realMeasurements.oxygenLevel ?? null,
      bloodPressure: realMeasurements.bloodPressure ?? null,
      steps: realMeasurements.steps ?? null,
      stressScore: realMeasurements.stressScore ?? null,
      bloodSugar: realMeasurements.bloodSugar ?? null,
      cholesterol: realMeasurements.cholesterol ?? null,
    },
    riskFactors: Array.isArray(summaryData.riskFactors) ? summaryData.riskFactors : [],
    recommendations: Array.isArray(summaryData.recommendations) ? summaryData.recommendations : [],
    reportSummaryText: summaryData.reportSummaryText || "",
  };
};

const normalizePatient = (item) => {
  const id = item?.id || item?.patientId || item?._id || "";
  const riskLevel = item?.riskLevel || "Unknown";
  return {
    id: String(id),
    name: item?.name || "Unknown Patient",
    age: item?.age ?? "N/A",
    riskLevel,
    riskScore: typeof item?.riskScore === "number" ? item.riskScore : null,
    summary: {
      heartRate: item?.summary?.heartRate ?? null,
      oxygenLevel: item?.summary?.oxygenLevel ?? null,
      steps: item?.summary?.steps ?? null,
      stressScore: item?.summary?.stressScore ?? null,
      aqi: item?.summary?.aqi ?? null,
      temperature: item?.summary?.temperature ?? null,
    },
    realTimeStatus: item?.realTimeStatus || null,
    futureDiseaseRisk: normalizeFutureDiseaseRisk(item?.futureDiseaseRisk),
    lastUpdate: item?.lastUpdate || (item?.updatedAt ? new Date(item.updatedAt).toLocaleString() : "N/A"),
  };
};

const formatMetricPercent = (value) => (
  typeof value === "number" && Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "—"
);

const formatMetricCount = (value) => (
  typeof value === "number" && Number.isFinite(value) ? Number(value).toLocaleString() : "—"
);

const formatMetricDate = (value) => {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleString();
};

const formatSourceBreakdown = (sourceBreakdown) => {
  if (!sourceBreakdown || typeof sourceBreakdown !== "object") return "Unavailable";

  const entries = Object.entries(sourceBreakdown)
    .filter(([, count]) => typeof count === "number" && Number.isFinite(count))
    .map(([name, count]) => `${name}: ${count.toLocaleString()}`);

  return entries.length ? entries.join(" • ") : "Unavailable";
};

export default function Dashboard() {
  const [patients, setPatients] = useState([]);
  const [liveModelStatus, setLiveModelStatus] = useState(null);
  const [liveModelStatusError, setLiveModelStatusError] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newPatient, setNewPatient] = useState({ patientIdentifier: '', otp: '' });
  const [otpStep, setOtpStep] = useState("identifier");
  const [otpMeta, setOtpMeta] = useState(null);
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [linkedPatientSummary, setLinkedPatientSummary] = useState(null);
  const [isPrescriptionModalOpen, setIsPrescriptionModalOpen] = useState(false);
  const [prescriptionTarget, setPrescriptionTarget] = useState(null);
  const [prescriptionText, setPrescriptionText] = useState("");
  const [prescriptionSaving, setPrescriptionSaving] = useState(false);
  const [prescriptionError, setPrescriptionError] = useState("");
  const [prescriptionSuccess, setPrescriptionSuccess] = useState("");
  const [isPrescriptionHistoryModalOpen, setIsPrescriptionHistoryModalOpen] = useState(false);
  const [historyTarget, setHistoryTarget] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyItems, setHistoryItems] = useState([]);

  // History filter states
  const [historySearchText, setHistorySearchText] = useState("");
  const [historyStartDate, setHistoryStartDate] = useState("");
  const [historyEndDate, setHistoryEndDate] = useState("");
  const [historyExportLoading, setHistoryExportLoading] = useState(false);
  const [doctor, setDoctor] = useState(null);

  // Patient Inbox states
  const [inboxMessages, setInboxMessages] = useState([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxTotalUnread, setInboxTotalUnread] = useState(0);
  const [expandedConv, setExpandedConv] = useState(null);
  const [replyTexts, setReplyTexts] = useState({});
  const [replySending, setReplySending] = useState({});
  const [replyRecording, setReplyRecording] = useState({});
  const [replyFiles, setReplyFiles] = useState({}); // { convId: [File, ...] }
  const replyRecognitionRefs = {};

  // Live Patient Summary Table
  const [liveTableRefreshTime, setLiveTableRefreshTime] = useState(new Date());
  const [liveTableCountdown, setLiveTableCountdown] = useState(300); // 5 min in seconds

  // Profile update modal states
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', gender: '', bloodGroup: '', street: '', city: '', state: '', pincode: '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  // Real-Time System-Wide Telemetry State - starts empty, populated by real wearable data
  const [telemetryData, setTelemetryData] = useState([]);
  const [telemetryConnected, setTelemetryConnected] = useState(false);
  const [latestPredictionEvent, setLatestPredictionEvent] = useState(null);

  // Handle Socket Connection for real-time telemetry
  useEffect(() => {
    const socket = io(SOCKET_BASE_URL);

    socket.on('connect', () => {
      console.log('Connected to Neural Telemetry WebSocket');
      setTelemetryConnected(true);
    });

    socket.on('telemetry_update', (newPoint) => {
      setTelemetryData((prevData) => {
        // Keep only the last 15 points
        const updatedData = [...prevData, newPoint];
        if (updatedData.length > 15) {
          updatedData.shift();
        }
        return updatedData;
      });
    });

    socket.on('wearable_update', (update) => {
      const patientId = String(update?.patientId || '').trim().toLowerCase();
      if (!patientId) return;
      const normalizedRisk = normalizeFutureDiseaseRisk(update?.futureDiseaseRisk);

      setPatients((prev) => {
        const matchingPatient = prev.find((p) => String(p.id || '').trim().toLowerCase() === patientId);

        // MOVED OUTSIDE: We cannot call setState inside another setState's updater callback in React! 
        // It causes fatal crashes (blank screens) when navigating back to the active socket.
        // We will execute a delayed micro-task to update it safely or queue it outside.
        if (normalizedRisk) {
          setTimeout(() => {
            setLatestPredictionEvent({
              patientId,
              patientName: matchingPatient?.name || "Live patient",
              timestamp: update?.timestamp || new Date().toISOString(),
              risk: normalizedRisk,
            });
          }, 0);
        }

        const updated = prev.map((p) => {
          if (String(p.id || '').trim().toLowerCase() !== patientId) return p;

          const live = update?.data || {};
          const mappedRisk = normalizedRisk?.riskLevel || p.riskLevel;

          return {
            ...p,
            riskLevel: mappedRisk,
            riskScore: typeof normalizedRisk?.probabilityPercent === 'number'
              ? Number(normalizedRisk.probabilityPercent.toFixed(1))
              : p.riskScore,
            summary: {
              heartRate: live.heartRate ?? p.summary?.heartRate ?? null,
              oxygenLevel: live.oxygenLevel ?? p.summary?.oxygenLevel ?? null,
              steps: live.steps ?? p.summary?.steps ?? null,
              stressScore: live.stressScore ?? p.summary?.stressScore ?? null,
              aqi: live.aqi ?? p.summary?.aqi ?? null,
              temperature: live.skinTemp ?? p.summary?.temperature ?? null,
            },
            realTimeStatus: update?.freshness || p.realTimeStatus,
            futureDiseaseRisk: normalizedRisk || p.futureDiseaseRisk,
            lastUpdate: update?.timestamp ? new Date(update.timestamp).toLocaleString() : p.lastUpdate,
          };
        });

        if (!matchingPatient) {
          const live = update?.data || {};
          const newLiveCard = {
            id: String(update?.patientId || ''),
            name: `Live Patient ${String(update?.patientId || '').slice(-6)}`,
            age: 'N/A',
            riskLevel: normalizedRisk?.riskLevel || 'Low',
            riskScore: typeof normalizedRisk?.probabilityPercent === 'number'
              ? Number(normalizedRisk.probabilityPercent.toFixed(1))
              : 0,
            summary: {
              heartRate: live.heartRate ?? null,
              oxygenLevel: live.oxygenLevel ?? null,
              steps: live.steps ?? null,
              stressScore: live.stressScore ?? null,
              aqi: live.aqi ?? null,
              temperature: live.skinTemp ?? null,
            },
            realTimeStatus: update?.freshness || null,
            futureDiseaseRisk: normalizedRisk || null,
            lastUpdate: update?.timestamp ? new Date(update.timestamp).toLocaleString() : new Date().toLocaleString(),
          };
          return [newLiveCard, ...updated];
        }

        return updated;
      });
    });

    socket.on('disconnect', () => {
      setTelemetryConnected(false);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    const fetchPatients = async () => {
      try {
        const res = await api.get("/doctor/patients");
        setPatients((res.data.data || []).map(normalizePatient));
      } catch (err) {
        console.error("Failed to fetch patients", err);
        // No mock data - show empty state
        setPatients([]);
      }
    };
    fetchPatients();
  }, []);

  useEffect(() => {
    const fetchDoctor = async () => {
      try {
        const res = await api.get("/auth/me");
        setDoctor(res.data.data);
      } catch (err) {
        console.error("Failed to fetch doctor profile", err);
      }
    };
    fetchDoctor();
  }, []);

  useEffect(() => {
    let mounted = true;

    const fetchLiveModelStatus = async () => {
      try {
        const res = await api.get("/disease-prediction/live-model-status");
        if (!mounted) return;
        setLiveModelStatus(res.data?.data?.liveModel || null);
        setLiveModelStatusError("");
      } catch (err) {
        if (!mounted) return;
        setLiveModelStatus(null);
        setLiveModelStatusError(err.response?.data?.message || "Failed to load live model status.");
      }
    };

    fetchLiveModelStatus();
    const intervalId = setInterval(fetchLiveModelStatus, 60000);

    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, []);

  // 5-minute auto-refresh for patient data table
  useEffect(() => {
    const refreshInterval = setInterval(async () => {
      try {
        const res = await api.get("/doctor/patients");
        setPatients((res.data.data || []).map(normalizePatient));
        setLiveTableRefreshTime(new Date());
        setLiveTableCountdown(300);
      } catch (err) {
        console.error("Auto-refresh patient data failed", err);
      }
    }, 300000); // 5 minutes

    // Countdown timer (tick every second)
    const countdownInterval = setInterval(() => {
      setLiveTableCountdown((prev) => (prev <= 0 ? 300 : prev - 1));
    }, 1000);

    return () => {
      clearInterval(refreshInterval);
      clearInterval(countdownInterval);
    };
  }, []);

  const openProfileModal = () => {
    if (doctor) {
      setProfileForm({
        name: doctor.name || '',
        phone: doctor.phone || '',
        gender: doctor.gender || '',
        bloodGroup: doctor.bloodGroup || '',
        street: doctor.address?.street || '',
        city: doctor.address?.city || '',
        state: doctor.address?.state || '',
        pincode: doctor.address?.pincode || ''
      });
    }
    setProfileError('');
    setProfileSuccess('');
    setIsProfileModalOpen(true);
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError('');
    setProfileSuccess('');
    try {
      const payload = {
        name: profileForm.name,
        phone: profileForm.phone,
        gender: profileForm.gender || undefined,
        bloodGroup: profileForm.bloodGroup || undefined,
        address: {
          street: profileForm.street,
          city: profileForm.city,
          state: profileForm.state,
          pincode: profileForm.pincode
        }
      };
      const res = await api.put('/doctor/profile', payload);
      setDoctor(res.data.data);
      // Also update localStorage so the nav stays in sync
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      stored.name = res.data.data.name;
      localStorage.setItem('user', JSON.stringify(stored));
      setProfileSuccess('Profile updated successfully!');
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setIsAdding(true);
    setAddError('');
    try {
      const res = await api.post('/doctor/patients/link/request-otp', {
        patientIdentifier: newPatient.patientIdentifier
      });
      setOtpMeta(res.data?.data || null);
      setOtpStep('otp');
    } catch (err) {
      setAddError(err.response?.data?.message || 'Failed to request OTP.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setIsAdding(true);
    setAddError('');
    try {
      const verifyRes = await api.post('/doctor/patients/link/verify-otp', {
        patientIdentifier: newPatient.patientIdentifier,
        otp: newPatient.otp
      });
      setLinkedPatientSummary(normalizeLinkedPatientSummary(verifyRes.data?.data));
      const res = await api.get('/doctor/patients');
      setPatients((res.data.data || []).map(normalizePatient));
      setIsAddModalOpen(false);
      setOtpStep('identifier');
      setOtpMeta(null);
      setNewPatient({ patientIdentifier: '', otp: '' });
    } catch (err) {
      setAddError(err.response?.data?.message || 'Failed to verify OTP.');
    } finally {
      setIsAdding(false);
    }
  };

  const riskLevelNorm = (r) => String(r || '').trim().toLowerCase();
  const highRiskCount = patients.filter((p) => /very high|high/.test(riskLevelNorm(p.riskLevel))).length;
  const stableCount = patients.filter((p) => /low|stable|low-moderate|low\\s*moderate/.test(riskLevelNorm(p.riskLevel))).length;
  const pendingCount = patients.filter((p) => !p.riskLevel || riskLevelNorm(p.riskLevel) === 'unknown' || riskLevelNorm(p.riskLevel) === 'n/a').length;
  const liveModelMetrics = liveModelStatus?.metrics || null;
  const liveModelSummary = liveModelMetrics
    ? {
        status: liveModelStatus?.status || "UNKNOWN",
        rows: formatMetricCount(liveModelMetrics.trainingRows),
        rocAuc: formatMetricPercent(liveModelMetrics.rocAuc),
        accuracy: formatMetricPercent(liveModelMetrics.testingAccuracy),
        positiveRatio: formatMetricPercent(liveModelMetrics.positiveClassRatio),
        sourceBreakdown: formatSourceBreakdown(liveModelMetrics.sourceBreakdown),
        lastTrainedAt: formatMetricDate(liveModelMetrics.lastTrainedAt),
      }
    : null;

  const openPrescriptionModal = (patient) => {
    setPrescriptionTarget(patient);
    setPrescriptionText("");
    setPrescriptionError("");
    setPrescriptionSuccess("");
    setIsPrescriptionModalOpen(true);
  };

  const closePrescriptionModal = () => {
    setPrescriptionTarget(null);
    setPrescriptionText("");
    setPrescriptionError("");
    setPrescriptionSuccess("");
    setIsPrescriptionModalOpen(false);
  };

  const handleSubmitPrescription = async (e) => {
    e.preventDefault();

    if (!prescriptionTarget?.id) {
      setPrescriptionError("Select a patient first.");
      return;
    }

    if (String(prescriptionText || "").trim().length < 5) {
      setPrescriptionError("Prescription text must be at least 5 characters.");
      return;
    }

    setPrescriptionSaving(true);
    setPrescriptionError("");
    setPrescriptionSuccess("");

    try {
      await api.post(`/doctor/patients/${prescriptionTarget.id}/prescriptions/text`, {
        prescriptionText: String(prescriptionText).trim()
      });
      setPrescriptionSuccess(`Prescription saved for ${prescriptionTarget.name}. Patient dashboard will show it automatically.`);
      setPrescriptionText("");
    } catch (err) {
      setPrescriptionError(err?.response?.data?.message || "Failed to save prescription.");
    } finally {
      setPrescriptionSaving(false);
    }
  };

  const openPrescriptionHistoryModal = async (patient) => {
    setHistoryTarget(patient);
    setHistoryLoading(true);
    setHistoryError("");
    setHistoryItems([]);
    setIsPrescriptionHistoryModalOpen(true);

    try {
      const res = await api.get(`/doctor/patients/${patient.id}/prescriptions?limit=25`);
      setHistoryItems(res.data?.data?.items || []);
    } catch (err) {
      setHistoryError(err?.response?.data?.message || "Failed to load prescription history.");
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-primary text-slate-50 relative overflow-hidden">
      {/* Background AI Visuals */}
      <div className="absolute top-0 -left-20 w-[40rem] h-[40rem] bg-brand-accent/5 rounded-full blur-[120px] animate-pulse-slow pointer-events-none" />
      <div className="absolute bottom-0 -right-20 w-[40rem] h-[40rem] bg-emerald-500/5 rounded-full blur-[120px] animate-pulse-slow pointer-events-none" style={{ animationDelay: '2s' }} />
      <div className="neural-grid absolute inset-0 opacity-[0.1] pointer-events-none" />

      <Navbar />

      <main className="p-6 md:p-10 max-w-7xl mx-auto relative z-10 pt-32">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-4">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-dark text-brand-accent text-[10px] font-black uppercase tracking-[0.2em] mb-4 shadow-sm border border-brand-accent/20">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-pulse" />
              Live Monitoring Active
            </div>
            <h1 className="text-4xl md:text-5xl font-black mb-2 tracking-tighter text-white">Neural Core <span className="text-brand-accent drop-shadow-[0_0_10px_rgba(0,242,212,0.4)]">Dashboard</span></h1>
            <p className="text-slate-400 font-medium">Monitoring {patients.length} active patient pipelines via advanced telemetry.</p>
          </motion.div>
          <div className="flex items-center gap-3">
            {doctor && (
              <motion.div
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                className="hidden lg:flex items-center gap-3 px-4 py-2 glass-dark rounded-xl border border-slate-800 mr-2"
              >
                <div className="w-9 h-9 rounded-full bg-brand-accent/20 flex items-center justify-center border border-brand-accent/30 shadow-[0_0_10px_rgba(0,242,212,0.2)]">
                  <UserIcon className="text-brand-accent" size={16} />
                </div>
                <div className="text-left">
                  <p className="text-white font-black text-xs leading-none mb-1">Dr. {doctor.name}</p>
                  <p className="text-brand-accent text-[9px] uppercase font-bold tracking-widest leading-none opacity-80">
                    {doctor.role === 'admin' ? 'System Admin' : 'Senior Specialist'}
                  </p>
                </div>
                <button
                  onClick={openProfileModal}
                  className="ml-2 w-7 h-7 rounded-full bg-slate-800/60 hover:bg-brand-accent/20 flex items-center justify-center border border-slate-700 hover:border-brand-accent/40 transition-all group/edit"
                  title="Edit Profile"
                >
                  <Settings size={13} className="text-slate-400 group-hover/edit:text-brand-accent transition-colors" />
                </button>
              </motion.div>
            )}

            <motion.button
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              onClick={() => setIsAddModalOpen(true)}
              className="px-6 py-3 bg-brand-accent/10 border border-brand-accent/50 text-brand-accent font-black uppercase tracking-widest rounded-xl hover:bg-brand-accent hover:text-brand-primary hover:shadow-[0_0_20px_rgba(0,242,212,0.4)] transition-all cursor-pointer flex items-center gap-2"
            >
              <Users size={18} /> New Patient
            </motion.button>

            <motion.button
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              onClick={() => navigate('/voice-consultations')}
              className="px-6 py-3 bg-brand-accent/10 border border-brand-accent/50 text-brand-accent font-black uppercase tracking-widest rounded-xl hover:bg-brand-accent hover:text-brand-primary hover:shadow-[0_0_20px_rgba(0,242,212,0.4)] transition-all cursor-pointer flex items-center gap-2"
              title="View and manage voice screenings"
            >
              🎤 Voice Screening
            </motion.button>

            <motion.button
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              onClick={handleLogout}
              className="px-6 py-3 bg-brand-danger/20 border border-brand-danger/50 text-brand-danger font-black uppercase tracking-widest rounded-xl hover:bg-brand-danger hover:text-white hover:shadow-[0_0_20px_rgba(244,63,94,0.4)] transition-all cursor-pointer"
            >
              Logout
            </motion.button>
          </div>
        </header>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {[
            { label: "High Risk Alerts", count: highRiskCount, color: "text-brand-danger", icon: AlertTriangle, drop: "drop-shadow-[0_0_8px_rgba(244,63,94,0.6)]" },
            { label: "Stable Profiles", count: stableCount, color: "text-brand-success", icon: ShieldCheck, drop: "drop-shadow-[0_0_8px_rgba(16,185,129,0.6)]" },
            { label: "Pending Analysis", count: pendingCount, color: "text-brand-accent", icon: ActivitySquare, drop: "drop-shadow-[0_0_8px_rgba(0,242,212,0.6)]" },
            { label: "Total Monitored", count: patients.length, color: "text-white", icon: Users, drop: "" },
          ].map((stat, idx) => (
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.1 }}
              key={idx} className="glass-dark p-6 rounded-2xl border border-slate-800 relative overflow-hidden group hover:border-brand-accent/30 hover:shadow-[0_0_15px_rgba(0,242,212,0.1)] transition-all"
            >
              <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                <stat.icon size={48} className={stat.color} />
              </div>
              <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-2">
                <stat.icon size={14} className={stat.color} /> {stat.label}
              </p>
              <h3 className={`text-4xl font-black ${stat.color} ${stat.drop}`}>{stat.count}</h3>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-dark p-6 rounded-3xl border border-slate-800 relative overflow-hidden mb-12"
        >
          <div className="absolute -top-10 right-0 w-40 h-40 bg-brand-accent/10 rounded-full blur-[70px] pointer-events-none" />
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 relative z-10">
            <div>
              <div className="text-[10px] uppercase tracking-widest font-black text-brand-accent mb-2">Longitudinal Future Model</div>
              <h2 className="text-2xl font-black text-white">Real-data training snapshot</h2>
              <p className="text-slate-400 text-sm mt-1">
                This block shows the trained future-risk model quality, separate from any individual patient prediction.
              </p>
            </div>
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-black ${
              liveModelStatus?.status === "READY"
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                : "border-amber-400/30 bg-amber-400/10 text-amber-300"
            }`}>
              <span className={`w-2 h-2 rounded-full ${liveModelStatus?.status === "READY" ? "bg-emerald-300" : "bg-amber-300"}`} />
              {liveModelStatus?.status || "UNKNOWN"}
            </div>
          </div>

          {liveModelSummary ? (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mt-6 relative z-10">
                {[
                  { label: "Training Rows", value: liveModelSummary.rows, accent: "text-white", icon: Users },
                  { label: "Test ROC-AUC", value: liveModelSummary.rocAuc, accent: "text-brand-accent", icon: ActivitySquare },
                  { label: "Test Accuracy", value: liveModelSummary.accuracy, accent: "text-emerald-300", icon: ShieldCheck },
                  { label: "Positive Cases", value: liveModelSummary.positiveRatio, accent: "text-amber-300", icon: HeartPulse },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                    <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 flex items-center gap-2">
                      <item.icon size={12} className={item.accent} />
                      {item.label}
                    </div>
                    <div className={`text-2xl font-black mt-2 ${item.accent}`}>{item.value}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4 relative z-10">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Training Strategy</div>
                  <div className="text-white font-bold">{liveModelMetrics.strategy || "Unavailable"}</div>
                  <div className="text-slate-400 text-xs mt-2">
                    Synthetic data: {liveModelMetrics.syntheticDataUsed === false ? "No" : liveModelMetrics.syntheticDataUsed === true ? "Yes" : "Unknown"}
                  </div>
                  <div className="text-slate-400 text-xs mt-1">Model: {liveModelMetrics.modelType || "Unavailable"}</div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Dataset Coverage</div>
                  <div className="text-white font-bold">{liveModelSummary.sourceBreakdown}</div>
                  <div className="text-slate-400 text-xs mt-2">Features used: {formatMetricCount(liveModelMetrics.featureCount)}</div>
                  <div className="text-slate-400 text-xs mt-1">Threshold: {formatMetricPercent(liveModelMetrics.threshold)}</div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Validation Snapshot</div>
                  <div className="text-white font-bold">Val ROC-AUC {formatMetricPercent(liveModelMetrics.validationRocAuc)}</div>
                  <div className="text-slate-400 text-xs mt-2">Val Avg Precision: {formatMetricPercent(liveModelMetrics.validationAveragePrecision)}</div>
                  <div className="text-slate-400 text-xs mt-1">Last trained: {liveModelSummary.lastTrainedAt}</div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/20 p-4 mt-6 text-sm text-slate-400 relative z-10">
              {liveModelStatusError || "Live model metrics are not available yet."}
            </div>
          )}
        </motion.div>

        {linkedPatientSummary ? (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-dark p-6 rounded-3xl border border-slate-800 relative overflow-hidden mb-12">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-widest font-black text-brand-accent mb-2">Recently Linked Patient</div>
                <h2 className="text-2xl font-black text-white">{linkedPatientSummary.name}</h2>
                <p className="text-slate-400 text-sm mt-1">
                  Age {linkedPatientSummary.age} • {linkedPatientSummary.gender} • Last update {linkedPatientSummary.lastUpdated}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className={`px-3 py-1 rounded-full border text-xs font-black ${getRiskTone(linkedPatientSummary.riskLevel)}`}>
                  {linkedPatientSummary.riskLevel} {linkedPatientSummary.riskScore != null ? `(${linkedPatientSummary.riskScore})` : ""}
                </span>
                <span className={`px-3 py-1 rounded-full border text-xs font-black ${getFreshnessTone(linkedPatientSummary.realTimeStatus)}`}>
                  {linkedPatientSummary.realTimeStatus?.isLive ? "Live watch data" : "Stale or missing watch"}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Heart Rate</div>
                <div className="text-white text-2xl font-black mt-2">{linkedPatientSummary.measurements.heartRate ?? "--"} bpm</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">SpO2</div>
                <div className="text-white text-2xl font-black mt-2">{linkedPatientSummary.measurements.oxygenLevel ?? "--"} %</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Steps</div>
                <div className="text-white text-2xl font-black mt-2">{linkedPatientSummary.measurements.steps ?? "--"}</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Blood Pressure</div>
                <div className="text-white text-2xl font-black mt-2">
                  {linkedPatientSummary.measurements.bloodPressure?.systolic != null && linkedPatientSummary.measurements.bloodPressure?.diastolic != null
                    ? `${linkedPatientSummary.measurements.bloodPressure.systolic}/${linkedPatientSummary.measurements.bloodPressure.diastolic}`
                    : "--"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Risk Summary</div>
                <div className="text-white text-lg font-black mt-2">
                  {linkedPatientSummary.futureDiseaseRisk?.diseaseName || "Current patient risk overview"}
                </div>
                <p className="text-slate-400 text-sm mt-2">
                  {linkedPatientSummary.futureDiseaseRisk?.probabilityPercent != null
                    ? `${linkedPatientSummary.futureDiseaseRisk.probabilityPercent}% predicted risk with ${linkedPatientSummary.futureDiseaseRisk.confidence ?? "--"}% confidence`
                    : "Live future-risk prediction will appear when fresh watch data and report extraction are ready."}
                </p>
                {linkedPatientSummary.reportSummaryText ? (
                  <p className="text-slate-300 text-sm mt-3">{linkedPatientSummary.reportSummaryText}</p>
                ) : null}
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
                <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Doctor Summary</div>
                <div className="text-slate-300 text-sm space-y-2 mt-2">
                  <div>Stress: <span className="text-white font-semibold">{linkedPatientSummary.measurements.stressScore ?? "--"}</span></div>
                  <div>Blood Sugar: <span className="text-white font-semibold">{linkedPatientSummary.measurements.bloodSugar ?? "--"}</span></div>
                  <div>Cholesterol: <span className="text-white font-semibold">{linkedPatientSummary.measurements.cholesterol ?? "--"}</span></div>
                  <div>Risk Factors: <span className="text-white font-semibold">{linkedPatientSummary.riskFactors.length ? linkedPatientSummary.riskFactors.join(", ") : "None highlighted"}</span></div>
                  <div>Recommendations: <span className="text-white font-semibold">{linkedPatientSummary.recommendations.length ? linkedPatientSummary.recommendations.slice(0, 2).join(" • ") : "No active recommendation yet"}</span></div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}

        {/* Global Telemetry Chart */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="glass-dark p-6 rounded-3xl border border-slate-800 relative overflow-hidden mb-12 shadow-2xl">
          <div className="absolute top-0 right-0 w-64 h-64 bg-brand-accent/5 rounded-full blur-[80px] pointer-events-none" />

          <div className="flex items-center justify-between mb-8 relative z-10">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <HeartPulse className="text-brand-accent" /> System-Wide Anomaly Detection
              </h2>
              <p className="text-slate-400 text-sm mt-1">Real-time risk indexing from connected wearable devices.</p>
            </div>
            <div className="flex gap-4 items-center">
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${telemetryConnected ? 'bg-emerald-500/10 border border-emerald-500/30' : 'bg-yellow-500/10 border border-yellow-500/30'}`}>
                <div className={`w-2 h-2 rounded-full ${telemetryConnected ? 'bg-emerald-500 animate-pulse' : 'bg-yellow-500'}`}></div>
                <span className={`text-xs font-bold uppercase tracking-widest ${telemetryConnected ? 'text-emerald-400' : 'text-yellow-400'}`}>
                  {telemetryConnected ? 'Connected' : 'Connecting...'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-brand-accent shadow-[0_0_8px_rgba(0,242,212,0.8)]"></div>
                <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">Risk Index</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-brand-danger shadow-[0_0_8px_rgba(244,63,94,0.8)]"></div>
                <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">Anomaly Rate</span>
              </div>
            </div>
          </div>

          <div className="h-[300px] w-full relative z-10">
            {telemetryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={telemetryData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="time" stroke="#64748b" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis stroke="#64748b" tick={{ fill: '#64748b', fontSize: 12 }} axisLine={false} tickLine={false} dx={-10} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)' }}
                    itemStyle={{ color: '#00f2d4', fontWeight: 'bold' }}
                    labelStyle={{ color: '#94a3b8', marginBottom: '8px' }}
                  />
                  <Line type="monotone" dataKey="riskIndex" stroke="#00f2d4" strokeWidth={3} dot={{ r: 4, fill: '#00f2d4', strokeWidth: 2, stroke: '#0f172a' }} activeDot={{ r: 6, fill: '#00f2d4', stroke: '#fff', strokeWidth: 2 }} animationDuration={1500} />
                  <Line type="monotone" dataKey="anomalyRate" stroke="#f43f5e" strokeWidth={3} dot={{ r: 4, fill: '#f43f5e', strokeWidth: 2, stroke: '#0f172a' }} activeDot={{ r: 6, fill: '#f43f5e', stroke: '#fff', strokeWidth: 2 }} animationDuration={1500} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4">
                  <HeartPulse size={32} className="text-slate-600 animate-pulse" />
                </div>
                <h3 className="text-lg font-bold text-slate-400 mb-2">Waiting for Wearable Data</h3>
                <p className="text-sm text-slate-500 max-w-md">Connect a wearable device and send health data to see real-time telemetry updates here.</p>
              </div>
            )}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="glass-dark p-6 rounded-3xl border border-slate-800 relative overflow-hidden mb-12">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-3">
                <HeartPulse className="text-brand-accent" /> Real-Time Heart Prediction
              </h2>
              <p className="text-slate-400 text-sm mt-1">Fresh watch data plus extracted report signals only.</p>
            </div>
            <span className={`text-[11px] font-bold px-3 py-1 rounded-full border ${getFreshnessTone(latestPredictionEvent?.risk?.realTimeStatus)}`}>
              {latestPredictionEvent?.risk?.realTimeStatus?.isLive ? 'Live model ready' : 'Waiting for fresh sync'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-5">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4 md:col-span-2">
              <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Latest Patient Event</div>
              <div className="text-white text-lg font-black mt-2">
                {latestPredictionEvent?.patientName || "No live prediction yet"}
              </div>
              <div className="text-slate-400 text-sm mt-1">
                {latestPredictionEvent?.risk?.diseaseName || "The next live watch update will appear here."}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
              <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Probability</div>
              <div className="text-white text-3xl font-black mt-2">
                {latestPredictionEvent?.risk?.probabilityPercent != null ? `${latestPredictionEvent.risk.probabilityPercent}%` : "--"}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/30 p-4">
              <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Risk Level</div>
              <div className={`inline-flex mt-2 px-3 py-1 rounded-full border text-xs font-black ${getRiskTone(latestPredictionEvent?.risk?.riskLevel)}`}>
                {latestPredictionEvent?.risk?.riskLevel || "WAITING"}
              </div>
              <div className="text-slate-400 text-xs mt-2">
                Confidence {latestPredictionEvent?.risk?.confidence != null ? `${latestPredictionEvent.risk.confidence}%` : "--"}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Live Patient Stream */}
        {/* Patient Stream */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="glass-dark rounded-3xl overflow-hidden border border-slate-800 shadow-2xl relative">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-accent/50 to-transparent opacity-50"></div>

          <div className="px-6 py-5 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
            <h2 className="text-lg font-bold text-white flex items-center gap-2"><Activity size={18} className="text-brand-accent" /> Real-Time Trajectory Stream</h2>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_5px_rgba(16,185,129,0.5)]"></span> Live Sync
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/50">
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate-500">Patient ID / Name</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate-500">Risk</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate-500">Live Summary</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate-500">Last Telemetry</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-widest text-slate-500 text-right">Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {patients.length > 0 ? (
                  patients.map((p) => (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-800/30 transition-colors cursor-pointer group"
                      onClick={() => navigate(`/patient/${p.id}/live`)}
                    >
                      <td className="px-6 py-5">
                        <div className="font-bold text-slate-200 group-hover:text-brand-accent transition-colors">{p.name}</div>
                        <div className="text-[10px] font-mono text-slate-500 uppercase">SYS-{p.id.slice(-4).padStart(4, '0')}</div>
                        <div className={`inline-flex mt-2 px-2 py-1 rounded-full border text-[10px] font-bold ${getFreshnessTone(p.realTimeStatus)}`}>
                          {p.realTimeStatus?.isLive ? "Live watch" : "Stale watch"}
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <span className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getRiskTone(p.riskLevel)}`}>
                          {p.riskLevel} {typeof p.riskScore === 'number' ? `(${p.riskScore}%)` : ''}
                        </span>
                        <div className="text-[11px] text-slate-400 mt-2">
                          {p.futureDiseaseRisk?.diseaseName || 'Awaiting live prediction'}
                        </div>
                      </td>
                      <td className="px-6 py-5">
                        <div className="text-sm text-slate-300 space-y-1">
                          <div>HR: <span className="font-semibold text-white">{p.summary?.heartRate ?? 'N/A'}</span></div>
                          <div>SpO2: <span className="font-semibold text-white">{p.summary?.oxygenLevel ?? 'N/A'}</span></div>
                          <div>Steps: <span className="font-semibold text-white">{p.summary?.steps ?? 'N/A'}</span></div>
                          <div>AQI: <span className="font-semibold text-white">{p.summary?.aqi ?? 'N/A'}</span></div>
                          <div>Temp: <span className="font-semibold text-white">{p.summary?.temperature ?? 'N/A'}</span></div>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-slate-400 text-sm italic">{p.lastUpdate}</td>
                      <td className="px-6 py-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openPrescriptionHistoryModal(p);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-600 text-slate-300 text-[10px] font-black uppercase tracking-widest hover:bg-slate-700 hover:text-white transition-colors"
                          >
                            Rx History
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openPrescriptionModal(p);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-brand-accent/40 text-brand-accent text-[10px] font-black uppercase tracking-widest hover:bg-brand-accent hover:text-brand-primary transition-colors"
                          >
                            Add Rx
                          </button>
                          <button className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center ml-auto group-hover:bg-brand-accent group-hover:border-brand-accent transition-colors">
                            <ArrowRight size={14} className="text-slate-400 group-hover:text-brand-primary transition-colors" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center">
                        <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4">
                          <Users size={32} className="text-slate-600" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-400 mb-2">No Patients Yet</h3>
                        <p className="text-sm text-slate-500 mb-4">Add your first patient to start monitoring their health data.</p>
                        <button
                          onClick={(e) => { e.stopPropagation(); setIsAddModalOpen(true); }}
                          className="px-4 py-2 bg-brand-accent/10 border border-brand-accent/50 text-brand-accent font-bold uppercase tracking-widest rounded-lg hover:bg-brand-accent hover:text-brand-primary transition-all text-xs"
                        >
                          Add Patient
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* ═══════ PATIENT INBOX MESSAGES ═══════ */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} className="glass-dark rounded-3xl overflow-hidden border border-slate-800 shadow-2xl relative mt-12">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-purple-500/50 to-transparent opacity-50"></div>

          <div className="px-6 py-5 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <MessageCircle size={18} className="text-purple-400" /> Patient Inbox
              {inboxTotalUnread > 0 && (
                <span className="ml-2 w-6 h-6 rounded-full bg-brand-danger text-white text-[10px] font-black flex items-center justify-center animate-pulse shadow-lg">
                  {inboxTotalUnread}
                </span>
              )}
            </h2>
            <div className="flex items-center gap-3">
              <button
                onClick={async () => {
                  setInboxLoading(true);
                  try {
                    const res = await api.get('/chat/inbox');
                    const data = res.data?.data || {};
                    setInboxMessages(data.conversations || []);
                    setInboxTotalUnread(data.totalUnread || 0);
                  } catch (err) {
                    setInboxMessages([]);
                    setInboxTotalUnread(0);
                  } finally {
                    setInboxLoading(false);
                  }
                }}
                className="px-4 py-2 bg-purple-500/10 border border-purple-500/30 text-purple-400 font-black uppercase tracking-widest rounded-xl hover:bg-purple-500/20 transition-all cursor-pointer flex items-center gap-2 text-[10px]"
              >
                ↻ Refresh Inbox
              </button>
            </div>
          </div>

          <div className="p-4">
            {inboxLoading ? (
              <div className="flex flex-col items-center justify-center py-12">
                <div className="w-10 h-10 rounded-full border-2 border-purple-500/30 border-t-purple-500 animate-spin mb-3" />
                <p className="text-slate-400 text-sm">Loading patient messages...</p>
              </div>
            ) : inboxMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 rounded-full bg-slate-800/50 flex items-center justify-center mb-4">
                  <MessageCircle size={32} className="text-slate-600" />
                </div>
                <h3 className="text-lg font-bold text-slate-400 mb-2">No Patient Messages Yet</h3>
                <p className="text-sm text-slate-500 mb-4">Click "Refresh Inbox" to load messages, or wait for patients to send you messages.</p>
                <button
                  onClick={async () => {
                    setInboxLoading(true);
                    try {
                      const res = await api.get('/chat/inbox');
                      const data = res.data?.data || {};
                      setInboxMessages(data.conversations || []);
                      setInboxTotalUnread(data.totalUnread || 0);
                    } catch {
                      setInboxMessages([]);
                    } finally {
                      setInboxLoading(false);
                    }
                  }}
                  className="px-5 py-2.5 bg-purple-500/10 border border-purple-500/40 text-purple-400 font-bold uppercase tracking-widest rounded-xl hover:bg-purple-500/20 transition-all text-xs"
                >
                  Load Messages
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {inboxMessages.map((conv) => {
                  const isExpanded = expandedConv === conv.conversationId;
                  const patientName = conv.patient?.name || 'Unknown Patient';
                  const latestMsg = conv.messages?.[conv.messages.length - 1];
                  const convId = conv.conversationId;

                  return (
                    <div key={convId} className="glass-dark rounded-2xl border border-slate-800 overflow-hidden hover:border-purple-500/30 transition-colors">
                      {/* Conversation Header */}
                      <button
                        onClick={() => setExpandedConv(isExpanded ? null : convId)}
                        className="w-full px-5 py-4 flex items-center justify-between cursor-pointer hover:bg-slate-800/30 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative">
                            <div className="w-11 h-11 rounded-full bg-purple-500/15 border border-purple-500/30 flex items-center justify-center">
                              <UserIcon size={18} className="text-purple-400" />
                            </div>
                            {conv.unreadCount > 0 && (
                              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-brand-danger text-white text-[9px] font-black flex items-center justify-center shadow-lg animate-pulse">
                                {conv.unreadCount}
                              </span>
                            )}
                          </div>
                          <div className="text-left">
                            <p className="text-white font-bold text-sm">{patientName}</p>
                            <p className="text-slate-400 text-xs truncate max-w-[280px]">
                              {latestMsg?.messageType === 'voice_note' && '🎤 '}
                              {latestMsg?.content?.substring(0, 60) || 'No messages'}
                              {latestMsg?.content?.length > 60 ? '...' : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {conv.isUrgent && (
                            <span className="px-2 py-0.5 rounded-full bg-brand-danger/20 border border-brand-danger/30 text-brand-danger text-[9px] font-black uppercase flex items-center gap-1">
                              <AlertTriangle size={10} /> Urgent
                            </span>
                          )}
                          {conv.unreadCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/30 text-purple-400 text-[9px] font-black">
                              {conv.unreadCount} new
                            </span>
                          )}
                          <div className="flex items-center gap-1 text-slate-500 text-[10px]">
                            <Clock size={10} />
                            {latestMsg?.createdAt ? new Date(latestMsg.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                          </div>
                          {isExpanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                        </div>
                      </button>

                      {/* Expanded Messages */}
                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25 }}
                          >
                            <div className="border-t border-slate-800">
                              {/* Message List */}
                              <div className="px-5 py-4 max-h-[350px] overflow-y-auto space-y-2" style={{ scrollbarWidth: 'thin' }}>
                                {conv.messages.map((msg, idx) => {
                                  const isDoctor = msg.senderRole === 'doctor';
                                  const isVoice = msg.messageType === 'voice_note';
                                  return (
                                    <div key={msg._id || idx} className={`flex ${isDoctor ? 'justify-end' : 'justify-start'}`}>
                                      <div className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${isDoctor
                                        ? 'bg-brand-accent/15 border border-brand-accent/20 text-slate-100 rounded-tr-sm'
                                        : 'bg-slate-800/60 border border-slate-700 text-slate-200 rounded-tl-sm'
                                        }`}>
                                        {!isDoctor && (
                                          <div className="text-[9px] font-bold text-purple-400 uppercase tracking-widest mb-0.5">
                                            {msg.senderId?.name || patientName}
                                          </div>
                                        )}
                                        {isVoice && (
                                          <div className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-amber-400 mb-1">
                                            <Volume2 size={10} /> Voice Note
                                          </div>
                                        )}
                                        <p>{msg.content}</p>
                                        {/* Render attachments */}
                                        {msg.attachments && msg.attachments.length > 0 && (
                                          <div className="mt-2 space-y-1">
                                            {msg.attachments.map((att, ai) => {
                                              const isImg = att.fileType?.startsWith('image/');
                                              const fileUrl = resolveBackendUrl(att.fileUrl);
                                              return isImg ? (
                                                <a key={ai} href={fileUrl} target="_blank" rel="noopener noreferrer" className="block">
                                                  <img src={fileUrl} alt={att.fileName} className="max-w-[220px] rounded-lg border border-slate-600 hover:border-purple-400 transition-colors" />
                                                </a>
                                              ) : (
                                                <a key={ai} href={fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900/50 border border-slate-600 hover:border-purple-400 transition-colors">
                                                  <FileText size={14} className="text-blue-400" />
                                                  <span className="text-xs text-blue-300 truncate max-w-[160px]">{att.fileName}</span>
                                                  <span className="text-[8px] text-slate-500">{att.fileSize ? `${(att.fileSize / 1024).toFixed(0)}KB` : ''}</span>
                                                </a>
                                              );
                                            })}
                                          </div>
                                        )}
                                        <div className="flex items-center justify-end gap-2 mt-1">
                                          <span className="text-[9px] text-slate-500">
                                            {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Reply Input */}
                              <div className="px-5 py-3 border-t border-slate-800/50 bg-slate-900/30">
                                {replyRecording[convId] && (
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                    <span className="text-[10px] text-red-400 font-bold uppercase tracking-widest animate-pulse">Recording voice note...</span>
                                  </div>
                                )}
                                {/* File Previews */}
                                {replyFiles[convId] && replyFiles[convId].length > 0 && (
                                  <div className="flex flex-wrap gap-2 mb-2">
                                    {replyFiles[convId].map((f, fi) => (
                                      <div key={fi} className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/60 border border-slate-700 text-xs">
                                        {f.type.startsWith('image/') ? (
                                          <img src={URL.createObjectURL(f)} alt={f.name} className="w-8 h-8 rounded object-cover" />
                                        ) : (
                                          <FileText size={12} className="text-blue-400" />
                                        )}
                                        <span className="text-slate-300 truncate max-w-[80px]">{f.name}</span>
                                        <button onClick={() => {
                                          setReplyFiles(prev => ({
                                            ...prev,
                                            [convId]: prev[convId].filter((_, i) => i !== fi)
                                          }));
                                        }} className="text-slate-500 hover:text-red-400">
                                          <X size={10} />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <div className="flex items-center gap-2">
                                  {/* Mic Button */}
                                  <button
                                    onClick={() => {
                                      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
                                      if (!SR) return;
                                      if (replyRecording[convId]) {
                                        if (replyRecognitionRefs[convId]) replyRecognitionRefs[convId].stop();
                                        setReplyRecording(prev => ({ ...prev, [convId]: false }));
                                        return;
                                      }
                                      const rec = new SR();
                                      rec.continuous = true; rec.interimResults = true; rec.lang = 'en-US';
                                      let finalText = '';
                                      rec.onresult = (e) => {
                                        let interim = '';
                                        for (let i = e.resultIndex; i < e.results.length; i++) {
                                          if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' ';
                                          else interim += e.results[i][0].transcript;
                                        }
                                        setReplyTexts(prev => ({ ...prev, [convId]: (finalText + interim).trim() }));
                                      };
                                      rec.onend = () => setReplyRecording(prev => ({ ...prev, [convId]: false }));
                                      rec.onerror = () => setReplyRecording(prev => ({ ...prev, [convId]: false }));
                                      replyRecognitionRefs[convId] = rec;
                                      rec.start();
                                      setReplyRecording(prev => ({ ...prev, [convId]: true }));
                                    }}
                                    className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer flex-shrink-0 ${replyRecording[convId]
                                      ? 'bg-red-500/20 border-red-500/40 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.3)]'
                                      : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-purple-400 hover:border-purple-500/40'
                                      }`}
                                    title={replyRecording[convId] ? 'Stop recording' : 'Record voice note'}
                                  >
                                    {replyRecording[convId] ? <MicOff size={14} /> : <Mic size={14} />}
                                  </button>

                                  {/* Image Picker */}
                                  <label className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/40 transition-all cursor-pointer flex-shrink-0" title="Attach image">
                                    <ImageIcon size={14} />
                                    <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => {
                                      const files = Array.from(e.target.files || []);
                                      if (files.length) setReplyFiles(prev => ({ ...prev, [convId]: [...(prev[convId] || []), ...files] }));
                                      e.target.value = '';
                                    }} />
                                  </label>

                                  {/* File Picker */}
                                  <label className="w-9 h-9 rounded-xl flex items-center justify-center bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-blue-400 hover:border-blue-500/40 transition-all cursor-pointer flex-shrink-0" title="Attach file">
                                    <Paperclip size={14} />
                                    <input type="file" accept=".pdf,.doc,.docx,.txt" multiple className="hidden" onChange={(e) => {
                                      const files = Array.from(e.target.files || []);
                                      if (files.length) setReplyFiles(prev => ({ ...prev, [convId]: [...(prev[convId] || []), ...files] }));
                                      e.target.value = '';
                                    }} />
                                  </label>

                                  {/* Text Input */}
                                  <input
                                    value={replyTexts[convId] || ''}
                                    onChange={(e) => setReplyTexts(prev => ({ ...prev, [convId]: e.target.value }))}
                                    onKeyDown={async (e) => {
                                      if (e.key !== 'Enter') return;
                                      const hasText = (replyTexts[convId] || '').trim();
                                      const hasFiles = replyFiles[convId] && replyFiles[convId].length > 0;
                                      if (!hasText && !hasFiles) return;
                                      setReplySending(prev => ({ ...prev, [convId]: true }));
                                      try {
                                        const fd = new FormData();
                                        fd.append('conversationId', convId);
                                        fd.append('content', (replyTexts[convId] || '').trim());
                                        fd.append('messageType', replyRecording[convId] ? 'voice_note' : 'text');
                                        if (hasFiles) {
                                          replyFiles[convId].forEach(f => fd.append('attachments', f));
                                        }
                                        await api.post('/chat/reply', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                        setReplyTexts(prev => ({ ...prev, [convId]: '' }));
                                        setReplyFiles(prev => ({ ...prev, [convId]: [] }));
                                        const res2 = await api.get('/chat/inbox');
                                        const data = res2.data?.data || {};
                                        setInboxMessages(data.conversations || []);
                                        setInboxTotalUnread(data.totalUnread || 0);
                                      } catch { } finally {
                                        setReplySending(prev => ({ ...prev, [convId]: false }));
                                      }
                                    }}
                                    placeholder={replyRecording[convId] ? 'Listening...' : 'Type a reply...'}
                                    className="flex-1 bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-purple-500/50 focus:border-purple-500 transition-all"
                                  />

                                  {/* Send Button */}
                                  <button
                                    onClick={async () => {
                                      const hasText = (replyTexts[convId] || '').trim();
                                      const hasFiles = replyFiles[convId] && replyFiles[convId].length > 0;
                                      if ((!hasText && !hasFiles) || replySending[convId]) return;
                                      setReplySending(prev => ({ ...prev, [convId]: true }));
                                      try {
                                        const fd = new FormData();
                                        fd.append('conversationId', convId);
                                        fd.append('content', hasText || '');
                                        fd.append('messageType', replyRecording[convId] ? 'voice_note' : 'text');
                                        if (hasFiles) {
                                          replyFiles[convId].forEach(f => fd.append('attachments', f));
                                        }
                                        await api.post('/chat/reply', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                        setReplyTexts(prev => ({ ...prev, [convId]: '' }));
                                        setReplyFiles(prev => ({ ...prev, [convId]: [] }));
                                        const res2 = await api.get('/chat/inbox');
                                        const data = res2.data?.data || {};
                                        setInboxMessages(data.conversations || []);
                                        setInboxTotalUnread(data.totalUnread || 0);
                                      } catch { } finally {
                                        setReplySending(prev => ({ ...prev, [convId]: false }));
                                      }
                                    }}
                                    disabled={!(replyTexts[convId] || '').trim() && !(replyFiles[convId] && replyFiles[convId].length > 0) || replySending[convId]}
                                    className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all disabled:opacity-30 flex-shrink-0"
                                    style={{
                                      background: ((replyTexts[convId] || '').trim() || (replyFiles[convId] && replyFiles[convId].length > 0)) && !replySending[convId]
                                        ? 'linear-gradient(135deg, #a855f7, #6366f1)'
                                        : 'rgba(255,255,255,0.06)'
                                    }}
                                    title="Send reply"
                                  >
                                    <Send size={14} className="text-white" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </motion.div>

        {/* ═══════ PATIENT PERSONAL DATA SUMMARY TABLE — LIVE 5-MIN REFRESH ═══════ */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }} className="glass-dark rounded-3xl overflow-hidden border border-slate-800 shadow-2xl relative mt-12">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-emerald-500/50 to-transparent opacity-50"></div>

          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-800 flex flex-wrap justify-between items-center bg-slate-900/50">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Activity size={18} className="text-emerald-400" />
              Patient Personal Dashboard — Live Summary
            </h2>
            <div className="flex items-center gap-4">
              {/* Countdown */}
              <div className="flex items-center gap-2">
                <div className="w-32 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: 'linear-gradient(90deg, #10b981, #06b6d4)' }}
                    animate={{ width: `${(liveTableCountdown / 300) * 100}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 font-mono w-12 text-right">
                  {Math.floor(liveTableCountdown / 60)}:{String(liveTableCountdown % 60).padStart(2, '0')}
                </span>
              </div>
              {/* Manual Refresh */}
              <button
                onClick={async () => {
                  try {
                    const res = await api.get('/doctor/patients');
                    setPatients((res.data.data || []).map(normalizePatient));
                    setLiveTableRefreshTime(new Date());
                    setLiveTableCountdown(300);
                  } catch { }
                }}
                className="px-4 py-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-black uppercase tracking-widest rounded-xl hover:bg-emerald-500/20 transition-all cursor-pointer flex items-center gap-2 text-[10px]"
              >
                ↻ Sync Now
              </button>
              <div className="text-[10px] text-slate-500 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_5px_rgba(16,185,129,0.5)]"></span>
                Updated {liveTableRefreshTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/60">
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800">Patient</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">❤️ HR</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">🫁 SpO2</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">🚶 Steps</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">😰 Stress</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">🌡 Temp</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">🌬 AQI</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">🩸 BP</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">⚠️ Risk</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800">🔬 Disease</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">📊 Conf</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800 text-center">📡 Status</th>
                  <th className="px-4 py-3 text-[9px] font-black uppercase tracking-widest text-slate-500 border-b border-slate-800">🕐 Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {patients.length > 0 ? (
                  patients.map((p) => {
                    const hr = p.summary?.heartRate;
                    const spo2 = p.summary?.oxygenLevel;
                    const steps = p.summary?.steps;
                    const stress = p.summary?.stressScore;
                    const temp = p.summary?.temperature;
                    const aqi = p.summary?.aqi;
                    const bp = p.summary?.bloodPressure || p.measurements?.bloodPressure;
                    const risk = p.riskLevel;
                    const disease = p.futureDiseaseRisk?.diseaseName;
                    const conf = p.futureDiseaseRisk?.confidence ?? p.riskScore;
                    const isLive = p.realTimeStatus?.isLive;

                    // Color coding helpers
                    const hrColor = hr != null ? (hr > 100 || hr < 50 ? 'text-rose-400' : 'text-emerald-400') : 'text-slate-600';
                    const spo2Color = spo2 != null ? (spo2 < 94 ? 'text-rose-400' : spo2 < 96 ? 'text-amber-400' : 'text-emerald-400') : 'text-slate-600';
                    const stressColor = stress != null ? (stress > 70 ? 'text-rose-400' : stress > 40 ? 'text-amber-400' : 'text-emerald-400') : 'text-slate-600';
                    const aqiColor = aqi != null ? (aqi > 100 ? 'text-rose-400' : aqi > 50 ? 'text-amber-400' : 'text-emerald-400') : 'text-slate-600';

                    return (
                      <tr
                        key={p.id}
                        className="hover:bg-slate-800/30 transition-colors cursor-pointer group"
                        onClick={() => navigate(`/patient/${p.id}/live`)}
                      >
                        {/* Patient Name */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-purple-500/15 border border-purple-500/30 flex items-center justify-center flex-shrink-0">
                              <UserIcon size={12} className="text-purple-400" />
                            </div>
                            <div>
                              <div className="text-white font-bold text-xs group-hover:text-brand-accent transition-colors">{p.name}</div>
                              <div className="text-[9px] text-slate-500 font-mono">ID-{p.id.slice(-4).padStart(4, '0')}</div>
                            </div>
                          </div>
                        </td>
                        {/* Heart Rate */}
                        <td className="px-4 py-3 text-center">
                          <span className={`text-sm font-black ${hrColor}`}>{hr != null ? Math.round(hr) : '—'}</span>
                          {hr != null && <div className="text-[8px] text-slate-600">bpm</div>}
                        </td>
                        {/* SpO2 */}
                        <td className="px-4 py-3 text-center">
                          <span className={`text-sm font-black ${spo2Color}`}>{spo2 != null ? (Math.round(spo2 * 10) / 10) : '—'}</span>
                          {spo2 != null && <div className="text-[8px] text-slate-600">%</div>}
                        </td>
                        {/* Steps */}
                        <td className="px-4 py-3 text-center">
                          <span className="text-sm font-black text-cyan-400">{steps != null ? Number(steps).toLocaleString() : '—'}</span>
                        </td>
                        {/* Stress */}
                        <td className="px-4 py-3 text-center">
                          <span className={`text-sm font-black ${stressColor}`}>{stress != null ? Math.round(stress) : '—'}</span>
                          {stress != null && <div className="text-[8px] text-slate-600">%</div>}
                        </td>
                        {/* Temperature */}
                        <td className="px-4 py-3 text-center">
                          <span className="text-sm font-black text-orange-400">{temp != null ? `${Number(temp).toFixed(1)}` : '—'}</span>
                          {temp != null && <div className="text-[8px] text-slate-600">°C</div>}
                        </td>
                        {/* AQI */}
                        <td className="px-4 py-3 text-center">
                          <span className={`text-sm font-black ${aqiColor}`}>{aqi != null ? Math.round(aqi) : '—'}</span>
                        </td>
                        {/* Blood Pressure */}
                        <td className="px-4 py-3 text-center">
                          {bp && (bp.systolic || bp.diastolic) ? (
                            <span className="text-sm font-black text-blue-400">{bp.systolic || '—'}/{bp.diastolic || '—'}</span>
                          ) : typeof bp === 'string' && bp !== '' ? (
                            <span className="text-sm font-black text-blue-400">{bp}</span>
                          ) : (
                            <span className="text-sm text-slate-600">—</span>
                          )}
                        </td>
                        {/* Risk Level */}
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${getRiskTone(risk)}`}>
                            {risk}
                          </span>
                          {typeof p.riskScore === 'number' && (
                            <div className="text-[9px] text-slate-500 mt-0.5">{p.riskScore}%</div>
                          )}
                        </td>
                        {/* Predicted Disease */}
                        <td className="px-4 py-3">
                          <span className="text-xs text-slate-300 font-semibold">{disease || '—'}</span>
                        </td>
                        {/* Confidence */}
                        <td className="px-4 py-3 text-center">
                          <span className="text-sm font-black text-cyan-400">{conf != null ? `${conf}%` : '—'}</span>
                        </td>
                        {/* Status */}
                        <td className="px-4 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${isLive ? 'text-emerald-300 border-emerald-400/40 bg-emerald-400/10' : 'text-amber-300 border-amber-400/40 bg-amber-400/10'}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isLive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                            {isLive ? 'LIVE' : 'STALE'}
                          </span>
                        </td>
                        {/* Last Update */}
                        <td className="px-4 py-3">
                          <span className="text-[10px] text-slate-400">{p.lastUpdate || '—'}</span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={13} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center">
                        <Activity size={32} className="text-slate-600 mb-3" />
                        <h3 className="text-sm font-bold text-slate-400 mb-1">No Patient Data</h3>
                        <p className="text-xs text-slate-500">Add patients and start syncing wearable data to see live summaries here.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          <div className="px-6 py-3 border-t border-slate-800 bg-slate-950/30 flex items-center justify-between">
            <div className="text-[9px] text-slate-600 uppercase tracking-widest font-bold">
              {patients.length} patient{patients.length !== 1 ? 's' : ''} · Auto-refreshes every 5 min
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                <span className="text-[9px] text-slate-500">Normal</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                <span className="text-[9px] text-slate-500">Warning</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                <span className="text-[9px] text-slate-500">Critical</span>
              </div>
            </div>
          </div>
        </motion.div>

      </main>

      {/* Add Patient Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-dark w-full max-w-lg p-8 rounded-3xl shadow-[0_0_40px_rgba(0,0,0,0.8)] border border-slate-700 relative overflow-hidden"
            >
              {/* Decorative elements */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-accent/10 rounded-full blur-[40px] pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-[40px] pointer-events-none" />

              <div className="flex justify-between items-center mb-6 relative z-10">
                <h3 className="text-2xl font-black text-white italic drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">Register Patient Target</h3>
                <button
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setOtpStep('identifier');
                    setOtpMeta(null);
                    setAddError('');
                    setNewPatient({ patientIdentifier: '', otp: '' });
                  }}
                  className="w-8 h-8 rounded-full bg-slate-800/50 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={otpStep === 'identifier' ? handleRequestOtp : handleVerifyOtp} className="space-y-4 relative z-10">
                {otpStep === 'identifier' ? (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Patient ID (Email or User ID)</label>
                    <input
                      required
                      type="text"
                      value={newPatient.patientIdentifier}
                      onChange={(e) => setNewPatient((prev) => ({ ...prev, patientIdentifier: e.target.value }))}
                      className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                      placeholder="patient@domain.com or 67f2..."
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Doctor enters patient ID first, then OTP is sent to patient contact.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-brand-accent/30 bg-brand-accent/10 p-3 text-xs text-brand-accent">
                      OTP sent for <strong>{otpMeta?.patientName || 'patient'}</strong>. It expires in {otpMeta?.expiresInSeconds || 300} seconds.
                      {otpMeta?.debugOtp ? <div className="mt-1 text-slate-300">Dev OTP: {otpMeta.debugOtp}</div> : null}
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Enter OTP</label>
                      <input
                        required
                        inputMode="numeric"
                        pattern="[0-9]{6}"
                        maxLength={6}
                        value={newPatient.otp}
                        onChange={(e) => setNewPatient((prev) => ({ ...prev, otp: e.target.value.replace(/\D/g, '') }))}
                        className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                        placeholder="6-digit OTP"
                      />
                    </div>
                  </div>
                )}

                {addError && (
                  <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-2.5 rounded-xl text-xs font-bold text-center">
                    {addError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isAdding}
                  className="w-full py-4 bg-brand-accent hover:bg-brand-accent/90 text-slate-950 font-black uppercase tracking-widest rounded-xl transition-all cursor-pointer disabled:opacity-50 drop-shadow-[0_0_10px_rgba(0,242,212,0.4)] hover:drop-shadow-[0_0_20px_rgba(0,242,212,0.6)]"
                >
                  {isAdding ? (otpStep === 'identifier' ? 'Sending OTP...' : 'Verifying OTP...') : (otpStep === 'identifier' ? 'Send OTP' : 'Verify & Link Patient')}
                </button>

                {otpStep === 'otp' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep('identifier');
                      setOtpMeta(null);
                      setNewPatient((prev) => ({ ...prev, otp: '' }));
                      setAddError('');
                    }}
                    className="w-full py-2 text-xs font-bold uppercase tracking-widest rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800/60 transition-all"
                  >
                    Change Patient ID
                  </button>
                ) : null}
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPrescriptionModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-dark w-full max-w-xl p-8 rounded-3xl shadow-[0_0_40px_rgba(0,0,0,0.8)] border border-slate-700 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-accent/10 rounded-full blur-[40px] pointer-events-none" />

              <div className="flex justify-between items-center mb-6 relative z-10">
                <div>
                  <h3 className="text-2xl font-black text-white italic drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">Doctor Text Prescription</h3>
                  <p className="text-slate-400 text-sm mt-1">Patient: {prescriptionTarget?.name || "-"}</p>
                </div>
                <button
                  onClick={closePrescriptionModal}
                  className="w-8 h-8 rounded-full bg-slate-800/50 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmitPrescription} className="space-y-4 relative z-10">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Prescription Text</label>
                  <textarea
                    required
                    rows={6}
                    value={prescriptionText}
                    onChange={(e) => setPrescriptionText(e.target.value)}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                    placeholder="Enter medication/advice in text format. Example: Tab Aspirin 75mg OD after dinner for 14 days."
                  />
                </div>

                {prescriptionError ? (
                  <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-2.5 rounded-xl text-xs font-bold text-center">
                    {prescriptionError}
                  </div>
                ) : null}

                {prescriptionSuccess ? (
                  <div className="bg-brand-success/20 border border-brand-success/30 text-brand-success px-4 py-2.5 rounded-xl text-xs font-bold text-center">
                    {prescriptionSuccess}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={prescriptionSaving}
                  className="w-full py-4 bg-brand-accent hover:bg-brand-accent/90 text-slate-950 font-black uppercase tracking-widest rounded-xl transition-all cursor-pointer disabled:opacity-50 drop-shadow-[0_0_10px_rgba(0,242,212,0.4)] hover:drop-shadow-[0_0_20px_rgba(0,242,212,0.6)]"
                >
                  {prescriptionSaving ? "Saving Prescription..." : "Save Prescription"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPrescriptionHistoryModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-dark w-full max-w-3xl p-8 rounded-3xl shadow-[0_0_40px_rgba(0,0,0,0.8)] border border-slate-700 relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-accent/10 rounded-full blur-[40px] pointer-events-none" />

              <div className="flex justify-between items-center mb-6 relative z-10">
                <div>
                  <h3 className="text-2xl font-black text-white italic drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">Prescription History</h3>
                  <p className="text-slate-400 text-sm mt-1">Patient: {historyTarget?.name || "-"}</p>
                </div>
                <button
                  onClick={() => {
                    setIsPrescriptionHistoryModalOpen(false);
                    setHistoryTarget(null);
                    setHistoryItems([]);
                    setHistoryError("");
                    setHistorySearchText("");
                    setHistoryStartDate("");
                    setHistoryEndDate("");
                  }}
                  className="w-8 h-8 rounded-full bg-slate-800/50 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>

              {historyLoading ? (
                <div className="text-slate-300 text-sm">Loading prescription history...</div>
              ) : historyError ? (
                <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-2.5 rounded-xl text-xs font-bold text-center">
                  {historyError}
                </div>
              ) : historyItems.length === 0 ? (
                <div className="text-slate-400 text-sm">No previous prescriptions found for this patient.</div>
              ) : (
                <>
                  {/* Search and Date Filters */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mb-4">
                    <div className="relative">
                      <Search size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
                      <input
                        type="text"
                        placeholder="Search prescriptions..."
                        value={historySearchText}
                        onChange={(e) => setHistorySearchText(e.target.value)}
                        className="w-full pl-7 pr-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded-lg text-xs text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50"
                      />
                    </div>
                    <div className="relative">
                      <Calendar size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
                      <input
                        type="date"
                        value={historyStartDate}
                        onChange={(e) => setHistoryStartDate(e.target.value)}
                        className="w-full pl-7 pr-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-brand-accent/50"
                      />
                    </div>
                    <div className="relative">
                      <Calendar size={14} className="absolute left-2.5 top-2.5 text-slate-500" />
                      <input
                        type="date"
                        value={historyEndDate}
                        onChange={(e) => setHistoryEndDate(e.target.value)}
                        className="w-full pl-7 pr-2 py-1.5 bg-slate-900/50 border border-slate-700 rounded-lg text-xs text-white focus:outline-none focus:ring-1 focus:ring-brand-accent/50"
                      />
                    </div>
                  </div>

                  {/* Export Buttons */}
                  <div className="flex gap-2 mb-4">
                    <button
                      onClick={() => {
                        setHistoryExportLoading(true);
                        try {
                          const filteredData = filterPrescriptions(
                            historyItems,
                            historySearchText,
                            historyStartDate ? new Date(historyStartDate) : null,
                            historyEndDate ? new Date(historyEndDate) : null
                          );
                          const userData = JSON.parse(localStorage.getItem('user') || '{}') || {};
                          exportToPDF(filteredData, historyTarget?.name || 'Patient', userData.name || 'Doctor', `patient_${historyTarget?.id}_prescriptions`);
                        } catch (error) {
                          console.error('PDF export failed:', error);
                        } finally {
                          setHistoryExportLoading(false);
                        }
                      }}
                      disabled={historyExportLoading}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-600 text-slate-300 text-[10px] font-black uppercase tracking-widest hover:bg-slate-700 hover:text-white transition-colors disabled:opacity-50"
                    >
                      <Download size={12} />
                      PDF
                    </button>
                    <button
                      onClick={() => {
                        setHistoryExportLoading(true);
                        try {
                          const filteredData = filterPrescriptions(
                            historyItems,
                            historySearchText,
                            historyStartDate ? new Date(historyStartDate) : null,
                            historyEndDate ? new Date(historyEndDate) : null
                          );
                          const userData = JSON.parse(localStorage.getItem('user') || '{}') || {};
                          exportToCSV(filteredData, historyTarget?.name || 'Patient', userData.name || 'Doctor', `patient_${historyTarget?.id}_prescriptions`);
                        } catch (error) {
                          console.error('CSV export failed:', error);
                        } finally {
                          setHistoryExportLoading(false);
                        }
                      }}
                      disabled={historyExportLoading}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-600 text-slate-300 text-[10px] font-black uppercase tracking-widest hover:bg-slate-700 hover:text-white transition-colors disabled:opacity-50"
                    >
                      <Download size={12} />
                      CSV
                    </button>
                  </div>

                  {/* Results summary */}
                  <div className="text-xs text-slate-400 mb-3">
                    Showing {filterPrescriptions(
                      historyItems,
                      historySearchText,
                      historyStartDate ? new Date(historyStartDate) : null,
                      historyEndDate ? new Date(historyEndDate) : null
                    ).length} of {historyItems.length} prescriptions
                  </div>

                  {/* Prescription List */}
                  <div className="space-y-3 max-h-[26rem] overflow-y-auto pr-1">
                    {filterPrescriptions(
                      historyItems,
                      historySearchText,
                      historyStartDate ? new Date(historyStartDate) : null,
                      historyEndDate ? new Date(historyEndDate) : null
                    ).map((item) => (
                      <div key={item.prescriptionId} className="rounded-lg border border-slate-700 bg-slate-900/40 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs text-white font-semibold uppercase">{item.status}</div>
                          <div className="text-[10px] text-slate-400">
                            {item.approvedAt ? new Date(item.approvedAt).toLocaleString() : 'Date unavailable'}
                          </div>
                        </div>
                        <div className="text-[10px] uppercase tracking-widest text-slate-500 mt-2">Prescription Text</div>
                        <div className="text-sm text-slate-100 mt-1 whitespace-pre-wrap">
                          {item.prescriptionText || 'No text recorded'}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Profile Update Modal */}
      <AnimatePresence>
        {isProfileModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="glass-dark w-full max-w-xl p-8 rounded-3xl shadow-[0_0_40px_rgba(0,0,0,0.8)] border border-slate-700 relative overflow-hidden max-h-[90vh] overflow-y-auto"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-brand-accent/10 rounded-full blur-[40px] pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-[40px] pointer-events-none" />

              <div className="flex justify-between items-center mb-6 relative z-10">
                <div>
                  <h3 className="text-2xl font-black text-white italic drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">Edit Profile</h3>
                  <p className="text-slate-400 text-sm mt-1">Update your doctor profile information</p>
                </div>
                <button
                  onClick={() => { setIsProfileModalOpen(false); setProfileError(''); setProfileSuccess(''); }}
                  className="w-8 h-8 rounded-full bg-slate-800/50 hover:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleUpdateProfile} className="space-y-4 relative z-10">
                {/* Name */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={profileForm.name}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                    placeholder="Dr. John Smith"
                  />
                </div>

                {/* Phone */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Phone Number</label>
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, phone: e.target.value }))}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                    placeholder="+91 9876543210"
                  />
                </div>

                {/* Gender & Blood Group Row */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Gender</label>
                    <select
                      value={profileForm.gender}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, gender: e.target.value }))}
                      className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm appearance-none cursor-pointer"
                    >
                      <option value="">Select</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Blood Group</label>
                    <select
                      value={profileForm.bloodGroup}
                      onChange={(e) => setProfileForm((prev) => ({ ...prev, bloodGroup: e.target.value }))}
                      className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm appearance-none cursor-pointer"
                    >
                      <option value="">Select</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                </div>

                {/* Address Section */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">Address</label>
                  <input
                    type="text"
                    value={profileForm.street}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, street: e.target.value }))}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                    placeholder="Street / Clinic Address"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={profileForm.city}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, city: e.target.value }))}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                    placeholder="City"
                  />
                  <input
                    type="text"
                    value={profileForm.state}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, state: e.target.value }))}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                    placeholder="State"
                  />
                  <input
                    type="text"
                    value={profileForm.pincode}
                    onChange={(e) => setProfileForm((prev) => ({ ...prev, pincode: e.target.value }))}
                    className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-4 py-2.5 text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all text-sm"
                    placeholder="Pincode"
                  />
                </div>

                {profileError && (
                  <div className="bg-brand-danger/20 border border-brand-danger/30 text-brand-danger px-4 py-2.5 rounded-xl text-xs font-bold text-center">
                    {profileError}
                  </div>
                )}

                {profileSuccess && (
                  <div className="bg-brand-success/20 border border-brand-success/30 text-brand-success px-4 py-2.5 rounded-xl text-xs font-bold text-center">
                    {profileSuccess}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => { setIsProfileModalOpen(false); setProfileError(''); setProfileSuccess(''); }}
                    className="flex-1 py-3 rounded-xl border border-slate-700 text-slate-300 font-bold uppercase tracking-widest text-xs hover:bg-slate-800/60 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="flex-1 py-3 bg-brand-accent hover:bg-brand-accent/90 text-slate-950 font-black uppercase tracking-widest rounded-xl transition-all cursor-pointer disabled:opacity-50 drop-shadow-[0_0_10px_rgba(0,242,212,0.4)] hover:drop-shadow-[0_0_20px_rgba(0,242,212,0.6)] text-xs"
                  >
                    {profileSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <PatientMessagesInbox />
      <AIAgentWidget scope="doctor-dashboard" />
    </div>
  );
}
