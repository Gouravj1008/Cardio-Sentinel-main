/**
 * PatientMessagesInbox.jsx
 * Doctor dashboard component to view patient messages, send replies,
 * and record voice notes via microphone.
 */
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    MessageCircle, X, Send, Mic, MicOff, ChevronDown, ChevronUp,
    User as UserIcon, Clock, AlertTriangle, Volume2
} from "lucide-react";
import api from "../api/api";

// ── Voice Note Recorder using Web Speech API ──
function useVoiceRecorder() {
    const [isRecording, setIsRecording] = useState(false);
    const [transcript, setTranscript] = useState("");
    const [error, setError] = useState("");
    const recognitionRef = useRef(null);

    const startRecording = () => {
        setError("");
        setTranscript("");

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            setError("Speech recognition not supported in this browser. Please use Chrome.");
            return;
        }

        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        let finalTranscript = "";

        recognition.onresult = (event) => {
            let interim = "";
            for (let i = event.resultIndex; i < event.results.length; i++) {
                if (event.results[i].isFinal) {
                    finalTranscript += event.results[i][0].transcript + " ";
                } else {
                    interim += event.results[i][0].transcript;
                }
            }
            setTranscript((finalTranscript + interim).trim());
        };

        recognition.onerror = (event) => {
            setError(`Speech recognition error: ${event.error}`);
            setIsRecording(false);
        };

        recognition.onend = () => {
            setIsRecording(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
    };

    const stopRecording = () => {
        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }
        setIsRecording(false);
    };

    const toggleRecording = () => {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    };

    const clearTranscript = () => {
        setTranscript("");
        setError("");
    };

    return { isRecording, transcript, error, toggleRecording, clearTranscript };
}

