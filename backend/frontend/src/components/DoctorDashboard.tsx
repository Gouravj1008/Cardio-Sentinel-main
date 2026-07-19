import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { AlertTriangle, Mic, Radio, Send, TrendingUp, UserPlus, Users } from 'lucide-react';
import './DoctorDashboard.css';
import { SOCKET_BASE_URL } from '../utils/runtimeConfig';

interface VoiceRiskAssessment {
  riskScore?: number;
  category?: string;
}

interface PatientVoiceScreening {
  _id: string;
  patientId: string;
  patientName?: string;
  language: string;
  riskAssessment: VoiceRiskAssessment;
  timestamp: string;
  status: string;
}

interface PatientWithScreening {
  patientId: string;
  name: string;
  email: string;
  riskLevel: string;
  confidence: number;
  diseaseName?: string | null;
  summary?: {
    heartRate?: number | null;
    oxygenLevel?: number | null;
    bloodPressure?: { systolic?: number; diastolic?: number } | null;
    steps?: number | null;
    stressScore?: number | null;
    aqi?: number | null;
    temperature?: number | null;
  };
  realTimeStatus?: {
    isLive?: boolean;
    status?: string;
    ageMinutes?: number | null;
  };
  updatedAt?: string | null;
  latestVoiceScreening?: {
    _id: string;
    language: string;
    riskAssessment: VoiceRiskAssessment;
    timestamp: string;
    status: string;
  } | null;
}

interface DoctorLiveNote {
  _id: string;
  patientId: string;
  patientName?: string;
  doctorName: string;
  transcript: string;
  language: string;
  type?: string;
  direction?: 'inbound' | 'outbound';
  createdAt: string;
}

interface WebRTCData {
  patientId?: string;
  doctorId?: string;
  sdp?: any;
  candidate?: any;
}

interface RecentPatient {
  patientId: string;
  name: string;
  connectedAt: string;
}

