import { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import api from "../api/api";
import AIAgentWidget from "../components/AIAgentWidget";
import CallAgentWidget from "../components/CallAgentWidget";
import { motion, AnimatePresence } from "framer-motion";
import { BarChart, Bar, LineChart, Line, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getFreshnessTone, getRiskTone, normalizeFutureDiseaseRisk, normalizeWearableSnapshot } from "../utils/liveRisk";
import { filterPrescriptions, exportToPDF, exportToCSV } from "../utils/exportPrescriptions";
import { Download, Search, Calendar, Mic, Phone, MessageCircle, FileText, Shield, HeartPulse, Clock, Stethoscope, TrendingUp, AlertTriangle, Activity, Upload, ChevronDown, ChevronUp, Image as ImageIcon, X, Paperclip, Send, Volume2, User as UserIcon } from "lucide-react";
import { SOCKET_BASE_URL, resolveBackendUrl } from "../utils/runtimeConfig";

const formatMetricPercent = (value) => (
  typeof value === "number" && Number.isFinite(value) ? `${(value * 100).toFixed(1)}%` : "—"
);

const formatMetricCount = (value) => (
  typeof value === "number" && Number.isFinite(value) ? Number(value).toLocaleString() : "—"
);

const buildDiseaseThreats = (analysis, normalizedRisk) => {
  if (Array.isArray(analysis?.diseaseThreats) && analysis.diseaseThreats.length > 0) {
    return analysis.diseaseThreats;
  }

  if (normalizedRisk?.probabilityPercent == null) return [];

  return [{
    name: normalizedRisk.diseaseName || "Cardiovascular Risk",
    probability: normalizedRisk.probabilityPercent,
    riskLevel: normalizedRisk.riskLevel,
    keyFactors: [],
  }];
};

export default function PatientPortal({ children }) {
  const navigate = useNavigate();
  const isHome = !children;

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login", { replace: true });
  };

  const [profileCompleted, setProfileCompleted] = useState(null);
  const [loading, setLoading] = useState(false);
  const [patientId, setPatientId] = useState(null);

  const [latestWearable, setLatestWearable] = useState(null);
  const [wearableTrend, setWearableTrend] = useState([]);
  const [futureDiseaseRisk, setFutureDiseaseRisk] = useState(null);
  const [riskTrend, setRiskTrend] = useState([]);
  const [liveAdvice, setLiveAdvice] = useState([]);
  const [approvedPrescription, setApprovedPrescription] = useState(null);
  const [prescriptionHistory, setPrescriptionHistory] = useState([]);
  const [liveDisclaimer, setLiveDisclaimer] = useState("");
  const [wearableConnected, setWearableConnected] = useState(false);
  const [wearableLastUpdate, setWearableLastUpdate] = useState(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionMessage, setPredictionMessage] = useState("");
  const [predictionCoverage, setPredictionCoverage] = useState(null);
  const [liveModelStatus, setLiveModelStatus] = useState(null);
  const [liveModelStatusError, setLiveModelStatusError] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [environmentalData, setEnvironmentalData] = useState(null);
  const [environmentalRisk, setEnvironmentalRisk] = useState(null);
  const [environmentLoading, setEnvironmentLoading] = useState(false);
  const [environmentError, setEnvironmentError] = useState("");

  // Prescription filter states
  const [prescriptionSearchText, setPrescriptionSearchText] = useState("");
  const [prescriptionStartDate, setPrescriptionStartDate] = useState("");
  const [prescriptionEndDate, setPrescriptionEndDate] = useState("");
  const [prescriptionExportLoading, setPrescriptionExportLoading] = useState(false);

  // Report history
  const [reportHistory, setReportHistory] = useState([]);
  // Doctor advice
  const [doctorAdvice, setDoctorAdvice] = useState(null);
  // 72h projection
  const [riskProjection72h, setRiskProjection72h] = useState([]);
  const [diseaseThreats, setDiseaseThreats] = useState([]);
  const [aiPrescription, setAiPrescription] = useState([]);
  // Active dashboard tab
  const [activeTab, setActiveTab] = useState('vitals');

  // Send message to doctor states
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [msgToDoctor, setMsgToDoctor] = useState('');
  const [msgSending, setMsgSending] = useState(false);
  const [msgSent, setMsgSent] = useState('');
  const [msgError, setMsgError] = useState('');
  const [isRecordingMsg, setIsRecordingMsg] = useState(false);
  const [msgFiles, setMsgFiles] = useState([]); // [File, ...]
  const msgRecognitionRef = useRef(null);

  // Doctor Messages Inbox (patient side)
  const [doctorConvos, setDoctorConvos] = useState([]);
  const [doctorConvosLoading, setDoctorConvosLoading] = useState(false);
  const [doctorConvosTotalUnread, setDoctorConvosTotalUnread] = useState(0);
  const [expandedDoctorConv, setExpandedDoctorConv] = useState(null);

  // Virtual Watch Sync
  const [isVirtualSyncRunning, setIsVirtualSyncRunning] = useState(false);
  const virtualSyncTimer = useRef(null);

  const socketBaseUrl = useMemo(() => SOCKET_BASE_URL, []);

  const trendBars = useMemo(() => {
    if (!riskTrend.length) return [];
    return riskTrend.map((p) => {
      const pct = Math.max(0, Math.min(100, Number(p.value) * 100));
      return {
        ts: p.ts,
        pct,
        height: Math.max(8, Math.round((pct / 100) * 64)),
      };
    });
  }, [riskTrend]);

  const liveModelMetrics = liveModelStatus?.metrics || null;

  useEffect(() => {
    if (!isHome) return;

    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const res = await api.get("/patient/profile");
        const completed = res.data?.data?.profileCompleted;
        const city = res.data?.data?.address?.city || "";
        const state = res.data?.data?.address?.state || "";
        const profileLocation = [city, state].filter(Boolean).join(", ");
        if (mounted) setProfileCompleted(Boolean(completed));
        if (mounted && profileLocation) {
          setLocationInput(profileLocation);
          localStorage.setItem("patient_dashboard_location", profileLocation);
        }

        const meRes = await api.get("/auth/me");
        const meId = meRes.data?.data?._id || null;
        if (mounted) setPatientId(meId);

        if (mounted && completed === false) navigate("/patient-portal/profile", { replace: true });
      } catch {
        // If profile fetch fails, just show the home menu.
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [isHome, navigate]);

  useEffect(() => {
    if (!isHome) return;

    const storedLocation = localStorage.getItem("patient_dashboard_location");
    if (storedLocation) {
      setLocationInput((current) => current || storedLocation);
    }
  }, [isHome]);

  useEffect(() => {
    if (!isHome) return;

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
        setLiveModelStatusError(err.response?.data?.message || "Failed to load model training status.");
      }
    };

    fetchLiveModelStatus();
    const intervalId = setInterval(fetchLiveModelStatus, 60000);

    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, [isHome]);

  useEffect(() => {
    if (activeTab === 'chat' && !isHome) {
      (async () => {
        setDoctorConvosLoading(true);
        try {
          const res = await api.get('/chat/my-conversations');
          const data = res.data?.data || {};
          setDoctorConvos(data.conversations || []);
          setDoctorConvosTotalUnread(data.totalUnread || 0);
        } catch { } finally {
          setDoctorConvosLoading(false);
        }
      })();
    }
  }, [activeTab, isHome]);

  const runEnvironmentalHeartRisk = async (environment) => {
    const vitals = {
      heartRate: latestWearable?.heartRate ?? undefined,
      oxygenSaturation: latestWearable?.oxygenSaturation ?? undefined,
      bloodPressure: latestWearable?.bloodPressure ?? undefined
    };

    const wearable = {
      aqi: environment?.environmentalData?.aqi ?? undefined,
      ambientTemp: environment?.environmentalData?.ambientTemp ?? undefined,
      humidity: environment?.environmentalData?.humidity ?? undefined,
      steps: latestWearable?.steps ?? undefined,
      sleepHours: latestWearable?.sleepDuration ?? undefined,
      stressScore: latestWearable?.stressScore ?? undefined
    };

    try {
      const response = await api.post("/disease-prediction/quick-predict", {
        vitals,
        wearable,
        labs: {},
        lifestyle: {}
      });
      setEnvironmentalRisk(response.data?.data || null);
    } catch {
      setEnvironmentalRisk(null);
    }
  };

  const fetchEnvironmentalData = async (requestedLocation) => {
    const location = String(requestedLocation || locationInput || "").trim();
    if (!location) {
      setEnvironmentError("Enter a city or location to fetch AQI.");
      return;
    }

    setEnvironmentLoading(true);
    setEnvironmentError("");

    try {
      const response = await api.get(`/disease-prediction/environment?location=${encodeURIComponent(location)}`);
      const data = response.data?.data || null;
      setEnvironmentalData(data);
      localStorage.setItem("patient_dashboard_location", location);
      await runEnvironmentalHeartRisk(data);
    } catch (err) {
      setEnvironmentError(err.response?.data?.message || "Failed to fetch location AQI data");
      setEnvironmentalData(null);
      setEnvironmentalRisk(null);
    } finally {
      setEnvironmentLoading(false);
    }
  };

  useEffect(() => {
    if (!isHome || !locationInput || environmentalData || environmentLoading) return;
    fetchEnvironmentalData(locationInput);
  }, [isHome, locationInput]);

  useEffect(() => {
    if (!environmentalData) return;
    runEnvironmentalHeartRisk(environmentalData);
  }, [latestWearable]);

  useEffect(() => {
    if (!isHome || !patientId) return;

    let socket;

    const fetchLatestWearable = async () => {
      try {
        const res = await api.get(`/wearable/latest/${patientId}`);
        const normalized = normalizeWearableSnapshot(res.data?.data || {});
        setLatestWearable(normalized);
        setWearableLastUpdate(normalized.timestamp ? new Date(normalized.timestamp) : null);
      } catch {
        // Keep dashboard stable if wearable has not synced yet.
      }
    };

    const fetchFuturePrediction = async () => {
      const loadStoredPrediction = async () => {
        try {
          const historyRes = await api.get("/disease-prediction/prediction-history");
          return normalizeFutureDiseaseRisk(
            historyRes.data?.data?.latestHeartDiseasePrediction ||
            historyRes.data?.data?.latestPrediction
          );
        } catch {
          return null;
        }
      };

      try {
        setPredictionLoading(true);
        setPredictionMessage("");
        const res = await api.post("/disease-prediction/future-predict", {
          environmentalData: environmentalData?.environmentalData || null
        });
        const analysis = res.data?.data?.analysis;
        const liveRisk = normalizeFutureDiseaseRisk(analysis);
        const normalizedRisk =
          liveRisk?.probabilityPercent != null
            ? liveRisk
            : (await loadStoredPrediction()) || liveRisk;
        setFutureDiseaseRisk(normalizedRisk);
        setApprovedPrescription((prev) => analysis?.approvedPrescription || prev || null);
        setRiskProjection72h(Array.isArray(analysis?.riskProjection72h) ? analysis.riskProjection72h : []);
        setDiseaseThreats(buildDiseaseThreats(analysis, normalizedRisk));
        setAiPrescription(Array.isArray(analysis?.aiPrescription) ? analysis.aiPrescription : []);
        setPredictionCoverage({
          dataSources: res.data?.data?.dataSources || {},
          dataSourcesUsed: res.data?.data?.accuracyMetrics?.dataSourcesUsed || [],
          completeness: res.data?.data?.accuracyMetrics?.dataCompletenessPercentage ?? null,
        });
        if (normalizedRisk?.probabilityPercent != null) {
          setRiskTrend((prev) => {
            const next = [
              ...prev,
              {
                ts: res.data?.data?.timestamp || new Date().toISOString(),
                value: normalizedRisk.probabilityPercent / 100,
              },
            ];
            return next.slice(-24);
          });
        }
      } catch (err) {
        const payload = err.response?.data?.data || null;
        const blockedRisk = normalizeFutureDiseaseRisk(payload?.analysis);
        const storedRisk = await loadStoredPrediction();
        const normalizedRisk = storedRisk || blockedRisk;
        setFutureDiseaseRisk(normalizedRisk);
        setDiseaseThreats(buildDiseaseThreats(payload?.analysis, normalizedRisk));
        setPredictionCoverage({
          dataSources: payload?.dataSources || {},
          dataSourcesUsed: payload?.accuracyMetrics?.dataSourcesUsed || [],
          completeness: payload?.accuracyMetrics?.dataCompletenessPercentage ?? null,
        });
        setApprovedPrescription((prev) => payload?.analysis?.approvedPrescription || prev || null);
        setPredictionMessage(
          err.response?.data?.message || "Prediction will appear after fresh watch and report data are available."
        );
      } finally {
        setPredictionLoading(false);
      }
    };

    const fetchHistory = async () => {
      try {
        const res = await api.get(`/wearable/history/${patientId}?hours=24&limit=24`);
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        const normalized = rows
          .slice()
          .reverse()
          .map((row) => ({
            ts: row.timestamp,
            time: new Date(row.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            heartRate: row.heartRate ?? null,
            oxygenSaturation: row.oxygenSaturation ?? null,
          }));
        setWearableTrend(normalized);
      } catch {
        // Keep UI stable when history is unavailable.
      }
    };

    const fetchLatestApprovedPrescription = async () => {
      try {
        const res = await api.get('/patient/prescriptions/latest');
        if (res.data?.data) {
          setApprovedPrescription(res.data.data);
        }
      } catch {
        // Keep current value if endpoint is temporarily unavailable.
      }
    };

    const fetchPrescriptionHistory = async () => {
      try {
        const res = await api.get('/patient/prescriptions/history?limit=20');
        setPrescriptionHistory(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch {
        setPrescriptionHistory([]);
      }
    };

    const fetchReportHistory = async () => {
      try {
        const res = await api.get('/patient/reports/history?limit=20');
        setReportHistory(Array.isArray(res.data?.data) ? res.data.data : []);
      } catch {
        setReportHistory([]);
      }
    };

    const fetchDoctorAdvice = async () => {
      try {
        const res = await api.get('/patient/doctor-advice');
        setDoctorAdvice(res.data?.data || null);
      } catch {
        setDoctorAdvice(null);
      }
    };

    fetchLatestWearable();
    fetchHistory();
    fetchFuturePrediction();
    fetchLatestApprovedPrescription();
    fetchPrescriptionHistory();
    fetchReportHistory();
    fetchDoctorAdvice();

    const prescriptionRefreshTimer = setInterval(fetchLatestApprovedPrescription, 30000);
    const prescriptionHistoryTimer = setInterval(fetchPrescriptionHistory, 45000);

    socket = io(socketBaseUrl, {
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: 5
    });

    socket.on("connect", () => {
      setWearableConnected(true);
      socket.emit("subscribe:patient", String(patientId));
    });
    socket.on("disconnect", () => setWearableConnected(false));

    socket.on("wearable_update", (update) => {
      if (!update?.patientId) return;
      if (String(update.patientId) !== String(patientId)) return;

      const d = normalizeWearableSnapshot({
        ...update.data,
        timestamp: update.timestamp,
        deviceType: update.deviceType,
        freshness: update.freshness,
      });
      setLatestWearable((prev) => {
        if (!prev) return d;
        return {
          ...prev,
          ...d,
          heartRate: d.heartRate ?? prev.heartRate,
          oxygenSaturation: d.oxygenSaturation ?? prev.oxygenSaturation,
          steps: d.steps ?? prev.steps,
          stressScore: d.stressScore ?? prev.stressScore,
          aqi: d.aqi ?? prev.aqi,
          skinTemp: d.skinTemp ?? prev.skinTemp,
          bloodPressure: d.bloodPressure ?? prev.bloodPressure,
          caloriesBurned: d.caloriesBurned ?? prev.caloriesBurned,
          freshness: d.freshness ?? prev.freshness,
        };
      });
      setWearableLastUpdate(update.timestamp ? new Date(update.timestamp) : null);
      if (update.futureDiseaseRisk) {
        const normalizedRisk = normalizeFutureDiseaseRisk(update.futureDiseaseRisk);
        setFutureDiseaseRisk(normalizedRisk);
        if (typeof normalizedRisk?.probabilityPercent === "number") {
          setRiskTrend((prev) => {
            const next = [
              ...prev,
              {
                ts: update.timestamp || new Date().toISOString(),
                value: Number(normalizedRisk.probabilityPercent) / 100,
              },
            ];
            return next.slice(-24);
          });
        }
      }
      setApprovedPrescription((prev) => update.approvedPrescription || prev || null);
      setWearableTrend((prev) => {
        const next = [
          ...prev,
          {
            ts: update.timestamp || new Date().toISOString(),
            time: new Date(update.timestamp || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            heartRate: d.heartRate ?? null,
            oxygenSaturation: d.oxygenSaturation ?? null,
          },
        ];
        return next.slice(-24);
      });
      setPredictionMessage("");
      setLiveAdvice(Array.isArray(update.advice) ? update.advice : []);
      setLiveDisclaimer(update.medicalDisclaimer || "");
    });

    return () => {
      clearInterval(prescriptionRefreshTimer);
      clearInterval(prescriptionHistoryTimer);
      if (socket) socket.disconnect();
    };
  }, [isHome, patientId, socketBaseUrl, environmentalData]);

  // Virtual Sync Watch App Built-in functionality
  const toggleVirtualSync = () => {
    if (isVirtualSyncRunning) {
      if (virtualSyncTimer.current) clearInterval(virtualSyncTimer.current);
      setIsVirtualSyncRunning(false);
    } else {
      setIsVirtualSyncRunning(true);

      const sendWatchData = async () => {
        try {
          if (!patientId) return;
          const heartRate = Math.floor(65 + Math.random() * 20);
          const oxygenLevel = Math.floor(95 + Math.random() * 5);
          const steps = Math.floor(5000 + Math.random() * 3000);
          const stressScore = Math.floor(20 + Math.random() * 40);
          const skinTemp = 36.5 + (Math.random() * 1.5);
          const systolic = Math.floor(110 + Math.random() * 20);
          const diastolic = Math.floor(70 + Math.random() * 15);
          const aqi = Math.floor(20 + Math.random() * 30);

          await api.post('/wearable/ingest', {
            patientId,
            deviceId: 'patient-portal-virtual-watch',
            deviceType: 'smartwatch',
            data: {
              heartRate, oxygenLevel, steps, stressScore, skinTemp, aqi,
              bloodPressure: { systolic, diastolic }
            }
          });
          const predRes = await api.post('/disease-prediction/future-predict', {
            environmentalData: environmentalData?.environmentalData || null
          });
          const analysis = predRes.data?.data?.analysis || null;
          if (analysis) {
            const normalizedRisk = normalizeFutureDiseaseRisk(analysis);
            setFutureDiseaseRisk(normalizedRisk);
            setRiskProjection72h(Array.isArray(analysis.riskProjection72h) ? analysis.riskProjection72h : []);
            setDiseaseThreats(buildDiseaseThreats(analysis, normalizedRisk));
            setAiPrescription(Array.isArray(analysis.aiPrescription) ? analysis.aiPrescription : []);
            setPredictionCoverage({
              dataSources: predRes.data?.data?.dataSources || {},
              dataSourcesUsed: predRes.data?.data?.accuracyMetrics?.dataSourcesUsed || [],
              completeness: predRes.data?.data?.accuracyMetrics?.dataCompletenessPercentage ?? null,
            });
          }
        } catch (error) {
          if (error.response?.data?.data?.analysis) {
            const analysis = error.response.data.data.analysis;
            setFutureDiseaseRisk(normalizeFutureDiseaseRisk(analysis));
          }
          console.error("Virtual sync failed", error);
        }
      };

      sendWatchData();
      virtualSyncTimer.current = setInterval(sendWatchData, 10000);
    }
  };

  useEffect(() => {
    return () => {
      if (virtualSyncTimer.current) clearInterval(virtualSyncTimer.current);
    };
  }, []);

  const NavButton = ({ label, onClick }) => (
    <button
      type="button"
      onClick={onClick}
      className="px-4 py-2 rounded-xl bg-slate-900/40 border border-slate-700 text-white hover:bg-slate-900/60 transition-colors"
    >
      {label}
    </button>
  );

  const tabs = [
    { id: 'vitals', label: 'Live Vitals', icon: Activity },
    { id: 'forecast', label: '72h Forecast', icon: TrendingUp },
    { id: 'threats', label: 'Disease Threats', icon: AlertTriangle },
    { id: 'prescription', label: 'AI Prescription', icon: Shield },
    { id: 'doctor', label: 'Doctor Advice', icon: Stethoscope },
    { id: 'reports', label: 'My Reports', icon: FileText },
    { id: 'chat', label: 'Chat & Voice', icon: MessageCircle },
  ];

  return (
    <div className="min-h-screen bg-brand-primary flex flex-col items-center justify-start p-4 md:p-6">
      <div className="w-full max-w-5xl glass-dark rounded-[2rem] border border-slate-800 p-4 md:p-8">
        {/* Premium Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-cyan-300 to-blue-400 mb-1">
              CardioSentinel Dashboard
            </h2>
            <p className="text-slate-400 text-sm flex items-center gap-2">
              {isHome ? (loading ? "Loading your setup..." : "Real-time cardiac health monitoring") : "Manage your patient data"}
              <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${wearableConnected ? 'text-emerald-300 border-emerald-400/40 bg-emerald-400/10' : 'text-slate-400 border-slate-600 bg-slate-800/50'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${wearableConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
                {wearableConnected ? 'LIVE' : 'OFFLINE'}
              </span>
            </p>
          </div>

          <div className="flex gap-2 flex-wrap">
            <NavButton label="Profile" onClick={() => navigate("/patient-portal/profile")} />
            <NavButton label="Devices" onClick={() => navigate("/patient-portal/devices")} />
            <NavButton label="Upload Report" onClick={() => navigate("/patient-portal/reports")} />
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2 rounded-xl bg-brand-danger/20 border border-brand-danger/40 text-brand-danger hover:bg-brand-danger/30 transition-colors text-sm"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        {isHome && (
          <div className="flex gap-1 overflow-x-auto pb-2 mb-4 scrollbar-hide">
            {tabs.map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${activeTab === tab.id
                    ? 'bg-brand-accent/20 text-brand-accent border border-brand-accent/40 shadow-[0_0_12px_rgba(0,242,212,0.15)]'
                    : 'text-slate-400 border border-slate-800 hover:text-white hover:bg-slate-800/50'
                    }`}
                >
                  <Icon size={14} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {children ? (
          children
        ) : (
          <div className="space-y-4">
            {/* ===== VITALS TAB ===== */}
            {activeTab === 'vitals' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                {/* Quick Stats */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-2xl border border-slate-800 bg-slate-900/30 text-center">
                    <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Risk Level</div>
                    <div className={`text-lg font-black mt-1 ${futureDiseaseRisk?.riskLevel === 'CRITICAL' || futureDiseaseRisk?.riskLevel === 'HIGH' ? 'text-rose-400' : futureDiseaseRisk?.riskLevel === 'MODERATE' ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {futureDiseaseRisk?.riskLevel || 'UNAVAILABLE'}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl border border-slate-800 bg-slate-900/30 text-center">
                    <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Disease</div>
                    <div className="text-sm font-bold text-white mt-1">{futureDiseaseRisk?.diseaseName || 'Prediction Unavailable'}</div>
                  </div>
                  <div className="p-3 rounded-2xl border border-slate-800 bg-slate-900/30 text-center">
                    <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Confidence</div>
                    <div className="text-lg font-black text-cyan-400 mt-1">
                      {futureDiseaseRisk?.confidence != null ? `${futureDiseaseRisk.confidence}%` : 'Unavailable'}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/25 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">
                      Prediction Input Coverage
                    </div>
                    <div className="text-xs font-black text-cyan-300">
                      {predictionCoverage?.completeness != null
                        ? `${predictionCoverage.completeness}% live-field completeness`
                        : 'Waiting for cumulative analysis'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {[
                      ['Real-time Watch', predictionCoverage?.dataSources?.wearable],
                      ['Cardiac Report', predictionCoverage?.dataSources?.reportExtraction],
                      ['Clinical Record', predictionCoverage?.dataSources?.clinical],
                      ['Location AQI', predictionCoverage?.dataSources?.environmental],
                      ['Wearable History', predictionCoverage?.dataSources?.historical],
                    ].map(([label, included]) => (
                      <span
                        key={label}
                        className={`px-2 py-1 rounded-full border text-[10px] font-black ${
                          included
                            ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'
                            : 'border-slate-600/40 bg-slate-700/10 text-slate-400'
                        }`}
                      >
                        {included ? 'Included' : 'Missing'}: {label}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/25 p-4">
                  <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest font-black text-brand-accent">Future Model Training</div>
                      <div className="text-white font-black text-lg mt-1">Longitudinal real-data snapshot</div>
                      <p className="text-slate-400 text-xs mt-1">
                        These numbers describe how the model was trained and tested. They are not your personal risk score.
                      </p>
                    </div>
                    <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[10px] font-black ${
                      liveModelStatus?.status === "READY"
                        ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                        : "border-amber-400/30 bg-amber-400/10 text-amber-300"
                    }`}>
                      <span className={`w-2 h-2 rounded-full ${liveModelStatus?.status === "READY" ? "bg-emerald-300" : "bg-amber-300"}`} />
                      {liveModelStatus?.status || "UNKNOWN"}
                    </div>
                  </div>

                  {liveModelMetrics ? (
                    <>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
                        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-3">
                          <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Training Rows</div>
                          <div className="text-white text-lg font-black mt-1">{formatMetricCount(liveModelMetrics.trainingRows)}</div>
                        </div>
                        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-3">
                          <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Test ROC-AUC</div>
                          <div className="text-brand-accent text-lg font-black mt-1">{formatMetricPercent(liveModelMetrics.rocAuc)}</div>
                        </div>
                        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-3">
                          <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Test Accuracy</div>
                          <div className="text-emerald-300 text-lg font-black mt-1">{formatMetricPercent(liveModelMetrics.testingAccuracy)}</div>
                        </div>
                        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-3">
                          <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Synthetic Data</div>
                          <div className="text-white text-lg font-black mt-1">
                            {liveModelMetrics.syntheticDataUsed === false ? "No" : liveModelMetrics.syntheticDataUsed === true ? "Yes" : "—"}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                        <div className="rounded-xl border border-slate-700 bg-slate-900/30 p-3">
                          <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Training Strategy</div>
                          <div className="text-sm text-white font-bold mt-1">{liveModelMetrics.strategy || "Unavailable"}</div>
                          <div className="text-xs text-slate-400 mt-2">Model: {liveModelMetrics.modelType || "Unavailable"}</div>
                        </div>
                        <div className="rounded-xl border border-slate-700 bg-slate-900/30 p-3">
                          <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Coverage</div>
                          <div className="text-sm text-white font-bold mt-1">
                            {typeof liveModelMetrics.featureCount === "number" ? `${liveModelMetrics.featureCount} features` : "Feature count unavailable"}
                          </div>
                          <div className="text-xs text-slate-400 mt-2">
                            Positive class ratio: {formatMetricPercent(liveModelMetrics.positiveClassRatio)}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/20 p-3 text-xs text-slate-400 mt-4">
                      {liveModelStatusError || "Model training metrics are not available yet."}
                    </div>
                  )}
                </div>

                {/* Virtual Sync + Freshness */}
                <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-800 bg-slate-900/20">
                  <button onClick={toggleVirtualSync} className={`px-4 py-2 rounded-xl text-[10px] font-black tracking-widest uppercase transition-all flex items-center gap-2 ${isVirtualSyncRunning ? 'bg-brand-danger/20 text-brand-danger border border-brand-danger/30' : 'bg-brand-accent/20 text-brand-accent border border-brand-accent/30'}`}>
                    {isVirtualSyncRunning ? <><div className="w-2 h-2 rounded-full bg-brand-danger animate-pulse" /> Stop Sync</> : <>Start Virtual Sync</>}
                  </button>
                  <span className={`text-[11px] font-bold px-2 py-1 rounded-full border ${getFreshnessTone(latestWearable?.freshness)}`}>
                    {latestWearable?.freshness?.isLive ? "Live" : wearableConnected ? "Connected" : "Waiting"}
                  </span>
                </div>

                {/* Vitals Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: 'Heart Rate', value: latestWearable?.heartRate != null ? Math.round(latestWearable.heartRate) : '--', unit: 'bpm', color: 'text-rose-400' },
                    { label: 'SpO2', value: latestWearable?.oxygenSaturation != null ? (Math.round(latestWearable.oxygenSaturation * 10) / 10) : '--', unit: '%', color: 'text-cyan-400' },
                    { label: 'Steps', value: latestWearable?.steps != null ? Number(latestWearable.steps).toLocaleString() : '--', unit: '', color: 'text-emerald-400' },
                    { label: 'Stress', value: latestWearable?.stressScore != null ? Math.round(latestWearable.stressScore) : '--', unit: '%', color: 'text-amber-400' },
                    { label: 'AQI', value: latestWearable?.aqi != null ? Math.round(latestWearable.aqi) : '--', unit: '', color: 'text-purple-400' },
                    { label: 'Skin Temp', value: latestWearable?.skinTemp != null ? `${Number(latestWearable.skinTemp).toFixed(1)}` : '--', unit: '°C', color: 'text-orange-400' },
                    { label: 'BP', value: latestWearable?.bloodPressure ? `${latestWearable.bloodPressure.systolic || '--'}/${latestWearable.bloodPressure.diastolic || '--'}` : '--', unit: 'mmHg', color: 'text-blue-400' },
                    { label: 'Device', value: latestWearable?.deviceType || 'No sync', unit: '', color: 'text-slate-300' },
                  ].map((v, i) => (
                    <div key={i} className="rounded-xl border border-slate-700 bg-slate-900/30 p-3">
                      <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">{v.label}</div>
                      <div className={`text-xl font-black mt-1 ${v.color}`}>{v.value} <span className="text-xs text-slate-500">{v.unit}</span></div>
                    </div>
                  ))}
                </div>

                {/* Vitals Chart */}
                {wearableTrend.length > 0 && (
                  <div className="rounded-xl border border-slate-700 bg-slate-900/20 p-3">
                    <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Live Vitals Trend (Last 24 Points)</div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={wearableTrend} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                          <XAxis dataKey="time" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} />
                          <YAxis yAxisId="hr" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} domain={[40, 180]} />
                          <YAxis yAxisId="spo2" orientation="right" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} tickLine={false} domain={[80, 100]} />
                          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 10 }} />
                          <Legend wrapperStyle={{ fontSize: 11 }} />
                          <Bar yAxisId="hr" dataKey="heartRate" name="Heart Rate" fill="#f43f5e" radius={[3, 3, 0, 0]} />
                          <Bar yAxisId="spo2" dataKey="oxygenSaturation" name="SpO2" fill="#00f2d4" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* AQI Section */}
                <div className="rounded-xl border border-slate-700 bg-slate-900/20 p-3">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Location-Based AQI</div>
                  <div className="flex gap-3 items-end">
                    <input type="text" value={locationInput} onChange={(e) => setLocationInput(e.target.value)} placeholder="Enter city" className="flex-1 rounded-xl border border-slate-700 bg-slate-950/40 px-4 py-2 text-white text-sm placeholder:text-slate-500" />
                    <button onClick={() => fetchEnvironmentalData()} disabled={environmentLoading} className="px-4 py-2 rounded-xl bg-brand-accent text-brand-primary font-black text-sm">{environmentLoading ? "..." : "Fetch"}</button>
                  </div>
                  {environmentError && (
                    <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-xs text-rose-200">
                      {environmentError}
                    </div>
                  )}
                  {environmentalData && (
                    <>
                      <div className="mt-3 text-xs text-slate-400">
                        Resolved location: <span className="text-white font-bold">{environmentalData.resolvedName || environmentalData.query}</span>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-2">
                        {[
                          ['US AQI', environmentalData?.environmentalData?.aqi],
                          ['PM2.5', environmentalData?.environmentalData?.pm25],
                          ['PM10', environmentalData?.environmentalData?.pm10],
                          ['Temp', environmentalData?.environmentalData?.ambientTemp != null ? `${environmentalData.environmentalData.ambientTemp}°C` : null],
                          ['AQI Risk', environmentalRisk?.heartDiseaseRisk?.probability != null ? `${Math.round(Number(environmentalRisk.heartDiseaseRisk.probability) * 100)}%` : null],
                        ].map(([label, value]) => (
                          <div key={label} className="rounded-xl border border-slate-700 bg-slate-900/30 p-2 text-center">
                            <div className="text-[10px] text-slate-500">{label}</div>
                            <div className="text-white text-lg font-black">{value ?? '--'}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>

                <div className="text-slate-500 text-xs">Last update: {wearableLastUpdate ? wearableLastUpdate.toLocaleTimeString() : "Waiting"} {latestWearable?.freshness?.ageMinutes != null ? `• ${latestWearable.freshness.ageMinutes.toFixed(1)} min ago` : ""}</div>
              </motion.div>
            )}

            {/* ===== 72h FORECAST TAB ===== */}
            {activeTab === 'forecast' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="p-4 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900/60 to-slate-900/30">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">72-Hour Risk Projection</div>
                      <div className="text-white text-lg font-black mt-1">{futureDiseaseRisk?.diseaseName || 'Cardiovascular Risk (Subtype Not Determined)'}</div>
                    </div>
                    <div className={`inline-flex px-3 py-1 rounded-full border text-sm font-bold ${getRiskTone(futureDiseaseRisk?.riskLevel)}`}>
                      {futureDiseaseRisk?.probabilityPercent != null ? `${futureDiseaseRisk.probabilityPercent}%` : 'Unavailable'}
                    </div>
                  </div>
                  {riskProjection72h.length > 0 ? (
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={riskProjection72h} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                          <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} />
                          <YAxis tick={{ fill: "#94a3b8", fontSize: 10 }} axisLine={false} domain={[0, 100]} />
                          <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 10 }} formatter={(v) => [`${v}%`, 'Risk']} />
                          <Line type="monotone" dataKey="projectedRisk" stroke="#f43f5e" strokeWidth={2} dot={{ fill: "#f43f5e", r: 3 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="text-slate-400 text-sm py-8 text-center">Start virtual sync and upload a report to see 72h projection</div>
                  )}
                </div>
                {/* Risk Trend Mini Bars */}
                <div className="rounded-xl border border-slate-700 bg-slate-900/20 p-3">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Live Risk Trend ({trendBars.length} points)</div>
                  {trendBars.length === 0 ? (
                    <div className="text-xs text-slate-400">Waiting for live points...</div>
                  ) : (
                    <div className="h-16 flex items-end gap-1">
                      {trendBars.map((p, i) => (
                        <div key={`${p.ts}-${i}`} title={`${p.pct.toFixed(0)}%`} className={`w-2 rounded-sm ${p.pct >= 70 ? "bg-rose-400" : p.pct >= 40 ? "bg-amber-400" : "bg-emerald-400"}`} style={{ height: `${p.height}px` }} />
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* ===== DISEASE THREATS TAB ===== */}
            {activeTab === 'threats' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-1">Top Disease Threats (Real-Time Analysis)</div>
                {diseaseThreats.length === 0 ? (
                  <div className="text-slate-400 text-sm p-8 text-center rounded-xl border border-slate-800 bg-slate-900/30">No prediction data is available yet</div>
                ) : (
                  <div className="rounded-xl border border-slate-700 bg-slate-900/30 p-4">
                    <div style={{ height: `${Math.max(220, diseaseThreats.length * 58)}px` }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={diseaseThreats}
                          layout="vertical"
                          margin={{ top: 8, right: 32, left: 24, bottom: 8 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" horizontal={false} />
                          <XAxis
                            type="number"
                            domain={[0, 100]}
                            tickFormatter={(value) => `${value}%`}
                            tick={{ fill: "#94a3b8", fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            type="category"
                            dataKey="name"
                            width={190}
                            tick={{ fill: "#e2e8f0", fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            formatter={(value) => [`${value}%`, "Predicted risk"]}
                            contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 10 }}
                          />
                          <Bar
                            dataKey="probability"
                            name="Predicted risk"
                            fill="#22d3ee"
                            radius={[0, 6, 6, 0]}
                            maxBarSize={28}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {diseaseThreats.map((d, i) => (
                        <span key={`${d.name}-${i}`} className={`px-2 py-1 rounded-full text-[11px] font-bold border ${getRiskTone(d.riskLevel)}`}>
                          {d.name}: {d.probability}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* ===== AI PRESCRIPTION TAB ===== */}
            {activeTab === 'prescription' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                {/* AI Generated */}
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Shield size={16} className="text-cyan-400" />
                    <div className="text-[10px] uppercase tracking-widest font-black text-cyan-400">AI-Based Prescription</div>
                  </div>
                  {aiPrescription.length === 0 ? (
                    <div className="text-slate-400 text-sm">AI prescription will appear after prediction analysis</div>
                  ) : (
                    <div className="space-y-2">
                      {aiPrescription.map((rx, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-lg border border-slate-700 bg-slate-900/40">
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${rx.category === 'Medication' ? 'bg-rose-500/20 text-rose-300' : rx.category === 'Lifestyle' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-blue-500/20 text-blue-300'}`}>{rx.category}</span>
                          <div className="flex-1">
                            <div className="text-white text-sm font-bold">{rx.title}</div>
                            <div className="text-slate-400 text-xs mt-0.5">{rx.note}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="text-[10px] text-amber-300/70 mt-3">⚠️ AI-generated — always consult your doctor before taking medication</div>
                </div>
                {/* Doctor Approved */}
                <div className="rounded-xl border border-slate-700 bg-slate-900/20 p-4">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Doctor-Approved Prescription</div>
                  {approvedPrescription ? (
                    <div className="space-y-2">
                      <div className="text-white text-xs">Status: <span className="font-bold uppercase text-emerald-400">{approvedPrescription.status}</span></div>
                      {approvedPrescription.items?.map((item, idx) => (
                        <div key={idx} className="text-slate-200 text-xs">• <span className="font-semibold text-white">{item.title}</span> {item.action ? `— ${item.action}` : ''}</div>
                      ))}
                      {approvedPrescription.doctorNotes && <div className="text-amber-200 text-xs mt-2">Doctor: {approvedPrescription.doctorNotes}</div>}
                    </div>
                  ) : (
                    <div className="text-slate-400 text-sm">No doctor-approved prescription yet</div>
                  )}
                </div>
              </motion.div>
            )}

            {/* ===== DOCTOR ADVICE TAB ===== */}
            {activeTab === 'doctor' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Stethoscope size={16} className="text-emerald-400" />
                    <div className="text-[10px] uppercase tracking-widest font-black text-emerald-400">Your Linked Doctors</div>
                  </div>
                  {doctorAdvice?.linkedDoctors?.length > 0 ? (
                    <div className="space-y-2">
                      {doctorAdvice.linkedDoctors.map((doc, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-slate-700 bg-slate-900/40">
                          <div><div className="text-white font-bold text-sm">{doc.name}</div><div className="text-slate-400 text-xs">{doc.email}</div></div>
                          <span className="text-emerald-400 text-[10px] font-bold">LINKED</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-slate-400 text-sm">No doctors linked yet. Ask your doctor to link your account.</div>
                  )}
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900/20 p-4">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-3">Live Doctor Notes & Advice</div>
                  {doctorAdvice?.liveAdvice?.length > 0 ? (
                    <div className="space-y-3">
                      {doctorAdvice.liveAdvice.map((a, i) => (
                        <div key={i} className="p-3 rounded-lg border border-slate-700 bg-slate-900/40">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-white font-bold text-xs">{a.doctorName}</span>
                            <span className="text-slate-500 text-[10px]">{a.date ? new Date(a.date).toLocaleDateString() : ''}</span>
                          </div>
                          <div className="text-slate-200 text-sm">{a.note}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-slate-400 text-sm">No doctor notes yet</div>
                  )}
                </div>
                {liveAdvice.length > 0 && (
                  <div className="rounded-xl border border-slate-700 bg-slate-900/20 p-4">
                    <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-2">Real-Time Live Advice</div>
                    <ul className="text-slate-200 text-xs space-y-2 list-disc pl-4">
                      {liveAdvice.map((item, idx) => <li key={idx}>{item}</li>)}
                    </ul>
                  </div>
                )}
              </motion.div>
            )}

            {/* ===== REPORTS TAB ===== */}
            {activeTab === 'reports' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500">Saved Reports ({reportHistory.length})</div>
                  <button onClick={() => navigate("/patient-portal/reports")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-accent/20 text-brand-accent text-xs font-bold border border-brand-accent/30"><Upload size={12} /> Upload New</button>
                </div>
                {reportHistory.length === 0 ? (
                  <div className="text-slate-400 text-sm p-8 text-center rounded-xl border border-slate-800 bg-slate-900/30">No reports uploaded yet. Upload ECG, Blood, or Echo reports.</div>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {reportHistory.map((r) => (
                      <div key={r.reportId} className="p-3 rounded-xl border border-slate-700 bg-slate-900/30">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                            <FileText size={14} className="text-cyan-400" />
                            <span className="text-white font-bold text-sm">{r.fileName || 'Report'}</span>
                          </div>
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">{r.reportType}</span>
                        </div>
                        <div className="text-slate-400 text-xs">{r.uploadedAt ? new Date(r.uploadedAt).toLocaleString() : 'Date unknown'}</div>
                        {r.analysis && (
                          <div className="mt-2 flex gap-2">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getRiskTone(r.analysis.riskLevel)}`}>Risk: {r.analysis.riskScore ?? '--'}</span>
                            <span className="text-[10px] text-slate-500">{r.analysis.riskLevel}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ===== CHAT & VOICE TAB ===== */}
            {activeTab === 'chat' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Voice Screening */}
                  <div className="p-5 rounded-2xl border border-purple-500/30 bg-gradient-to-br from-purple-900/20 to-slate-900/30 text-center">
                    <Mic size={32} className="text-purple-400 mx-auto mb-3" />
                    <h3 className="text-white font-bold text-lg mb-1">Voice Screening</h3>
                    <p className="text-slate-400 text-xs mb-4">AI-powered voice health screening in 12 languages</p>
                    <button onClick={() => navigate("/voice-screening")} className="w-full py-3 bg-purple-500/20 text-purple-300 font-bold rounded-xl border border-purple-500/40 hover:bg-purple-500/30 transition-all">Start Voice Screening</button>
                  </div>
                  {/* Doctor Call / AI Agent */}
                  <div className="p-5 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-900/20 to-slate-900/30 text-center">
                    <Phone size={32} className="text-emerald-400 mx-auto mb-3" />
                    <h3 className="text-white font-bold text-lg mb-1">Call AI Agent</h3>
                    <p className="text-slate-400 text-xs mb-4">Real-time AI voice call when doctor is unavailable</p>
                    <p className="text-[10px] text-amber-400/80 mb-2">Use the green phone button at bottom-left to start a call</p>
                    <div className="text-[10px] text-slate-500 bg-slate-900/50 rounded-lg p-2">The AI agent uses your health records for personalized responses via live voice</div>
                  </div>
                </div>

                {/* Send Message to Doctor */}
                <div className="rounded-xl border border-indigo-500/30 bg-gradient-to-br from-indigo-900/20 to-slate-900/30 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <MessageCircle size={16} className="text-indigo-400" />
                    <div className="text-[10px] uppercase tracking-widest font-black text-indigo-400">Send Message to Doctor</div>
                  </div>
                  <div className="space-y-2">
                    {/* Doctor Selection Dropdown */}
                    {doctorAdvice?.linkedDoctors?.length > 0 ? (
                      <div className="mb-3">
                        <select
                          value={selectedDoctorId || doctorAdvice.linkedDoctors[0].id}
                          onChange={(e) => setSelectedDoctorId(e.target.value)}
                          className="w-full bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500/50"
                        >
                          {doctorAdvice.linkedDoctors.map((doc) => (
                            <option key={doc.id} value={doc.id}>
                              Dr. {doc.name} {doc.specialization ? `(${doc.specialization})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="mb-3 text-xs text-rose-400 bg-rose-500/10 px-3 py-2 rounded-xl border border-rose-500/20">
                        You do not have any linked doctors. Please link a doctor to your profile first.
                      </div>
                    )}

                    {/* File Previews */}
                    {msgFiles.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {msgFiles.map((f, fi) => (
                          <div key={fi} className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-800/60 border border-slate-700 text-[10px] text-white">
                            {f.type.startsWith('image/') ? (
                              <img src={URL.createObjectURL(f)} alt={f.name} className="w-8 h-8 rounded-lg object-cover" />
                            ) : (
                              <FileText size={12} className="text-blue-400" />
                            )}
                            <span className="truncate max-w-[80px]">{f.name}</span>
                            <button onClick={() => setMsgFiles(prev => prev.filter((_, i) => i !== fi))} className="text-slate-500 hover:text-red-400">
                              <X size={12} />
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
                          if (!SR) { setMsgError('Speech recognition not supported. Use Chrome.'); return; }
                          if (isRecordingMsg) {
                            if (msgRecognitionRef.current) msgRecognitionRef.current.stop();
                            setIsRecordingMsg(false);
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
                            setMsgToDoctor((finalText + interim).trim());
                          };
                          rec.onend = () => setIsRecordingMsg(false);
                          rec.onerror = () => setIsRecordingMsg(false);
                          msgRecognitionRef.current = rec;
                          rec.start();
                          setIsRecordingMsg(true);
                          setMsgError('');
                        }}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all flex-shrink-0 ${isRecordingMsg ? 'bg-red-500/20 border-red-500/40 text-red-400 animate-pulse shadow-[0_0_15px_rgba(239,68,68,0.3)]' : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/40'}`}
                        title={isRecordingMsg ? 'Stop recording' : 'Record voice note'}
                      >
                        {isRecordingMsg ? <MicOff size={16} /> : <Mic size={16} />}
                      </button>

                      {/* Image Picker */}
                      <label className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-emerald-400 hover:border-emerald-500/40 transition-all cursor-pointer flex-shrink-0" title="Attach image">
                        <ImageIcon size={16} />
                        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length) setMsgFiles(prev => [...prev, ...files]);
                          e.target.value = '';
                        }} />
                      </label>

                      {/* File Picker */}
                      <label className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-blue-400 hover:border-blue-500/40 transition-all cursor-pointer flex-shrink-0" title="Attach file">
                        <Paperclip size={16} />
                        <input type="file" accept=".pdf,.doc,.docx,.txt" multiple className="hidden" onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          if (files.length) setMsgFiles(prev => [...prev, ...files]);
                          e.target.value = '';
                        }} />
                      </label>

                      <textarea
                        value={msgToDoctor}
                        onChange={(e) => setMsgToDoctor(e.target.value)}
                        onKeyDown={async (e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            const hasText = msgToDoctor.trim();
                            const hasFiles = msgFiles.length > 0;
                            if (!hasText && !hasFiles) return;
                            // Trigger Send Button click logic
                            document.getElementById('patient-send-msg-btn')?.click();
                          }
                        }}
                        rows={1}
                        placeholder={isRecordingMsg ? 'Listening...' : 'Message doctor...'}
                        className="flex-1 bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 resize-none overflow-hidden"
                      />
                      <button
                        id="patient-send-msg-btn"
                        disabled={(!msgToDoctor.trim() && msgFiles.length === 0) || msgSending}
                        onClick={async () => {
                          const text = msgToDoctor.trim();
                          const files = msgFiles;
                          if (!text && files.length === 0) return;

                          const doctorId = selectedDoctorId || doctorAdvice?.linkedDoctors?.[0]?.id;
                          if (!doctorId) {
                            setMsgError('You do not have a linked doctor yet. Please link a doctor to your profile first.');
                            return;
                          }

                          setMsgSending(true); setMsgError(''); setMsgSent('');
                          try {
                            // Start a conversation with the doctor (or use existing)
                            const startRes = await api.post('/chat/conversations/start', {
                              conversationType: 'one_on_one',
                              topic: 'general',
                              recipientRole: 'doctor',
                              recipientId: doctorId,
                              title: 'Patient Message'
                            });
                            const convId = startRes.data?.conversationId || startRes.data?.conversation?._id;
                            if (convId) {
                              const fd = new FormData();
                              fd.append('conversationId', convId);
                              fd.append('content', text || '');
                              fd.append('messageType', isRecordingMsg ? 'voice_note' : 'text');
                              if (files.length > 0) {
                                files.forEach(f => fd.append('attachments', f));
                              }

                              await api.post('/chat/messages', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                              setMsgSent('Message sent successfully!');
                              setMsgToDoctor('');
                              setMsgFiles([]);

                              // Refresh doctor conversations to show the new message
                              const res = await api.get('/chat/my-conversations');
                              const data = res.data?.data || {};
                              setDoctorConvos(data.conversations || []);
                              setDoctorConvosTotalUnread(data.totalUnread || 0);
                            } else {
                              setMsgError('Could not start conversation. Please try again later.');
                            }
                          } catch (err) {
                            setMsgError(err.response?.data?.error || 'Failed to send message.');
                          } finally {
                            setMsgSending(false);
                          }
                        }}
                        className="w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-all disabled:opacity-30 flex-shrink-0"
                        style={{ background: (msgToDoctor.trim() || msgFiles.length > 0) && !msgSending ? 'linear-gradient(135deg, #6366f1, #ec4899)' : 'rgba(255,255,255,0.06)' }}
                        title="Send message"
                      >
                        <Send size={16} className="text-white" />
                      </button>
                    </div>
                    {isRecordingMsg && (
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                        <span className="text-[10px] text-red-400 font-bold uppercase tracking-widest">Recording voice note...</span>
                      </div>
                    )}
                    {msgSent && <div className="text-emerald-400 text-xs font-bold bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2 flex items-center gap-2">
                      <Shield size={12} /> {msgSent}
                    </div>}
                    {msgError && <div className="text-red-400 text-xs font-bold bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{msgError}</div>}
                  </div>
                </div>

                {/* ===== DOCTOR MESSAGES (PATIENT INBOX) ===== */}
                <div className="rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-900/10 to-slate-900/30 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <MessageCircle size={16} className="text-cyan-400" />
                      <div className="text-[10px] uppercase tracking-widest font-black text-cyan-400">Doctor Messages</div>
                      {doctorConvosTotalUnread > 0 && (
                        <span className="w-5 h-5 rounded-full bg-red-500 text-white text-[9px] font-black flex items-center justify-center animate-pulse">
                          {doctorConvosTotalUnread}
                        </span>
                      )}
                    </div>
                    <button
                      onClick={async () => {
                        setDoctorConvosLoading(true);
                        try {
                          const res = await api.get('/chat/my-conversations');
                          const data = res.data?.data || {};
                          setDoctorConvos(data.conversations || []);
                          setDoctorConvosTotalUnread(data.totalUnread || 0);
                        } catch { setDoctorConvos([]); } finally {
                          setDoctorConvosLoading(false);
                        }
                      }}
                      className="px-3 py-1.5 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-bold uppercase tracking-widest rounded-lg hover:bg-cyan-500/20 transition-all text-[9px]"
                    >
                      ↻ Refresh
                    </button>
                  </div>

                  {doctorConvosLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <div className="w-8 h-8 rounded-full border-2 border-cyan-500/30 border-t-cyan-500 animate-spin" />
                    </div>
                  ) : doctorConvos.length === 0 ? (
                    <div className="text-center py-6">
                      <MessageCircle size={28} className="text-slate-600 mx-auto mb-2" />
                      <p className="text-xs text-slate-500">No conversations yet. Send a message to your doctor above, and their replies will appear here.</p>
                      <button
                        onClick={async () => {
                          setDoctorConvosLoading(true);
                          try {
                            const res = await api.get('/chat/my-conversations');
                            const data = res.data?.data || {};
                            setDoctorConvos(data.conversations || []);
                            setDoctorConvosTotalUnread(data.totalUnread || 0);
                          } catch { setDoctorConvos([]); } finally {
                            setDoctorConvosLoading(false);
                          }
                        }}
                        className="mt-3 px-4 py-2 bg-cyan-500/10 border border-cyan-500/40 text-cyan-400 font-bold rounded-lg hover:bg-cyan-500/20 text-[10px]">
                        Load Messages
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[420px] overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
                      {doctorConvos.map((conv) => {
                        const isExpanded = expandedDoctorConv === conv.conversationId;
                        const doctorName = conv.doctor?.name || 'Doctor';
                        const latestMsg = conv.lastMessage;
                        const cId = conv.conversationId;

                        return (
                          <div key={cId} className="rounded-xl border border-slate-700 bg-slate-900/30 overflow-hidden hover:border-cyan-500/30 transition-colors">
                            {/* Conv Header */}
                            <button
                              onClick={() => setExpandedDoctorConv(isExpanded ? null : cId)}
                              className="w-full px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-800/30 transition-colors"
                            >
                              <div className="flex items-center gap-2">
                                <div className="relative">
                                  <div className="w-9 h-9 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center">
                                    <Stethoscope size={14} className="text-cyan-400" />
                                  </div>
                                  {conv.unreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[8px] font-black flex items-center justify-center animate-pulse">
                                      {conv.unreadCount}
                                    </span>
                                  )}
                                </div>
                                <div className="text-left">
                                  <p className="text-white font-bold text-xs">{doctorName}</p>
                                  <p className="text-slate-400 text-[10px] truncate max-w-[200px]">
                                    {latestMsg?.messageType === 'voice_note' && '🎤 '}
                                    {latestMsg?.messageType === 'image' && '🖼️ '}
                                    {latestMsg?.messageType === 'file' && '📄 '}
                                    {latestMsg?.content?.substring(0, 50) || 'No messages'}
                                    {latestMsg?.content?.length > 50 ? '...' : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {conv.unreadCount > 0 && (
                                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 text-[8px] font-bold">
                                    {conv.unreadCount} new
                                  </span>
                                )}
                                <span className="text-[9px] text-slate-500">
                                  {latestMsg?.createdAt ? new Date(latestMsg.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}
                                </span>
                                {isExpanded ? <ChevronUp size={14} className="text-slate-400" /> : <ChevronDown size={14} className="text-slate-400" />}
                              </div>
                            </button>

                            {/* Expanded Messages */}
                            <AnimatePresence>
                              {isExpanded && (
                                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
                                  <div className="border-t border-slate-800 px-4 py-3 max-h-[300px] overflow-y-auto space-y-2" style={{ scrollbarWidth: 'thin' }}>
                                    {conv.messages.map((msg, idx) => {
                                      const isDoctor = msg.senderRole === 'doctor';
                                      const isVoice = msg.messageType === 'voice_note';
                                      const isImage = msg.messageType === 'image';
                                      const isFile = msg.messageType === 'file';
                                      return (
                                        <div key={msg._id || idx} className={`flex ${isDoctor ? 'justify-start' : 'justify-end'}`}>
                                          <div className={`max-w-[80%] px-3 py-2 rounded-xl text-xs leading-relaxed ${isDoctor
                                            ? 'bg-cyan-500/10 border border-cyan-500/20 text-slate-100 rounded-tl-sm'
                                            : 'bg-indigo-500/10 border border-indigo-500/20 text-slate-200 rounded-tr-sm'
                                            }`}>
                                            {isDoctor && (
                                              <div className="text-[8px] font-bold text-cyan-400 uppercase tracking-widest mb-0.5">
                                                Dr. {msg.senderId?.name || doctorName}
                                              </div>
                                            )}
                                            {isVoice && (
                                              <div className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-amber-400 mb-1">
                                                <Volume2 size={8} /> Voice Note
                                              </div>
                                            )}
                                            <p>{msg.content}</p>

                                            {/* Render attachments (images/files) */}
                                            {msg.attachments && msg.attachments.length > 0 && (
                                              <div className="mt-2 space-y-1">
                                                {msg.attachments.map((att, ai) => {
                                                  const isImg = att.fileType?.startsWith('image/');
                                                  const attUrl = resolveBackendUrl(att.fileUrl);
                                                  return isImg ? (
                                                    <a key={ai} href={attUrl} target="_blank" rel="noopener noreferrer" className="block">
                                                      <img src={attUrl} alt={att.fileName} className="max-w-[200px] rounded-lg border border-slate-600 hover:border-cyan-400 transition-colors" />
                                                    </a>
                                                  ) : (
                                                    <a key={ai} href={attUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-slate-900/50 border border-slate-600 hover:border-cyan-400 transition-colors">
                                                      <FileText size={12} className="text-blue-400" />
                                                      <span className="text-[10px] text-blue-300 truncate max-w-[120px]">{att.fileName}</span>
                                                      <span className="text-[8px] text-slate-500">{att.fileSize ? `${(att.fileSize / 1024).toFixed(0)}KB` : ''}</span>
                                                    </a>
                                                  );
                                                })}
                                              </div>
                                            )}

                                            <div className="flex items-center justify-end mt-1">
                                              <span className="text-[8px] text-slate-500">
                                                {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                                              </span>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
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
                {/* Prescription History */}
                <div className="rounded-xl border border-slate-700 bg-slate-900/20 p-4">
                  <div className="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-3">Prescription History ({prescriptionHistory.length})</div>
                  {prescriptionHistory.length === 0 ? (
                    <div className="text-slate-400 text-xs">No prescriptions yet</div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {prescriptionHistory.slice(0, 5).map((entry) => (
                        <div key={entry.prescriptionId} className="rounded-lg border border-slate-700 bg-slate-900/40 p-3">
                          <div className="flex justify-between">
                            <span className="text-xs text-white font-semibold">{entry.doctor?.name || 'Doctor'}</span>
                            <span className="text-[10px] text-slate-400">{entry.approvedAt ? new Date(entry.approvedAt).toLocaleDateString() : ''}</span>
                          </div>
                          <div className="text-xs text-slate-300 mt-1">{entry.doctorNotes || entry.items?.[0]?.title || 'Prescription'}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {liveDisclaimer && <div className="text-[11px] text-amber-200/90 mt-2">{liveDisclaimer}</div>}
          </div>
        )}
      </div>

      <CallAgentWidget doctorAvailable={false} />
      <AIAgentWidget scope="patient-dashboard" />
    </div>
  );
}
