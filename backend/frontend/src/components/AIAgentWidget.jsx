import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, X, Send, Minimize2, Maximize2, Sparkles } from "lucide-react";
import api from "../api/api";
import { useParams, useLocation } from "react-router-dom";

// ─── Predefined AI conversation pairs ────────────────────────────────────────
const INITIAL_MESSAGES = [
    {
        role: "ai",
        text: "Hello. I'm **CardioSentinel AI** — your autonomous cardiac risk intelligence agent. I process real-time telemetry and calculate longitudinal risk scores. How can I assist you today?",
    },
];

// Helper to formulate a response based on real data
const formulateRealDataResponse = (query, records, wearable) => {
    const lowerQuery = query.toLowerCase();

    // If we have no real data, fall back to safe responses
    if (!records || records.length === 0) {
        return "I am currently monitoring the live telemetry feed. I need more baseline data before I can calculate a definitive risk trajectory.";
    }

    const latestRecord = records[0]; // Assuming sorted by newest first
    const analysis = latestRecord.aiAnalysis;
    const reportExtract = latestRecord.reportExtract;
    const reportType = reportExtract?.reportType;
    const fields = reportExtract?.fields || {};

    if (!analysis) {
        // Still answer report-only questions if extraction exists.
        if (reportExtract?.fields && (lowerQuery.includes("ecg") || lowerQuery.includes("ekg") || lowerQuery.includes("blood") || lowerQuery.includes("echo") || lowerQuery.includes("ef") || lowerQuery.includes("ldl") || lowerQuery.includes("hba1c"))) {
            // Continue below using extraction fields.
        } else {
            return "The predictive engine is currently analyzing the latest telemetry batch. Please check back in a moment for the updated risk score.";
        }
    }

    // Report-specific answers (ECG / Blood / Echo)
    if (reportExtract?.fields) {
        // ECG/EKG
        if (
            lowerQuery.includes("ecg") ||
            lowerQuery.includes("ekg") ||
            lowerQuery.includes("pr") ||
            lowerQuery.includes("qrs") ||
            lowerQuery.includes("qt") ||
            lowerQuery.includes("st")
        ) {
            if (reportType === "ecg") {
                const heartRhythm = fields.heartRhythm;
                const pr = fields.prIntervalMs;
                const qrs = fields.qrsDurationMs;
                const qtc = fields.qtcIntervalMs;
                const stChanges = fields.stSegmentChanges;
                const stLocation = fields.stSegmentLocation;
                return `From the latest ECG extraction: Rhythm=${heartRhythm || "—"}, PR=${pr != null ? `${Math.round(pr)} ms` : "—"}, QRS=${qrs != null ? `${Math.round(qrs)} ms` : "—"}, QTc=${qtc != null ? `${Math.round(qtc)} ms` : "—"}, ST=${stChanges || "—"}${stLocation ? ` (${stLocation})` : ""}.`;
            }
        }

        // Blood
        if (
            lowerQuery.includes("blood") ||
            lowerQuery.includes("hba1c") ||
            lowerQuery.includes("ldl") ||
            lowerQuery.includes("hdl") ||
            lowerQuery.includes("cholesterol") ||
            lowerQuery.includes("glucose") ||
            lowerQuery.includes("triglyceride") ||
            lowerQuery.includes("triglycerides") ||
            lowerQuery.includes("crp") ||
            lowerQuery.includes("creatinine") ||
            lowerQuery.includes("troponin") ||
            lowerQuery.includes("bnp")
        ) {
            if (reportType === "blood") {
                const hba1c = fields.hba1c;
                const sugar = fields.bloodSugar;
                const cholesterol = fields.cholesterol || {};
                const troponin = fields.troponin;
                const bnp = fields.bnp;
                const crp = fields.crp;
                const creatinine = fields.creatinine;

                return `From the latest blood report extraction: HbA1c=${hba1c != null ? `${hba1c}%` : "—"}, Blood Sugar=${sugar != null ? `${sugar} mg/dL` : "—"}, LDL=${cholesterol.ldl != null ? `${cholesterol.ldl}` : "—"}, HDL=${cholesterol.hdl != null ? `${cholesterol.hdl}` : "—"}, Troponin=${troponin != null ? `${troponin}` : "—"}, BNP=${bnp != null ? `${bnp}` : "—"}, CRP=${crp != null ? `${crp}` : "—"}, Creatinine=${creatinine != null ? `${creatinine}` : "—"}.`;
            }
        }

        // Echo
        if (
            lowerQuery.includes("echo") ||
            lowerQuery.includes("ef") ||
            lowerQuery.includes("ejection") ||
            lowerQuery.includes("valve") ||
            lowerQuery.includes("wall motion") ||
            lowerQuery.includes("chamber") ||
            lowerQuery.includes("lv") ||
            lowerQuery.includes("la") ||
            lowerQuery.includes("ra")
        ) {
            if (reportType === "echo") {
                const ef = fields.efPercent;
                const valves = Array.isArray(fields.valveFindings) ? fields.valveFindings.join(", ") : "—";
                const wallMotion = fields.wallMotion;
                const dims = fields.chamberDimensions || {};
                const lvEdd = dims.lvEdd;
                const lvEsd = dims.lvEsd;
                const laSize = dims.laSize;
                const raSize = dims.raSize;
                const dimsText = `LVEDD=${lvEdd != null ? lvEdd : "—"}, LVESD=${lvEsd != null ? lvEsd : "—"}, LA=${laSize != null ? laSize : "—"}, RA=${raSize != null ? raSize : "—"}`;

                return `From the latest echo extraction: EF=${ef != null ? `${ef}%` : "—"}, Valve findings=${valves}, Wall motion=${wallMotion || "—"}, Chamber dimensions (${dimsText}).`;
            }
        }
    }

    // Wearable-specific answers
    if (lowerQuery.includes("blood pressure") || lowerQuery.includes("bp") || lowerQuery.includes("systolic") || lowerQuery.includes("diastolic")) {
        const bp = wearable?.bloodPressure || latestRecord?.vitals?.bloodPressure;
        if (bp?.systolic != null && bp?.diastolic != null) {
            return `Latest Blood Pressure: ${Math.round(bp.systolic)}/${Math.round(bp.diastolic)} mmHg.`;
        }
    }

    if (lowerQuery.includes("risk") || lowerQuery.includes("score")) {
        return `Based on the latest algorithmic evaluation, the current **Risk Score is ${analysis.riskScore}/100**. This calculation has a confidence level of ${analysis.confidence}%.`;
    }

    if (lowerQuery.includes("trend") || lowerQuery.includes("progression")) {
        return `My engine detected the following trend: **"${analysis.trendDetected}"**`;
    }

    if (lowerQuery.includes("factor") || lowerQuery.includes("anomaly")) {
        if (analysis.riskFactors.length > 0) {
            return `I have flagged the following primary risk factors based on recent vitals: **${analysis.riskFactors.join(", ")}**.`;
        } else {
            return "No critical cardiovascular risk factors are flagged in the current datastream.";
        }
    }

    if (lowerQuery.includes("recommend")) {
        if (analysis.recommendations.length > 0) {
            return `Based on standard clinical guidelines applied to this data: **${analysis.recommendations.join(" ")}**`;
        } else {
            return "Routine monitoring is recommended. No immediate acute interventions are flagged.";
        }
    }

    // Default fallback summarizing the state
    return `Current Engine Status: Risk Score **${analysis.riskScore}/100**. Trend: **${analysis.trendDetected}**. Ask me specifically about 'risk', 'trends', 'factors', or 'recommendations'.`;
};