const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [patients, setPatients] = useState<PatientWithScreening[]>([]);
  const [voiceScreenings, setVoiceScreenings] = useState<PatientVoiceScreening[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRisk, setFilterRisk] = useState('all');
  const [language, setLanguage] = useState('en');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [sendingNote, setSendingNote] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const [sentNotes, setSentNotes] = useState<DoctorLiveNote[]>([]);
  const [patientSource, setPatientSource] = useState<'voice' | 'doctor'>('voice');
  const [addPatientIdentifier, setAddPatientIdentifier] = useState('');
  const [addingPatient, setAddingPatient] = useState(false);
  const [addPatientMessage, setAddPatientMessage] = useState('');
  const [threadMessages, setThreadMessages] = useState<DoctorLiveNote[]>([]);
  const [recentConnectedPatients, setRecentConnectedPatients] = useState<RecentPatient[]>([]);
  const [digitalTwinRisk, setDigitalTwinRisk] = useState<number | null>(null);

  // WebRTC Live Audio Call State
  const [inCall, setInCall] = useState(false);
  const [peerConnection, setPeerConnection] = useState<RTCPeerConnection | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [socketInstance, setSocketInstance] = useState<Socket | null>(null);
  const remoteAudioRef = React.useRef<HTMLAudioElement>(null);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.patientId === selectedPatientId) || null,
    [patients, selectedPatientId]
  );

  const selectedPatientIsObjectId = useMemo(() => /^[a-fA-F0-9]{24}$/.test(String(selectedPatientId || '')), [selectedPatientId]);

  const socketBaseUrl = useMemo(() => SOCKET_BASE_URL, []);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('voice_recent_connected_patients');
      const parsed = cached ? JSON.parse(cached) : [];
      if (Array.isArray(parsed)) {
        setRecentConnectedPatients(parsed.slice(0, 6));
      }
    } catch {
      setRecentConnectedPatients([]);
    }
  }, []);

  const getRiskColor = (category?: string) => {
    switch (String(category || '').toUpperCase()) {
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

  const screeningStats = useMemo(
    () => ({
      total: voiceScreenings.length,
      completed: voiceScreenings.filter((s) => s.status === 'completed').length,
      critical: voiceScreenings.filter((s) => String(s.riskAssessment?.category || '').toUpperCase() === 'CRITICAL').length,
      high: voiceScreenings.filter((s) => String(s.riskAssessment?.category || '').toUpperCase() === 'HIGH').length,
    }),
    [voiceScreenings]
  );

  const filteredPatients = useMemo(
    () =>
      patients.filter((p) => {
        if (filterRisk !== 'all' && String(p.riskLevel || '').toUpperCase() !== filterRisk) {
          return false;
        }
        if (!searchTerm.trim()) return true;
        const needle = searchTerm.toLowerCase();
        return (
          p.name.toLowerCase().includes(needle) ||
          p.email.toLowerCase().includes(needle) ||
          p.patientId.toLowerCase().includes(needle)
        );
      }),
    [patients, filterRisk, searchTerm]
  );

  const fetchDoctorData = async () => {
    try {
      setLoading(true);
      setError('');

      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };
      const [patientsRes, screeningsRes, healthPatientsRes] = await Promise.all([
        axios.get('/api/voice/doctor/patients', { headers }),
        axios.get('/api/voice/screenings/doctor-view?limit=30', { headers }),
        axios.get('/api/doctor/patients', { headers }),
      ]);

      const doctorPatients = Array.isArray(patientsRes.data?.data) ? patientsRes.data.data : [];
      const healthPatients = Array.isArray(healthPatientsRes.data?.data) ? healthPatientsRes.data.data : [];
      const voiceById = new Map(
        doctorPatients.map((patient: any) => [String(patient.patientId || patient.id || ''), patient])
      );
      const healthById = new Map(
        healthPatients.map((patient: any) => [String(patient.patientId || patient.id || patient._id || ''), patient])
      );
      const patientIds = Array.from(new Set([...voiceById.keys(), ...healthById.keys()])).filter(Boolean);

      const normalizedPatients: PatientWithScreening[] = patientIds.map((patientId) => {
        const voicePatient: any = voiceById.get(patientId);
        const healthPatient: any = healthById.get(patientId);
        const voiceRisk = voicePatient?.latestVoiceScreening?.riskAssessment;
        const liveHealth = Boolean(healthPatient?.realTimeStatus?.isLive);

        return {
          patientId,
          name: healthPatient?.name || voicePatient?.name || 'Unknown Patient',
          email: healthPatient?.email || voicePatient?.email || '',
          riskLevel: String(
            liveHealth
              ? healthPatient?.riskLevel
              : voiceRisk?.category || healthPatient?.riskLevel || 'LOW'
          ).toUpperCase(),
          confidence: Number(
            healthPatient?.confidence
            ?? (liveHealth ? healthPatient?.riskScore : voiceRisk?.riskScore)
            ?? healthPatient?.riskScore
            ?? 0
          ),
          diseaseName: healthPatient?.diseaseName || null,
          summary: healthPatient?.summary || {},
          realTimeStatus: healthPatient?.realTimeStatus || {},
          updatedAt: healthPatient?.updatedAt || null,
          latestVoiceScreening: voicePatient?.latestVoiceScreening || null,
        };
      });

      setPatientSource(doctorPatients.length > 0 ? 'voice' : 'doctor');

      setPatients(normalizedPatients);
      setVoiceScreenings(Array.isArray(screeningsRes.data?.data) ? screeningsRes.data.data : []);

      setSelectedPatientId((prev) => prev || normalizedPatients[0]?.patientId || '');
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.response?.data?.error || 'Failed to load voice screening dashboard';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctorData();
  }, []);

  useEffect(() => {
    const refreshTimer = window.setInterval(fetchDoctorData, 15000);
    return () => window.clearInterval(refreshTimer);
  }, []);

  useEffect(() => {
    const rawUser = localStorage.getItem('user');
    const user = rawUser ? JSON.parse(rawUser) : null;
    const doctorId = user?._id || user?.id;
    if (!doctorId) return;

    const socket: Socket = io(socketBaseUrl);
    setSocketInstance(socket);
    socket.on('connect', () => {
      setSocketConnected(true);
      socket.emit('subscribe:doctor', String(doctorId));
      socket.emit('subscribe:dashboard', 'doctor');
    });
    socket.on('disconnect', () => setSocketConnected(false));

    const applyWearableUpdate = (payload: any) => {
      const patientId = String(payload?.patientId || '');
      if (!patientId) return;
      const data = payload?.data || payload || {};
      const prediction = payload?.futureDiseaseRisk || {};

      setPatients((current) => current.map((patient) => {
        if (String(patient.patientId) !== patientId) return patient;
        return {
          ...patient,
          riskLevel: String(
            prediction.riskLevel || prediction.overallRiskLevel || patient.riskLevel || 'LOW'
          ).toUpperCase(),
          confidence: Number(
            prediction.confidence ?? prediction.confidenceScore ?? patient.confidence ?? 0
          ),
          diseaseName: prediction.diseaseName || patient.diseaseName || null,
          summary: {
            ...patient.summary,
            heartRate: data.heartRate ?? patient.summary?.heartRate ?? null,
            oxygenLevel: data.oxygenLevel ?? data.oxygenSaturation ?? patient.summary?.oxygenLevel ?? null,
            bloodPressure: data.bloodPressure ?? patient.summary?.bloodPressure ?? null,
            steps: data.steps ?? patient.summary?.steps ?? null,
            stressScore: data.stressScore ?? patient.summary?.stressScore ?? null,
            aqi: data.aqi ?? patient.summary?.aqi ?? null,
            temperature: data.skinTemp ?? data.temperature ?? patient.summary?.temperature ?? null,
          },
          realTimeStatus: {
            ...(patient.realTimeStatus || {}),
            ...(payload?.freshness || {}),
            isLive: true,
            status: 'live',
            ageMinutes: 0,
          },
          updatedAt: payload?.timestamp || new Date().toISOString(),
        };
      }));
    };

    socket.on('wearable_update', applyWearableUpdate);
    socket.on('global_wearable_update', applyWearableUpdate);
    socket.on('telemetry_update', applyWearableUpdate);
    socket.on('patient_prediction_update', (payload: any) => {
      const patientId = String(payload?.patientId || '');
      const analysis = payload?.analysis || {};
      if (!patientId) return;

      setPatients((current) => current.map((patient) => (
        String(patient.patientId) === patientId
          ? {
              ...patient,
              riskLevel: String(analysis.overallRiskLevel || patient.riskLevel || 'LOW').toUpperCase(),
              confidence: Number(
                analysis.confidence
                ?? payload?.accuracyMetrics?.confidenceScore
                ?? patient.confidence
                ?? 0
              ),
              diseaseName: analysis.diseaseName || patient.diseaseName || null,
              updatedAt: payload?.timestamp || new Date().toISOString(),
            }
          : patient
      )));
    });

    socket.on('voice:doctor-message-sent', (payload: DoctorLiveNote) => {
      setSentNotes((prev) => [payload, ...prev].slice(0, 20));
      if (String(payload.patientId) === String(selectedPatientId)) {
        setThreadMessages((prev) => [payload, ...prev].slice(0, 40));
      }
    });
    socket.on('voice:patient-message', (payload: DoctorLiveNote) => {
      if (String(payload.patientId) === String(selectedPatientId)) {
        setThreadMessages((prev) => [payload, ...prev].slice(0, 40));
      }
    });

    // WebRTC Signaling Handlers
    socket.on('webrtc:answer', async (data: WebRTCData) => {
      setPeerConnection((currentPc) => {
        if (currentPc && data.sdp) {
          currentPc.setRemoteDescription(new RTCSessionDescription(data.sdp)).catch(console.error);
        }
        return currentPc;
      });
    });

    socket.on('webrtc:ice-candidate', (data: WebRTCData) => {
      setPeerConnection((currentPc) => {
        if (currentPc && data.candidate) {
          currentPc.addIceCandidate(new RTCIceCandidate(data.candidate)).catch(console.error);
        }
        return currentPc;
      });
    });

    return () => {
      socket.emit('unsubscribe:doctor', String(doctorId));
      socket.disconnect();
    };
  }, [socketBaseUrl, selectedPatientId]);

  useEffect(() => {
    const fetchThread = async () => {
      if (!selectedPatientIsObjectId) {
        setThreadMessages([]);
        return;
      }
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await axios.get(`/api/voice/doctor/live-notes?patientId=${selectedPatientId}&limit=40`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const items = Array.isArray(res.data?.data) ? res.data.data : [];
        setThreadMessages(items);
      } catch {
        setThreadMessages([]);
      }
    };
    fetchThread();
  }, [selectedPatientId, selectedPatientIsObjectId]);

  useEffect(() => {
    const fetchTwin = async () => {
      if (!selectedPatientIsObjectId) {
        setDigitalTwinRisk(null);
        return;
      }
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const response = await axios.get(`/api/digital-twin/status/${selectedPatientId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const risk = response?.data?.data?.riskScores?.overallRisk;
        setDigitalTwinRisk(typeof risk === 'number' ? risk : Number(risk || 0));
      } catch {
        setDigitalTwinRisk(null);
      }
    };
    fetchTwin();
  }, [selectedPatientId, selectedPatientIsObjectId]);

  const startConsultation = async () => {
    if (!selectedPatientId) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      await axios.post(
        '/api/voice/doctor/connect',
        { patientId: selectedPatientId, language },
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.error('Failed to start consultation', err);
    }
  };

  const startLiveAudioCall = async (targetId?: string) => {
    const pId = targetId || selectedPatientId;
    if (!pId || !socketInstance) return;

    try {
      const rawUser = localStorage.getItem('user');
      const user = rawUser ? JSON.parse(rawUser) : {};
      const doctorId = user?._id || user?.id;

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
            target: 'patient',
            patientId: pId,
            doctorId,
            candidate: event.candidate,
          });
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socketInstance.emit('webrtc:offer', {
        patientId: pId,
        doctorId,
        sdp: offer,
      });

      setInCall(true);
    } catch (err) {
      console.error('Failed to start live audio call', err);
      setError('Could not access microphone for live audio call.');
    }
  };

  const endLiveAudioCall = () => {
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

  const sendLiveVoiceNote = async () => {
    if (!selectedPatientId || !voiceTranscript.trim()) return;
    try {
      setSendingNote(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const res = await axios.post(
        '/api/voice/doctor/live-note',
        {
          patientId: selectedPatientId,
          transcript: voiceTranscript.trim(),
          language,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.data?.data) {
        setSentNotes((prev) => [res.data.data, ...prev].slice(0, 20));
      }
      setVoiceTranscript('');
    } catch (err) {
      console.error('Failed to send live voice note', err);
    } finally {
      setSendingNote(false);
    }
  };

  const addPatientAndConnect = async () => {
    if (!addPatientIdentifier.trim()) return;
    try {
      setAddingPatient(true);
      setAddPatientMessage('');
      const token = localStorage.getItem('token');
      if (!token) return;

      const res = await axios.post(
        '/api/voice/doctor/patients/link',
        {
          patientIdentifier: addPatientIdentifier.trim(),
          autoConnect: true,
          language,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const linkedPatientId = String(res.data?.data?.patientId || '');
      const linkedPatientName = String(res.data?.data?.name || 'Patient');
      await fetchDoctorData();
      if (linkedPatientId) {
        setSelectedPatientId(linkedPatientId);
        setRecentConnectedPatients((prev) => {
          const next = [
            {
              patientId: linkedPatientId,
              name: linkedPatientName,
              connectedAt: new Date().toISOString(),
            },
            ...prev.filter((x) => x.patientId !== linkedPatientId),
          ].slice(0, 6);
          localStorage.setItem('voice_recent_connected_patients', JSON.stringify(next));
          return next;
        });

        // Auto start the WEBRTC live real time stream implicitly on Connect
        setTimeout(() => {
          startLiveAudioCall(linkedPatientId);
        }, 300);
      }
      setAddPatientMessage(res.data?.message || 'Patient linked and consultation started');
      setAddPatientIdentifier('');
    } catch (err: any) {
      setAddPatientMessage(err?.response?.data?.error || err?.response?.data?.message || 'Failed to add patient');
    } finally {
      setAddingPatient(false);
    }
  };

  const reconnectPatient = async (patientId: string) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      await axios.post(
        '/api/voice/doctor/connect',
        { patientId, language },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSelectedPatientId(patientId);
      setAddPatientMessage('Patient reconnected successfully');
    } catch (err: any) {
      setAddPatientMessage(err?.response?.data?.error || 'Failed to reconnect patient');
    }
  };

  return (
    <div className="doctor-dashboard">
      <div className="dashboard-header glass-dark">
        <div>
          <h1 className="text-gradient ai-glow-text">Doctor Voice Screening Console</h1>
          <p>Real patient data, linked patient list, and realtime doctor voice notes.</p>
        </div>
        <div className="header-actions">
          <span className={`live-pill ${socketConnected ? 'connected' : ''}`}>
            <Radio size={14} /> {socketConnected ? 'Realtime Connected' : 'Realtime Offline'}
          </span>
          <button className="refresh-btn btn-glow" onClick={fetchDoctorData} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
          <button className="refresh-btn home-btn btn-glow" onClick={() => navigate('/dashboard')}>
            Go To Dashboard
          </button>
        </div>
      </div>

      {error ? (
        <div className="alert alert-error" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="stats-grid">
        <div className="stat-card card-hover">
          <Users size={24} style={{ color: '#00f2d4' }} />
          <div>
            <p className="stat-label">Linked Patients</p>
            <p className="stat-value">{patients.length}</p>
          </div>
        </div>
        <div className="stat-card card-hover">
          <Mic size={24} style={{ color: '#38bdf8' }} />
          <div>
            <p className="stat-label">Voice Screenings</p>
            <p className="stat-value">{screeningStats.total}</p>
          </div>
        </div>
        <div className="stat-card card-hover">
          <AlertTriangle size={24} style={{ color: '#fb7185' }} />
          <div>
            <p className="stat-label">Critical Risk</p>
            <p className="stat-value">{screeningStats.critical}</p>
          </div>
        </div>
        <div className="stat-card card-hover">
          <TrendingUp size={24} style={{ color: '#34d399' }} />
          <div>
            <p className="stat-label">High Risk</p>
            <p className="stat-value">{screeningStats.high}</p>
          </div>
        </div>
      </div>

      <div className="overview-section">
        <div className="patient-list-panel">
          <h2>Patients Available For Voice Talk ({filteredPatients.length})</h2>
          <p className="section-description" style={{ marginTop: '-0.5rem', marginBottom: '1rem' }}>
            Source: {patientSource === 'voice' ? 'Voice-linked patient list' : 'Doctor registered patient list'}
          </p>
          <div className="add-patient-box">
            <input
              type="text"
              className="search-input"
              placeholder="Enter patient unique ID / email / phone"
              value={addPatientIdentifier}
              onChange={(e) => setAddPatientIdentifier(e.target.value)}
            />
            <button className="btn btn-primary btn-glow" onClick={addPatientAndConnect} disabled={addingPatient || !addPatientIdentifier.trim()}>
              <UserPlus size={14} /> {addingPatient ? 'Adding...' : 'Add Patient & Connect'}
            </button>
          </div>
          {recentConnectedPatients.length > 0 ? (
            <div className="recent-connected-box">
              <div className="recent-connected-title">Recently Connected</div>
              <div className="recent-connected-list">
                {recentConnectedPatients.map((item) => (
                  <button key={item.patientId} className="recent-pill" onClick={() => reconnectPatient(item.patientId)}>
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {addPatientMessage ? <div className="screening-message" style={{ marginBottom: '1rem' }}>{addPatientMessage}</div> : null}
          <div className="filters">
            <input
              type="text"
              placeholder="Search by name, email, ID"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
            <select value={filterRisk} onChange={(e) => setFilterRisk(e.target.value)} className="filter-select">
              <option value="all">All Risk Levels</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
          <div className="patient-list">
            {filteredPatients.length === 0 ? (
              <div className="sent-note-item">
                No patient matched your search. Clear the filter or add/link a patient from the main dashboard.
              </div>
            ) : (
              filteredPatients.map((patient) => (
                <div
                  key={patient.patientId}
                  className={`patient-card card-hover ${selectedPatientId === patient.patientId ? 'active' : ''}`}
                  onClick={() => setSelectedPatientId(patient.patientId)}
                >
                  <div className="patient-header">
                    <span className="risk-indicator" style={{ backgroundColor: getRiskColor(patient.riskLevel) }} />
                    <div className="patient-info">
                      <p className="patient-name">{patient.name}</p>
                      <p className="patient-id">{patient.email || patient.patientId}</p>
                    </div>
                  </div>
                  <div className="patient-footer">
                    <span className="risk-level">
                      {patient.realTimeStatus?.isLive ? 'LIVE' : 'STALE'} · {patient.riskLevel}
                    </span>
                    {patient.latestVoiceScreening ? (
                      <span className="screening-badge">
                        {patient.latestVoiceScreening.language.toUpperCase()} {new Date(patient.latestVoiceScreening.timestamp).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="screening-badge">
                        HR {patient.summary?.heartRate ?? '--'} · SpO2 {patient.summary?.oxygenLevel ?? '--'}%
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="patient-details-panel">
          <h2 className="text-gradient">{selectedPatient ? selectedPatient.name : 'Select a patient'}</h2>
          <div className="details-card">
            <h3>
              <Radio size={16} />
              Live Patient Vitals and Prediction
            </h3>
            <div className="screening-details">
              <div className="detail-row">
                <span>Data Status</span>
                <strong style={{ color: selectedPatient?.realTimeStatus?.isLive ? '#34d399' : '#f59e0b' }}>
                  {selectedPatient?.realTimeStatus?.isLive ? 'LIVE' : 'STALE / WAITING'}
                </strong>
              </div>
              <div className="detail-row">
                <span>Heart Rate</span>
                <strong>{selectedPatient?.summary?.heartRate ?? '--'} bpm</strong>
              </div>
              <div className="detail-row">
                <span>SpO2</span>
                <strong>{selectedPatient?.summary?.oxygenLevel ?? '--'}%</strong>
              </div>
              <div className="detail-row">
                <span>Blood Pressure</span>
                <strong>
                  {selectedPatient?.summary?.bloodPressure?.systolic ?? '--'}/
                  {selectedPatient?.summary?.bloodPressure?.diastolic ?? '--'} mmHg
                </strong>
              </div>
              <div className="detail-row">
                <span>Stress / Steps</span>
                <strong>
                  {selectedPatient?.summary?.stressScore ?? '--'}% / {selectedPatient?.summary?.steps?.toLocaleString() ?? '--'}
                </strong>
              </div>
              <div className="detail-row">
                <span>Disease Prediction</span>
                <strong>{selectedPatient?.diseaseName || 'Subtype not determined'}</strong>
              </div>
              <div className="detail-row">
                <span>Risk / Confidence</span>
                <strong style={{ color: getRiskColor(selectedPatient?.riskLevel) }}>
                  {selectedPatient?.riskLevel || 'N/A'} / {Number(selectedPatient?.confidence || 0).toFixed(0)}%
                </strong>
              </div>
              <div className="detail-row">
                <span>Last Updated</span>
                <strong>
                  {selectedPatient?.updatedAt ? new Date(selectedPatient.updatedAt).toLocaleString() : 'Waiting for patient data'}
                </strong>
              </div>
            </div>
          </div>
          <div className="details-card">
            <h3>Realtime Voice Consultation</h3>
            <div className="screening-details">
              <div className="detail-row">
                <span>Patient ID</span>
                <strong>{selectedPatient?.patientId || 'N/A'}</strong>
              </div>
              <div className="detail-row">
                <span>Latest Risk</span>
                <strong style={{ color: getRiskColor(selectedPatient?.riskLevel) }}>{selectedPatient?.riskLevel || 'N/A'}</strong>
              </div>
              <div className="detail-row">
                <span>Language</span>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className="filter-select">
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="ta">Tamil</option>
                  <option value="te">Telugu</option>
                  <option value="mr">Marathi</option>
                </select>
              </div>
              <div className="detail-row">
                <span>Digital Twin (Live Overall Risk)</span>
                <strong>{digitalTwinRisk != null ? `${Number(digitalTwinRisk).toFixed(1)}%` : 'N/A'}</strong>
              </div>
            </div>
            <div className="consult-compose">
              <textarea
                value={voiceTranscript}
                onChange={(e) => setVoiceTranscript(e.target.value)}
                placeholder="Type what you spoke to patient. This will appear on patient dashboard in real time."
              />
              <div className="consult-actions">
                <button className="btn btn-secondary btn-glow" onClick={startConsultation} disabled={!selectedPatientId || !selectedPatientIsObjectId}>
                  Start Consultation Link
                </button>
                <button className="btn btn-primary btn-glow" onClick={sendLiveVoiceNote} disabled={!selectedPatientId || !selectedPatientIsObjectId || !voiceTranscript.trim() || sendingNote}>
                  <Send size={14} /> {sendingNote ? 'Sending...' : 'Send Live Voice Note'}
                </button>
                <button className="btn btn-secondary btn-glow" onClick={() => selectedPatientIsObjectId && navigate(`/digital-twin/${selectedPatientId}`)} disabled={!selectedPatientIsObjectId}>
                  Open Digital Twin
                </button>
              </div>
              {!selectedPatientIsObjectId && selectedPatientId ? (
                <div className="screening-message" style={{ marginTop: '0.6rem' }}>
                  This patient has a legacy ID format. Open main dashboard and relink patient profile for realtime voice actions.
                </div>
              ) : null}

              <div className="live-audio-section" style={{ marginTop: '1rem', padding: '1rem', backgroundColor: '#1e293b', borderRadius: '8px' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', color: '#e2e8f0' }}>Real-time Live Audio Call</h4>
                <div className="call-actions" style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  {!inCall ? (
                    <button className="btn btn-primary btn-glow" onClick={() => startLiveAudioCall()} disabled={!selectedPatientIsObjectId} style={{ backgroundColor: '#10b981' }}>
                      <Mic size={14} style={{ marginRight: '6px' }} /> Start Live Voice Call
                    </button>
                  ) : (
                    <button className="btn btn-primary btn-glow" onClick={endLiveAudioCall} style={{ backgroundColor: '#ef4444' }}>
                      End Call
                    </button>
                  )}
                  {inCall && <span className="live-indicator" style={{ color: '#ef4444', animation: 'pulse 2s infinite' }}>Live Streaming Audio...</span>}
                </div>
                <audio ref={remoteAudioRef} autoPlay />
              </div>
            </div>
          </div>

          <div className="details-card">
            <h3>Recently Sent Voice Notes</h3>
            {sentNotes.length === 0 ? (
              <p className="section-description">No live doctor voice notes sent in this session yet.</p>
            ) : (
              <div className="sent-notes-list">
                {sentNotes.map((note) => (
                  <div key={note._id} className="sent-note-item">
                    <div className="sent-note-meta">
                      <span>{note.language.toUpperCase()}</span>
                      <span>{new Date(note.createdAt).toLocaleString()}</span>
                    </div>
                    <div>{note.transcript}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="details-card">
            <h3>Live Text Thread (Doctor + Patient)</h3>
            {threadMessages.length === 0 ? (
              <p className="section-description">No live thread yet for this patient.</p>
            ) : (
              <div className="sent-notes-list">
                {threadMessages.map((msg) => (
                  <div key={msg._id} className={`sent-note-item ${msg.type === 'patient_reply' || msg.direction === 'inbound' ? 'from-patient' : 'from-doctor'}`}>
                    <div className="sent-note-meta">
                      <span>{msg.type === 'patient_reply' || msg.direction === 'inbound' ? 'Patient' : 'Doctor'}</span>
                      <span>{new Date(msg.createdAt).toLocaleString()}</span>
                    </div>
                    <div>{msg.transcript}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="screenings-section">
        <div className="section-card">
          <h2>Latest Real Voice Screening Data</h2>
          {voiceScreenings.length === 0 ? (
            <p className="no-data">No real patient screenings available yet.</p>
          ) : (
            <div className="screening-table">
              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Date</th>
                    <th>Language</th>
                    <th>Risk Score</th>
                    <th>Category</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {voiceScreenings.map((screening) => (
                    <tr key={screening._id}>
                      <td className="patient-id-cell">{screening.patientName || screening.patientId}</td>
                      <td>{new Date(screening.timestamp).toLocaleString()}</td>
                      <td className="language-badge">{screening.language.toUpperCase()}</td>
                      <td>{Math.round(Number(screening.riskAssessment?.riskScore || 0) * 100)}%</td>
                      <td>
                        <span className="risk-badge" style={{ backgroundColor: getRiskColor(screening.riskAssessment?.category) }}>
                          {screening.riskAssessment?.category || 'UNKNOWN'}
                        </span>
                      </td>
                      <td>
                        <span className={`status-badge ${screening.status}`}>{screening.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DoctorDashboard;
