import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { io, Socket } from 'socket.io-client';
import { Activity, AlertCircle, BarChart3, Clock, Home, Mic, Radio, Volume2, VolumeX } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './PatientDashboard.css';
import { SOCKET_BASE_URL } from '../utils/runtimeConfig';

interface ScreeningHistory {
  _id: string;
  language: string;
  riskAssessment: {
    riskScore: number;
    category: string;
  };
  timestamp: string;
  status: string;
}

interface DoctorLiveNote {
  _id: string;
  doctorId?: string;
  doctorName: string;
  doctorEmail: string;
  transcript: string;
  language: string;
  type?: string;
  createdAt: string;
}

interface HeartDiseasePrediction {
  diseaseName?: string;
  probability?: number;
  riskLevel?: string;
  confidence?: number;
  timestamp?: string;
}

interface WebRTCData {
  patientId?: string;
  doctorId?: string;
  sdp?: any;
  candidate?: any;
}

const PatientDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'overview' | 'voice_screening' | 'history'>('overview');
  const [loading, setLoading] = useState(false);
  const [screeningHistory, setScreeningHistory] = useState<ScreeningHistory[]>([]);
  const [doctorVoiceNotes, setDoctorVoiceNotes] = useState<DoctorLiveNote[]>([]);
  const [error, setError] = useState('');
  const [latestScreening, setLatestScreening] = useState<ScreeningHistory | null>(null);
  const [vitals, setVitals] = useState<any>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [screeningLanguage, setScreeningLanguage] = useState('en');
  const [startingScreening, setStartingScreening] = useState(false);
  const [screeningMessage, setScreeningMessage] = useState('');
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [liveToast, setLiveToast] = useState('');
  const [ttsVoices, setTtsVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [ttsVoiceUri, setTtsVoiceUri] = useState('');
  const [freshNoteIds, setFreshNoteIds] = useState<string[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [activeDoctorId, setActiveDoctorId] = useState('');
  const [digitalTwinRisk, setDigitalTwinRisk] = useState<number | null>(null);
  const [digitalTwinPatientId, setDigitalTwinPatientId] = useState('');
  const [heartDiseasePrediction, setHeartDiseasePrediction] = useState<HeartDiseasePrediction | null>(null);

  // WebRTC Audio Call State
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);
  const [incomingCallOffer, setIncomingCallOffer] = useState<WebRTCData | null>(null);
  const [inCall, setInCall] = useState(false);
  const [peerConnection, setPeerConnection] = useState<RTCPeerConnection | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const remoteAudioRef = React.useRef<HTMLAudioElement>(null);

  const socketBaseUrl = useMemo(() => SOCKET_BASE_URL, []);

  const getRiskColor = (category: string) => {
    switch (category?.toUpperCase()) {
      case 'CRITICAL':
        return '#ef4444';
      case 'HIGH':
        return '#f97316';
      case 'MEDIUM':
      case 'MODERATE':
        return '#eab308';
      case 'LOW':
        return '#10b981';
      default:
        return '#64748b';
    }
  };

  const fetchPatientData = async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');
      if (!token) return;

      const headers = { Authorization: `Bearer ${token}` };
      const [screeningRes, notesRes, predictionRes] = await Promise.all([
        axios.get('/api/voice/screenings?limit=10', { headers }),
        axios.get('/api/voice/patient/live-notes?limit=10', { headers }),
        axios.get('/api/disease-prediction/prediction-history', { headers }),
      ]);

      const screenings = Array.isArray(screeningRes.data?.data) ? screeningRes.data.data : [];
      setScreeningHistory(screenings);
      setLatestScreening(screenings[0] || null);

      const notes = Array.isArray(notesRes.data?.data) ? notesRes.data.data : [];
      setDoctorVoiceNotes(notes);
      if (notes[0]?.doctorId) {
        setActiveDoctorId(String(notes[0].doctorId));
      }
      setHeartDiseasePrediction(
        predictionRes.data?.data?.latestHeartDiseasePrediction || null
      );

      try {
        const vitalsRes = await axios.get('/api/health/latest-vitals', { headers });
        setVitals(vitalsRes.data?.data || null);
      } catch {
        setVitals(null);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.response?.data?.error || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientData();
  }, []);

  useEffect(() => {
    let mounted = true;
    let socket: Socket | null = null;

    const connect = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;

      const rawUser = localStorage.getItem('user');
      let patientId = '';
      try {
        const user = rawUser ? JSON.parse(rawUser) : null;
        patientId = String(user?._id || user?.id || '');
      } catch {
        patientId = '';
      }

      if (!patientId) {
        try {
          const me = await axios.get('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
          patientId = String(me.data?.data?._id || '');
        } catch {
          patientId = '';
        }
      }

      if (!mounted || !patientId) return;
      setDigitalTwinPatientId(patientId);

      socket = io(socketBaseUrl);
      setSocketInstance(socket);
      socket.on('connect', () => {
        setSocketConnected(true);
        socket?.emit('subscribe:patient', patientId);
      });
      socket.on('disconnect', () => setSocketConnected(false));
      socket.on('voice:doctor-message', (payload: DoctorLiveNote) => {
        setDoctorVoiceNotes((prev) => [payload, ...prev].slice(0, 30));
        setFreshNoteIds((prev) => [payload._id, ...prev].slice(0, 20));
        if (payload.doctorId) {
          setActiveDoctorId(String(payload.doctorId));
        }
        setLiveToast(`New doctor voice note from ${payload.doctorName || 'Doctor'}`);
        if (ttsEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(payload.transcript);
          utterance.lang = payload.language === 'hi' ? 'hi-IN' : 'en-US';
          utterance.rate = 1;
          if (ttsVoiceUri) {
            const selectedVoice = ttsVoices.find((v) => v.voiceURI === ttsVoiceUri);
            if (selectedVoice) utterance.voice = selectedVoice;
          }
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utterance);
        }
      });
      socket.on('voice:consultation-request', (payload: any) => {
        setScreeningMessage('Doctor initiated a voice consultation request.');
        if (payload?.doctorId) {
          setActiveDoctorId(String(payload.doctorId));
        }
      });

      // WebRTC Signaling Events
      socket.on('webrtc:offer', (data: WebRTCData) => {
        setIncomingCallOffer(data);
        if (data.doctorId) {
          setActiveDoctorId(String(data.doctorId));
        }
        setLiveToast('Incoming live audio call from Doctor!');
      });

      socket.on('webrtc:ice-candidate', (data: WebRTCData) => {
        setPeerConnection((currentPc) => {
          if (currentPc && data.candidate) {
            currentPc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(console.error);
          }
          return currentPc;
        });
      });
    };

    connect();
    return () => {
      mounted = false;
      socket?.disconnect();
    };
  }, [socketBaseUrl, ttsEnabled, ttsVoiceUri, ttsVoices]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices() || [];
      setTtsVoices(voices);
      if (!ttsVoiceUri && voices.length > 0) {
        setTtsVoiceUri(voices[0].voiceURI);
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsVoiceUri]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = setTimeout(() => setLiveToast(''), 3200);
    return () => clearTimeout(timer);
  }, [liveToast]);

  const startVoiceScreening = async () => {
    try {
      setStartingScreening(true);
      setScreeningMessage('');
      const token = localStorage.getItem('token');
      if (!token) return;

      const res = await axios.post(
        '/api/voice/screening/start',
        { language: screeningLanguage },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.data?.success) {
        setScreeningMessage('Voice screening completed using live backend data.');
        fetchPatientData();
      }
    } catch (err: any) {
      setScreeningMessage(err.response?.data?.message || err.response?.data?.error || 'Voice screening failed');
    } finally {
      setStartingScreening(false);
    }
  };

  useEffect(() => {
    const fetchDigitalTwinStatus = async () => {
      if (!digitalTwinPatientId) {
        setDigitalTwinRisk(null);
        return;
      }
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const response = await axios.get(`/api/digital-twin/status/${digitalTwinPatientId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const risk = response?.data?.data?.riskScores?.overallRisk;
        setDigitalTwinRisk(typeof risk === 'number' ? risk : Number(risk || 0));
      } catch {
        setDigitalTwinRisk(null);
      }
    };
    fetchDigitalTwinStatus();
    const interval = setInterval(fetchDigitalTwinStatus, 15000);
    return () => clearInterval(interval);
  }, [digitalTwinPatientId]);

  const sendPatientReply = async () => {
    const doctorId = activeDoctorId || String(doctorVoiceNotes[0]?.doctorId || '');
    if (!doctorId || !replyText.trim()) {
      setScreeningMessage('Doctor is not connected yet. Wait for consultation request or doctor note.');
      return;
    }

    try {
      setSendingReply(true);
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await axios.post(
        '/api/voice/patient/reply',
        {
          doctorId,
          message: replyText.trim(),
          language: screeningLanguage,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.success) {
        setReplyText('');
        setScreeningMessage('Reply sent to doctor in realtime.');
      }
    } catch (err: any) {
      setScreeningMessage(err?.response?.data?.message || err?.response?.data?.error || 'Failed to send reply');
    } finally {
      setSendingReply(false);
    }
  };

  const acceptCall = async () => {
    if (!incomingCallOffer || !socketInstance) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setLocalStream(stream);

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      setPeerConnection(pc);

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (event) => {
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = event.streams[0];
          remoteAudioRef.current.play().catch(console.error);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socketInstance.emit('webrtc:ice-candidate', {
            target: 'doctor',
            patientId: digitalTwinPatientId,
            doctorId: activeDoctorId,
            candidate: event.candidate,
          });
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(incomingCallOffer.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socketInstance.emit('webrtc:answer', {
        patientId: digitalTwinPatientId,
        doctorId: incomingCallOffer.doctorId || activeDoctorId,
        sdp: answer,
      });

      setInCall(true);
      setIncomingCallOffer(null);
    } catch (err) {
      setScreeningMessage('Failed to access microphone or accept call.');
      console.error(err);
    }
  };

  const declineCall = () => {
    setIncomingCallOffer(null);
  };

  const endCall = () => {
    if (peerConnection) {
      peerConnection.close();
      setPeerConnection(null);
    }
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
      setLocalStream(null);
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    setInCall(false);
  };

  return (
    <div className="patient-dashboard">
      <div className="dashboard-header">
        <div>
          <h1>Patient Voice Screening Center</h1>
          <p>Realtime doctor voice guidance and voice-based health screening.</p>
        </div>
        <div className="header-actions">
          <span className={`live-pill ${socketConnected ? 'connected' : ''}`}>
            <Radio size={14} /> {socketConnected ? 'Doctor Live' : 'Offline'}
          </span>
          <button className="refresh-btn" onClick={() => setTtsEnabled((prev) => !prev)}>
            {ttsEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />} {ttsEnabled ? 'TTS On' : 'TTS Off'}
          </button>
          {ttsEnabled ? (
            <select className="filter-select tts-select" value={ttsVoiceUri} onChange={(e) => setTtsVoiceUri(e.target.value)}>
              {ttsVoices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name}</option>
              ))}
            </select>
          ) : null}
          <button className="refresh-btn" onClick={() => navigate('/patient-portal')}>
            <Home size={15} /> Go to Dashboard
          </button>
          <button className="refresh-btn" onClick={fetchPatientData} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error ? (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="quick-stats">
        <div className="stat-card">
          <Activity size={24} style={{ color: '#38bdf8' }} />
          <div>
            <p className="stat-label">Heart Rate</p>
            <p className="stat-value">{vitals?.heartRate || '--'} bpm</p>
          </div>
        </div>
        <div className="stat-card">
          <BarChart3 size={24} style={{ color: '#34d399' }} />
          <div>
            <p className="stat-label">Blood Pressure</p>
            <p className="stat-value">{vitals?.systolicBP || '--'}/{vitals?.diastolicBP || '--'}</p>
          </div>
        </div>
        <div className="stat-card">
          <Mic size={24} style={{ color: '#00f2d4' }} />
          <div>
            <p className="stat-label">Latest Screening</p>
            <p className="stat-value" style={{ color: latestScreening ? getRiskColor(latestScreening.riskAssessment.category) : '#94a3b8' }}>
              {latestScreening?.riskAssessment.category || 'Not Done'}
            </p>
          </div>
        </div>
        <div className="stat-card">
          <Clock size={24} style={{ color: '#a78bfa' }} />
          <div>
            <p className="stat-label">Last Screening</p>
            <p className="stat-value">{latestScreening ? new Date(latestScreening.timestamp).toLocaleDateString() : 'Never'}</p>
          </div>
        </div>
        <div className="stat-card">
          <Activity size={24} style={{ color: '#22d3ee' }} />
          <div>
            <p className="stat-label">Digital Twin Risk</p>
            <p className="stat-value">{digitalTwinRisk != null ? `${Number(digitalTwinRisk).toFixed(1)}%` : 'N/A'}</p>
          </div>
        </div>
        <div className="stat-card">
          <Activity size={24} style={{ color: '#fb7185' }} />
          <div>
            <p className="stat-label">Heart Disease Prediction</p>
            <p className="stat-value">
              {heartDiseasePrediction?.diseaseName || 'Prediction Unavailable'}
            </p>
            {heartDiseasePrediction?.probability != null ? (
              <p className="stat-label">
                {(Number(heartDiseasePrediction.probability) * 100).toFixed(1)}% probability
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="dashboard-tabs">
        <button className={`tab-button ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>
          Overview
        </button>
        <button className={`tab-button ${activeTab === 'voice_screening' ? 'active' : ''}`} onClick={() => setActiveTab('voice_screening')}>
          Voice Screening
        </button>
        <button className={`tab-button ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>
          History
        </button>
      </div>

      <div className="tab-content">
        {incomingCallOffer ? (
          <div className="alert alert-warning incoming-call-banner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', backgroundColor: '#3b82f6', color: 'white', padding: '1rem', borderRadius: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Mic size={24} />
              <strong>Incoming Live Voice Call from Doctor</strong>
            </div>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button className="btn btn-primary" onClick={acceptCall} style={{ backgroundColor: '#10b981', color: 'white' }}>Accept</button>
              <button className="btn btn-secondary" onClick={declineCall} style={{ backgroundColor: '#ef4444', color: 'white' }}>Decline</button>
            </div>
          </div>
        ) : null}

        {inCall ? (
          <div className="alert alert-info in-call-banner" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', backgroundColor: '#1e293b', border: '1px solid #3b82f6', color: 'white', padding: '1rem', borderRadius: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Radio size={24} style={{ color: '#ef4444', animation: 'pulse 2s infinite' }} />
              <strong>Live Audio Call Ongoing...</strong>
              <audio ref={remoteAudioRef} autoPlay />
            </div>
            <button className="btn btn-danger" onClick={endCall} style={{ backgroundColor: '#ef4444', color: 'white' }}>End Call</button>
          </div>
        ) : null}

        {activeTab === 'overview' ? (
          <div className="overview-section">
            <div className="section-card">
              <h2>Recent Screening Summary</h2>
              {latestScreening ? (
                <div className="screening-summary">
                  <div className="summary-row"><span>Risk Score</span><strong>{Math.round(latestScreening.riskAssessment.riskScore * 100)}%</strong></div>
                  <div className="summary-row"><span>Category</span><strong style={{ color: getRiskColor(latestScreening.riskAssessment.category) }}>{latestScreening.riskAssessment.category}</strong></div>
                  <div className="summary-row"><span>Language</span><strong>{latestScreening.language.toUpperCase()}</strong></div>
                  <div className="summary-row"><span>Date</span><strong>{new Date(latestScreening.timestamp).toLocaleString()}</strong></div>
                </div>
              ) : (
                <p className="no-data">No screenings completed yet.</p>
              )}
            </div>
            <div className="section-card">
              <h2>Doctor Voice Feed (Realtime)</h2>
              {doctorVoiceNotes.length === 0 ? (
                <p className="no-data">No doctor voice notes yet.</p>
              ) : (
                <div className="sent-notes-list">
                  {doctorVoiceNotes.slice(0, 5).map((note) => (
                    <div key={note._id} className={`sent-note-item ${freshNoteIds.includes(note._id) ? 'is-new' : ''}`}>
                      <div className="sent-note-meta">
                        <span><Volume2 size={12} /> {note.doctorName || 'Doctor'}</span>
                        <span>{new Date(note.createdAt).toLocaleString()}</span>
                      </div>
                      <div>{note.transcript}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="section-card">
              <h2>Reply To Doctor (Text Only)</h2>
              <p className="section-description">Send your response to doctor in realtime text format.</p>
              <div className="voice-actions">
                <input
                  type="text"
                  className="search-input"
                  placeholder="Type reply to doctor..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
                <button className="btn btn-primary" onClick={sendPatientReply} disabled={sendingReply || !replyText.trim()}>
                  {sendingReply ? 'Sending...' : 'Send Reply'}
                </button>
                <button className="btn btn-secondary" onClick={() => digitalTwinPatientId && navigate(`/digital-twin/${digitalTwinPatientId}`)} disabled={!digitalTwinPatientId}>
                  Open Digital Twin
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {activeTab === 'voice_screening' ? (
          <div className="voice-screening-section">
            <div className="section-card">
              <h2>Run Voice Screening On Live Data</h2>
              <p className="section-description">This runs the backend voice screening pipeline and stores real results in your history.</p>
              <div className="voice-actions">
                <select value={screeningLanguage} onChange={(e) => setScreeningLanguage(e.target.value)} className="filter-select">
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="ta">Tamil</option>
                  <option value="te">Telugu</option>
                  <option value="mr">Marathi</option>
                </select>
                <button className="btn btn-primary" onClick={startVoiceScreening} disabled={startingScreening}>
                  {startingScreening ? 'Processing...' : 'Start Voice Screening'}
                </button>
              </div>
              {screeningMessage ? <div className="screening-message">{screeningMessage}</div> : null}
            </div>
          </div>
        ) : null}

        {activeTab === 'history' ? (
          <div className="history-section">
            <div className="section-card">
              <h2>Voice Screening History</h2>
              {screeningHistory.length === 0 ? (
                <p className="no-data">No screenings found.</p>
              ) : (
                <div className="screening-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Language</th>
                        <th>Risk Score</th>
                        <th>Category</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {screeningHistory.map((screening) => (
                        <tr key={screening._id}>
                          <td>{new Date(screening.timestamp).toLocaleString()}</td>
                          <td className="language-badge">{screening.language.toUpperCase()}</td>
                          <td>{Math.round(screening.riskAssessment.riskScore * 100)}%</td>
                          <td>
                            <span className="risk-badge" style={{ backgroundColor: getRiskColor(screening.riskAssessment.category) }}>
                              {screening.riskAssessment.category}
                            </span>
                          </td>
                          <td><span className="status-badge">{screening.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="section-card">
              <h2>Doctor Voice Notes History</h2>
              {doctorVoiceNotes.length === 0 ? (
                <p className="no-data">No doctor notes available yet.</p>
              ) : (
                <div className="sent-notes-list">
                  {doctorVoiceNotes.map((note) => (
                    <div key={note._id} className="sent-note-item">
                      <div className="sent-note-meta">
                        <span>{note.doctorName || 'Doctor'} ({note.language.toUpperCase()})</span>
                        <span>{new Date(note.createdAt).toLocaleString()}</span>
                      </div>
                      <div>{note.transcript}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {liveToast ? (
        <div className="live-toast">
          <div className="pulse-dot" />
          <span>{liveToast}</span>
        </div>
      ) : null}
    </div>
  );
};

export default PatientDashboard;