// ─── Typewriter Hook ──────────────────────────────────────────────────────────
function useTypewriter(text, speed = 22, active = false) {
    const [displayed, setDisplayed] = useState("");
    const [done, setDone] = useState(false);

    useEffect(() => {
        if (!active) return;
        setDisplayed("");
        setDone(false);
        let i = 0;
        const interval = setInterval(() => {
            i++;
            setDisplayed(text.slice(0, i));
            if (i >= text.length) {
                clearInterval(interval);
                setDone(true);
            }
        }, speed);
        return () => clearInterval(interval);
    }, [text, active, speed]);

    return { displayed, done };
}

// ─── Render bold markdown inline ─────────────────────────────────────────────
function RichText({ text }) {
    const parts = text.split(/\*\*(.*?)\*\*/g);
    return (
        <span>
            {parts.map((p, i) =>
                i % 2 === 1 ? (
                    <strong key={i} className="text-brand-accent font-bold">{p}</strong>
                ) : (
                    <span key={i}>{p}</span>
                )
            )}
        </span>
    );
}

// ─── Single AI message with typewriter ───────────────────────────────────────
function AIMessage({ text, animate }) {
    const { displayed, done } = useTypewriter(text, 18, animate);
    const shown = animate ? displayed : text;

    return (
        <div className="flex items-start gap-3 group">
            <div className="relative flex-shrink-0 mt-1">
                <div className="w-8 h-8 rounded-full bg-brand-accent/20 border border-brand-accent/40 flex items-center justify-center">
                    <Bot size={14} className="text-brand-accent" />
                </div>
                <motion.div
                    className="absolute inset-0 rounded-full bg-brand-accent/20"
                    animate={{ scale: [1, 1.4, 1], opacity: [0.4, 0, 0.4] }}
                    transition={{ duration: 2.5, repeat: Infinity }}
                />
            </div>
            <div className="flex-1 min-w-0">
                <div className="glass rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-slate-200 leading-relaxed border border-white/5">
                    <RichText text={shown} />
                    {animate && !done && (
                        <span className="inline-block w-0.5 h-3.5 bg-brand-accent ml-0.5 animate-pulse align-middle" />
                    )}
                </div>
            </div>
        </div>
    );
}

