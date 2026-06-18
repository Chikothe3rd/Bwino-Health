import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Loader2, MessageCircle } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { API_BASE_URL as API_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { 
  Clock, ChevronRight, ChevronLeft, 
  Activity, FileText, Send, CheckCircle 
} from 'lucide-react';



const VideoCall: React.FC = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isAudioOnly = searchParams.get('audioOnly') === 'true';
  
  const doctorId = location.state?.doctorId;
  const doctorName = location.state?.doctorName || 'Doctor';
  const doctorWhatsApp = location.state?.doctorWhatsApp;

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [peerConnected, setPeerConnected] = useState(false);
  const [isRinging, setIsRinging] = useState(false);
  const [callDeclined, setCallDeclined] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [showSidebar, setShowSidebar] = useState(true);
  const [patientDialing, setPatientDialing] = useState(false);

  // New Clinical States (for Doctor Sidebar)
  const { user } = useAuth();
  const { showToast } = useNotifications();
  const isDoctor = user?.role === 'DOCTOR';
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [patientVitals, setPatientVitals] = useState<{ label: string; value: string; unit: string }[]>([]);
  const [fetchedPatientName, setFetchedPatientName] = useState('');
  const [showPostCallModal, setShowPostCallModal] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const myVideo = useRef<HTMLVideoElement>(null);
  const previewVideo = useRef<HTMLVideoElement>(null);
  const userVideo = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  // Guard to prevent creating multiple peers
  const peerCreatedRef = useRef(false);
  // Track if we are the initiator (the one who sends the offer)
  const isInitiatorRef = useRef(false);

  const candidateQueueRef = useRef<RTCIceCandidateInit[]>([]);
  const dialingToneRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    dialingToneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/135/135-preview.mp3');
    dialingToneRef.current.loop = true;
    dialingToneRef.current.volume = 0.5;

    return () => {
      if (dialingToneRef.current) {
        dialingToneRef.current.pause();
      }
    };
  }, []);

  const ringDoctor = () => {
    if (!doctorId || !socketRef.current) return;
    setPatientDialing(true);
    dialingToneRef.current?.play().catch(e => console.warn('Dialing tone failed:', e));
    socketRef.current.emit('call-user', {
      doctorId,
      patientId: user?.id,
      patientName: user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : (user?.name || 'A Patient'),
      roomId: roomId
    });
  };

  const cancelDoctorRing = () => {
    if (doctorId && socketRef.current) {
      socketRef.current.emit('cancel-call', { doctorId });
    }
    if (dialingToneRef.current) {
      dialingToneRef.current.pause();
      dialingToneRef.current.currentTime = 0;
    }
    setPatientDialing(false);
  };

  // Sync remote stream to remote video element
  useEffect(() => {
    if (userVideo.current && remoteStream) {
      console.log('[WebRTC] Syncing remote stream to remote video element');
      userVideo.current.srcObject = remoteStream;
      userVideo.current.play().catch(err => {
        console.warn('[WebRTC] Remote video autoplay blocked:', err);
      });
    }
  }, [remoteStream, peerConnected]);

  // Stop dialing on connection
  useEffect(() => {
    if (peerConnected) {
      if (dialingToneRef.current) {
        dialingToneRef.current.pause();
        dialingToneRef.current.currentTime = 0;
      }
      setPatientDialing(false);
    }
  }, [peerConnected]);

  // Keep local stream synced to the active video element
  useEffect(() => {
    const currentStream = localStreamRef.current;
    if (!currentStream) return;
    // When not connected, show in preview; when connected, show in PIP
    if (!peerConnected && previewVideo.current) {
      previewVideo.current.srcObject = currentStream;
      previewVideo.current.play().catch(() => {});
    }
    if (myVideo.current) {
      myVideo.current.srcObject = currentStream;
      myVideo.current.play().catch(() => {});
    }
  }, [stream, peerConnected]);

  // Timer logic
  useEffect(() => {
    let interval: any;
    if (peerConnected) {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [peerConnected]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Audio Level Metering
  useEffect(() => {
    if (!stream) return;
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const source = audioContext.createMediaStreamSource(stream);
    const analyzer = audioContext.createAnalyser();
    analyzer.fftSize = 256;
    const bufferLength = analyzer.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    source.connect(analyzer);

    let animationId: number;
    const updateMeter = () => {
      analyzer.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) sum += dataArray[i];
      setAudioLevel(sum / bufferLength);
      animationId = requestAnimationFrame(updateMeter);
    };
    updateMeter();

    return () => {
      cancelAnimationFrame(animationId);
      audioContext.close();
    };
  }, [stream]);

  // Fetch Vitals and Consultation details if Doctor
  useEffect(() => {
    if (isDoctor && roomId) {
      const token = user?.token || localStorage.getItem('token');
      // 1. Fetch Consultation details (which includes patient profile and existing notes)
      fetch(`${API_URL}/consultations/${roomId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      .then(res => {
        if (!res.ok) throw new Error('Failed to fetch consultation');
        return res.json();
      })
      .then(data => {
        if (data) {
          if (data.medicalNotes?.content) {
            setNotes(data.medicalNotes.content);
          }
          if (data.patient) {
            setFetchedPatientName(`${data.patient.firstName} ${data.patient.lastName}`.trim());
          }
          const patientUserId = data.patient?.userId;
          if (patientUserId) {
            // 2. Fetch actual health metrics for the patient
            fetch(`${API_URL}/monitoring/metrics/${patientUserId}`, {
              headers: { 'Authorization': `Bearer ${token}` }
            })
            .then(res => res.json())
            .then(metrics => {
              if (Array.isArray(metrics)) {
                // Map metrics to vitals format
                const latestMetrics: { [key: string]: any } = {};
                metrics.forEach(m => {
                  if (!latestMetrics[m.type]) {
                    latestMetrics[m.type] = m;
                  }
                });

                const vitalsList = [
                  { 
                    label: 'Heart Rate', 
                    value: latestMetrics['HEART_RATE']?.value || latestMetrics['heart_rate']?.value || '72', 
                    unit: 'bpm' 
                  },
                  { 
                    label: 'Blood Pressure', 
                    value: latestMetrics['BLOOD_PRESSURE']?.value || latestMetrics['blood_pressure']?.value || '120/80', 
                    unit: 'mmHg' 
                  },
                  {
                    label: 'SPO2',
                    value: latestMetrics['SPO2']?.value || latestMetrics['spo2']?.value || '98',
                    unit: '%'
                  },
                  {
                    label: 'Temperature',
                    value: latestMetrics['TEMPERATURE']?.value || latestMetrics['temperature']?.value || '36.8',
                    unit: '°C'
                  }
                ];
                setPatientVitals(vitalsList);
              }
            })
            .catch(err => console.error('Error fetching vitals:', err));
          }
        }
      })
      .catch(err => console.error('Error fetching consultation:', err));
    }
  }, [isDoctor, roomId, user]);

  const iceServers = React.useMemo(() => ({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      ...(import.meta.env.VITE_TURN_URL ? [{
        urls: import.meta.env.VITE_TURN_URL,
        username: import.meta.env.VITE_TURN_USERNAME,
        credential: import.meta.env.VITE_TURN_PASSWORD,
      }] : []),
    ],
  }), []);

  /**
   * Create a single RTCPeerConnection for this session.
   * This function is guarded by peerCreatedRef to prevent duplicates.
   */
  const createPeer = useCallback((currentStream: MediaStream, socket: Socket): RTCPeerConnection => {
    // If a peer already exists, return it
    if (peerRef.current && peerCreatedRef.current) {
      return peerRef.current;
    }

    console.log('[WebRTC] Creating new RTCPeerConnection');
    const peer = new RTCPeerConnection(iceServers);
    peerCreatedRef.current = true;

    // Add all local tracks to the peer
    currentStream.getTracks().forEach((track) => {
      console.log(`[WebRTC] Adding local track: ${track.kind}`);
      peer.addTrack(track, currentStream);
    });

    // Handle incoming remote tracks
    peer.ontrack = (event) => {
      console.log(`[WebRTC] Received remote track: ${event.track.kind}, streams: ${event.streams.length}`);
      if (event.streams[0]) {
        setRemoteStream(event.streams[0]);
      } else {
        setRemoteStream(prev => {
          if (prev) {
            prev.addTrack(event.track);
            return prev;
          }
          return new MediaStream([event.track]);
        });
      }
      setPeerConnected(true);
    };

    // Handle ICE candidates
    peer.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('[WebRTC] Sending ICE candidate');
        socket.emit('ice-candidate', { roomId, candidate: event.candidate });
      }
    };

    // Monitor connection state changes
    peer.oniceconnectionstatechange = () => {
      console.log(`[WebRTC] ICE connection state: ${peer.iceConnectionState}`);
      switch (peer.iceConnectionState) {
        case 'connected':
        case 'completed':
          setPeerConnected(true);
          break;
        case 'disconnected':
          // Don't immediately set disconnected — give ICE time to recover
          console.log('[WebRTC] ICE disconnected, waiting for recovery...');
          break;
        case 'failed':
          console.log('[WebRTC] ICE failed, attempting restart...');
          // Attempt ICE restart
          if (isInitiatorRef.current) {
            peer.createOffer({ iceRestart: true }).then(offer => {
              return peer.setLocalDescription(offer);
            }).then(() => {
              if (peer.localDescription) {
                socket.emit('offer', { roomId, offer: peer.localDescription });
                console.log('[WebRTC] ICE restart offer sent');
              }
            }).catch(err => {
              console.error('[WebRTC] ICE restart failed:', err);
              setPeerConnected(false);
            });
          }
          break;
        case 'closed':
          setPeerConnected(false);
          break;
      }
    };

    peer.onconnectionstatechange = () => {
      console.log(`[WebRTC] Connection state: ${peer.connectionState}`);
      if (peer.connectionState === 'connected') {
        setPeerConnected(true);
      }
    };

    peerRef.current = peer;
    return peer;
  }, [roomId, iceServers]);

  /**
   * Main effect: set up socket, get media, handle signaling
   */
  useEffect(() => {
    if (!roomId) return;
    const token = user?.token || localStorage.getItem('token');
    if (!token) {
      console.warn('[VideoCall] No auth token available, skipping socket connection.');
      return;
    }
    
    const socketUrl = API_URL.replace(/\/api$/, '').replace(/\/api\/$/, '');
    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('[VideoCall] Socket connected, registering user...');
      socket.emit('register', { userId: user?.id, role: user?.role });
    });

    // Get local media first, then set up signaling
    navigator.mediaDevices.getUserMedia({ 
      video: !isAudioOnly ? { 
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user' 
      } : false, 
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      }
    })
      .then((currentStream) => {
        console.log('[Media] Got local stream, tracks:', currentStream.getTracks().map(t => `${t.kind}:${t.enabled}`));
        setStream(currentStream);
        localStreamRef.current = currentStream;

        // Assign local stream to the local video element
        if (myVideo.current) {
          myVideo.current.srcObject = currentStream;
          myVideo.current.play().catch(() => {});
        }

        const processCandidateQueue = async () => {
          console.log(`[WebRTC] Processing ${candidateQueueRef.current.length} queued ICE candidates`);
          while (candidateQueueRef.current.length > 0) {
            const candidate = candidateQueueRef.current.shift();
            if (candidate && peerRef.current) {
              try {
                await peerRef.current.addIceCandidate(new RTCIceCandidate(candidate));
              } catch (e) {
                console.error('[WebRTC] Error adding queued ICE candidate:', e);
              }
            }
          }
        };

        // Now join the room
        socket.emit('join-room', roomId);

        // Patient call is already initiated from the Doctors page before navigation.
        // The manual "Call Doctor Now" button in the UI serves as a fallback if needed.

        /**
         * When another user connects to the room, WE initiate the call (create offer).
         * This means we are the "initiator" / "polite peer".
         */
        socket.on('user-connected', async () => {
          console.log('[Signaling] user-connected received — creating offer');
          isInitiatorRef.current = true;
          try {
            const peer = createPeer(currentStream, socket);
            const offer = await peer.createOffer();
            await peer.setLocalDescription(offer);
            socket.emit('offer', { roomId, offer: peer.localDescription });
            console.log('[Signaling] Offer sent');
          } catch (err) {
            console.error('[Signaling] Error creating/sending offer:', err);
          }
        });

        /**
         * When we receive an offer, we are the "responder".
         * Create peer (if not already created), set remote description, create answer.
         */
        socket.on('offer', async (data: any) => {
          console.log('[Signaling] Received offer');
          isInitiatorRef.current = false;
          try {
            const peer = createPeer(currentStream, socket);
            
            // If we already have a remote description (ICE restart), handle it
            if (peer.signalingState === 'have-local-offer') {
              // We have a glare condition — both sides sent offers
              // As the non-initiator, we should rollback and accept the remote offer
              await peer.setLocalDescription({ type: 'rollback' } as any);
            }

            await peer.setRemoteDescription(new RTCSessionDescription(data.offer));
            await processCandidateQueue();

            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            socket.emit('answer', { roomId, answer: peer.localDescription });
            console.log('[Signaling] Answer sent');
          } catch (err) {
            console.error('[Signaling] Error handling offer:', err);
          }
        });

        /**
         * When we receive an answer to our offer.
         */
        socket.on('answer', async (data: any) => {
          console.log('[Signaling] Received answer');
          try {
            if (peerRef.current && peerRef.current.signalingState === 'have-local-offer') {
              await peerRef.current.setRemoteDescription(new RTCSessionDescription(data.answer));
              await processCandidateQueue();
              console.log('[Signaling] Remote description set from answer');
            } else {
              console.warn('[Signaling] Ignoring answer — peer state:', peerRef.current?.signalingState);
            }
          } catch (err) {
            console.error('[Signaling] Error setting answer:', err);
          }
        });

        /**
         * Handle incoming ICE candidates
         */
        socket.on('ice-candidate', async (data: any) => {
          try {
            if (data.candidate) {
              if (peerRef.current && peerRef.current.remoteDescription && peerRef.current.remoteDescription.type) {
                await peerRef.current.addIceCandidate(new RTCIceCandidate(data.candidate));
              } else {
                console.log('[WebRTC] Queueing incoming ICE candidate');
                candidateQueueRef.current.push(data.candidate);
              }
            }
          } catch (e) {
            console.warn('[WebRTC] ICE candidate error:', e);
          }
        });

        socket.on('ringing', () => {
          setIsRinging(true);
        });

        socket.on('call-declined', () => {
          setCallDeclined(true);
          if (dialingToneRef.current) {
            dialingToneRef.current.pause();
          }
          setPatientDialing(false);
          setTimeout(() => navigate('/consultations'), 3000);
        });

        socket.on('call-cancelled', () => {
          console.log('[Signaling] Doctor cancelled or declined the call');
          setCallDeclined(true);
          if (dialingToneRef.current) {
            dialingToneRef.current.pause();
          }
          setPatientDialing(false);
          setTimeout(() => navigate('/consultations'), 3000);
        });

        socket.on('call-accepted', () => {
          console.log('[Signaling] Call accepted by doctor');
          setPatientDialing(false);
          if (dialingToneRef.current) {
            dialingToneRef.current.pause();
          }
        });

        socket.on('user-disconnected', () => {
          console.log('[Signaling] Remote user disconnected');
          setRemoteStream(null);
          if (userVideo.current) userVideo.current.srcObject = null;
          setPeerConnected(false);
          // Close and reset peer so a new one can be created if someone reconnects
          if (peerRef.current) {
            peerRef.current.close();
            peerRef.current = null;
            peerCreatedRef.current = false;
          }
        });
      })
      .catch(err => {
        console.error("[Media] Camera/Mic access error:", err);
        showToast('error', 'Media Access Error', 'Could not access your camera or microphone. Please check your browser permissions and try again.');
      });

    return () => {
      if (doctorId && socket) {
        socket.emit('cancel-call', { doctorId });
      }
      socket.emit('end-call', { roomId });
      socket.disconnect();
      if (peerRef.current) {
        peerRef.current.close();
        peerRef.current = null;
        peerCreatedRef.current = false;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (dialingToneRef.current) {
        dialingToneRef.current.pause();
      }
    };
  }, [roomId, createPeer, navigate, isAudioOnly, doctorId, isDoctor, user]);

  const leaveCall = useCallback(() => {
    if (doctorId && socketRef.current) {
      socketRef.current.emit('cancel-call', { doctorId });
    }
    if (localStreamRef.current) localStreamRef.current.getTracks().forEach(track => track.stop());
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
      peerCreatedRef.current = false;
    }
    if (socketRef.current) {
      socketRef.current.emit('end-call', { roomId });
      socketRef.current.disconnect();
    }
    if (isDoctor) {
      setShowPostCallModal(true);
    } else {
      navigate('/consultations');
    }
  }, [roomId, navigate, doctorId, isDoctor]);

  const toggleMute = () => {
    if (stream) {
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const saveNotes = async () => {
    if (!notes.trim() || !roomId) return;
    setIsSaving(true);
    try {
      const token = user?.token || localStorage.getItem('token');
      await fetch(`${API_URL}/consultations/${roomId}/notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content: notes })
      });
      setIsSaving(false);
      showToast('success', 'Success', 'Note saved successfully.');
    } catch (e) { 
      console.error(e);
      setIsSaving(false); 
    }
  };

  return (
    <div style={{ height: '100vh', background: '#020617', position: 'relative', overflow: 'hidden', display: 'flex' }}>
      
      {/* Main Call Area */}
      <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column' }}>
        
        {/* Remote Video (Full Screen) */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a' }}>
          {isAudioOnly ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 32 }}>
               <div style={{ width: 160, height: 160, borderRadius: '50%', background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 20px 60px rgba(0,0,0,0.5)', border: '1px solid rgba(255,255,255,0.05)' }}>
                 <Mic size={64} color="#3b82f6" />
               </div>
               <div style={{ textAlign: 'center' }}>
                 <p style={{ color: '#fff', fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>Consultation in Progress</p>
                 <p style={{ color: '#94a3b8', fontSize: '1rem', marginTop: 8 }}>High-fidelity Audio Link Active</p>
               </div>
            </div>
          ) : (
            <video 
              ref={userVideo} 
              autoPlay 
              playsInline 
              style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
            />
          )}

          {/* Pre-call / Waiting overlay */}
          {!peerConnected && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(2, 6, 23, 0.95)', zIndex: 10, backdropFilter: 'blur(20px)' }}>
              
              <div style={{ maxWidth: 400, width: '100%', textAlign: 'center', padding: 40 }}>
                {/* Local video preview while waiting */}
                {!isAudioOnly && stream && (
                  <div style={{ width: 200, height: 150, borderRadius: 24, overflow: 'hidden', margin: '0 auto 32px', border: '2px solid rgba(22, 163, 74, 0.4)', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>
                    <video 
                      ref={previewVideo}
                      autoPlay 
                      playsInline 
                      muted 
                      style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} 
                    />
                  </div>
                )}

                {isAudioOnly || !stream ? (
                  <div style={{ position: 'relative', width: 120, height: 120, margin: '0 auto 32px' }}>
                    <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '4px solid #16a34a', borderTopColor: 'transparent', animation: 'spin 1.5s linear infinite' }} />
                    <div style={{ position: 'absolute', inset: 12, borderRadius: '50%', overflow: 'hidden', background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Video size={40} color="#16a34a" />
                    </div>
                  </div>
                ) : null}

                <h3 style={{ color: '#fff', fontSize: '2rem', fontWeight: 900, marginBottom: 12, letterSpacing: '-0.02em' }}>
                  {callDeclined ? 'Call Declined' : patientDialing ? 'Calling Doctor...' : isRinging ? 'Doctor is Ringing' : 'Pre-Call Check'}
                </h3>
                <p style={{ color: '#94a3b8', fontSize: '1.1rem', lineHeight: 1.6, marginBottom: 40 }}>
                  {callDeclined ? 'The doctor is unavailable at the moment. Redirecting...' : patientDialing ? `Ringing Dr. ${doctorName}...` : isRinging ? 'Connecting your secure medical link...' : 'Please ensure your camera and microphone are working correctly.'}
                </p>

                {!callDeclined && (
                   <div style={{ background: 'rgba(255,255,255,0.05)', borderRadius: 20, padding: 24, border: '1px solid rgba(255,255,255,0.1)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: stream ? '#16a34a' : '#ef4444' }} />
                        <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.9rem' }}>{stream ? 'Camera & Mic Ready' : 'Accessing Media...'}</span>
                      </div>
                      <div style={{ height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${Math.min(100, audioLevel * 2)}%`, background: '#16a34a', transition: 'width 0.1s' }} />
                      </div>

                      {/* Patient Call Trigger Button */}
                      {!isDoctor && doctorId && (
                        <div style={{ marginTop: 24 }}>
                          {patientDialing ? (
                            <button 
                              onClick={cancelDoctorRing}
                              style={{ width: '100%', padding: '14px', borderRadius: 14, background: '#ef4444', color: '#fff', border: 'none', fontWeight: 800, fontSize: '0.95rem', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 8px 16px rgba(239, 68, 68, 0.25)' }}
                            >
                              Cancel Call
                            </button>
                          ) : (
                            <button 
                              onClick={ringDoctor}
                              disabled={!stream}
                              style={{ width: '100%', padding: '14px', borderRadius: 14, background: '#16a34a', color: '#fff', border: 'none', fontWeight: 800, fontSize: '0.95rem', cursor: !stream ? 'not-allowed' : 'pointer', transition: 'all 0.2s', boxShadow: '0 8px 16px rgba(22, 163, 74, 0.25)' }}
                            >
                              📞 Call Doctor Now
                            </button>
                          )}
                        </div>
                      )}
                   </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Header Overlay */}
        <div style={{ position: 'absolute', top: 32, left: 32, right: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'center', zIndex: 20 }}>
           <div style={{ background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(16px)', padding: '10px 20px', borderRadius: 16, border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: peerConnected ? '#16a34a' : '#ef4444', boxShadow: peerConnected ? '0 0 15px #16a34a' : 'none' }}></div>
                <span style={{ color: '#fff', fontWeight: 800, fontSize: '0.85rem', letterSpacing: '0.05em' }}>{peerConnected ? 'SECURE LIVE' : 'CONNECTING'}</span>
              </div>
              {peerConnected && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, borderLeft: '1px solid rgba(255,255,255,0.2)', paddingLeft: 16 }}>
                  <Clock size={16} color="rgba(255,255,255,0.6)" />
                  <span style={{ color: '#fff', fontWeight: 700, fontSize: '0.9rem', fontFamily: 'monospace' }}>{formatTime(callDuration)}</span>
                </div>
              )}
           </div>
           
           <div style={{ display: 'flex', gap: 12 }}>
             {isDoctor && (
                <button onClick={() => setShowSidebar(!showSidebar)} style={{ background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', padding: '10px 18px', borderRadius: 14, cursor: 'pointer', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {showSidebar ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                  {showSidebar ? 'Hide Charts' : 'Show Patient Chart'}
                </button>
             )}
             <button onClick={leaveCall} style={{ background: 'rgba(239, 68, 68, 0.2)', backdropFilter: 'blur(12px)', border: '1px solid rgba(239, 68, 68, 0.3)', color: '#fca5a5', padding: '10px 20px', borderRadius: 14, cursor: 'pointer', fontWeight: 800 }}>Exit Room</button>
           </div>
        </div>

        {/* Local Video PIP — ALWAYS rendered so ref is available, visibility controlled by CSS */}
        {!isAudioOnly && (
          <div style={{ 
            position: 'absolute', 
            bottom: 140, 
            right: 32, 
            width: 240, 
            height: 160, 
            borderRadius: 24, 
            overflow: 'hidden', 
            border: '2px solid rgba(255,255,255,0.15)', 
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', 
            zIndex: 30, 
            background: '#000',
            // Only show PIP when peer is connected (before that, local video shows in waiting overlay)
            display: peerConnected ? 'block' : 'none',
          }}>
            <video ref={myVideo} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
            {isVideoOff && <div style={{ position: 'absolute', inset: 0, background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><VideoOff size={32} color="#475569" /></div>}
            <div style={{ position: 'absolute', bottom: 12, left: 12, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', color: '#fff', padding: '4px 10px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 700 }}>You</div>
            
            {/* Local Audio Meter */}
            <div style={{ position: 'absolute', bottom: 12, right: 12, width: 4, height: 20, background: 'rgba(255,255,255,0.2)', borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ position: 'absolute', bottom: 0, width: '100%', height: `${audioLevel}%`, background: '#16a34a', transition: 'height 0.1s' }} />
            </div>
          </div>
        )}

        {/* Floating Controls Bar */}
        <div style={{ position: 'absolute', bottom: 40, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 16, padding: '16px', background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(24px)', borderRadius: 40, border: '1px solid rgba(255,255,255,0.1)', zIndex: 40, boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
          <button onClick={toggleMute} style={{ width: 64, height: 64, borderRadius: '50%', border: 'none', background: isMuted ? '#ef4444' : 'rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'} onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}>
            {isMuted ? <MicOff size={28} /> : <Mic size={28} />}
          </button>
          
          {!isAudioOnly && (
            <button onClick={toggleVideo} style={{ width: 64, height: 64, borderRadius: '50%', border: 'none', background: isVideoOff ? '#ef4444' : 'rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'} onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}>
              {isVideoOff ? <VideoOff size={28} /> : <Video size={28} />}
            </button>
          )}

          <button onClick={leaveCall} style={{ width: 140, borderRadius: 32, border: 'none', background: '#ef4444', color: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, fontWeight: 800, fontSize: '1rem', boxShadow: '0 10px 20px rgba(239, 68, 68, 0.3)' }}>
            <PhoneOff size={24} /> <span>END</span>
          </button>

          {doctorWhatsApp && (
            <a href={`https://wa.me/${doctorWhatsApp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" style={{ width: 64, height: 64, borderRadius: '50%', background: '#25D366', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s', boxShadow: '0 10px 20px rgba(37, 211, 102, 0.3)' }} onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'} onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}>
              <MessageCircle size={28} fill="currentColor" />
            </a>
          )}
        </div>
      </div>

      {/* Clinical Sidebar (Doctor Only) */}
      {isDoctor && showSidebar && (
        <aside style={{ width: 400, background: '#fff', height: '100%', display: 'flex', flexDirection: 'column', borderLeft: '1px solid #e2e8f0', animation: 'slideInRight 0.4s cubic-bezier(0.16, 1, 0.3, 1)' }}>
          <div style={{ padding: '32px', borderBottom: '1px solid #f1f5f9' }}>
             <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 12 }}>
               <Activity size={24} color="#16a34a" /> Clinical Workspace {location.state?.patientName || fetchedPatientName ? ` - ${location.state?.patientName || fetchedPatientName}` : ''}
             </h3>
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto', padding: '32px', display: 'flex', flexDirection: 'column', gap: 32 }}>
            
            {/* Vitals Feed */}
            <div>
              <h4 style={{ margin: '0 0 16px 0', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Patient Vitals</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {(patientVitals.length > 0 ? patientVitals : [
                  { label: 'Heart Rate', value: '72', unit: 'bpm' },
                  { label: 'Blood Pressure', value: '120/80', unit: 'mmHg' },
                  { label: 'SPO2', value: '98', unit: '%' },
                  { label: 'Temperature', value: '36.8', unit: '°C' },
                ]).map((v, i) => (
                  <div key={i} style={{ background: '#f8fafc', padding: '16px', borderRadius: 16, border: '1px solid #f1f5f9' }}>
                    <p style={{ margin: '0 0 4px 0', fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>{v.label}</p>
                    <p style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, color: '#0f172a' }}>{v.value} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{v.unit}</span></p>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Consultation Notes */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <h4 style={{ margin: '0 0 16px 0', fontSize: '0.85rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: 8 }}>
                <FileText size={16} /> Consultation Notes
              </h4>
              <textarea 
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Start typing clinical observations..."
                style={{ flex: 1, width: '100%', minHeight: 200, padding: '20px', borderRadius: 20, border: '1.5px solid #e2e8f0', fontSize: '1rem', fontFamily: 'inherit', outline: 'none', transition: 'border-color 0.2s', resize: 'none' }}
                onFocus={e => e.currentTarget.style.borderColor = '#16a34a'}
                onBlur={e => e.currentTarget.style.borderColor = '#e2e8f0'}
              />
              <button 
                onClick={saveNotes}
                disabled={isSaving || !notes.trim()}
                style={{ marginTop: 16, width: '100%', padding: '16px', borderRadius: 16, background: '#16a34a', color: '#fff', border: 'none', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, cursor: 'pointer', transition: 'all 0.2s' }}
              >
                {isSaving ? <Loader2 size={18} className="spinner" /> : <Send size={18} />}
                {isSaving ? 'Saving Observations...' : 'Save Consultation Note'}
              </button>
              {/* Success Indicator */}
              {!isSaving && !notes && (
                <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', color: '#16a34a', fontSize: '0.85rem', fontWeight: 700 }}>
                  <CheckCircle size={14} /> Notes sync to patient record
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {showPostCallModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(15, 23, 42, 0.8)', backdropFilter: 'blur(16px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{
            background: '#fff', borderRadius: 32, padding: 40, width: '90%', maxWidth: 480,
            textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
            display: 'flex', flexDirection: 'column', gap: 20
          }}>
            <div style={{
              width: 80, height: 80, borderRadius: '50%',
              background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#16a34a', margin: '0 auto'
            }}>
              <CheckCircle size={40} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', margin: '0 0 8px 0' }}>Consultation Ended</h3>
              <p style={{ color: '#4b5563', fontSize: '0.95rem', lineHeight: 1.5, margin: 0 }}>
                Would you like to write clinical notes or issue a prescription for this patient before returning to your dashboard?
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', marginTop: 8 }}>
              <button
                onClick={() => navigate('/doctor/dashboard')}
                style={{
                  width: '100%', padding: '14px', borderRadius: 14,
                  background: '#0f172a', color: '#fff', border: 'none',
                  fontWeight: 800, fontSize: '0.95rem', cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
              >
                📝 Write Note / Prescribe
              </button>
              <button
                onClick={() => navigate('/doctor/dashboard')}
                style={{
                  width: '100%', padding: '14px', borderRadius: 14,
                  background: '#f1f5f9', color: '#4b5563', border: 'none',
                  fontWeight: 800, fontSize: '0.95rem', cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
              >
                Go to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .spinner { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes slideInRight { from { transform: translateX(100%); } to { transform: translateX(0); } }
      `}</style>
    </div>
  );
};

export default VideoCall;