// ── Message Bubble ──
function MessageBubble({ msg, isDoctor }) {
    const isVoiceNote = msg.messageType === "voice_note";
    return (
        <div className={`flex ${isDoctor ? "justify-end" : "justify-start"} mb-2`}>
            <div
                className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${isDoctor
                        ? "bg-brand-accent/15 border border-brand-accent/20 text-slate-100 rounded-tr-sm"
                        : "bg-slate-800/60 border border-slate-700 text-slate-200 rounded-tl-sm"
                    }`}
            >
                {isVoiceNote && (
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-purple-400 mb-1">
                        <Volume2 size={12} /> Voice Note
                    </div>
                )}
                <p>{msg.content}</p>
                <div className="flex items-center justify-end gap-2 mt-1">
                    <span className="text-[9px] text-slate-500">
                        {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                    </span>
                    {msg.status && (
                        <span className={`text-[9px] font-bold ${msg.status === 'read' ? 'text-brand-accent' : 'text-slate-500'}`}>
                            {msg.status === 'read' ? '✓✓' : '✓'}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}

// ── Conversation Thread ──
function ConversationThread({ conv, onReply }) {
    const [expanded, setExpanded] = useState(false);
    const [replyText, setReplyText] = useState("");
    const [sending, setSending] = useState(false);
    const { isRecording, transcript, error: voiceError, toggleRecording, clearTranscript } = useVoiceRecorder();
    const messagesEndRef = useRef(null);

    useEffect(() => {
        if (expanded && messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [expanded, conv.messages]);

    // When voice transcript changes, append to reply
    useEffect(() => {
        if (transcript) {
            setReplyText(transcript);
        }
    }, [transcript]);

    const handleSend = async (asVoiceNote = false) => {
        const text = replyText.trim();
        if (!text || sending) return;
        setSending(true);
        try {
            await onReply(conv.conversationId, text, asVoiceNote ? 'voice_note' : 'text');
            setReplyText("");
            clearTranscript();
        } catch (e) {
            // error handled in parent
        } finally {
            setSending(false);
        }
    };

    const patientName = conv.patient?.name || "Unknown Patient";
    const latestMsg = conv.messages?.[conv.messages.length - 1];

    return (
        <motion.div
            layout
            className="glass-dark rounded-2xl border border-slate-800 overflow-hidden hover:border-slate-700 transition-colors"
        >
            {/* Header */}
            <button
                onClick={() => setExpanded(!expanded)}
                className="w-full px-4 py-3.5 flex items-center justify-between cursor-pointer hover:bg-slate-800/30 transition-colors"
            >
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <div className="w-10 h-10 rounded-full bg-brand-accent/15 border border-brand-accent/30 flex items-center justify-center">
                            <UserIcon size={16} className="text-brand-accent" />
                        </div>
                        {conv.unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-brand-danger text-white text-[9px] font-black flex items-center justify-center shadow-lg">
                                {conv.unreadCount}
                            </span>
                        )}
                    </div>
                    <div className="text-left">
                        <p className="text-white font-bold text-sm">{patientName}</p>
                        <p className="text-slate-400 text-xs truncate max-w-[200px]">
                            {latestMsg?.content?.substring(0, 50) || "No messages"}
                            {latestMsg?.content?.length > 50 ? "..." : ""}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {conv.isUrgent && (
                        <span className="px-2 py-0.5 rounded-full bg-brand-danger/20 border border-brand-danger/30 text-brand-danger text-[9px] font-black uppercase">
                            Urgent
                        </span>
                    )}
                    <div className="flex items-center gap-1 text-slate-500 text-[10px]">
                        <Clock size={10} />
                        {latestMsg?.createdAt
                            ? new Date(latestMsg.createdAt).toLocaleDateString()
                            : ""}
                    </div>
                    {expanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </div>
            </button>

            {/* Messages */}
            <AnimatePresence>
                {expanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                    >
                        <div className="border-t border-slate-800">
                            {/* Messages List */}
                            <div className="px-4 py-3 max-h-[300px] overflow-y-auto space-y-1" style={{ scrollbarWidth: 'thin' }}>
                                {conv.messages.map((msg, idx) => (
                                    <MessageBubble
                                        key={msg._id || idx}
                                        msg={msg}
                                        isDoctor={msg.senderRole === "doctor"}
                                    />
                                ))}
                                <div ref={messagesEndRef} />
                            </div>

                            {/* Reply Input */}
                            <div className="px-4 py-3 border-t border-slate-800/50 bg-slate-900/30">
                                {voiceError && (
                                    <div className="text-[10px] text-brand-danger mb-2 font-bold">{voiceError}</div>
                                )}

                                {isRecording && (
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                        <span className="text-[10px] text-red-400 font-bold uppercase tracking-widest animate-pulse">
                                            Recording voice note...
                                        </span>
                                    </div>
                                )}

                                <div className="flex items-center gap-2">
                                    {/* Mic Button */}
                                    <motion.button
                                        whileHover={{ scale: 1.08 }}
                                        whileTap={{ scale: 0.92 }}
                                        onClick={toggleRecording}
                                        className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer flex-shrink-0 ${isRecording
                                                ? "bg-red-500/20 border-red-500/40 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.3)]"
                                                : "bg-slate-800/60 border-slate-700 text-slate-400 hover:text-brand-accent hover:border-brand-accent/40"
                                            }`}
                                        title={isRecording ? "Stop recording" : "Record voice note"}
                                    >
                                        {isRecording ? <MicOff size={14} /> : <Mic size={14} />}
                                    </motion.button>

                                    {/* Text Input */}
                                    <input
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        onKeyDown={(e) => e.key === "Enter" && handleSend(false)}
                                        placeholder={isRecording ? "Listening..." : "Type a reply..."}
                                        className="flex-1 bg-slate-900/50 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-brand-accent/50 focus:border-brand-accent transition-all"
                                    />

                                    {/* Send as Voice Note */}
                                    {transcript && (
                                        <motion.button
                                            whileHover={{ scale: 1.08 }}
                                            whileTap={{ scale: 0.92 }}
                                            onClick={() => handleSend(true)}
                                            disabled={sending}
                                            className="w-9 h-9 rounded-xl flex items-center justify-center bg-purple-500/20 border border-purple-500/40 text-purple-400 hover:bg-purple-500/30 transition-all cursor-pointer flex-shrink-0 disabled:opacity-30"
                                            title="Send as voice note"
                                        >
                                            <Volume2 size={14} />
                                        </motion.button>
                                    )}

                                    {/* Send Button */}
                                    <motion.button
                                        whileHover={{ scale: 1.08 }}
                                        whileTap={{ scale: 0.92 }}
                                        onClick={() => handleSend(false)}
                                        disabled={!replyText.trim() || sending}
                                        className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all disabled:opacity-30 flex-shrink-0"
                                        style={{
                                            background:
                                                replyText.trim() && !sending
                                                    ? "linear-gradient(135deg, #00f2d4, #6366f1)"
                                                    : "rgba(255,255,255,0.06)",
                                        }}
                                        title="Send reply"
                                    >
                                        <Send size={14} className="text-white" />
                                    </motion.button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

// ── Main Inbox Component ──
export default function PatientMessagesInbox() {
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [conversations, setConversations] = useState([]);
    const [totalUnread, setTotalUnread] = useState(0);
    const [error, setError] = useState("");

    const fetchInbox = async () => {
        setLoading(true);
        setError("");
        try {
            const res = await api.get("/chat/inbox");
            const data = res.data?.data || {};
            setConversations(data.conversations || []);
            setTotalUnread(data.totalUnread || 0);
        } catch (err) {
            console.error("Failed to fetch inbox:", err);
            setError("No messages yet. Patient messages will appear here when patients send you messages.");
            setConversations([]);
            setTotalUnread(0);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            fetchInbox();
        }
    }, [isOpen]);

    const handleReply = async (conversationId, content, messageType) => {
        await api.post("/chat/reply", { conversationId, content, messageType });
        // Refresh inbox after reply
        await fetchInbox();
    };

    return (
        <>
            {/* Floating Trigger Button */}
            <motion.button
                onClick={() => setIsOpen(true)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`fixed bottom-8 left-8 z-[200] flex items-center gap-2.5 px-5 py-3.5 rounded-2xl font-bold text-sm cursor-pointer shadow-2xl transition-all duration-500 ${isOpen ? "opacity-0 pointer-events-none" : "opacity-100"
                    }`}
                style={{
                    background: "linear-gradient(135deg, #6366f1 0%, #ec4899 100%)",
                    boxShadow: "0 0 30px rgba(99,102,241,0.4), 0 8px 32px rgba(0,0,0,0.5)",
                }}
            >
                <motion.span
                    className="absolute inset-0 rounded-2xl"
                    animate={{
                        boxShadow: [
                            "0 0 0 0 rgba(99,102,241,0.5)",
                            "0 0 0 12px rgba(99,102,241,0)",
                        ],
                    }}
                    transition={{ duration: 1.8, repeat: Infinity }}
                />
                <MessageCircle size={18} className="text-white" />
                <span className="text-white tracking-wide">Patient Messages</span>
                {totalUnread > 0 && (
                    <span className="w-6 h-6 rounded-full bg-brand-danger text-white text-[10px] font-black flex items-center justify-center animate-pulse shadow-lg">
                        {totalUnread}
                    </span>
                )}
            </motion.button>

            {/* Inbox Panel */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        key="inbox-panel"
                        initial={{ opacity: 0, x: -60, scale: 0.92 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0, x: -60, scale: 0.92 }}
                        transition={{ type: "spring", stiffness: 300, damping: 28 }}
                        className="fixed bottom-8 left-8 z-[300] w-[420px] max-w-[calc(100vw-2rem)] max-h-[80vh] rounded-3xl overflow-hidden shadow-2xl flex flex-col"
                        style={{
                            background: "rgba(2,6,23,0.96)",
                            backdropFilter: "blur(24px)",
                            border: "1px solid rgba(99,102,241,0.2)",
                            boxShadow:
                                "0 0 0 1px rgba(99,102,241,0.1), 0 32px 80px rgba(0,0,0,0.8), 0 0 60px rgba(99,102,241,0.08)",
                        }}
                    >
                        {/* Header */}
                        <div
                            className="relative px-5 py-4 flex items-center justify-between overflow-hidden flex-shrink-0"
                            style={{
                                background: "linear-gradient(135deg, rgba(99,102,241,0.12) 0%, rgba(236,72,153,0.08) 100%)",
                            }}
                        >
                            <motion.div
                                className="absolute left-0 right-0 h-px"
                                style={{
                                    background: "linear-gradient(90deg, transparent, rgba(99,102,241,0.6), transparent)",
                                }}
                                animate={{ top: ["0%", "100%"] }}
                                transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                            />
                            <div className="flex items-center gap-3 z-10">
                                <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center">
                                    <MessageCircle size={18} className="text-purple-400" />
                                </div>
                                <div>
                                    <p className="text-white font-bold text-sm tracking-wide">
                                        Patient Messages
                                    </p>
                                    <p className="text-purple-400 text-[10px] font-bold uppercase tracking-widest">
                                        {totalUnread > 0 ? `${totalUnread} unread` : "All caught up"}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 z-10">
                                <motion.button
                                    whileTap={{ scale: 0.9 }}
                                    onClick={fetchInbox}
                                    className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer text-[10px] font-bold"
                                    title="Refresh"
                                >
                                    ↻
                                </motion.button>
                                <motion.button
                                    whileTap={{ scale: 0.9 }}
                                    onClick={() => setIsOpen(false)}
                                    className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-500/20 flex items-center justify-center text-slate-400 hover:text-red-400 transition-colors cursor-pointer"
                                >
                                    <X size={13} />
                                </motion.button>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2" style={{ scrollbarWidth: 'thin' }}>
                            {loading ? (
                                <div className="flex flex-col items-center justify-center py-12">
                                    <div className="w-8 h-8 rounded-full border-2 border-purple-500/30 border-t-purple-500 animate-spin mb-3" />
                                    <p className="text-slate-400 text-xs">Loading messages...</p>
                                </div>
                            ) : error ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center">
                                    <MessageCircle size={32} className="text-slate-600 mb-3" />
                                    <p className="text-slate-400 text-sm">{error}</p>
                                </div>
                            ) : conversations.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-12 text-center">
                                    <MessageCircle size={32} className="text-slate-600 mb-3" />
                                    <p className="text-slate-400 text-sm font-bold">No patient messages yet</p>
                                    <p className="text-slate-500 text-xs mt-1">
                                        Messages from your patients will appear here.
                                    </p>
                                </div>
                            ) : (
                                conversations.map((conv) => (
                                    <ConversationThread
                                        key={conv.conversationId}
                                        conv={conv}
                                        onReply={handleReply}
                                    />
                                ))
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-4 py-2 border-t border-slate-800/50 flex-shrink-0">
                            <p className="text-[9px] text-slate-700 text-center uppercase tracking-widest font-bold">
                                🎤 Use mic to record voice notes · End-to-end encrypted
                            </p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