// ─── User message bubble ──────────────────────────────────────────────────────
function UserMessage({ text }) {
    return (
        <div className="flex justify-end">
            <div className="max-w-[80%] px-4 py-3 rounded-2xl rounded-tr-sm bg-brand-accent/15 border border-brand-accent/20 text-sm text-slate-100 leading-relaxed">
                {text}
            </div>
        </div>
    );
}

// ─── Thinking dots ────────────────────────────────────────────────────────────
function ThinkingDots() {
    return (
        <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-brand-accent/20 border border-brand-accent/40 flex items-center justify-center flex-shrink-0 mt-1">
                <Bot size={14} className="text-brand-accent" />
            </div>
            <div className="glass rounded-2xl rounded-tl-sm px-4 py-3 border border-white/5 flex gap-1.5 items-center h-10">
                {[0, 1, 2].map((i) => (
                    <motion.div
                        key={i}
                        className="w-1.5 h-1.5 rounded-full bg-brand-accent"
                        animate={{ y: [0, -5, 0], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.16 }}
                    />
                ))}
            </div>
        </div>
    );
}

// ─── Suggested prompts ────────────────────────────────────────────────────────
const SUGGESTIONS = [
    "Analyze my cardiac risk",
    "What does HRV tell you?",
    "Show progression trends",
    "Any anomalies detected?",
];

// ─── Main Widget ──────────────────────────────────────────────────────────────
const PERSONAL_KEYWORDS = [
    "risk", "score", "trend", "vital", "heart", "bp", "blood pressure", "spo2", "oxygen",
    "stress", "sleep", "steps", "wearable", "report", "ecg", "echo", "blood", "hba1c",
    "ldl", "hdl", "cholesterol", "glucose", "troponin", "bnp", "crp", "creatinine",
    "advice", "prescription", "recommend", "my", "patient", "patients"
];

const NON_MEDICAL_KEYWORDS = [
    "weather", "movie", "cricket", "football", "stock", "bitcoin", "politics", "news", "joke", "song", "code"
];

const looksPersonalDataQuestion = (query) => {
    const q = String(query || "").toLowerCase();
    const hasPersonal = PERSONAL_KEYWORDS.some((k) => q.includes(k));
    const hasNonMedical = NON_MEDICAL_KEYWORDS.some((k) => q.includes(k));
    return hasPersonal && !hasNonMedical;
};

const formatDoctorScopedResponse = (query, patients) => {
    const q = query.toLowerCase();
    if (!patients || patients.length === 0) {
        return "I only answer using your own dashboard patient data. No linked patient records are available yet.";
    }

    const total = patients.length;
    const high = patients.filter((p) => String(p?.riskLevel || "").toLowerCase().includes("high")).length;
    const unknown = patients.filter((p) => !p?.riskLevel || String(p.riskLevel).toLowerCase() === "unknown").length;

    if (q.includes("high") || q.includes("critical") || q.includes("alert")) {
        return `From your current dashboard data: ${high} of ${total} patients are flagged high risk.`;
    }
    if (q.includes("pending") || q.includes("unknown")) {
        return `From your current dashboard data: ${unknown} of ${total} patients have pending or unknown risk classification.`;
    }
    if (q.includes("summary") || q.includes("overall") || q.includes("patient")) {
        const top = patients.slice(0, 5).map((p) => `${p.name || "Unknown"} (${p.riskLevel || "Unknown"})`).join(", ");
        return `Doctor dashboard summary: total patients ${total}, high risk ${high}, pending/unknown ${unknown}. Visible patient list: ${top}.`;
    }

    return "I can answer only with your own dashboard data. Ask about patient risk summary, high-risk count, pending analysis, or trend status.";
};

