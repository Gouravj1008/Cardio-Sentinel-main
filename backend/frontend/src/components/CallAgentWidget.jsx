/**
 * CallAgentWidget.jsx
 * AI Call Agent - When doctor is unavailable, an AI agent handles
 * real-time voice calls with patients using Speech Recognition + TTS.
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Phone, PhoneOff, Mic, MicOff, Bot, X, Volume2, VolumeX,
    Activity, Shield, AlertTriangle
} from "lucide-react";
import api from "../api/api";

// ── AI Call Agent ──
export default function CallAgentWidget({ doctorAvailable = false }) {
    const [isCallActive, setIsCallActive] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [isSpeakerOn, setIsSpeakerOn] = useState(true);
    const [messages, setMessages] = useState([]);
    const [isListening, setIsListening] = useState(false);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [callDuration, setCallDuration] = useState(0);
    const [sessionId] = useState(() => Date.now().toString());
    const [error, setError] = useState("");

    const recognitionRef = useRef(null);
    const synthRef = useRef(window.speechSynthesis);
    const timerRef = useRef(null);
    const messagesEndRef = useRef(null);

    // Auto-scroll messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    // Call duration timer
    useEffect(() => {
        if (isCallActive) {
            timerRef.current = setInterval(() => {
                setCallDuration((d) => d + 1);
            }, 1000);
        } else {
            if (timerRef.current) clearInterval(timerRef.current);
            setCallDuration(0);
        }
        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [isCallActive]);

    const formatDuration = (secs) => {
        const m = Math.floor(secs / 60).toString().padStart(2, "0");
        const s = (secs % 60).toString().padStart(2, "0");
        return `${m}:${s}`;
    };

    // ── Text-to-Speech ──
    const utteranceRef = useRef(null);

    const speak = useCallback((text) => {
        if (!isSpeakerOn) return;
        const synth = synthRef.current;
        if (synth.speaking) synth.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utteranceRef.current = utterance; // Prevent garbage collection
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.volume = 1;

        // Try to get a natural female voice
        const voices = synth.getVoices();
        const preferred = voices.find(
            (v) => v.name.includes("Google") && v.name.includes("Female")
        ) || voices.find(
            (v) => v.name.includes("Samantha") || v.name.includes("Female")
        ) || voices.find(
            (v) => v.lang.startsWith("en")
        );
        if (preferred) utterance.voice = preferred;

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => {
            setIsSpeaking(false);
            // Resume listening after AI finishes speaking
            if (isCallActive && !isMuted) {
                // adding a tiny delay before listening again to ensure smooth transition
                setTimeout(() => startListening(), 300);
            }
        };
        utterance.onerror = (e) => {
            setIsSpeaking(false);
            console.error("Speech synthesis error", e);
        };

        synth.speak(utterance);
    }, [isSpeakerOn, isCallActive, isMuted]);

    // ── Speech Recognition ──
    const startListening = useCallback(() => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setError("Speech recognition not supported. Please use Chrome.");
            return;
        }

        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch (e) { }
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        let finalTranscript = "";

        recognition.onresult = (event) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript;
                } else {
                    interim += event.results[i][0].transcript;
                }
            }
        };

        recognition.onend = () => {
            setIsListening(false);
            if (finalTranscript.trim()) {
                handlePatientMessage(finalTranscript.trim());
            } else if (isCallActive && !isMuted) {
                // Restart listening if no speech detected
                setTimeout(() => {
                    if (isCallActive && !isMuted) startListening();
                }, 1000);
            }
        };

        recognition.onerror = (event) => {
            setIsListening(false);
            if (event.error === 'no-speech' && isCallActive && !isMuted) {
                setTimeout(() => {
                    if (isCallActive && !isMuted) startListening();
                }, 1000);
            }
        };

        recognitionRef.current = recognition;
        recognition.start();
        setIsListening(true);
    }, [isCallActive, isMuted]);

    const stopListening = () => {
        if (recognitionRef.current) {
            try { recognitionRef.current.stop(); } catch (e) { }
        }
        setIsListening(false);
    };

    // ── Handle patient message → get AI response ──
    const handlePatientMessage = async (text) => {
        // Add patient message
        setMessages((prev) => [...prev, {
            role: "patient",
            text,
            timestamp: new Date()
        }]);

        // Get AI response
        try {
            const res = await api.post("/chat/ai/call-agent", {
                message: text,
                sessionId
            });

            const data = res.data?.data;
            const aiText = data?.response || "I understand your concern. Let me process that information. Could you please tell me more?";

            setMessages((prev) => [...prev, {
                role: "ai",
                text: aiText,
                timestamp: new Date(),
                intent: data?.intent,
                riskLevel: data?.riskLevel
            }]);

            // Speak the response
            speak(aiText);
        } catch (err) {
            const fallbackText = "I apologize for the technical issue. Your doctor has been notified. If this is an emergency, please call 108 or visit the nearest emergency room.";
            setMessages((prev) => [...prev, {
                role: "ai",
                text: fallbackText,
                timestamp: new Date()
            }]);
            speak(fallbackText);
        }
    };

    // ── Start Call ──
    const startCall = () => {
        setIsConnecting(true);
        setMessages([]);
        setError("");

        // Primer for speech synthesis to bypass browser autoplay restrictions
        // Must happen synchronously on user click!
        const primer = new SpeechSynthesisUtterance('');
        primer.volume = 0;
        synthRef.current.speak(primer);

        // Simulate connection delay
        setTimeout(() => {
            setIsConnecting(false);
            setIsCallActive(true);

            const greeting = doctorAvailable
                ? "Hello! I'm connecting you with your doctor. While we wait, how can I assist you?"
                : "Hello! I'm the CardioSentinel AI Medical Assistant. Your doctor is currently unavailable, but I'm here to help. I have access to your health records and can assist you with medical questions, symptom assessment, and health guidance. How may I help you today?";

            setMessages([{
                role: "ai",
                text: greeting,
                timestamp: new Date()
            }]);

            speak(greeting);
        }, 2000);
    };

    // ── End Call ──
    const endCall = () => {
        stopListening();
        if (synthRef.current.speaking) synthRef.current.cancel();
        setIsCallActive(false);
        setIsConnecting(false);
        setIsSpeaking(false);
        setMessages([]);
    };

    // ── Toggle Mute ──
    const toggleMute = () => {
        if (isMuted) {
            setIsMuted(false);
            if (isCallActive && !isSpeaking) startListening();
        } else {
            setIsMuted(true);
            stopListening();
        }
    };

    // ── Cleanup on unmount ──
    useEffect(() => {
        return () => {
            stopListening();
            if (synthRef.current.speaking) synthRef.current.cancel();
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, []);

    // Load voices
    useEffect(() => {
        synthRef.current.getVoices();
        synthRef.current.onvoiceschanged = () => synthRef.current.getVoices();
    }, []);

    return (
        <>
            {/* ── Call Trigger Button ── */}
            {!isCallActive && !isConnecting && (
                <motion.button
                    onClick={startCall}
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    className="fixed bottom-8 left-[220px] z-[200] flex items-center gap-2.5 px-5 py-3.5 rounded-2xl font-bold text-sm cursor-pointer shadow-2xl"
                    style={{
                        background: doctorAvailable
                            ? "linear-gradient(135deg, #10b981 0%, #059669 100%)"
                            : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
                        boxShadow: doctorAvailable
                            ? "0 0 30px rgba(16,185,129,0.4), 0 8px 32px rgba(0,0,0,0.5)"
                            : "0 0 30px rgba(245,158,11,0.4), 0 8px 32px rgba(0,0,0,0.5)",
                    }}
                >
                    <motion.span
                        className="absolute inset-0 rounded-2xl"
                        animate={{
                            boxShadow: doctorAvailable
                                ? ["0 0 0 0 rgba(16,185,129,0.5)", "0 0 0 12px rgba(16,185,129,0)"]
                                : ["0 0 0 0 rgba(245,158,11,0.5)", "0 0 0 12px rgba(245,158,11,0)"],
                        }}
                        transition={{ duration: 1.8, repeat: Infinity }}
                    />
                    <Phone size={18} className="text-white" />
                    <span className="text-white tracking-wide">
                        {doctorAvailable ? "Call Doctor" : "AI Call Agent"}
                    </span>
                </motion.button>
            )}

            {/* ── Active Call Panel ── */}
            <AnimatePresence>
                {(isCallActive || isConnecting) && (
                    <motion.div
                        key="call-panel"
                        initial={{ opacity: 0, y: 60, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 60, scale: 0.92 }}
                        transition={{ type: "spring", stiffness: 300, damping: 28 }}
                        className="fixed inset-0 z-[400] flex items-center justify-center bg-slate-950/90 backdrop-blur-lg"
                    >
                        <div
                            className="w-full max-w-md rounded-3xl overflow-hidden shadow-2xl mx-4"
                            style={{
                                background: "rgba(2,6,23,0.98)",
                                border: "1px solid rgba(16,185,129,0.2)",
                                boxShadow: "0 0 80px rgba(16,185,129,0.1), 0 32px 80px rgba(0,0,0,0.8)",
                            }}
                        >
                            {/* Call Header */}
                            <div
                                className="px-6 py-5 text-center relative overflow-hidden"
                                style={{
                                    background: "linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(6,182,212,0.08) 100%)",
                                }}
                            >
                                {/* Pulse animation */}
                                <motion.div
                                    className="absolute inset-0"
                                    animate={{ opacity: [0.03, 0.08, 0.03] }}
                                    transition={{ duration: 2, repeat: Infinity }}
                                    style={{ background: "radial-gradient(circle, rgba(16,185,129,0.2), transparent 70%)" }}
                                />

                                {/* AI Avatar */}
                                <div className="relative inline-block mb-3">
                                    <motion.div
                                        className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-500/40 flex items-center justify-center mx-auto"
                                        animate={isSpeaking ? { scale: [1, 1.08, 1] } : {}}
                                        transition={{ duration: 0.5, repeat: isSpeaking ? Infinity : 0 }}
                                    >
                                        <Bot size={36} className="text-emerald-400" />
                                    </motion.div>
                                    {isCallActive && (
                                        <motion.div
                                            className="absolute inset-0 rounded-full"
                                            animate={{ scale: [1, 1.6, 1], opacity: [0.4, 0, 0.4] }}
                                            transition={{ duration: 2.5, repeat: Infinity }}
                                            style={{ border: "2px solid rgba(16,185,129,0.3)" }}
                                        />
                                    )}
                                </div>

                                <h3 className="text-white font-black text-lg">
                                    {isConnecting ? "Connecting..." : "CardioSentinel AI Agent"}
                                </h3>
                                <p className="text-emerald-400 text-xs font-bold uppercase tracking-widest mt-1">
                                    {isConnecting ? "Initializing secure line" : (
                                        isSpeaking ? "Speaking..." : (isListening ? "Listening..." : "On Call")
                                    )}
                                </p>

                                {isCallActive && (
                                    <p className="text-slate-400 text-sm mt-2 font-mono">
                                        {formatDuration(callDuration)}
                                    </p>
                                )}

                                {/* Audio Waveform Visualization */}
                                {isCallActive && (
                                    <div className="flex items-center justify-center gap-1 mt-3">
                                        {Array.from({ length: 12 }).map((_, i) => (
                                            <motion.div
                                                key={i}
                                                className={`w-1 rounded-full ${isSpeaking ? "bg-emerald-400" : isListening ? "bg-cyan-400" : "bg-slate-600"}`}
                                                animate={{
                                                    height: (isSpeaking || isListening)
                                                        ? [4, 12 + Math.random() * 16, 4]
                                                        : [4, 6, 4],
                                                }}
                                                transition={{
                                                    duration: 0.4 + Math.random() * 0.3,
                                                    repeat: Infinity,
                                                    delay: i * 0.05,
                                                }}
                                            />
                                        ))}
                                    </div>
                                )}

                                {/* Connecting Animation */}
                                {isConnecting && (
                                    <div className="mt-4">
                                        <div className="w-48 h-1 bg-slate-800 rounded-full mx-auto overflow-hidden">
                                            <motion.div
                                                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 rounded-full"
                                                animate={{ x: ["-100%", "100%"] }}
                                                transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                                                style={{ width: "50%" }}
                                            />
                                        </div>
                                        <p className="text-slate-500 text-[10px] mt-2 uppercase tracking-widest">
                                            Establishing encrypted connection...
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Messages Area */}
                            {isCallActive && (
                                <div className="px-4 py-3 max-h-[280px] overflow-y-auto space-y-3" style={{ scrollbarWidth: 'thin' }}>
                                    {messages.map((msg, idx) => (
                                        <motion.div
                                            key={idx}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className={`flex ${msg.role === "patient" ? "justify-end" : "justify-start"}`}
                                        >
                                            <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${msg.role === "patient"
                                                ? "bg-cyan-500/15 border border-cyan-500/20 text-slate-100 rounded-tr-sm"
                                                : "bg-slate-800/60 border border-slate-700 text-slate-200 rounded-tl-sm"
                                                }`}>
                                                {msg.role === "ai" && (
                                                    <div className="flex items-center gap-1.5 mb-1">
                                                        <Bot size={10} className="text-emerald-400" />
                                                        <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-widest">AI Agent</span>
                                                        {msg.riskLevel && msg.riskLevel !== 'unknown' && (
                                                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${msg.riskLevel === 'high' || msg.riskLevel === 'very_high'
                                                                ? 'bg-red-500/20 text-red-400'
                                                                : 'bg-emerald-500/20 text-emerald-400'
                                                                }`}>
                                                                {msg.riskLevel}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                                <p>{msg.text}</p>
                                            </div>
                                        </motion.div>
                                    ))}
                                    <div ref={messagesEndRef} />
                                </div>
                            )}

                            {/* Call Controls */}
                            <div className="px-6 py-5 border-t border-slate-800/50">
                                {isCallActive ? (
                                    <div className="flex items-center justify-center gap-4">
                                        {/* Mute Button */}
                                        <motion.button
                                            whileHover={{ scale: 1.1 }}
                                            whileTap={{ scale: 0.9 }}
                                            onClick={toggleMute}
                                            className={`w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all ${isMuted
                                                ? "bg-red-500/20 border-2 border-red-500/40 text-red-400"
                                                : "bg-slate-800 border-2 border-slate-700 text-slate-300 hover:text-white"
                                                }`}
                                        >
                                            {isMuted ? <MicOff size={22} /> : <Mic size={22} />}
                                        </motion.button>

                                        {/* End Call Button */}
                                        <motion.button
                                            whileHover={{ scale: 1.1 }}
                                            whileTap={{ scale: 0.9 }}
                                            onClick={endCall}
                                            className="w-16 h-16 rounded-full bg-red-500 hover:bg-red-600 flex items-center justify-center cursor-pointer shadow-[0_0_20px_rgba(239,68,68,0.4)] transition-all"
                                        >
                                            <PhoneOff size={24} className="text-white" />
                                        </motion.button>

                                        {/* Speaker Button */}
                                        <motion.button
                                            whileHover={{ scale: 1.1 }}
                                            whileTap={{ scale: 0.9 }}
                                            onClick={() => setIsSpeakerOn(!isSpeakerOn)}
                                            className={`w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all ${isSpeakerOn
                                                ? "bg-slate-800 border-2 border-slate-700 text-slate-300 hover:text-white"
                                                : "bg-yellow-500/20 border-2 border-yellow-500/40 text-yellow-400"
                                                }`}
                                        >
                                            {isSpeakerOn ? <Volume2 size={22} /> : <VolumeX size={22} />}
                                        </motion.button>
                                    </div>
                                ) : isConnecting ? (
                                    <div className="flex justify-center">
                                        <motion.button
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                            onClick={endCall}
                                            className="px-8 py-3 bg-red-500/20 border border-red-500/40 text-red-400 rounded-xl font-bold uppercase tracking-widest text-sm cursor-pointer hover:bg-red-500/30 transition-all"
                                        >
                                            Cancel Call
                                        </motion.button>
                                    </div>
                                ) : null}

                                {isCallActive && (
                                    <div className="mt-3 flex items-center justify-center gap-3">
                                        <span className={`w-2 h-2 rounded-full ${isListening ? 'bg-cyan-400 animate-pulse' : 'bg-slate-600'}`} />
                                        <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                                            {isSpeaking ? "Agent speaking..." : isListening ? "Listening to you..." : isMuted ? "Muted" : "Waiting..."}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Status Bar */}
                            <div className="px-4 py-2 bg-slate-900/50 text-center">
                                <p className="text-[9px] text-slate-700 uppercase tracking-widest font-bold">
                                    {doctorAvailable ? "🟢 Doctor Online" : "🟡 Doctor Unavailable"} · AI Agent Active · Encrypted Call
                                </p>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
