import { useEffect, useMemo, useState, useRef } from "react";
import { io } from "socket.io-client";
import { motion } from "framer-motion";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../api/api";
import Navbar from "../components/Navbar";
import AIAgentWidget from "../components/AIAgentWidget";
import { Activity, AlertTriangle, ArrowLeft, HeartPulse, User as UserIcon, ShieldCheck, ActivitySquare, RefreshCw } from "lucide-react";
import { AreaChart, Area, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getFreshnessTone, getRiskTone, normalizeFutureDiseaseRisk, normalizeWearableSnapshot } from "../utils/liveRisk";
import { SOCKET_BASE_URL } from "../utils/runtimeConfig";

export default function Patient() {
  const { id: patientId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isAI = location.pathname.endsWith("/ai");

  const [summary, setSummary] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loadError, setLoadError] = useState(null);

  const [latestWearable, setLatestWearable] = useState(null);
  const [wearableTrend, setWearableTrend] = useState([]);
  const [futureDiseaseRisk, setFutureDiseaseRisk] = useState(null);
  const [riskTrend, setRiskTrend] = useState([]);
  const [liveAdvice, setLiveAdvice] = useState([]);
  const [approvedPrescription, setApprovedPrescription] = useState(null);
  const [liveDisclaimer, setLiveDisclaimer] = useState("");
  const [wearableConnected, setWearableConnected] = useState(false);
  const [wearableLastUpdate, setWearableLastUpdate] = useState(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionMessage, setPredictionMessage] = useState("");
  const [isVirtualSyncRunning, setIsVirtualSyncRunning] = useState(false);
  const virtualSyncTimer = useRef(null);

  // Real-time timer state
  const [refreshCountdown, setRefreshCountdown] = useState(5);
  const [dataFreshness, setDataFreshness] = useState('LIVE');

  const riskIsHigh = useMemo(() => {
    const rl = String(summary?.ai?.riskLevel || "").toLowerCase();
    return rl.includes("high");
  }, [summary]);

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

  useEffect(() => {
    if (!patientId) return;

    let intervalId = null;
    let cancelled = false;

    const loadPatient = async () => {
      try {
        setLoadError(null);

        const res1 = await api.get(`/doctor/patients/${patientId}/summary`);
        if (cancelled) return;

        const summaryData = res1.data?.data || {};
        const patient = summaryData.patient || {};
        const riskData = summaryData.riskData || {};
        const innerSummary = summaryData.summaryData || {};

        setSummary({
          patient: {
            name: patient.name || "Unknown Patient",
            age: patient.age ?? "N/A",
            gender: patient.gender || "N/A",
            bloodGroup: patient.bloodGroup || "N/A"
          },
          ai: {
            riskLevel: riskData.overallRiskLevel || "Unknown",
            riskScore: riskData.riskScore ?? 0,
            confidence: riskData.confidence ?? null,
            trendDetected: riskData.trendDetected ?? null
          },
          vitals: innerSummary.realMeasurements || null,
          reportExtract: summaryData.reportExtract || null
        });
        setLatestWearable((previous) => {
          const measurements = innerSummary.realMeasurements || {};
          const summaryWearable = normalizeWearableSnapshot({
            heartRate: measurements.heartRate,
            oxygenSaturation: measurements.oxygenLevel,
            bloodPressure: measurements.bloodPressure,
            steps: measurements.steps,
            stressScore: measurements.stressScore,
            sleepDuration: measurements.sleepDuration,
            skinTemp: measurements.skinTemp,
            aqi: measurements.aqi,
            bloodSugar: measurements.bloodSugar,
            caloriesBurned: measurements.caloriesBurned,
            timestamp: riskData.lastUpdated,
            freshness: riskData.realTimeStatus,
          });

          if (!previous) return summaryWearable;
          return {
            ...summaryWearable,
            ...previous,
            heartRate: previous.heartRate ?? summaryWearable.heartRate,
            oxygenSaturation: previous.oxygenSaturation ?? summaryWearable.oxygenSaturation,
            bloodPressure: previous.bloodPressure ?? summaryWearable.bloodPressure,
            steps: previous.steps ?? summaryWearable.steps,
            stressScore: previous.stressScore ?? summaryWearable.stressScore,
            sleepDuration: previous.sleepDuration ?? summaryWearable.sleepDuration,
            skinTemp: previous.skinTemp ?? summaryWearable.skinTemp,
            aqi: previous.aqi ?? summaryWearable.aqi,
            bloodSugar: previous.bloodSugar ?? summaryWearable.bloodSugar,
            caloriesBurned: previous.caloriesBurned ?? summaryWearable.caloriesBurned,
            timestamp: previous.timestamp || summaryWearable.timestamp,
            freshness: previous.timestamp ? previous.freshness : summaryWearable.freshness,
          };
        });
        if (riskData.lastUpdated) {
          setWearableLastUpdate(new Date(riskData.lastUpdated));
        }

        if (!isAI) {
          const res2 = await api.get(`/doctor/patients/${patientId}/timeline`);
          if (cancelled) return;
          setTimeline(
            (res2.data.data || []).map((record) => ({
              date: new Date(record.recordDate).toISOString().slice(0, 10),
              riskScore: record.aiAnalysis?.riskScore ?? record.riskScore ?? 0,
              riskLevel: record.aiAnalysis?.riskLevel || "Stable",
              insight: record.aiAnalysis?.trendDetected || "No major trend change detected."
            }))
          );
        } else {
          setTimeline([]);
        }
      } catch (err) {
        console.error("Failed to load patient data", err);
        if (cancelled) return;
        setLoadError(err.response?.data?.message || "Failed to load patient data.");
        setSummary(null);
        setTimeline([]);
      }
    };

    loadPatient();
    if (!isAI) intervalId = setInterval(loadPatient, 5000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, [patientId, isAI]);



  const fetchLatest = async () => {
    try {
      const res = await api.get(`/wearable/latest/${patientId}`);
      const normalized = normalizeWearableSnapshot(res.data?.data || {});
      setLatestWearable(normalized);
      setWearableLastUpdate(normalized.timestamp ? new Date(normalized.timestamp) : null);
    } catch (err) {
      console.log("No latest wearable data yet:", err?.response?.data?.message || err.message);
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
      const res = await api.post("/disease-prediction/companion-future-predict", { patientId });
      const liveRisk = normalizeFutureDiseaseRisk(res.data?.data?.analysis);
      const normalizedRisk =
        liveRisk?.probabilityPercent != null
          ? liveRisk
          : (await loadStoredPrediction()) || liveRisk;
      setFutureDiseaseRisk(normalizedRisk);
      setApprovedPrescription(res.data?.data?.analysis?.approvedPrescription || null);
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
      setFutureDiseaseRisk(storedRisk || blockedRisk);
      setApprovedPrescription(payload?.analysis?.approvedPrescription || null);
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

  const handleManualRefresh = async () => {
    if (!patientId) return;
    await fetchLatest();
    await fetchHistory();
    await fetchFuturePrediction();
    setRefreshCountdown(5);
  };

  useEffect(() => {
    if (!patientId) return;
    let socket;

    fetchLatest();
    fetchHistory();
    fetchFuturePrediction();

    const socketUrl = SOCKET_BASE_URL;

    socket = io(socketUrl, {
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
      const normalizedRisk = normalizeFutureDiseaseRisk(update.futureDiseaseRisk);
      setFutureDiseaseRisk(normalizedRisk);
      setApprovedPrescription(update.approvedPrescription || null);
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
      setPredictionMessage("");
      setLiveAdvice(Array.isArray(update.advice) ? update.advice : []);
      setLiveDisclaimer(update.medicalDisclaimer || "");
    });

    const wearablePoll = setInterval(() => {
      fetchLatest();
      fetchHistory();
    }, 5000);

    return () => {
      clearInterval(wearablePoll);
      if (socket?.connected) {
        socket.emit("unsubscribe:patient", String(patientId));
      }
      if (socket) socket.disconnect();
    };
  }, [patientId]);

  // Virtual Sync Watch App Built-in functionality
  const toggleVirtualSync = () => {
    if (isVirtualSyncRunning) {
      if (virtualSyncTimer.current) clearInterval(virtualSyncTimer.current);
      setIsVirtualSyncRunning(false);
    } else {
      setIsVirtualSyncRunning(true);

      const sendWatchData = async () => {
        try {
          // Generate slightly fluctuating realistic data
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
            deviceId: 'virtual-dashboard-watch',
            deviceType: 'smartwatch',
            data: {
              heartRate,
              oxygenLevel,
              steps,
              stressScore,
              skinTemp,
              aqi,
              bloodPressure: { systolic, diastolic }
            }
          });

          // Triggers a future prediction request to make it "predict real-time"
          await api.post('/disease-prediction/future-predict');
        } catch (error) {
          console.error("Virtual sync failed", error);
        }
      };

      // Run immediately and then every 10 seconds
      sendWatchData();
      virtualSyncTimer.current = setInterval(sendWatchData, 10000);
    }
  };

  useEffect(() => {
    return () => {
      if (virtualSyncTimer.current) clearInterval(virtualSyncTimer.current);
    };
  }, []);

  // Real-time refresh countdown timer
  useEffect(() => {
    let countdownInterval;

    const startCountdown = () => {
      setRefreshCountdown(5);
      countdownInterval = setInterval(() => {
        setRefreshCountdown((prev) => {
          if (prev <= 1) return 5;
          return prev - 1;
        });
      }, 1000);
    };

    startCountdown();

    return () => {
      if (countdownInterval) clearInterval(countdownInterval);
    };
  }, []);

  const RiskCard = () => (
    <div
      className={`p-8 rounded-3xl border relative overflow-hidden shadow-2xl ${riskIsHigh ? "bg-brand-danger/10 border-brand-danger/30" : "bg-brand-success/10 border-brand-success/30"
        }`}
    >
      <div
        className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-[50px] -z-10 ${riskIsHigh ? "bg-brand-danger/20" : "bg-brand-success/20"
          }`}
      />
      <p className="text-slate-400 text-[10px] mb-2 uppercase font-black tracking-widest flex items-center gap-2">
        {riskIsHigh ? <AlertTriangle size={14} className="text-brand-danger" /> : <ShieldCheck size={14} className="text-brand-success" />}
        Current Risk Assessment
      </p>
      <h2 className={`text-5xl font-black mb-1 ${riskIsHigh ? "text-brand-danger" : "text-brand-success"}`}>{summary.ai.riskLevel}</h2>
      <p className="text-slate-300 font-mono text-sm">
        Confidence Score:{" "}
        <strong className="text-white">{summary.ai.confidence ?? summary.ai.riskScore}/100</strong>
      </p>
    </div>
  );

  const DeviceConnectionCard = () => (
    <div className={`p-6 md:p-8 rounded-3xl border shadow-2xl relative overflow-hidden transition-all duration-500 hover:scale-[1.01] ${isVirtualSyncRunning ? 'glass-dark border-brand-accent/40 bg-brand-accent/5' : 'glass-dark border-slate-800'}`}>
      <div className={`absolute top-0 right-0 w-48 h-48 rounded-full blur-[80px] pointer-events-none -z-10 transition-colors duration-1000 ${isVirtualSyncRunning ? 'bg-brand-accent/30' : 'bg-slate-700/10'}`}></div>

      <div className="flex flex-col gap-5">
        <div>
          <h3 className="text-xl font-bold text-white flex items-center gap-3 mb-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={isVirtualSyncRunning ? 'text-brand-accent animate-pulse' : 'text-slate-400'}>
              <rect x="4" y="2" width="16" height="20" rx="4" ry="4"></rect>
              <line x1="8" y1="2" x2="16" y2="2"></line>
              <line x1="8" y1="22" x2="16" y2="22"></line>
              <circle cx="12" cy="12" r="3"></circle>
            </svg>
            Device Connection
          </h3>
          <p className="text-slate-400 text-xs leading-relaxed max-w-[280px]">
            {isVirtualSyncRunning
              ? 'Your smart watch is connected and streaming live telemetry to the AI engine.'
              : 'Connect your smartwatch to automatically stream real-time physiological telemetry (HR, SpO2) to your health profile.'}
          </p>
        </div>

        <button
          onClick={toggleVirtualSync}
          className={`w-full py-4 rounded-xl text-xs font-black tracking-widest uppercase transition-all flex items-center justify-center gap-3 shadow-lg hover:-translate-y-1 ${isVirtualSyncRunning
            ? 'bg-rose-500 hover:bg-rose-600 text-white shadow-[0_4px_15px_rgba(244,63,94,0.4)]'
            : 'bg-brand-accent hover:bg-brand-accent/90 text-slate-950 shadow-[0_4px_15px_rgba(0,242,212,0.4)]'
            }`}
        >
          {isVirtualSyncRunning ? (
            <><div className="w-2 h-2 rounded-full bg-white animate-pulse" /> Stop Sync Timer</>
          ) : (
            <><Activity size={16} /> Connect Watch</>
          )}
        </button>
      </div>
    </div>
  );

  const LatestVitalsCard = () => (
    <div className="glass-dark p-6 rounded-3xl border border-slate-800 shadow-2xl relative">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xl font-bold text-white flex items-center gap-3">
          <HeartPulse className="text-brand-accent" /> Latest Wearable Vitals
        </h3>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Heart Rate</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.heartRate != null ? Math.round(latestWearable.heartRate) : "—"} bpm
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">SpO2</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.oxygenSaturation != null ? Math.round(latestWearable.oxygenSaturation * 10) / 10 : "—"} %
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800 col-span-2">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Blood Pressure</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.bloodPressure?.systolic != null && latestWearable?.bloodPressure?.diastolic != null
              ? `${latestWearable.bloodPressure.systolic}/${latestWearable.bloodPressure.diastolic} mmHg`
              : "—"}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Steps</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.steps != null ? latestWearable.steps.toLocaleString() : "—"}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Stress</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.stressScore != null ? Math.round(latestWearable.stressScore) : "—"} %
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Sleep</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.sleepDuration != null ? `${Math.round(latestWearable.sleepDuration * 10) / 10} h` : "—"}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Skin Temp</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.skinTemp != null ? latestWearable.skinTemp.toFixed(1) : "—"} °C
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Watch AQI</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.aqi != null ? Math.round(latestWearable.aqi) : "—"}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Blood Sugar</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.bloodSugar != null ? Math.round(latestWearable.bloodSugar) : "—"} mg/dL
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Calories</div>
          <div className="text-2xl font-black text-white">
            {latestWearable?.caloriesBurned != null ? Math.round(latestWearable.caloriesBurned) : "—"} kcal
          </div>
        </div>
      </div>
      <div className="mt-4 p-4 rounded-2xl bg-slate-900/50 border border-slate-700 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`w-3 h-3 rounded-full ${latestWearable?.freshness?.isLive ? 'bg-green-400 animate-pulse' : wearableConnected ? 'bg-yellow-400' : 'bg-red-400'}`}></div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Status</div>
            <div className="text-sm text-slate-300">{latestWearable?.freshness?.isLive ? "Fresh live data" : wearableConnected ? "Socket connected" : "Connecting…"}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Last Update</div>
          <div className="text-sm text-slate-300">
            {wearableLastUpdate ? wearableLastUpdate.toLocaleTimeString() : "—"}
            {latestWearable?.freshness?.ageMinutes != null ? ` • ${latestWearable.freshness.ageMinutes.toFixed(1)} min ago` : ""}
          </div>
        </div>
        <div className="flex flex-col items-center">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Next Refresh</div>
          <div className="text-3xl font-black text-brand-blue">{refreshCountdown}s</div>
        </div>
      </div>

      <div className="mt-4 p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Future Heart Disease Risk</div>
            <div className="text-2xl font-black text-white">
              {futureDiseaseRisk?.diseaseName || (predictionLoading ? "Running live model..." : "Prediction not ready")}
            </div>
            <div className="text-slate-400 text-sm mt-1">
              {futureDiseaseRisk?.probabilityPercent != null
                ? `${futureDiseaseRisk.probabilityPercent}% probability`
                : predictionMessage || "Fresh watch and extracted report data are required."}
            </div>
          </div>
          <div className="text-right">
            <div className={`inline-flex px-3 py-1 rounded-full border text-xs font-black ${getRiskTone(futureDiseaseRisk?.riskLevel)}`}>
              {futureDiseaseRisk?.riskLevel || "UNAVAILABLE"}
            </div>
            <div className="text-[11px] text-slate-400 mt-2">
              Confidence {futureDiseaseRisk?.confidence != null ? `${futureDiseaseRisk.confidence}%` : "Unavailable"}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Live Status</div>
            <div className={`inline-flex mt-2 px-2 py-1 rounded-full border text-[11px] font-bold ${getFreshnessTone(futureDiseaseRisk?.realTimeStatus)}`}>
              {futureDiseaseRisk?.realTimeStatus?.isLive ? "Fresh" : "Stale or missing"}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Report Extraction</div>
            <div className="text-white mt-2">{futureDiseaseRisk?.realTimeStatus?.hasReportExtraction ? "Ready" : "Missing"}</div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Realtime Fields</div>
            <div className="text-white mt-2">
              {futureDiseaseRisk?.realTimeStatus?.providedRealtimeFields?.length || 0}/
              {futureDiseaseRisk?.realTimeStatus?.requiredRealtimeFields?.length || 4}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">72h Risk Trend (Live)</div>
          <div className="text-[11px] text-slate-400">{trendBars.length} points</div>
        </div>
        {trendBars.length === 0 ? (
          <div className="text-xs text-slate-400">Waiting for enough live points to draw trend.</div>
        ) : (
          <div className="h-20 flex items-end gap-1">
            {trendBars.map((point, idx) => (
              <div
                key={`${point.ts}-${idx}`}
                title={`${point.pct.toFixed(0)}% at ${new Date(point.ts).toLocaleTimeString()}`}
                className={`w-2 rounded-sm ${point.pct >= 70
                  ? "bg-rose-400"
                  : point.pct >= 40
                    ? "bg-amber-400"
                    : "bg-emerald-400"
                  }`}
                style={{ height: `${point.height}px` }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-500">Live Vitals Bar Trend (Last 24 Points)</div>
          <div className="text-[11px] text-slate-400">{wearableTrend.length} points</div>
        </div>
        {wearableTrend.length === 0 ? (
          <div className="text-xs text-slate-400">Waiting for historical/live vitals to render graph.</div>
        ) : (
          <div className="h-56">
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
        )}
      </div>

      {(liveAdvice.length > 0 || approvedPrescription) ? (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Live Advice</div>
            <ul className="text-slate-200 text-xs space-y-2 list-disc pl-4">
              {liveAdvice.map((item, idx) => (
                <li key={`advice-${idx}`}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/30 border border-slate-800">
            <div className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Doctor-Approved Prescription</div>
            {approvedPrescription ? (
              <div className="text-slate-200 text-xs space-y-3">
                <div className="text-slate-300">
                  Status: <span className="text-white font-semibold uppercase">{approvedPrescription.status}</span>
                </div>
                {approvedPrescription.items?.length ? (
                  <ul className="space-y-2 list-disc pl-4">
                    {approvedPrescription.items.map((item, idx) => (
                      <li key={`rx-${idx}`}>
                        <span className="font-semibold text-white">{item.title}</span>
                        {item.action ? ` - ${item.action}` : ""}
                        {item.duration ? ` (${item.duration})` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div>No medication items were included in the approved prescription.</div>
                )}
                {approvedPrescription.doctorNotes ? (
                  <div className="text-amber-100">Doctor note: {approvedPrescription.doctorNotes}</div>
                ) : null}
              </div>
            ) : (
              <div className="text-slate-400 text-xs">
                No doctor-approved prescription is available yet.
              </div>
            )}
          </div>
        </div>
      ) : null}

      {liveDisclaimer ? (
        <div className="text-[11px] text-amber-200/90 mt-2">{liveDisclaimer}</div>
      ) : null}

      {summary?.reportExtract?.fields ? (
        <div className="mt-5 p-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10">
          <div className="text-white font-bold mb-2">Latest Report Findings</div>
          <div className="text-slate-200 text-xs uppercase tracking-widest font-black mb-2">
            {summary?.reportExtract?.reportType?.toUpperCase() || "REPORT"} · OCR:{" "}
            {summary?.reportExtract?.ocrUsed === true ? "Yes" : "No"}
          </div>

          {summary?.reportExtract?.reportType === "ecg" ? (
            <div className="text-slate-200 text-sm space-y-1">
              <div>
                Heart Rhythm:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.heartRhythm || "—"}
                </span>
              </div>
              <div>
                ST Segment Changes:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.stSegmentChanges || "—"}
                </span>
              </div>
              {summary.reportExtract.fields.stSegmentLocation ? (
                <div>
                  ST Location:{" "}
                  <span className="text-white font-semibold">
                    {summary.reportExtract.fields.stSegmentLocation}
                  </span>
                </div>
              ) : null}
              <div>
                PR:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.prIntervalMs != null ? `${Math.round(summary.reportExtract.fields.prIntervalMs)} ms` : "—"}
                </span>
              </div>
              <div>
                QRS:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.qrsDurationMs != null ? `${Math.round(summary.reportExtract.fields.qrsDurationMs)} ms` : "—"}
                </span>
              </div>
              <div>
                QTc:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.qtcIntervalMs != null ? `${Math.round(summary.reportExtract.fields.qtcIntervalMs)} ms` : "—"}
                </span>
              </div>
            </div>
          ) : null}

          {summary?.reportExtract?.reportType === "blood" ? (
            <div className="text-slate-200 text-sm space-y-1">
              <div>
                HbA1c:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.hba1c != null ? `${summary.reportExtract.fields.hba1c}%` : "—"}
                </span>
              </div>
              <div>
                Blood Sugar:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.bloodSugar != null ? `${summary.reportExtract.fields.bloodSugar} mg/dL` : "—"}
                </span>
              </div>
              <div>
                LDL:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.cholesterol?.ldl != null ? `${summary.reportExtract.fields.cholesterol.ldl}` : "—"}
                </span>
              </div>
              <div>
                HDL:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.cholesterol?.hdl != null ? `${summary.reportExtract.fields.cholesterol.hdl}` : "—"}
                </span>
              </div>
              <div>
                Troponin:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.troponin != null ? `${summary.reportExtract.fields.troponin}` : "—"}
                </span>
              </div>
              <div>
                BNP:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.bnp != null ? `${summary.reportExtract.fields.bnp}` : "—"}
                </span>
              </div>
              <div>
                CRP:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.crp != null ? `${summary.reportExtract.fields.crp}` : "—"}
                </span>
              </div>
              <div>
                Creatinine:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.creatinine != null ? `${summary.reportExtract.fields.creatinine}` : "—"}
                </span>
              </div>
            </div>
          ) : null}

          {summary?.reportExtract?.reportType === "echo" ? (
            <div className="text-slate-200 text-sm space-y-1">
              <div>
                EF%:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.efPercent != null ? `${summary.reportExtract.fields.efPercent}%` : "—"}
                </span>
              </div>
              <div>
                Valve Findings:{" "}
                <span className="text-white font-semibold">
                  {Array.isArray(summary.reportExtract.fields.valveFindings)
                    ? summary.reportExtract.fields.valveFindings.join(", ")
                    : "—"}
                </span>
              </div>
              <div>
                Wall Motion:{" "}
                <span className="text-white font-semibold">
                  {summary.reportExtract.fields.wallMotion || "—"}
                </span>
              </div>
              {summary.reportExtract.fields.chamberDimensions ? (
                <div className="text-slate-200 text-sm">
                  Chamber Dimensions:
                  <div className="text-white/90 font-medium mt-1">
                    LVEDD:{" "}
                    {summary.reportExtract.fields.chamberDimensions.lvEdd != null
                      ? summary.reportExtract.fields.chamberDimensions.lvEdd
                      : "—"}
                    {" · "}LVESD:{" "}
                    {summary.reportExtract.fields.chamberDimensions.lvEsd != null
                      ? summary.reportExtract.fields.chamberDimensions.lvEsd
                      : "—"}
                    {" · "}LA:{" "}
                    {summary.reportExtract.fields.chamberDimensions.laSize != null
                      ? summary.reportExtract.fields.chamberDimensions.laSize
                      : "—"}
                    {" · "}RA:{" "}
                    {summary.reportExtract.fields.chamberDimensions.raSize != null
                      ? summary.reportExtract.fields.chamberDimensions.raSize
                      : "—"}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          {!["ecg", "blood", "echo"].includes(summary?.reportExtract?.reportType) ? (
            <div className="text-slate-200 text-sm mt-3 border-t border-emerald-400/20 pt-3">
              <span className="text-emerald-400 font-bold mb-1 block">Extracted Data</span>
              {JSON.stringify(summary.reportExtract.fields).slice(0, 400)}…
            </div>
          ) : null}

          {summary?.reportExtract?.summaryText ? (
            <div className="mt-4 p-3 rounded-xl bg-slate-900/50 border border-slate-700/50">
              <div className="text-brand-accent font-bold text-sm mb-1">AI Report Summary</div>
              <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                {summary.reportExtract.summaryText}
              </p>
            </div>
          ) : (
            <div className="mt-4 p-3 rounded-xl bg-slate-900/50 border border-slate-700/50 text-slate-400 text-xs italic">
              No detailed AI summary text available for this report.
            </div>
          )}
        </div>
      ) : null}
    </div>
  );

  if (!summary && !loadError) {
    return (
      <div className="min-h-screen bg-brand-primary flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-brand-accent" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-brand-primary text-slate-50 relative overflow-hidden">
        <Navbar />
        <main className="p-6 md:p-10 max-w-5xl mx-auto pt-32 relative z-10">
          <button
            onClick={() => navigate("/dashboard")}
            className="mb-6 inline-flex items-center gap-2 text-slate-300 hover:text-brand-accent transition-colors"
          >
            <ArrowLeft size={14} /> Back to Dashboard
          </button>
          <div className="glass-dark p-8 rounded-3xl border border-slate-800">
            <h1 className="text-2xl font-black text-white mb-2">Unable to load patient</h1>
            <p className="text-slate-300">{loadError}</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-primary text-slate-50 relative overflow-hidden">
      {/* Background AI Visuals */}
      <div className="absolute top-40 -left-32 w-[60rem] h-[60rem] bg-brand-accent/5 rounded-full blur-[150px] animate-pulse-slow pointer-events-none" />
      <div className="absolute top-0 -right-20 w-[40rem] h-[40rem] bg-emerald-500/5 rounded-full blur-[120px] animate-pulse-slow pointer-events-none" style={{ animationDelay: '3s' }} />
      <div className="neural-grid absolute inset-0 opacity-[0.1] pointer-events-none" />

      <Navbar />

      <main className="p-6 md:p-10 max-w-7xl mx-auto pt-32 relative z-10">
        <button
          onClick={() => navigate("/dashboard")}
          className="inline-flex items-center gap-2 text-slate-300 hover:text-brand-accent transition-colors mb-8"
        >
          <ArrowLeft size={14} /> Back to Dashboard
        </button>

        <div className="flex flex-col gap-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">{summary.patient.name}</h1>
              <p className="text-slate-400 font-mono text-xs uppercase tracking-widest mt-2">
                SYS-{String(patientId).slice(-4).padStart(4, '0')}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => navigate(`/patient/${patientId}/live`)}
                className={`px-4 py-2 rounded-xl border transition-colors cursor-pointer ${!isAI ? "bg-brand-accent/10 border-brand-accent/50 text-brand-accent" : "bg-slate-900/20 border-slate-800 text-slate-300 hover:border-brand-accent/30"
                  }`}
              >
                Live Analysis
              </button>
              <button
                onClick={() => navigate(`/patient/${patientId}/ai`)}
                className={`px-4 py-2 rounded-xl border transition-colors cursor-pointer ${isAI ? "bg-brand-accent/10 border-brand-accent/50 text-brand-accent" : "bg-slate-900/20 border-slate-800 text-slate-300 hover:border-brand-accent/30"
                  }`}
              >
                AI Console
              </button>
              <button
                onClick={() => navigate(`/voice-screening`)}
                className="px-4 py-2 rounded-xl border bg-brand-accent/10 border-brand-accent/50 text-brand-accent transition-colors cursor-pointer hover:bg-brand-accent/20 flex items-center gap-2"
                title="Start voice-based health screening"
              >
                🎤 Voice Screening
              </button>
              <button
                onClick={handleManualRefresh}
                className="px-4 py-2 rounded-xl border bg-brand-accent text-slate-900 border-brand-accent font-bold transition-all cursor-pointer hover:bg-brand-accent/90 hover:shadow-[0_0_15px_rgba(0,242,212,0.4)] flex items-center gap-2"
                title="Force Live Data Refresh"
              >
                <RefreshCw size={16} className={predictionLoading ? "animate-spin" : ""} /> Sync Now
              </button>
            </div>
          </div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col md:flex-row gap-8">
            {!isAI ? (
              <>
                {/* Left Column: Profile & Details */}
                <div className="w-full md:w-1/3 space-y-8">
                  <div className="glass-dark p-8 rounded-3xl border border-slate-800 relative overflow-hidden group hover:border-brand-accent/30 transition-all shadow-2xl">
                    <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
                      <UserIcon size={120} className="text-brand-accent" />
                    </div>
                    <p className="text-brand-accent font-black uppercase tracking-widest text-[10px] mb-4 flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-pulse" />
                      Target Acquired
                    </p>
                    <h1 className="text-4xl font-black text-white tracking-tight mb-1">{summary.patient.name}</h1>
                    <p className="text-slate-400 font-mono text-sm uppercase tracking-widest mb-8">
                      Node: SYS-{String(patientId).slice(-4).padStart(4, '0')}
                    </p>

                    <div className="space-y-4">
                      <div className="flex justify-between items-center border-b border-white/5 pb-4">
                        <span className="text-slate-500 text-xs font-bold uppercase tracking-widest">Age</span>
                        <span className="text-lg font-bold text-white">{summary.patient.age || "N/A"}</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-white/5 pb-4">
                        <span className="text-slate-500 text-xs font-bold uppercase tracking-widest">Gender</span>
                        <span className="text-lg font-bold text-white">{summary.patient.gender || "N/A"}</span>
                      </div>
                      <div className="flex justify-between items-center pb-2">
                        <span className="text-slate-500 text-xs font-bold uppercase tracking-widest">Blood Type</span>
                        <span className="text-lg font-bold text-brand-accent drop-shadow-[0_0_8px_rgba(0,242,212,0.5)]">
                          {summary.patient.bloodGroup || "N/A"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <DeviceConnectionCard />
                  <RiskCard />
                  <LatestVitalsCard />
                </div>

                {/* Right Column: Analytics & Timeline */}
                <div className="w-full md:w-2/3 space-y-8">
                  {/* Risk Projection Graph */}
                  <div className="glass-dark p-6 md:p-8 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-accent/50 to-transparent opacity-50"></div>
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="text-xl font-bold text-white flex items-center gap-3">
                        <ActivitySquare className="text-brand-accent" /> Longitudinal Risk Trajectory
                      </h3>
                    </div>

                    <div className="h-[250px] w-full">
                      {timeline.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={timeline} margin={{ top: 5, right: 0, bottom: 5, left: -20 }}>
                            <defs>
                              <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                                <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                            <XAxis dataKey="date" stroke="#64748b" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} dy={10} tickFormatter={(val) => val.split('-').slice(1).join('/')} />
                            <YAxis stroke="#64748b" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                            <Tooltip contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #1e293b', borderRadius: '12px' }} itemStyle={{ color: '#f43f5e', fontWeight: 'bold' }} labelStyle={{ color: '#94a3b8', fontSize: '12px' }} />
                            <Area type="monotone" dataKey="riskScore" stroke="#f43f5e" strokeWidth={3} fillOpacity={1} fill="url(#colorScore)" activeDot={{ r: 6, fill: '#f43f5e', stroke: '#fff', strokeWidth: 2 }} />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
                          <div className="text-lg font-bold">No longitudinal records yet</div>
                          <div className="text-sm text-slate-400 mt-2">Waiting for patient health record ingestion.</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* AI Insights Timeline */}
                  <div className="glass-dark p-6 md:p-8 rounded-3xl border border-slate-800 shadow-2xl">
                    <h3 className="text-xl font-bold text-white flex items-center gap-3 mb-8">
                      <HeartPulse className="text-brand-accent" /> AI Anomaly Detection Log
                    </h3>

                    {timeline.length === 0 ? (
                      <div className="text-center text-slate-500 py-10 font-mono text-sm">
                        [!] SYSTEM AWAITING INGESTION
                      </div>
                    ) : (
                      <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-brand-accent/50 before:via-brand-accent/20 before:to-transparent">
                        {timeline
                          .slice()
                          .reverse()
                          .map((t, i) => {
                            const rl = String(t.riskLevel || "").toLowerCase();
                            const isHigh = rl.includes("high");
                            const isModerate = rl.includes("moderate") || rl.includes("low-moderate");

                            return (
                              <div
                                key={i}
                                className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active"
                              >
                                <div
                                  className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-slate-900 shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-[0_0_10px_rgba(0,0,0,0.5)] ${isHigh
                                    ? "bg-brand-danger drop-shadow-[0_0_10px_rgba(244,63,94,0.8)]"
                                    : isModerate
                                      ? "bg-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.8)]"
                                      : "bg-brand-success drop-shadow-[0_0_10px_rgba(16,185,129,0.8)]"
                                    }`}
                                >
                                  {isHigh ? <AlertTriangle size={14} className="text-slate-900" /> : <Activity size={14} className="text-slate-900" />}
                                </div>
                                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-3rem)] glass p-5 rounded-2xl border border-white/5 hover:border-brand-accent/30 transition-colors">
                                  <div className="flex justify-between items-start mb-2">
                                    <span className="text-brand-accent font-mono text-xs font-bold">{t.date}</span>
                                    <span className="text-slate-400 text-[10px] uppercase font-black tracking-widest">
                                      Score: {t.riskScore}
                                    </span>
                                  </div>
                                  <p className="text-slate-200 text-sm leading-relaxed">{t.insight}</p>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              // AI Console view
              <div className="flex flex-col md:flex-row gap-8 w-full">
                <div className="w-full md:w-1/3 space-y-8">
                  <DeviceConnectionCard />
                  <RiskCard />
                  <LatestVitalsCard />
                </div>
                <div className="w-full md:w-2/3 space-y-8">
                  <div className="glass-dark p-6 md:p-8 rounded-3xl border border-slate-800 shadow-2xl">
                    <h3 className="text-xl font-bold text-white flex items-center gap-3 mb-4">
                      <ActivitySquare className="text-brand-accent" /> AI Console (live, patient scoped)
                    </h3>
                    <p className="text-slate-400 text-sm">
                      Use the AI chat widget to ask questions about this patient’s live telemetry. The widget automatically scopes context to this patient route.
                    </p>
                    <div className="mt-6 p-4 rounded-2xl border border-slate-800 bg-slate-900/20">
                      <p className="text-xs text-slate-500 uppercase tracking-widest font-black">
                        Live data
                      </p>
                      <p className="text-slate-300 text-sm mt-2">
                        Updated from wearable ingestion in real time. If values show “—”, wait for the next sync.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      </main>

      {isAI && <AIAgentWidget />}
    </div>
  );
}