const formatPatientScopedResponse = (query, profile, records, wearable) => {
    return formulateRealDataResponse(query, records, wearable, profile);
};

export default function AIAgentWidget({ scope = "auto" }) {
    const [open, setOpen] = useState(false);
    const [minimized, setMinimized] = useState(false);
    const [messages, setMessages] = useState(INITIAL_MESSAGES);
    const [input, setInput] = useState("");
    const [thinking, setThinking] = useState(false);
    const [latestAI, setLatestAI] = useState(null);
    const [responseIdx, setResponseIdx] = useState(0);
    const { id: patientId } = useParams();
    const location = useLocation();

    // Store fetched context
    const [patientRecords, setPatientRecords] = useState([]);
    const [latestWearable, setLatestWearable] = useState(null);
    const [patientProfile, setPatientProfile] = useState(null);
    const [doctorPatients, setDoctorPatients] = useState([]);
    const [role, setRole] = useState(null);
    const bottomRef = useRef(null);

    const resolvedScope = useMemo(() => {
        if (scope !== "auto") return scope;
        if (location.pathname === "/dashboard") return "doctor-dashboard";
        if (location.pathname.startsWith("/patient-portal")) return "patient-dashboard";
        if (location.pathname.includes('/patient/') && patientId) return "doctor-patient";
        return "generic";
    }, [scope, location.pathname, patientId]);

    // Fetch context on mount or when route changes
    useEffect(() => {
        const fetchContext = async () => {
            const token = localStorage.getItem("token");
            if (!token) {
                setPatientRecords([]);
                return;
            }
            try {
                const meRes = await api.get("/auth/me");
                const me = meRes.data?.data || null;
                setRole(me?.role || null);

                // Doctor specific patient page
                if (resolvedScope === "doctor-patient" && patientId) {
                    const [recordsRes, wearableRes] = await Promise.all([
                        api.get(`/health/records?patientId=${patientId}`),
                        api.get(`/wearable/latest/${patientId}`)
                    ]);
                    setPatientRecords(recordsRes.data.data);
                    setLatestWearable(wearableRes.data?.data || null);
                    setDoctorPatients([]);
                    setPatientProfile(null);
                } else if (resolvedScope === "doctor-dashboard") {
                    const res = await api.get(`/doctor/patients`);
                    setDoctorPatients(res.data?.data || []);
                    setPatientRecords([]);
                    setLatestWearable(null);
                    setPatientProfile(null);
                } else if (resolvedScope === "patient-dashboard") {
                    const pid = me?._id;
                    const [profileRes, recordsRes, wearableRes] = await Promise.all([
                        api.get("/patient/profile"),
                        api.get(`/health/records`),
                        pid ? api.get(`/wearable/latest/${pid}`) : Promise.resolve({ data: { data: null } }),
                    ]);
                    setPatientProfile(profileRes.data?.data || null);
                    setPatientRecords(recordsRes.data?.data || []);
                    setLatestWearable(wearableRes.data?.data || null);
                    setDoctorPatients([]);
                } else {
                    setPatientRecords([]);
                    setLatestWearable(null);
                    setPatientProfile(null);
                    setDoctorPatients([]);
                }
            } catch (err) {
                console.error("Failed to fetch context for AI Agent", err);
            }
        };
        fetchContext();
    }, [location.pathname, patientId, resolvedScope]);

    useEffect(() => {
        if (open && !minimized) {
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, thinking, open, minimized]);

    const sendMessage = async (text) => {
        const query = (text || input).trim();
        if (!query) return;
        setInput("");
        setMessages((prev) => [...prev, { role: "user", text: query }]);
        setThinking(true);

        try {
            // Try backend AI endpoint first for real language model response
            let response = "";
            let usedBackend = false;

            // Attempt backend AI call
            try {
                const payload = {
                    userMessage: query,
                    conversationId: null // Will be auto-created if needed
                };

                const res = await api.post("/chat/ai/response", payload);
                const data = res.data;
                if (data?.aiResponse?.text) {
                    response = data.aiResponse.text;
                    usedBackend = true;
                }
            } catch (backendErr) {
                console.warn("Backend AI call failed, using local fallback:", backendErr?.message);
            }

            // Fallback to local data-scoped responses if backend failed
            if (!usedBackend) {
                if (!looksPersonalDataQuestion(query)) {
                    response = "I can only answer personal health-data questions from your authorized records. Ask about your risk score, vitals, trends, reports, advice, or prescriptions.";
                } else if (resolvedScope === "doctor-dashboard") {
                    response = formatDoctorScopedResponse(query, doctorPatients);
                } else if (resolvedScope === "patient-dashboard" || resolvedScope === "doctor-patient") {
                    response = formatPatientScopedResponse(query, patientProfile, patientRecords, latestWearable);
                } else if (!role) {
                    response = "Please sign in first. I only answer from authenticated personal records.";
                } else {
                    response = "I can only answer questions based on your own authorized health data.";
                }
            }

            const msgId = Date.now();
            setLatestAI(msgId);
            setResponseIdx((i) => i + 1);
            setMessages((prev) => [...prev, { role: "ai", text: response, id: msgId }]);
        } catch (err) {
            const msgId = Date.now();
            setLatestAI(msgId);
            setMessages((prev) => [...prev, {
                role: "ai",
                text: "I encountered a temporary issue processing your request. Please try again.",
                id: msgId
            }]);
        } finally {
            setThinking(false);
        }
    };

    return (
        <>
            {/* ── Floating Trigger Button ── */}
            <motion.button
                onClick={() => { setOpen(true); setMinimized(false); }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.92 }}
                className={`fixed bottom-8 right-8 z-[200] flex items-center gap-2.5 px-5 py-3.5 rounded-2xl font-bold text-sm cursor-pointer shadow-2xl transition-all duration-500 ${open && !minimized ? "opacity-0 pointer-events-none" : "opacity-100"}`}
                style={{
                    background: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)",
                    boxShadow: "0 0 30px rgba(14,165,233,0.4), 0 8px 32px rgba(0,0,0,0.5)",
                }}
            >
                {/* Pulse ring */}
                <motion.span
                    className="absolute inset-0 rounded-2xl"
                    animate={{ boxShadow: ["0 0 0 0 rgba(14,165,233,0.5)", "0 0 0 12px rgba(14,165,233,0)"] }}
                    transition={{ duration: 1.8, repeat: Infinity }}
                />
                <Sparkles size={18} className="text-white" />
                <span className="text-white tracking-wide">Ask CardioAI</span>
                {/* Status dot */}
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </motion.button>

            {/* ── Chat Panel ── */}
            <AnimatePresence>
                {open && (
                    <motion.div
                        key="agent-panel"
                        initial={{ opacity: 0, y: 60, scale: 0.92 }}
                        animate={minimized
                            ? { opacity: 1, y: 0, scale: 1, height: "auto" }
                            : { opacity: 1, y: 0, scale: 1 }
                        }
                        exit={{ opacity: 0, y: 60, scale: 0.92 }}
                        transition={{ type: "spring", stiffness: 300, damping: 28 }}
                        className="fixed bottom-8 right-8 z-[300] w-96 max-w-[calc(100vw-2rem)] rounded-3xl overflow-hidden shadow-2xl"
                        style={{
                            background: "rgba(2,6,23,0.95)",
                            backdropFilter: "blur(24px)",
                            border: "1px solid rgba(14,165,233,0.2)",
                            boxShadow: "0 0 0 1px rgba(14,165,233,0.1), 0 32px 80px rgba(0,0,0,0.8), 0 0 60px rgba(14,165,233,0.08)",
                        }}
                    >
                        {/* ── Header ── */}
                        <div
                            className="relative px-5 py-4 flex items-center justify-between overflow-hidden"
                            style={{ background: "linear-gradient(135deg, rgba(14,165,233,0.12) 0%, rgba(99,102,241,0.08) 100%)" }}
                        >
                            {/* Scanline */}
                            <motion.div
                                className="absolute left-0 right-0 h-px"
                                style={{ background: "linear-gradient(90deg, transparent, rgba(14,165,233,0.6), transparent)" }}
                                animate={{ top: ["0%", "100%"] }}
                                transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                            />
                            <div className="flex items-center gap-3 z-10">
                                <div className="relative">
                                    <div className="w-9 h-9 rounded-xl bg-brand-accent/20 border border-brand-accent/30 flex items-center justify-center">
                                        <Bot size={18} className="text-brand-accent" />
                                    </div>
                                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#020617]" />
                                </div>
                                <div>
                                    <p className="text-white font-bold text-sm tracking-wide">CardioSentinel AI</p>
                                    <p className="text-emerald-400 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse" />
                                        Neural Core Active
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 z-10">
                                <motion.button
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() => setMinimized((m) => !m)}
                                    className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                                >
                                    {minimized ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
                                </motion.button>
                                <motion.button
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() => setOpen(false)}
                                    className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-500/20 flex items-center justify-center text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                                >
                                    <X size={13} />
                                </motion.button>
                            </div>
                        </div>

                        {/* ── Body ── */}
                        <AnimatePresence>
                            {!minimized && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    {/* Messages */}
                                    <div
                                        className="px-4 py-5 space-y-4 overflow-y-auto"
                                        style={{ maxHeight: "340px", scrollbarWidth: "none" }}
                                    >
                                        {messages.map((msg, i) =>
                                            msg.role === "ai" ? (
                                                <motion.div
                                                    key={i}
                                                    initial={{ opacity: 0, y: 12 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ duration: 0.4 }}
                                                >
                                                    <AIMessage
                                                        text={msg.text}
                                                        animate={msg.id === latestAI}
                                                    />
                                                </motion.div>
                                            ) : (
                                                <motion.div
                                                    key={i}
                                                    initial={{ opacity: 0, y: 12, x: 20 }}
                                                    animate={{ opacity: 1, y: 0, x: 0 }}
                                                    transition={{ duration: 0.35 }}
                                                >
                                                    <UserMessage text={msg.text} />
                                                </motion.div>
                                            )
                                        )}
                                        {thinking && (
                                            <motion.div
                                                initial={{ opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                            >
                                                <ThinkingDots />
                                            </motion.div>
                                        )}
                                        <div ref={bottomRef} />
                                    </div>

                                    {/* Suggestions */}
                                    {messages.length <= 1 && (
                                        <div className="px-4 pb-3 flex flex-wrap gap-2">
                                            {SUGGESTIONS.map((s) => (
                                                <motion.button
                                                    key={s}
                                                    whileHover={{ scale: 1.04 }}
                                                    whileTap={{ scale: 0.96 }}
                                                    onClick={() => sendMessage(s)}
                                                    className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wide cursor-pointer transition-all duration-200"
                                                    style={{
                                                        background: "rgba(14,165,233,0.08)",
                                                        border: "1px solid rgba(14,165,233,0.2)",
                                                        color: "#7dd3fc",
                                                    }}
                                                >
                                                    {s}
                                                </motion.button>
                                            ))}
                                        </div>
                                    )}

                                    {/* Input */}
                                    <div
                                        className="px-4 pb-4 pt-1"
                                        style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}
                                    >
                                        <div
                                            className="flex items-center gap-2 rounded-2xl px-4 py-2.5"
                                            style={{
                                                background: "rgba(255,255,255,0.04)",
                                                border: "1px solid rgba(255,255,255,0.08)",
                                            }}
                                        >
                                            <input
                                                value={input}
                                                onChange={(e) => setInput(e.target.value)}
                                                onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                                                placeholder="Ask the AI agent…"
                                                className="flex-1 bg-transparent text-sm text-slate-200 placeholder-slate-600 outline-none"
                                            />
                                            <motion.button
                                                whileHover={{ scale: 1.1 }}
                                                whileTap={{ scale: 0.9 }}
                                                onClick={() => sendMessage()}
                                                disabled={!input.trim() || thinking}
                                                className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-all duration-200 disabled:opacity-30"
                                                style={{
                                                    background: input.trim() && !thinking
                                                        ? "linear-gradient(135deg, #0ea5e9, #6366f1)"
                                                        : "rgba(255,255,255,0.06)",
                                                }}
                                            >
                                                <Send size={14} className="text-white" />
                                            </motion.button>
                                        </div>
                                        <p className="text-[9px] text-slate-700 text-center mt-2 uppercase tracking-widest font-bold">
                                            Risk insights only · Not medical advice
                                        </p>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
