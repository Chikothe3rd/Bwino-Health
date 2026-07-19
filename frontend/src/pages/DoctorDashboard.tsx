import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Stethoscope,
  User, RefreshCw, MessageCircle, Zap, Shield, Calendar, Settings, Clock, ClipboardList, Video, Trash2,
  Activity, TrendingUp, Search, Plus, ChevronRight, Sun, Moon, Sunset, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { io, Socket } from 'socket.io-client';
import { motion, AnimatePresence } from 'framer-motion';
import { API_BASE_URL as API_URL } from '../config/api';
import { useNotifications } from '../context/NotificationContext';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

/* ─── Drawer Component ─── */
const Drawer: React.FC<{ isOpen: boolean, onClose: () => void, title: React.ReactNode, children: React.ReactNode, width?: number, centered?: boolean }> = ({ isOpen, onClose, title, children, width = 500, centered = false }) => {
    if (!isOpen) return null;
    return (
      <div className="dd-drawer-overlay" style={{ justifyContent: centered ? 'center' : 'flex-end', alignItems: centered ? 'center' : 'stretch' }}>
        <div className="dd-drawer-backdrop" onClick={onClose} />
        <div className={`dd-drawer-panel ${centered ? 'dd-drawer-centered' : 'dd-drawer-slide'}`} style={{ maxWidth: width, width: centered ? '90%' : '100%', borderRadius: centered ? '24px' : '0px', maxHeight: centered ? '90vh' : '100%', height: centered ? 'auto' : '100%' }}>
          <div className="dd-drawer-header">
            <h3 className="dd-drawer-title">{title}</h3>
            <button onClick={onClose} className="dd-drawer-close"><X size={16} /></button>
          </div>
          <div className="dd-drawer-body">
            {children}
          </div>
        </div>
      </div>
    );
  };

/* ─── Helpers ─── */
const getRiskStyles = (riskLevel: string) => {
  switch (riskLevel) {
    case 'CRITICAL':
      return { borderColor: '#fca5a5', bgColor: 'linear-gradient(135deg, #fffdfd 0%, #fff5f5 100%)', accentColor: '#dc2626', badgeBg: '#fef2f2', badgeColor: '#991b1b', shadow: '0 12px 28px rgba(220, 38, 38, 0.1)' };
    case 'WARNING':
      return { borderColor: '#fde68a', bgColor: 'linear-gradient(135deg, #fffbeb 0%, #fffbeb 100%)', accentColor: '#d97706', badgeBg: '#fef9c3', badgeColor: '#854d0e', shadow: '0 12px 28px rgba(217, 119, 6, 0.1)' };
    default:
      return { borderColor: '#e2e8f0', bgColor: '#ffffff', accentColor: '#3b82f6', badgeBg: '#eff6ff', badgeColor: '#1d4ed8', shadow: '0 12px 28px rgba(59, 130, 246, 0.05)' };
  }
};

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return { text: 'Good Morning', icon: <Sun size={22} />, gradient: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)' };
  if (hour < 17) return { text: 'Good Afternoon', icon: <Sunset size={22} />, gradient: 'linear-gradient(135deg, #fed7aa 0%, #fdba74 100%)' };
  return { text: 'Good Evening', icon: <Moon size={22} />, gradient: 'linear-gradient(135deg, #c7d2fe 0%, #a5b4fc 100%)' };
};

const getInitials = (name?: string) => {
  if (!name) return 'DR';
  const clean = name.replace(/^(dr\.?\s*)/i, '').trim();
  const parts = clean.split(' ');
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.substring(0, 2).toUpperCase();
};

const cardStagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } }
};

const cardItem = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' as const } }
};

/* ─── AnimatedNumber ─── */
const AnimatedNumber: React.FC<{ value: number }> = ({ value }) => {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (value === 0) { setDisplay(0); return; }
    let start = 0;
    const step = Math.ceil(value / 20);
    const timer = setInterval(() => {
      start += step;
      if (start >= value) { setDisplay(value); clearInterval(timer); }
      else setDisplay(start);
    }, 30);
    return () => clearInterval(timer);
  }, [value]);
  return <>{display}</>;
};

/* ═══════════════════════════════════════════════════════════════════
   DOCTOR DASHBOARD
   ═══════════════════════════════════════════════════════════════════ */
const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useNotifications();
  const greeting = getGreeting();

  // Incoming Call State
  const [incomingCall, setIncomingCall] = useState<{ patientId: string; patientName: string; callerSocketId: string; roomId?: string } | null>(null);
  const ringingToneRef = useRef<HTMLAudioElement | null>(null);

  const [isOnline, setIsOnline] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [scheduledConsultations, setScheduledConsultations] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<Record<string, any[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  
  const [passportToken, setPassportScannerToken] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scannedPatient, setScannedPatient] = useState<any | null>(null);

  const [writingNoteFor, setWritingNoteFor] = useState<{asgnId: string, patientName: string} | null>(null);
  const [noteContent, setNoteContent] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isDraftingNote, setIsDraftingNote] = useState(false);

  // Doctor Intelligence
  const [followUpQueue, setFollowUpQueue] = useState<any[]>([]);
  const [viewingPrescriptionsFor, setViewingPrescriptionsFor] = useState<{patientId: string, patientName: string} | null>(null);
  const [prescriptionHistory, setPrescriptionHistory] = useState<any[]>([]);
  const [isLoadingPrescHistory, setIsLoadingPrescHistory] = useState(false);
  const [aiDraftContent, setAiDraftContent] = useState('');
  
  const [briefingFor, setBriefingFor] = useState<{patientId: string, patientName: string} | null>(null);
  const [briefingContent, setBriefingContent] = useState('');
  const [isLoadingBriefing, setIsLoadingBriefing] = useState(false);
  
  const [chartFor, setChartFor] = useState<{patientId: string, patientName: string, asgnId: string} | null>(null);

  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [specialization, setSpecialization] = useState<string>('General Practitioner');
  const [whatsappMissing, setWhatsappMissing] = useState(false);
  
  const [issuingPrescriptionFor, setIssuingPrescriptionFor] = useState<{patientId: string, patientName: string, asgnId: string, patientUserId: string} | null>(null);
  const [meds, setMeds] = useState([{ name: '', dosage: '', frequency: '', duration: '' }]);
  const [prescNotes, setPrescNotes] = useState('');
  const [isSavingPresc, setIsSavingPresc] = useState(false);

  const [availabilitySlots, setAvailabilitySlots] = useState<any[]>([]);
  const [isAddingSlot, setIsAddingSlot] = useState(false);
  const [newSlotStart, setNewSlotStart] = useState('');
  const [newSlotEnd, setNewSlotEnd] = useState('');

  const [activeTab, setActiveTab] = useState<'monitoring' | 'scheduling'>('monitoring');
  const [schedulingSubTab, setSchedulingSubTab] = useState<'upcoming' | 'history'>('upcoming');
  const [pharmacies, setPharmacies] = useState<any[]>([]);
  const [selectedPharmacyId, setSelectedPharmacyId] = useState('');

  const [searchPatientQuery, setSearchPatientQuery] = useState('');
  const [matchingPatients, setMatchingPatients] = useState<any[]>([]);
  const [isSearchingPatients, setIsSearchingPatients] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const [highlightedAssignmentId, setHighlightedAssignmentId] = useState<string | null>(null);

  /* ─── Data Fetching ─── */
  const fetchData = useCallback(async (silent = false) => {
    if (!user || user.role !== 'DOCTOR') return;
    if (silent) setIsRefreshing(true);
      try {
        const [asgnRes, profRes, slotRes, schedRes, followUpRes] = await Promise.all([
          fetch(`${API_URL}/monitoring/doctor/${user.id}`, { headers: { Authorization: `Bearer ${user.token}` } }),
          fetch(`${API_URL}/users/profile`, { headers: { Authorization: `Bearer ${user.token}` } }),
          fetch(`${API_URL}/scheduling/my-slots`, { headers: { Authorization: `Bearer ${user.token}` } }),
          fetch(`${API_URL}/scheduling/doctor-consultations`, { headers: { Authorization: `Bearer ${user.token}` } }),
          fetch(`${API_URL}/monitoring/follow-up`, { headers: { Authorization: `Bearer ${user.token}` } })
        ]);

        if (asgnRes.ok) {
          const data = await asgnRes.json();
          setAssignments(data);
          const metricPairs = await Promise.all(data.map(async (asgn: any) => {
            const patientUserId = asgn.patient?.userId || asgn.patientId;
            const mRes = await fetch(`${API_URL}/monitoring/metrics/${patientUserId}`, { headers: { Authorization: `Bearer ${user.token}` } });
            return [asgn.patientId, mRes.ok ? await mRes.json() : []];
          }));
          setMetrics(Object.fromEntries(metricPairs));
        }
        if (profRes.ok) {
          const profData = await profRes.json();
          setWhatsappMissing(!profData.doctorProfile?.whatsappNumber);
          if (profData.doctorProfile?.profilePicture) setProfilePicture(profData.doctorProfile.profilePicture);
          if (profData.doctorProfile?.specialization) setSpecialization(profData.doctorProfile.specialization);
        }
        if (slotRes.ok) setAvailabilitySlots(await slotRes.json());
        if (schedRes.ok) setScheduledConsultations(await schedRes.json());
        if (followUpRes.ok) setFollowUpQueue(await followUpRes.json());
        
        const actualPharmRes = await fetch(`${API_URL}/pharmacy/all`, { headers: { Authorization: `Bearer ${user.token}` } });
        if (actualPharmRes.ok) setPharmacies(await actualPharmRes.json());
      } catch (err) { console.error('Data fetch error', err); }
      finally { setIsLoading(false); setIsRefreshing(false); }
  }, [user]);

  const handleSearchPatients = async (query: string) => {
    setSearchPatientQuery(query);
    if (!query.trim()) { setMatchingPatients([]); return; }
    setIsSearchingPatients(true);
    try {
      const res = await fetch(`${API_URL}/monitoring/patients?query=${encodeURIComponent(query)}`, { headers: { Authorization: `Bearer ${user?.token}` } });
      if (res.ok) setMatchingPatients(await res.json());
    } catch (err) { console.error('Error searching patients:', err); }
    finally { setIsSearchingPatients(false); }
  };

  const handleAssignPatient = async (patientUserId: string) => {
    try {
      const res = await fetch(`${API_URL}/monitoring/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
        body: JSON.stringify({ patientId: patientUserId, doctorId: user?.id })
      });
      if (res.ok) { showToast('success', 'Patient Assigned', 'The patient is now under your active remote monitoring.'); setSearchPatientQuery(''); setMatchingPatients([]); fetchData(true); }
      else alert('Failed to assign patient. Patient may already be monitored.');
    } catch (err) { console.error('Error assigning patient:', err); alert('Failed to assign patient due to connection error.'); }
  };

  useEffect(() => {
    if (!user || user.role !== 'DOCTOR') return;
    fetchData();
    const pollInterval = setInterval(() => fetchData(true), 30000);
    ringingToneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    ringingToneRef.current.loop = true;
    ringingToneRef.current.volume = 0.6;
    socketRef.current = io(API_URL.replace('/api', ''), { auth: { token: user.token }, transports: ['websocket'] });
    socketRef.current.on('connect', () => { socketRef.current?.emit('register', { userId: user.id, role: user.role }); });
    socketRef.current.on('patient-update', (data: any) => { showToast('success', 'Patient Update', `Patient ${data.patientName} has logged a new ${data.type}.`); fetchData(true); });
    socketRef.current.on('inventory-updated', () => fetchData(true));
    socketRef.current.on('profile-updated', () => fetchData(true));
    socketRef.current.on('consultation-updated', () => fetchScheduledConsultations());
    socketRef.current.on('incoming-call', (data: { patientId: string; patientName: string; callerSocketId: string; roomId?: string }) => { setIncomingCall(data); ringingToneRef.current?.play().catch(e => console.warn('Ringing tone failed:', e)); });
    socketRef.current.on('call-cancelled', () => { setIncomingCall(null); if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; } });
    return () => { socketRef.current?.disconnect(); clearInterval(pollInterval); if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.token]);

  const handleAcceptCall = () => {
    if (!incomingCall || !socketRef.current) return;
    if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
    socketRef.current.emit('accept-call', { callerSocketId: incomingCall.callerSocketId, roomId: incomingCall.roomId });
  };

  const handleRejectCall = () => {
    if (!incomingCall || !socketRef.current) return;
    if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
    socketRef.current.emit('reject-call', { callerSocketId: incomingCall.callerSocketId });
    setIncomingCall(null);
  };

  useEffect(() => {
    if (!socketRef.current) return;
    const handleCallAccepted = (data: { roomId: string; patientId?: string; patientName?: string }) => {
      setIncomingCall(null);
      if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
      navigate(`/video/${data.roomId}`, { state: { patientName: data.patientName || incomingCall?.patientName } });
    };
    socketRef.current.on('call-accepted', handleCallAccepted);
    return () => { socketRef.current?.off('call-accepted', handleCallAccepted); };
  }, [navigate, incomingCall]);

  const dashboardStats = useMemo(() => {
    const confirmed = scheduledConsultations.filter((c) => c.status === 'CONFIRMED').length;
    const openSlots = availabilitySlots.filter((slot) => !slot.isBooked).length;
    const patientUpdates = Object.values(metrics).reduce((sum, list) => sum + list.length, 0);
    return { confirmed, openSlots, patientUpdates };
  }, [availabilitySlots, metrics, scheduledConsultations]);

  const patientMetricsGrouped = useMemo(() => {
    const list = metrics[chartFor?.patientId || ''] || [];
    const groups: Record<string, any[]> = {};
    list.forEach((m: any) => {
      if (!groups[m.type]) groups[m.type] = [];
      let val = parseFloat(m.value);
      let val2: number | undefined;
      if (m.type === 'Blood Pressure') {
        const parts = m.value.split('/');
        if (parts.length === 2) { val = parseFloat(parts[0]); val2 = parseFloat(parts[1]); }
      }
      groups[m.type].push({ date: new Date(m.measuredAt || m.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' }), timestamp: new Date(m.measuredAt || m.createdAt).getTime(), v: isNaN(val) ? 0 : val, v2: val2, rawValue: m.value });
    });
    Object.keys(groups).forEach(k => { groups[k].sort((a, b) => a.timestamp - b.timestamp); });
    return groups;
  }, [metrics, chartFor]);

  const fetchScheduledConsultations = async () => {
    try {
      const schedRes = await fetch(`${API_URL}/scheduling/doctor-consultations`, { headers: { Authorization: `Bearer ${user?.token}` } });
      if (schedRes.ok) setScheduledConsultations(await schedRes.json());
    } catch (err) { console.error('Data fetch error', err); }
  };

  const confirmConsultation = async (id: string) => {
    try {
      const res = await fetch(`${API_URL}/scheduling/consultations/${id}/confirm`, { method: 'POST', headers: { Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' } });
      if (res.ok) fetchScheduledConsultations();
    } catch (err) { console.error(err); }
  };

  const cancelConsultation = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      const res = await fetch(`${API_URL}/scheduling/consultations/${id}/cancel`, { method: 'POST', headers: { Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ reason: 'Doctor cancelled' }) });
      if (res.ok) fetchScheduledConsultations();
    } catch (err) { console.error(err); }
  };

  const toggleOnline = () => {
    const newState = !isOnline;
    setIsOnline(newState);
    if (newState) socketRef.current?.connect();
    else socketRef.current?.disconnect();
  };

  const handleScanPassport = async () => {
    if (!passportToken.trim()) return;
    setIsScanning(true);
    try {
      const res = await fetch(`${API_URL}/health-vault/passport/${passportToken}`, { headers: { Authorization: `Bearer ${user?.token}` } });
      if (res.ok) setScannedPatient(await res.json());
      else alert('Invalid or expired Health Passport token.');
    } catch (err) { console.error(err); }
    finally { setIsScanning(false); }
  };

  const openNoteDrawer = (asgnId: string, patientName: string) => { setWritingNoteFor({ asgnId, patientName }); setNoteContent(''); setAiDraftContent(''); };

  const fetchPrescriptionHistory = async (patientId: string) => {
    setIsLoadingPrescHistory(true);
    try {
      const res = await fetch(`${API_URL}/prescriptions/patient-history/${patientId}`, { headers: { Authorization: `Bearer ${user?.token}` } });
      if (res.ok) setPrescriptionHistory(await res.json());
      else setPrescriptionHistory([]);
    } catch (err) { console.error(err); setPrescriptionHistory([]); }
    finally { setIsLoadingPrescHistory(false); }
  };

  const handleAddNote = async () => {
    if (!writingNoteFor || !noteContent.trim()) return;
    setIsSavingNote(true);
    try {
      const res = await fetch(`${API_URL}/monitoring/note`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` }, body: JSON.stringify({ assignmentId: writingNoteFor.asgnId, content: noteContent }) });
      if (res.ok) { setWritingNoteFor(null); setNoteContent(''); setAiDraftContent(''); showToast('success', 'Clinical note saved', 'The patient record has been updated.'); fetchData(true); }
    } catch (err) { console.error(err); }
    finally { setIsSavingNote(false); }
  };

  const handleAutoDraft = async () => {
    if (!writingNoteFor) return;
    setIsDraftingNote(true);
    try {
      const res = await fetch(`${API_URL}/monitoring/note/ai-draft`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` }, body: JSON.stringify({ assignmentId: writingNoteFor.asgnId }) });
      if (res.ok) { const data = await res.json(); setAiDraftContent(data.draft); }
    } catch (err) { console.error(err); }
    finally { setIsDraftingNote(false); }
  };

  const handleFetchBriefing = async (patientId: string, patientName: string) => {
    setBriefingFor({ patientId, patientName }); setIsLoadingBriefing(true); setBriefingContent('');
    try {
      const res = await fetch(`${API_URL}/ai/briefing/${patientId}`, { headers: { Authorization: `Bearer ${user?.token}` } });
      if (res.ok) setBriefingContent(await res.text());
      else setBriefingContent("Unable to generate briefing.");
    } catch (err) { setBriefingContent("Error fetching briefing."); }
    finally { setIsLoadingBriefing(false); }
  };

  const handleAddSlot = async () => {
    if (!newSlotStart || !newSlotEnd) return;
    setIsAddingSlot(true);
    try {
      const res = await fetch(`${API_URL}/scheduling/slots`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` }, body: JSON.stringify({ startTime: newSlotStart, endTime: newSlotEnd }) });
      if (res.ok) { const slot = await res.json(); setAvailabilitySlots([...availabilitySlots, slot]); setNewSlotStart(''); setNewSlotEnd(''); }
    } catch (err) { console.error(err); }
    finally { setIsAddingSlot(false); }
  };

  const handleDeleteSlot = async (slotId: string) => {
    try {
      const res = await fetch(`${API_URL}/scheduling/slots/${slotId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${user?.token}` } });
      if (res.ok) { setAvailabilitySlots(availabilitySlots.filter(s => s.id !== slotId)); showToast('success', 'Slot removed', 'The availability slot has been deleted.'); }
      else { const err = await res.json().catch(() => ({})); showToast('error', 'Cannot delete slot', err.message || 'This slot could not be deleted.'); }
    } catch (err) { console.error(err); }
  };

  const handleResolveFollowUp = async (assignmentId: string) => {
    if (!window.confirm('Are you sure you want to mark this follow-up as resolved?')) return;
    try {
      const res = await fetch(`${API_URL}/monitoring/resolve/${assignmentId}`, { method: 'POST', headers: { Authorization: `Bearer ${user?.token}` } });
      if (res.ok) { showToast('success', 'Follow-up Resolved', 'The patient issue has been marked resolved.'); fetchData(true); }
      else showToast('error', 'Error', 'Failed to resolve follow-up.');
    } catch (err) { console.error(err); showToast('error', 'Error', 'Connection error.'); }
  };

  const handleMedChange = (idx: number, field: string, value: string) => { const newMeds = [...meds]; (newMeds[idx] as any)[field] = value; setMeds(newMeds); };
  const handleAddMed = () => setMeds([...meds, { name: '', dosage: '', frequency: '', duration: '' }]);
  const handleRemoveMed = (idx: number) => setMeds(meds.filter((_, i) => i !== idx));

  const handleIssuePrescription = async () => {
    if (!issuingPrescriptionFor || meds.some(m => !m.name)) return;
    setIsSavingPresc(true);
    try {
      const res = await fetch(`${API_URL}/prescriptions`, { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` }, 
        body: JSON.stringify({ patientUserId: issuingPrescriptionFor.patientUserId, medications: meds, instructions: prescNotes, pharmacyId: selectedPharmacyId || undefined }) 
      });
      if (res.ok) { 
        setIssuingPrescriptionFor(null); setMeds([{ name: '', dosage: '', frequency: '', duration: '' }]); setPrescNotes(''); setSelectedPharmacyId('');
        showToast('success', 'Prescription issued', 'The prescription is now available to the patient and pharmacy network.'); fetchData(true);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast('error', 'Prescription failed', err?.message || 'Could not issue prescription. Please try again.');
      }
    } catch (err) { console.error(err); showToast('error', 'Network error', 'Could not reach the server.'); }
    finally { setIsSavingPresc(false); }
  };

  /* ═══════════════════════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════════════════════ */
  return (
    <div className="dd-shell">
      
      {/* WhatsApp Warning */}
      {whatsappMissing && (
        <motion.div className="dd-whatsapp-alert" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="dd-whatsapp-alert-left">
            <div className="dd-whatsapp-icon"><MessageCircle size={22} fill="currentColor" /></div>
            <div>
              <h4>WhatsApp Fallback Missing!</h4>
              <p>Set up your WhatsApp number so patients can reach you if the video network drops.</p>
            </div>
          </div>
          <button onClick={() => navigate('/profile/edit')} className="dd-btn-warning">Setup Now</button>
        </motion.div>
      )}

      {/* ── Incoming Call Modal ── */}
      <AnimatePresence>
        {incomingCall && (
          <motion.div className="dd-call-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div className="dd-call-modal" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: 'spring', damping: 20 }}>
              <div className="dd-call-avatar">
                <Video size={44} />
              </div>
              <div>
                <h2>Incoming Call</h2>
                <p><strong>{incomingCall.patientName || 'A Patient'}</strong> is calling you</p>
              </div>
              <div className="dd-call-actions">
                <button onClick={handleRejectCall} className="dd-call-decline">Decline</button>
                <button onClick={handleAcceptCall} className="dd-call-accept"><Video size={20} /> Accept</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── DRAWERS (Clinical Notes, Prescriptions, Briefing, etc.) ── */}
      {/* Clinical Notes Drawer */}
      <Drawer isOpen={!!writingNoteFor} onClose={() => setWritingNoteFor(null)} title={`Clinical Notes: ${writingNoteFor?.patientName}`} width={aiDraftContent ? 900 : 560} centered={true}>
        <div style={{ display: 'flex', gap: aiDraftContent ? 24 : 0, flexDirection: aiDraftContent ? 'row' : 'column' }}>
          {aiDraftContent && (
            <div className="dd-note-col">
              <div className="dd-note-col-header">
                <span className="dd-ai-label"><Zap size={14} /> AI SOAP Draft</span>
                <button onClick={() => setNoteContent(aiDraftContent)} className="dd-btn-copy">Copy to Editor →</button>
              </div>
              <div className="dd-note-preview">{aiDraftContent}</div>
            </div>
          )}
          <div className="dd-note-col">
            <span className="dd-note-editor-label">Clinical Note (Editable)</span>
            <textarea value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder="Type clinical observations, assessment details, plans..." className="dd-textarea" />
          </div>
        </div>
        <div className="dd-note-actions">
          {!aiDraftContent && (
            <button onClick={handleAutoDraft} disabled={isDraftingNote} className="dd-btn-ai">
              {isDraftingNote ? <RefreshCw className="dd-spinner" size={18} /> : <Zap size={18} />} Auto-draft with AI
            </button>
          )}
          <button onClick={handleAddNote} disabled={isSavingNote || !noteContent.trim()} className="dd-btn-dark">
            {isSavingNote ? 'Saving...' : 'Approve and Save Clinical Notes'}
          </button>
        </div>
      </Drawer>

      {/* Prescription History Drawer */}
      <Drawer isOpen={!!viewingPrescriptionsFor} onClose={() => setViewingPrescriptionsFor(null)} title={<><ClipboardList size={20} color="#16a34a" /> Prescription History: {viewingPrescriptionsFor?.patientName}</>} width={600}>
        {isLoadingPrescHistory ? (
          <div className="dd-center-msg"><RefreshCw className="dd-spinner" size={32} /><p>Loading history...</p></div>
        ) : prescriptionHistory.length === 0 ? (
          <div className="dd-center-msg">No prescriptions found for this patient.</div>
        ) : (
          <div className="dd-stack-lg">
            {prescriptionHistory.map((p) => (
              <div key={p.id} className="dd-presc-card">
                <div className="dd-presc-header">
                  <div>
                    <span className="dd-presc-date">Issued: {new Date(p.createdAt).toLocaleDateString()}</span>
                    <div className="dd-presc-by">By: {p.consultation?.doctor ? `Dr. ${p.consultation.doctor.lastName}` : 'System'}</div>
                  </div>
                  <span className={`dd-badge ${p.status === 'DISPENSED' ? 'dd-badge-green' : 'dd-badge-amber'}`}>{p.status}</span>
                </div>
                <div className="dd-presc-meds">
                  {Array.isArray(p.medications) && p.medications.map((med: any, i: number) => (
                    <div key={i} className="dd-presc-med-row">
                      <span className="dd-fw-700">{med.name}</span>
                      <span className="dd-text-muted">{med.dosage} • {med.frequency} • {med.duration}</span>
                    </div>
                  ))}
                </div>
                {p.instructions && <div className="dd-presc-instructions"><strong>Instructions:</strong> {p.instructions}</div>}
              </div>
            ))}
          </div>
        )}
      </Drawer>

      {/* E-Prescription Drawer */}
      <Drawer isOpen={!!issuingPrescriptionFor} onClose={() => setIssuingPrescriptionFor(null)} title={<><Stethoscope size={20} color="#16a34a" /> E-Prescription</>} width={620} centered={true}>
        <div className="dd-stack-md">
          {meds.map((med, idx) => (
            <div key={idx} className="dd-med-row">
              <input value={med.name} onChange={e => handleMedChange(idx, 'name', e.target.value)} placeholder="Medication" className="dd-input" />
              <input value={med.dosage} onChange={e => handleMedChange(idx, 'dosage', e.target.value)} placeholder="Dosage" className="dd-input" />
              <input value={med.frequency} onChange={e => handleMedChange(idx, 'frequency', e.target.value)} placeholder="Freq" className="dd-input" />
              <input value={med.duration} onChange={e => handleMedChange(idx, 'duration', e.target.value)} placeholder="Dur" className="dd-input" />
              <button onClick={() => handleRemoveMed(idx)} className="dd-btn-remove-med">×</button>
            </div>
          ))}
          <button onClick={handleAddMed} className="dd-btn-add-med"><Plus size={14} /> Add Med</button>
        </div>
        <textarea value={prescNotes} onChange={e => setPrescNotes(e.target.value)} placeholder="Instructions..." className="dd-textarea dd-mt-md" style={{ height: 100 }} />
        <div className="dd-mt-lg">
          <label className="dd-label">Target Pharmacy (Optional)</label>
          <select value={selectedPharmacyId} onChange={e => setSelectedPharmacyId(e.target.value)} className="dd-select">
            <option value="">Broadcast to All Pharmacies</option>
            {pharmacies.map(p => <option key={p.id} value={p.id}>{p.name} ({p.address?.substring(0, 20)}...)</option>)}
          </select>
        </div>
        <button onClick={handleIssuePrescription} disabled={isSavingPresc || meds.some(m => !m.name)} className="dd-btn-primary dd-btn-full dd-mt-lg">
          {isSavingPresc ? 'Issuing...' : 'Issue Prescription'}
        </button>
      </Drawer>

      {/* AI Briefing Drawer */}
      <Drawer isOpen={!!briefingFor} onClose={() => setBriefingFor(null)} title={<><Zap size={20} color="#f59e0b" /> AI Briefing: {briefingFor?.patientName}</>}>
        {(() => {
          const notes = scheduledConsultations.find(c => c.patientId === briefingFor?.patientId && c.patientNotes)?.patientNotes;
          return notes ? (
            <div className="dd-symptom-box">
              <strong>Pre-Consultation Symptoms</strong>
              <p>"{notes}"</p>
            </div>
          ) : null;
        })()}
        <div className="dd-briefing-body">
          {isLoadingBriefing ? <div className="dd-center-msg"><RefreshCw className="dd-spinner" size={32} /><p>Analyzing...</p></div> : <div className="dd-briefing-text">{briefingContent}</div>}
        </div>
      </Drawer>

      {/* Health Passport Drawer */}
      <Drawer isOpen={!!scannedPatient} onClose={() => setScannedPatient(null)} title={<><Shield size={20} color="#16a34a" /> Health Passport Result</>} width={700}>
        <div className="dd-passport-patient">
          <div className="dd-passport-avatar">{scannedPatient?.patient?.firstName[0]}</div>
          <div>
            <h2>{scannedPatient?.patient?.firstName} {scannedPatient?.patient?.lastName}</h2>
            <p>{scannedPatient?.patient?.gender} • {scannedPatient?.patient?.ageGroup}</p>
          </div>
        </div>
        <div className="dd-passport-summary">
          <h4>AI Medical Summary</h4>
          <p>{scannedPatient?.summary}</p>
        </div>
        <div className="dd-stack-xl">
          <div>
            <h4 className="dd-section-title">External Records</h4>
            <div className="dd-stack-sm">{(scannedPatient?.records || []).map((r: any, i: number) => (
              <div key={i} className="dd-record-item"><div className="dd-fw-700">{r.title}</div><div className="dd-text-sm dd-text-muted">{r.category} • {new Date(r.createdAt).toLocaleDateString()}</div></div>
            ))}</div>
          </div>
          <div>
            <h4 className="dd-section-title">Consultation History</h4>
            <div className="dd-stack-sm">{(scannedPatient?.consultations || []).map((c: any, i: number) => (
              <div key={i} className="dd-record-item"><div className="dd-fw-700">{c.doctor}</div><div className="dd-text-sm dd-text-muted">{new Date(c.date).toLocaleDateString()}</div><div className="dd-text-sm" style={{ marginTop: 8 }}>{c.notes}</div></div>
            ))}</div>
          </div>
        </div>
      </Drawer>

      {/* Patient Chart Drawer */}
      <Drawer isOpen={!!chartFor} onClose={() => setChartFor(null)} title={<><Activity size={20} color="#3b82f6" /> Patient Chart: {chartFor?.patientName}</>} width={600}>
        <div className="dd-stack-lg">
          {Object.keys(patientMetricsGrouped).length === 0 ? (
            <p className="dd-center-msg">No vitals recorded for this patient.</p>
          ) : (
            Object.entries(patientMetricsGrouped).map(([type, list]) => {
              const latest = list[list.length - 1];
              return (
                <div key={type} className="dd-chart-card">
                  <div className="dd-chart-header">
                    <div>
                      <h4 className="dd-chart-type">{type}</h4>
                      <div className="dd-chart-value">{latest.rawValue}</div>
                    </div>
                    <span className="dd-text-sm dd-text-muted">Latest: {latest.date}</span>
                  </div>
                  {list.length > 1 && (
                    <div style={{ height: 120, width: '100%', marginTop: 12 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={list} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                          <defs>
                            <linearGradient id={`gradient-${type}`} x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2}/>
                              <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="date" fontSize={9} tickLine={false} axisLine={false} tick={{ fill: '#94a3b8' }} />
                          <YAxis fontSize={9} tickLine={false} axisLine={false} tick={{ fill: '#94a3b8' }} />
                          <Tooltip contentStyle={{ borderRadius: 8, fontSize: '0.8rem', fontWeight: 700 }} />
                          <Area type="monotone" dataKey="v" stroke="#22c55e" strokeWidth={2.5} fill={`url(#gradient-${type})`} />
                          {type === 'Blood Pressure' && <Area type="monotone" dataKey="v2" stroke="#3b82f6" strokeWidth={2.5} fill="none" />}
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <div className="dd-chart-logs">
                    <span className="dd-chart-logs-label">Historical Logs:</span>
                    <div className="dd-stack-xs">
                      {list.slice().reverse().slice(0, 5).map((m, idx) => (
                        <div key={idx} className="dd-chart-log-row">
                          <span>{m.rawValue}</span>
                          <span className="dd-text-muted">{m.date}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Drawer>

      {/* ═══════════════════════════════════════════════════════════
         MAIN DASHBOARD CONTENT
         ═══════════════════════════════════════════════════════════ */}
      
      {/* Hero Header */}
      <motion.header className="dd-hero" initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <div className="dd-hero-left">
          <div className="dd-hero-avatar-container">
            {profilePicture ? (
              <img src={profilePicture} alt={user?.name} className="dd-hero-avatar-img" />
            ) : (
              <div className="dd-hero-avatar-fallback">{getInitials(user?.name)}</div>
            )}
            <div className={`dd-hero-avatar-status-badge ${isOnline ? 'online' : 'offline'}`} />
          </div>
          <div className="dd-hero-identity">
            <div className="dd-hero-date-badge">
              {greeting.icon}
              <span>{greeting.text} • {new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}</span>
            </div>
            <h1 className="dd-hero-name">Dr. {user?.name?.split(' ')[1] || user?.name || 'Specialist'}</h1>
            <div className="dd-hero-badges-row">
              <span className="dd-hero-badge verified"><Shield size={12} fill="currentColor" /> Verified Practitioner</span>
              <span className="dd-hero-badge dept">{specialization}</span>
            </div>
          </div>
        </div>
        <div className="dd-hero-right">
          <div className="dd-clinical-toolbar">
            <div className="dd-toolbar-group">
              <span className="dd-toolbar-label">Clinical Status</span>
              <button onClick={toggleOnline} className={`dd-status-segmented-pill ${isOnline ? 'online' : 'offline'}`} aria-label={`Toggle online state. Current: ${isOnline ? 'Online' : 'Offline'}`}>
                <span className="dd-status-indicator-dot" />
                <span className="dd-status-toggle-text">{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
              </button>
            </div>
            <div className="dd-toolbar-divider" />
            <div className="dd-toolbar-actions">
              <button onClick={() => fetchData(true)} disabled={isRefreshing} className="dd-toolbar-btn action-refresh" title="Synchronize Patient Records">
                <RefreshCw className={isRefreshing ? 'dd-spinner' : ''} size={15} />
                <span>Sync</span>
              </button>
              <button onClick={() => navigate('/profile/edit')} className="dd-toolbar-btn action-profile" title="Configure Profile Settings">
                <Settings size={15} />
                <span>Settings</span>
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Stat Cards */}
      <motion.section className="dd-stats" variants={cardStagger} initial="hidden" animate="show">
        {[
          { label: 'Monitored Patients', value: assignments.length, icon: <User size={22} />, gradient: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', textColor: '#fff', labelColor: '#94a3b8', iconBg: 'rgba(34, 197, 94, 0.15)', iconColor: '#4ade80' },
          { label: 'Confirmed Visits', value: dashboardStats.confirmed, icon: <Calendar size={22} />, gradient: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)', textColor: '#065f46', labelColor: '#047857', iconBg: 'rgba(22, 163, 74, 0.15)', iconColor: '#16a34a' },
          { label: 'Open Slots', value: dashboardStats.openSlots, icon: <Clock size={22} />, gradient: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)', textColor: '#1e3a5f', labelColor: '#2563eb', iconBg: 'rgba(37, 99, 235, 0.12)', iconColor: '#3b82f6' },
          { label: 'Recent Vitals', value: dashboardStats.patientUpdates, icon: <TrendingUp size={22} />, gradient: 'linear-gradient(135deg, #fefce8 0%, #fef9c3 100%)', textColor: '#713f12', labelColor: '#a16207', iconBg: 'rgba(245, 158, 11, 0.12)', iconColor: '#f59e0b' },
        ].map((stat, i) => (
          <motion.div key={i} className="dd-stat-card" style={{ background: stat.gradient }} variants={cardItem}>
            <div className="dd-stat-icon" style={{ background: stat.iconBg, color: stat.iconColor }}>{stat.icon}</div>
            <span className="dd-stat-label" style={{ color: stat.labelColor }}>{stat.label}</span>
            <strong className="dd-stat-value" style={{ color: stat.textColor }}><AnimatedNumber value={stat.value} /></strong>
          </motion.div>
        ))}
      </motion.section>

      {/* Quick Action Cards */}
      <motion.div className="dd-quick-grid" variants={cardStagger} initial="hidden" animate="show">
        <motion.div className="dd-quick-card dd-quick-dark" variants={cardItem}>
          <div className="dd-quick-glow" />
          <h3><Shield size={20} color="#4ade80" /> Passport Scanner</h3>
          <p>Scan a patient's Health Passport token to view their clinical history and AI summary.</p>
          <div className="dd-quick-input-row">
            <input type="text" placeholder="Enter token..." value={passportToken} onChange={e => setPassportScannerToken(e.target.value)} className="dd-input-dark" />
            <button onClick={handleScanPassport} disabled={isScanning || !passportToken} className="dd-btn-primary-sm">{isScanning ? '...' : 'Scan'}</button>
          </div>
        </motion.div>

        <motion.div className="dd-quick-card" variants={cardItem}>
          <h3><User size={20} color="#3b82f6" /> Patient Queue</h3>
          <p>You have {assignments.length} patients under active remote monitoring.</p>
          <button onClick={() => setActiveTab('monitoring')} className="dd-btn-light">Open Monitoring Hub <ChevronRight size={16} /></button>
        </motion.div>

        <motion.div className="dd-quick-card" variants={cardItem}>
          <h3><Calendar size={20} color="#f97316" /> Schedule</h3>
          <p>{scheduledConsultations.length} appointments booked for your upcoming sessions.</p>
          <button onClick={() => setActiveTab('scheduling')} className="dd-btn-light dd-btn-warm">View Appointments <ChevronRight size={16} /></button>
        </motion.div>
      </motion.div>

      {/* Tab Navigation */}
      <div className="dd-tabs">
        {['monitoring', 'scheduling'].map(t => (
          <button key={t} onClick={() => setActiveTab(t as any)} className={`dd-tab ${activeTab === t ? 'active' : ''}`}>
            {t === 'monitoring' ? <Activity size={16} /> : <Calendar size={16} />}
            {t.charAt(0).toUpperCase() + t.slice(1)}
            {activeTab === t && <motion.div className="dd-tab-indicator" layoutId="tab-indicator" transition={{ type: 'spring', stiffness: 400, damping: 30 }} />}
          </button>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className={`dd-content-grid ${activeTab === 'monitoring' ? 'with-sidebar' : ''}`}>
        <div>
          <AnimatePresence mode="wait">
          {activeTab === 'monitoring' && (
            <motion.div key="monitoring" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.3 }} className="dd-stack-xl">
              {/* Patient Search */}
              <div className="dd-panel">
                <h3 className="dd-panel-title"><Search size={20} color="#16a34a" /> Add Patient to Remote Monitoring</h3>
                <p className="dd-panel-desc">Search patients by name or ID to monitor them directly from your dashboard.</p>
                <div className="dd-search-wrapper">
                  <input type="text" placeholder="Search patient to monitor (e.g. John, Mary)..." value={searchPatientQuery} onChange={e => handleSearchPatients(e.target.value)} className="dd-input-search" />
                  {isSearchingPatients && <div className="dd-search-spinner"><RefreshCw className="dd-spinner" size={18} color="#16a34a" /></div>}
                </div>
                {matchingPatients.length > 0 && (
                  <div className="dd-search-results">
                    {matchingPatients.map(p => (
                      <div key={p.id} className="dd-search-result-item">
                        <div>
                          <strong>{p.firstName} {p.lastName}</strong>
                          <span>ID: BWH-{p.userId.slice(0, 6).toUpperCase()} • {p.gender} • {p.ageGroup}</span>
                        </div>
                        <button onClick={() => handleAssignPatient(p.userId)} className="dd-btn-primary-sm">Monitor</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Follow-Up Queue */}
              {!isLoading && followUpQueue.length > 0 && (
                <div className="dd-panel">
                  <h3 className="dd-panel-title"><Zap size={20} color="#f59e0b" /> Prioritized Follow-Up Queue</h3>
                  <p className="dd-panel-desc">Patients ranked by clinical risk level, staleness of vitals, and time since last note.</p>
                  <motion.div className="dd-followup-grid" variants={cardStagger} initial="hidden" animate="show">
                    {followUpQueue.slice(0, 3).map(item => {
                      const theme = getRiskStyles(item.riskLevel);
                      return (
                        <motion.div
                          key={item.assignmentId}
                          className="dd-followup-card"
                          variants={cardItem}
                          whileHover={{ y: -4, boxShadow: theme.shadow, borderColor: theme.accentColor }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => { const el = document.getElementById(`patient-card-${item.assignmentId}`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); setHighlightedAssignmentId(item.assignmentId); setTimeout(() => setHighlightedAssignmentId(null), 3000); } }}
                          style={{ borderColor: theme.borderColor, background: theme.bgColor }}
                        >
                          <div className="dd-followup-card-accent" style={{ background: theme.accentColor }} />
                          <div className="dd-followup-card-body">
                            <div className="dd-followup-card-header">
                              <strong>{item.patientName}</strong>
                              <span className="dd-badge" style={{ background: theme.badgeBg, color: theme.badgeColor }}>Urgency: {item.urgencyScore}</span>
                            </div>
                            <p className="dd-followup-reason" style={{ color: theme.accentColor }}>{item.reason}</p>
                            <div className="dd-followup-meta">
                              {item.lastMetricDate && <span>Last Vitals: {new Date(item.lastMetricDate).toLocaleDateString()}</span>}
                              {item.lastNoteDate && <span>Last Note: {new Date(item.lastNoteDate).toLocaleDateString()}</span>}
                            </div>
                          </div>
                          <div className="dd-followup-actions">
                            <button onClick={(e) => { e.stopPropagation(); openNoteDrawer(item.assignmentId, item.patientName); }} className="dd-btn-sm dd-btn-dark-sm">Write Note</button>
                            <button onClick={(e) => { e.stopPropagation(); setIssuingPrescriptionFor({ asgnId: item.assignmentId, patientId: item.patientId, patientName: item.patientName, patientUserId: item.patientUserId }); }} className="dd-btn-sm dd-btn-green-sm">Prescribe</button>
                            <button onClick={(e) => { e.stopPropagation(); handleResolveFollowUp(item.assignmentId); }} className="dd-btn-sm dd-btn-blue-sm">Resolve</button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </motion.div>
                </div>
              )}

              {/* Patient Monitoring Cards */}
              {isLoading ? (
                <div className="dd-center-msg"><RefreshCw className="dd-spinner" size={32} /></div>
              ) : assignments.length === 0 ? (
                <div className="dd-empty-state">
                  <User size={34} />
                  <strong>No monitored patients yet</strong>
                  <span>Accepted calls and monitoring assignments will appear here.</span>
                </div>
              ) : (
                <motion.div className="dd-stack-lg" variants={cardStagger} initial="hidden" animate="show">
                  {assignments.map(asgn => {
                    const queueItem = followUpQueue.find(q => q.patientId === asgn.patientId);
                    const isHighlighted = highlightedAssignmentId === asgn.id;
                    const queueTheme = queueItem ? getRiskStyles(queueItem.riskLevel) : null;
                    return (
                      <motion.div
                        key={asgn.id}
                        id={`patient-card-${asgn.id}`}
                        className={`dd-patient-card ${isHighlighted ? 'highlighted' : ''}`}
                        variants={cardItem}
                        style={{ borderColor: isHighlighted ? '#22c55e' : (queueTheme ? queueTheme.borderColor : undefined) }}
                      >
                        {queueTheme && <div className="dd-patient-accent" style={{ background: queueTheme.accentColor }} />}
                        <div className="dd-patient-header">
                          <div>
                            <div className="dd-patient-name-row">
                              <h3>{asgn.patient?.firstName} {asgn.patient?.lastName}</h3>
                              {queueItem && <span className="dd-badge" style={{ background: queueTheme ? queueTheme.badgeBg : '#f1f5f9', color: queueTheme ? queueTheme.badgeColor : '#475569' }}>{queueItem.riskLevel}</span>}
                            </div>
                            <p className="dd-patient-since">Monitoring started {new Date(asgn.createdAt).toLocaleDateString()}</p>
                            {queueItem && queueItem.flags && queueItem.flags.length > 0 && (
                              <div className="dd-patient-flags">
                                {queueItem.flags.map((flag: string, idx: number) => <span key={idx} className="dd-flag">{flag}</span>)}
                              </div>
                            )}
                          </div>
                          <div className="dd-patient-actions">
                            <button onClick={() => setChartFor({ asgnId: asgn.id, patientId: asgn.patientId, patientName: `${asgn.patient?.firstName} ${asgn.patient?.lastName}` })} className="dd-action-btn dd-action-blue">Chart</button>
                            <button onClick={() => { setViewingPrescriptionsFor({ patientId: asgn.patientId, patientName: `${asgn.patient?.firstName} ${asgn.patient?.lastName}` }); fetchPrescriptionHistory(asgn.patientId); }} className="dd-action-btn dd-action-purple">Prescriptions</button>
                            <button onClick={() => handleFetchBriefing(asgn.patientId, `${asgn.patient?.firstName} ${asgn.patient?.lastName}`)} className="dd-action-btn dd-action-amber"><Zap size={14} /> Briefing</button>
                            <button onClick={() => openNoteDrawer(asgn.id, `${asgn.patient?.firstName} ${asgn.patient?.lastName}`)} className="dd-action-btn dd-action-slate">Note</button>
                            <button onClick={() => navigate(`/video/${asgn.id}`)} className="dd-action-btn dd-action-green"><Video size={14} /> Call</button>
                            <button onClick={() => setIssuingPrescriptionFor({ asgnId: asgn.id, patientId: asgn.patientId, patientName: `${asgn.patient?.firstName} ${asgn.patient?.lastName}`, patientUserId: asgn.patient?.userId || '' })} className="dd-action-btn dd-action-emerald">Prescribe</button>
                          </div>
                        </div>
                        <div className="dd-patient-metrics">
                          {(metrics[asgn.patientId] || []).slice(0, 3).map((m: any, i: number) => (
                            <div key={i} className="dd-metric-chip">
                              <div className="dd-metric-type">{m.type}</div>
                              <div className="dd-metric-val">{m.value}</div>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </motion.div>
          )}

          {activeTab === 'scheduling' && (
            <motion.div key="scheduling" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.3 }} className="dd-stack-xl">
              {/* Availability */}
              <div className="dd-panel">
                <h3 className="dd-panel-title"><Clock size={20} color="#3b82f6" /> Manage Availability</h3>
                <div className="dd-slot-form">
                  <input type="datetime-local" value={newSlotStart} onChange={e => setNewSlotStart(e.target.value)} className="dd-input" />
                  <input type="datetime-local" value={newSlotEnd} onChange={e => setNewSlotEnd(e.target.value)} className="dd-input" />
                  <button onClick={handleAddSlot} disabled={isAddingSlot} className="dd-btn-dark"><Plus size={16} /> Open Slot</button>
                </div>
                <div className="dd-slot-grid">
                  {availabilitySlots.map(s => (
                    <div key={s.id} className="dd-slot-item">
                      <div>
                        <div className="dd-fw-700">{new Date(s.startTime).toLocaleDateString()}</div>
                        <div className="dd-text-sm dd-text-muted">{new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                      </div>
                      <div className="dd-slot-right">
                        <span className={`dd-slot-status ${s.isBooked ? 'booked' : 'open'}`}>{s.isBooked ? 'BOOKED' : 'OPEN'}</span>
                        {!s.isBooked && <button onClick={() => handleDeleteSlot(s.id)} title="Delete slot" className="dd-btn-icon-danger"><Trash2 size={14} /></button>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Appointments */}
              <div className="dd-panel">
                <div className="dd-panel-header-row">
                  <h3 className="dd-panel-title" style={{ marginBottom: 0 }}>Appointments</h3>
                  <div className="dd-sub-tabs">
                    <button onClick={() => setSchedulingSubTab('upcoming')} className={`dd-sub-tab ${schedulingSubTab === 'upcoming' ? 'active' : ''}`}>Upcoming</button>
                    <button onClick={() => setSchedulingSubTab('history')} className={`dd-sub-tab ${schedulingSubTab === 'history' ? 'active' : ''}`}>History</button>
                  </div>
                </div>

                {schedulingSubTab === 'upcoming' ? (
                  <div className="dd-stack-md">
                    {scheduledConsultations.filter(c => c.status === 'SCHEDULED' || c.status === 'CONFIRMED' || c.status === 'ACCEPTED').length > 0 ? (
                      scheduledConsultations.filter(c => c.status === 'SCHEDULED' || c.status === 'CONFIRMED' || c.status === 'ACCEPTED').map(c => (
                        <div key={c.id} className="dd-appt-card">
                          <div>
                            <h4>{c.patient?.firstName} {c.patient?.lastName}</h4>
                            {c.patientNotes && <p className="dd-appt-symptoms"><strong>Symptoms:</strong> {c.patientNotes}</p>}
                            <p className="dd-appt-date">{new Date(c.scheduledFor).toLocaleString()}</p>
                            <span className={`dd-badge ${c.status === 'CONFIRMED' ? 'dd-badge-green' : 'dd-badge-amber'}`}>{c.status || 'SCHEDULED'}</span>
                          </div>
                          <div className="dd-appt-actions">
                            {c.status !== 'CONFIRMED' && <button onClick={() => confirmConsultation(c.id)} className="dd-action-btn dd-action-blue">Confirm</button>}
                            <button onClick={() => cancelConsultation(c.id)} className="dd-action-btn dd-action-red">Cancel</button>
                            <button onClick={() => navigate(`/video/${c.videoRoomId || c.id}`, { state: { patientName: `${c.patient?.firstName || ''} ${c.patient?.lastName || ''}`.trim() } })} className="dd-btn-dark-sm">Join</button>
                            <button onClick={() => setIssuingPrescriptionFor({ asgnId: c.id, patientId: c.patientId, patientName: `${c.patient?.firstName} ${c.patient?.lastName}`, patientUserId: c.patient?.userId || c.patient?.user?.id || '' })} className="dd-action-btn dd-action-emerald">Prescribe</button>
                            <button onClick={() => setWritingNoteFor({ asgnId: c.id, patientName: `${c.patient?.firstName} ${c.patient?.lastName}` })} className="dd-action-btn dd-action-slate">Notes</button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="dd-empty-state compact"><Calendar size={30} /><strong>No upcoming appointments</strong><span>Confirmed and pending appointments will appear here.</span></div>
                    )}
                  </div>
                ) : (
                  <div className="dd-stack-md">
                    {scheduledConsultations.filter(c => c.status === 'COMPLETED' || c.status === 'CANCELLED').length > 0 ? (
                      scheduledConsultations.filter(c => c.status === 'COMPLETED' || c.status === 'CANCELLED').map(c => (
                        <div key={c.id} className="dd-appt-card">
                          <div>
                            <h4>{c.patient?.firstName} {c.patient?.lastName}</h4>
                            {c.patientNotes && <p className="dd-appt-symptoms"><strong>Symptoms:</strong> {c.patientNotes}</p>}
                            <p className="dd-appt-date">{new Date(c.scheduledFor).toLocaleString()}</p>
                            <span className={`dd-badge ${c.status === 'COMPLETED' ? 'dd-badge-green' : 'dd-badge-red'}`}>{c.status || 'CANCELLED'}</span>
                          </div>
                          <div className="dd-appt-actions">
                            <button onClick={() => { setViewingPrescriptionsFor({ patientId: c.patientId, patientName: `${c.patient?.firstName} ${c.patient?.lastName}` }); fetchPrescriptionHistory(c.patientId); }} className="dd-action-btn dd-action-emerald">View Prescriptions</button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="dd-empty-state compact"><Calendar size={30} /><strong>No history found</strong><span>Cancelled and completed consultations will appear here.</span></div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          )}
          </AnimatePresence>
        </div>

        {/* Sidebar */}
        {activeTab === 'monitoring' && (
          <motion.aside className="dd-sidebar" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}>
            <div className="dd-sidebar-card dd-sidebar-hours">
              <h4><Clock size={18} color="#4ade80" /> Consultation Hours</h4>
              <div className="dd-hours-list">
                {(() => {
                  try {
                    const hours = JSON.parse(user?.consultationHours || '{}');
                    const activeDays = Object.entries(hours).filter(([_, cfg]: any) => cfg.active);
                    if (activeDays.length === 0) return <p className="dd-text-sm dd-text-muted">No hours set yet. Update in profile.</p>;
                    return activeDays.map(([day, cfg]: any) => (
                      <div key={day} className="dd-hours-row">
                        <span className="dd-fw-700">{day}</span>
                        <span>{cfg.start} - {cfg.end}</span>
                      </div>
                    ));
                  } catch(e) { 
                    return <p className="dd-text-sm">{user?.consultationHours || 'Not set'}</p>; 
                  }
                })()}
              </div>
              <button onClick={() => navigate('/profile/edit')} className="dd-btn-sidebar">Update Hours</button>
            </div>

            <div className="dd-sidebar-card">
              <h4>Clinical Tools</h4>
              <div className="dd-tools-list">
                {['Drug Reference', 'Triage Guide', 'Lab Codes', 'Referrals'].map((t, i) => (
                  <button key={i} className="dd-tool-btn">{t} <ChevronRight size={14} /></button>
                ))}
              </div>
            </div>

            <div className="dd-sidebar-card">
              <h4>Activity</h4>
              <div className="dd-activity-list">
                {assignments.slice(0, 3).map((a, i) => (
                  <div key={i} className="dd-activity-item">
                    <div className="dd-activity-dot" />
                    <div>
                      <p className="dd-fw-700">Patient Active</p>
                      <p className="dd-text-sm dd-text-muted">{a.patient?.firstName}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.aside>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════
         STYLES
         ═══════════════════════════════════════════════════════════ */}
      <style>{`
        /* ── Shell ── */
        .dd-shell { max-width: 1280px; margin: 0 auto; padding: 32px 24px; display: flex; flex-direction: column; gap: 28px; background: #f8fafc; min-height: calc(100vh - 64px); }

        /* ── Spinner ── */
        .dd-spinner { animation: ddSpin 0.9s linear infinite; }
        @keyframes ddSpin { to { transform: rotate(360deg); } }
        @keyframes pulseRing { 0% { box-shadow: 0 0 0 0 rgba(22,163,74,0.4); } 70% { box-shadow: 0 0 0 12px rgba(22,163,74,0); } 100% { box-shadow: 0 0 0 0 rgba(22,163,74,0); } }

        /* ── Drawer ── */
        .dd-drawer-overlay { position: fixed; inset: 0; z-index: 9999; display: flex; }
        .dd-drawer-backdrop { position: absolute; inset: 0; background: rgba(15,23,42,0.4); backdrop-filter: blur(8px); }
        .dd-drawer-panel { position: relative; background: #fff; display: flex; flex-direction: column; overflow: hidden; box-shadow: -20px 0 50px rgba(0,0,0,0.12); }
        .dd-drawer-slide { animation: ddSlideLeft 0.35s cubic-bezier(0.16,1,0.3,1); }
        .dd-drawer-centered { animation: ddScaleIn 0.35s cubic-bezier(0.16,1,0.3,1); }
        @keyframes ddSlideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }
        @keyframes ddScaleIn { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .dd-drawer-header { padding: 20px 28px; border-bottom: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; }
        .dd-drawer-title { margin: 0; font-weight: 800; font-size: 1.15rem; display: flex; align-items: center; gap: 10px; color: #0f172a; }
        .dd-drawer-close { background: #f1f5f9; border: 1px solid #e2e8f0; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; color: #475569; transition: all 0.2s; }
        .dd-drawer-close:hover { background: #e2e8f0; color: #0f172a; }
        .dd-drawer-body { flex: 1; overflow-y: auto; padding: 28px; }

        /* ── WhatsApp Alert ── */
        .dd-whatsapp-alert { background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border: 1.5px solid #fcd34d; border-radius: 20px; padding: 20px 28px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
        .dd-whatsapp-alert-left { display: flex; align-items: center; gap: 16px; }
        .dd-whatsapp-icon { background: #f59e0b; width: 48px; height: 48px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; }
        .dd-whatsapp-alert h4 { margin: 0; color: #92400e; font-weight: 800; }
        .dd-whatsapp-alert p { margin: 4px 0 0; color: #b45309; font-size: 0.88rem; font-weight: 600; }
        .dd-btn-warning { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: #fff; border: none; padding: 12px 24px; border-radius: 14px; font-weight: 800; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(245,158,11,0.3); }
        .dd-btn-warning:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(245,158,11,0.4); }

        /* ── Incoming Call ── */
        .dd-call-overlay { position: fixed; inset: 0; z-index: 99999; background: rgba(15,23,42,0.7); backdrop-filter: blur(16px); display: flex; align-items: center; justify-content: center; }
        .dd-call-modal { background: #fff; border-radius: 32px; padding: 48px; width: 90%; max-width: 440px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 24px; box-shadow: 0 25px 60px -12px rgba(0,0,0,0.3); }
        .dd-call-avatar { width: 100px; height: 100px; border-radius: 50%; background: linear-gradient(135deg, #f0fdf4, #dcfce7); display: flex; align-items: center; justify-content: center; color: #16a34a; box-shadow: 0 0 0 12px rgba(22,163,74,0.1); animation: pulseRing 1.5s infinite; }
        .dd-call-modal h2 { font-size: 1.75rem; font-weight: 900; margin-bottom: 4px; color: #0f172a; }
        .dd-call-modal p { color: #475569; font-size: 1.05rem; margin: 0; }
        .dd-call-actions { display: flex; gap: 16px; width: 100%; }
        .dd-call-decline { flex: 1; padding: 16px; border-radius: 16px; background: #fee2e2; color: #ef4444; border: none; font-weight: 800; font-size: 1rem; cursor: pointer; transition: background 0.2s; }
        .dd-call-decline:hover { background: #fca5a5; }
        .dd-call-accept { flex: 1; padding: 16px; border-radius: 16px; background: linear-gradient(135deg, #16a34a, #059669); color: #fff; border: none; font-weight: 800; font-size: 1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-shadow: 0 10px 24px -6px rgba(22,163,74,0.4); transition: all 0.2s; }
        .dd-call-accept:hover { transform: translateY(-1px); }

        /* ── Hero ── */
        .dd-hero { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 24px; background: #ffffff; padding: 24px 32px; border-radius: 20px; border: 1px solid #e2e8f0; box-shadow: 0 4px 20px rgba(15,23,42,0.03); }
        .dd-hero-left { display: flex; align-items: center; gap: 20px; }
        .dd-hero-avatar-container { position: relative; width: 68px; height: 68px; flex-shrink: 0; }
        .dd-hero-avatar-img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; border: 2.5px solid #10b981; }
        .dd-hero-avatar-fallback { width: 100%; height: 100%; border-radius: 50%; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.3rem; border: 2.5px solid #ffffff; box-shadow: 0 0 0 2.5px #10b981; }
        .dd-hero-avatar-status-badge { position: absolute; bottom: 0; right: 0; width: 14px; height: 14px; border-radius: 50%; border: 2.5px solid #ffffff; transition: background 0.3s; }
        .dd-hero-avatar-status-badge.online { background: #22c55e; box-shadow: 0 0 10px rgba(34, 197, 94, 0.4); }
        .dd-hero-avatar-status-badge.offline { background: #94a3b8; }
        
        .dd-hero-identity { display: flex; flex-direction: column; }
        .dd-hero-date-badge { display: flex; align-items: center; gap: 6px; font-size: 0.8rem; font-weight: 700; color: #64748b; margin-bottom: 3px; text-transform: uppercase; letter-spacing: 0.5px; }
        .dd-hero-name { font-size: 1.85rem; font-weight: 900; color: #0f172a; margin: 0 0 4px 0; letter-spacing: -0.5px; line-height: 1.1; }
        .dd-hero-badges-row { display: flex; gap: 8px; flex-wrap: wrap; }
        .dd-hero-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; font-size: 0.72rem; font-weight: 750; }
        .dd-hero-badge.verified { background: #e0f2fe; color: #0369a1; }
        .dd-hero-badge.dept { background: #f1f5f9; color: #475569; }

        /* Clinical Toolbar Panel */
        .dd-clinical-toolbar { display: flex; align-items: center; background: #f8fafc; border: 1px solid #e2e8f0; padding: 6px 8px; border-radius: 14px; gap: 12px; }
        .dd-toolbar-group { display: flex; flex-direction: column; gap: 2px; padding: 2px 8px; }
        .dd-toolbar-label { font-size: 0.65rem; font-weight: 800; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.5px; }
        .dd-status-segmented-pill { display: flex; align-items: center; gap: 8px; border: none; padding: 6px 14px; border-radius: 8px; cursor: pointer; transition: all 0.25s; font-weight: 800; font-size: 0.75rem; }
        .dd-status-segmented-pill.online { background: #dcfce7; color: #15803d; }
        .dd-status-segmented-pill.offline { background: #f1f5f9; color: #64748b; }
        .dd-status-indicator-dot { width: 7px; height: 7px; border-radius: 50%; }
        .dd-status-segmented-pill.online .dd-status-indicator-dot { background: #22c55e; box-shadow: 0 0 8px #22c55e; }
        .dd-status-segmented-pill.offline .dd-status-indicator-dot { background: #94a3b8; }
        .dd-status-segmented-pill:hover { transform: translateY(-0.5px); }

        .dd-toolbar-divider { width: 1px; height: 28px; background: #e2e8f0; }
        .dd-toolbar-actions { display: flex; gap: 6px; }
        .dd-toolbar-btn { display: inline-flex; align-items: center; gap: 6px; border: 1px solid #e2e8f0; background: #ffffff; border-radius: 8px; padding: 8px 14px; font-size: 0.8rem; font-weight: 750; color: #475569; cursor: pointer; transition: all 0.25s; }
        .dd-toolbar-btn:hover { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; transform: translateY(-0.5px); }
        .dd-toolbar-btn:disabled { opacity: 0.6; cursor: not-allowed; }

        /* ── Stats ── */
        .dd-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
        .dd-stat-card { border-radius: 20px; padding: 22px; display: flex; flex-direction: column; gap: 10px; position: relative; overflow: hidden; transition: all 0.3s; border: 1px solid rgba(0,0,0,0.04); }
        .dd-stat-card:hover { transform: translateY(-3px); box-shadow: 0 12px 28px rgba(15,23,42,0.08); }
        .dd-stat-icon { width: 44px; height: 44px; border-radius: 14px; display: flex; align-items: center; justify-content: center; }
        .dd-stat-label { font-size: 0.75rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; }
        .dd-stat-value { font-size: 1.75rem; font-weight: 900; line-height: 1; }

        /* ── Quick Cards ── */
        .dd-quick-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px; }
        .dd-quick-card { background: rgba(255,255,255,0.9); backdrop-filter: blur(10px); border-radius: 24px; padding: 28px; border: 1.5px solid #f1f5f9; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; transition: all 0.3s; }
        .dd-quick-card:hover { border-color: #e2e8f0; box-shadow: 0 8px 24px rgba(15,23,42,0.06); }
        .dd-quick-card h3 { margin: 0; font-size: 1.05rem; font-weight: 800; color: #0f172a; display: flex; align-items: center; gap: 10px; }
        .dd-quick-card p { color: #64748b; font-size: 0.88rem; font-weight: 500; line-height: 1.5; }
        .dd-quick-dark { background: linear-gradient(135deg, #0f172a, #1e293b); color: #fff; position: relative; overflow: hidden; border-color: transparent; }
        .dd-quick-dark h3 { color: #fff; }
        .dd-quick-dark p { color: #94a3b8; }
        .dd-quick-glow { position: absolute; top: -30px; right: -30px; width: 140px; height: 140px; background: rgba(34,197,94,0.15); border-radius: 50%; filter: blur(40px); pointer-events: none; }
        .dd-quick-input-row { display: flex; gap: 10px; }
        .dd-input-dark { flex: 1; background: #1e293b; border: 1.5px solid #334155; border-radius: 14px; padding: 12px 16px; color: #fff; outline: none; font-size: 0.9rem; transition: border-color 0.2s; }
        .dd-input-dark:focus { border-color: #4ade80; }
        .dd-input-dark::placeholder { color: #64748b; }
        .dd-btn-primary-sm { background: linear-gradient(135deg, #16a34a, #059669); color: #fff; border: none; border-radius: 14px; padding: 10px 24px; font-weight: 800; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 12px rgba(22,163,74,0.2); }
        .dd-btn-primary-sm:hover { transform: translateY(-1px); }
        .dd-btn-primary-sm:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .dd-btn-light { width: 100%; padding: 12px; background: #f1f5f9; border: none; border-radius: 14px; font-weight: 700; color: #475569; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; justify-content: center; gap: 6px; }
        .dd-btn-light:hover { background: #e2e8f0; color: #0f172a; }
        .dd-btn-warm { background: #fff7ed; color: #c2410c; }
        .dd-btn-warm:hover { background: #ffedd5; }

        /* ── Tabs ── */
        .dd-tabs { display: flex; gap: 4px; background: rgba(241,245,249,0.8); backdrop-filter: blur(10px); padding: 5px; border-radius: 16px; width: fit-content; border: 1px solid #e2e8f0; }
        .dd-tab { position: relative; padding: 10px 24px; border-radius: 12px; border: none; font-weight: 700; color: #64748b; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 8px; font-size: 0.88rem; z-index: 1; }
        .dd-tab.active { color: #0f172a; }
        .dd-tab-indicator { position: absolute; inset: 0; background: #fff; border-radius: 12px; box-shadow: 0 2px 8px rgba(15,23,42,0.08); z-index: -1; }

        /* ── Content Grid ── */
        .dd-content-grid { display: grid; gap: 28px; }
        .dd-content-grid.with-sidebar { grid-template-columns: 1fr 320px; }

        /* ── Panel ── */
        .dd-panel { background: rgba(255,255,255,0.9); backdrop-filter: blur(10px); border-radius: 24px; padding: 28px; border: 1.5px solid #f1f5f9; transition: all 0.3s; }
        .dd-panel:hover { border-color: #e2e8f0; }
        .dd-panel-title { margin: 0 0 8px 0; font-size: 1.1rem; font-weight: 800; display: flex; align-items: center; gap: 10px; color: #0f172a; }
        .dd-panel-desc { color: #64748b; font-size: 0.88rem; margin-bottom: 20px; font-weight: 550; }
        .dd-panel-header-row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 16px; }

        /* ── Patient Cards ── */
        .dd-patient-card { background: rgba(255,255,255,0.95); backdrop-filter: blur(10px); border-radius: 22px; padding: 24px 28px; border: 1.5px solid #e2e8f0; position: relative; overflow: hidden; transition: all 0.3s cubic-bezier(0.16,1,0.3,1); }
        .dd-patient-card:hover { border-color: #cbd5e1; box-shadow: 0 12px 32px rgba(15,23,42,0.06); transform: translateY(-2px); }
        .dd-patient-card.highlighted { border-color: #22c55e !important; box-shadow: 0 20px 40px rgba(34,197,94,0.12); transform: scale(1.01); }
        .dd-patient-accent { position: absolute; left: 0; top: 0; bottom: 0; width: 4px; border-radius: 4px 0 0 4px; }
        .dd-patient-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; flex-wrap: wrap; gap: 16px; }
        .dd-patient-name-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .dd-patient-name-row h3 { margin: 0; color: #0f172a; font-weight: 800; font-size: 1.05rem; }
        .dd-patient-since { margin: 4px 0 0; font-size: 0.82rem; color: #64748b; font-weight: 550; }
        .dd-patient-flags { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
        .dd-flag { background: #fef2f2; color: #ef4444; border: 1px solid #fee2e2; border-radius: 4px; padding: 2px 6px; font-size: 0.7rem; font-weight: 600; }
        .dd-patient-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
        .dd-patient-metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; }
        .dd-metric-chip { background: #f8fafc; padding: 14px 16px; border-radius: 14px; border: 1px solid #f1f5f9; transition: all 0.2s; }
        .dd-metric-chip:hover { border-color: #e2e8f0; background: #fff; }
        .dd-metric-type { font-size: 0.72rem; color: #64748b; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
        .dd-metric-val { font-size: 1.2rem; font-weight: 900; color: #0f172a; margin-top: 4px; }

        /* ── Action Buttons ── */
        .dd-action-btn { padding: 8px 14px; border-radius: 10px; border: none; cursor: pointer; font-weight: 700; font-size: 0.82rem; transition: all 0.2s; display: inline-flex; align-items: center; gap: 6px; }
        .dd-action-btn:hover { transform: translateY(-1px); }
        .dd-action-blue { background: #eff6ff; color: #1d4ed8; }
        .dd-action-blue:hover { background: #dbeafe; }
        .dd-action-purple { background: #f5f3ff; color: #7c3aed; }
        .dd-action-purple:hover { background: #ede9fe; }
        .dd-action-amber { background: #fff7ed; color: #ea580c; }
        .dd-action-amber:hover { background: #ffedd5; }
        .dd-action-slate { background: #f8fafc; color: #334155; border: 1px solid #e2e8f0; }
        .dd-action-slate:hover { background: #f1f5f9; }
        .dd-action-green { background: linear-gradient(135deg, #10b981, #059669); color: #fff; }
        .dd-action-green:hover { box-shadow: 0 4px 12px rgba(16,185,129,0.3); }
        .dd-action-emerald { background: #f0fdf4; color: #16a34a; }
        .dd-action-emerald:hover { background: #dcfce7; }
        .dd-action-red { background: #fef2f2; color: #ef4444; }
        .dd-action-red:hover { background: #fee2e2; }

        /* ── Follow-up Cards ── */
        .dd-followup-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
        .dd-followup-card { padding: 0; border-radius: 20px; border: 1.5px solid #e2e8f0; display: flex; flex-direction: column; transition: all 0.25s; cursor: pointer; overflow: hidden; min-height: 200px; }
        .dd-followup-card-accent { height: 4px; width: 100%; }
        .dd-followup-card-body { padding: 20px 22px; flex: 1; }
        .dd-followup-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .dd-followup-card-header strong { font-size: 1rem; color: #0f172a; }
        .dd-followup-reason { margin: 0 0 12px 0; font-size: 0.85rem; font-weight: 700; }
        .dd-followup-meta { font-size: 0.75rem; color: #64748b; display: flex; flex-direction: column; gap: 4px; }
        .dd-followup-actions { display: flex; gap: 8px; padding: 0 22px 20px; flex-wrap: wrap; }

        /* ── Sidebar ── */
        .dd-sidebar { display: flex; flex-direction: column; gap: 20px; }
        .dd-sidebar-card { background: rgba(255,255,255,0.9); backdrop-filter: blur(10px); border-radius: 20px; padding: 22px; border: 1.5px solid #f1f5f9; transition: all 0.3s; }
        .dd-sidebar-card:hover { border-color: #e2e8f0; }
        .dd-sidebar-card h4 { margin: 0 0 16px 0; display: flex; align-items: center; gap: 8px; color: #0f172a; font-size: 0.95rem; font-weight: 800; }
        .dd-sidebar-hours { background: linear-gradient(135deg, #0f172a, #1e293b); color: #f1f5f9; border-color: transparent; }
        .dd-sidebar-hours h4 { color: #f1f5f9; }
        .dd-hours-list { display: flex; flex-direction: column; gap: 10px; }
        .dd-hours-row { display: flex; justify-content: space-between; font-size: 0.85rem; color: #cbd5e1; }
        .dd-hours-row .dd-fw-700 { text-transform: capitalize; color: #f1f5f9; }
        .dd-btn-sidebar { width: 100%; margin-top: 16px; padding: 10px; border-radius: 12px; border: 1.5px solid #334155; background: transparent; font-weight: 700; color: #4ade80; cursor: pointer; transition: all 0.2s; }
        .dd-btn-sidebar:hover { background: rgba(74,222,128,0.1); border-color: #4ade80; }
        .dd-tools-list { display: flex; flex-direction: column; gap: 6px; }
        .dd-tool-btn { width: 100%; padding: 11px 14px; border-radius: 12px; border: 1px solid #f1f5f9; background: #fff; text-align: left; font-weight: 600; color: #475569; cursor: pointer; transition: all 0.2s; display: flex; justify-content: space-between; align-items: center; font-size: 0.88rem; }
        .dd-tool-btn:hover { background: #f0fdf4; border-color: #bbf7d0; color: #166534; }
        .dd-activity-list { display: flex; flex-direction: column; gap: 14px; }
        .dd-activity-item { display: flex; gap: 12px; align-items: flex-start; }
        .dd-activity-dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; margin-top: 5px; flex-shrink: 0; }
        .dd-activity-item p { margin: 0; font-size: 0.82rem; }

        /* ── Scheduling ── */
        .dd-slot-form { display: flex; gap: 14px; margin-bottom: 24px; flex-wrap: wrap; }
        .dd-slot-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px; }
        .dd-slot-item { padding: 16px; border-radius: 14px; border: 1px solid #f1f5f9; display: flex; justify-content: space-between; align-items: center; background: #f8fafc; transition: all 0.2s; }
        .dd-slot-item:hover { background: #fff; border-color: #e2e8f0; }
        .dd-slot-right { display: flex; align-items: center; gap: 10px; }
        .dd-slot-status { font-weight: 800; font-size: 0.78rem; }
        .dd-slot-status.open { color: #16a34a; }
        .dd-slot-status.booked { color: #2563eb; }
        .dd-btn-icon-danger { background: #fef2f2; border: none; border-radius: 8px; padding: 6px 8px; cursor: pointer; display: flex; align-items: center; color: #ef4444; transition: all 0.2s; }
        .dd-btn-icon-danger:hover { background: #fee2e2; }
        .dd-sub-tabs { display: flex; gap: 4px; background: #f1f5f9; padding: 4px; border-radius: 12px; }
        .dd-sub-tab { padding: 6px 16px; border-radius: 8px; border: none; font-weight: 700; font-size: 0.85rem; background: transparent; color: #64748b; cursor: pointer; transition: all 0.2s; }
        .dd-sub-tab.active { background: #fff; color: #0f172a; box-shadow: 0 1px 3px rgba(15,23,42,0.06); }
        .dd-appt-card { padding: 22px; background: #f8fafc; border-radius: 18px; display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 16px; transition: all 0.2s; border: 1px solid transparent; }
        .dd-appt-card:hover { background: #fff; border-color: #e2e8f0; }
        .dd-appt-card h4 { margin: 0; font-size: 1.05rem; color: #0f172a; }
        .dd-appt-symptoms { margin: 6px 0; font-size: 0.85rem; color: #4b5563; font-style: italic; background: #f3f4f6; padding: 6px 12px; border-radius: 8px; }
        .dd-appt-date { margin: 4px 0 8px 0; color: #64748b; font-size: 0.88rem; }
        .dd-appt-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

        /* ── Common ── */
        .dd-badge { padding: 4px 10px; border-radius: 8px; font-size: 0.75rem; font-weight: 800; }
        .dd-badge-green { background: #dcfce7; color: #166534; }
        .dd-badge-amber { background: #fef9c3; color: #854d0e; }
        .dd-badge-red { background: #fee2e2; color: #991b1b; }
        .dd-stack-xs { display: flex; flex-direction: column; gap: 6px; }
        .dd-stack-sm { display: flex; flex-direction: column; gap: 10px; }
        .dd-stack-md { display: flex; flex-direction: column; gap: 16px; }
        .dd-stack-lg { display: flex; flex-direction: column; gap: 20px; }
        .dd-stack-xl { display: flex; flex-direction: column; gap: 28px; }
        .dd-mt-md { margin-top: 16px; }
        .dd-mt-lg { margin-top: 24px; }
        .dd-fw-700 { font-weight: 700; }
        .dd-text-sm { font-size: 0.82rem; }
        .dd-text-muted { color: #64748b; }
        .dd-center-msg { text-align: center; padding: 40px; color: #64748b; display: flex; flex-direction: column; align-items: center; gap: 12px; }
        .dd-empty-state { min-height: 200px; border: 1.5px dashed #cbd5e1; border-radius: 20px; background: rgba(255,255,255,0.8); display: grid; place-items: center; align-content: center; gap: 8px; color: #64748b; text-align: center; padding: 28px; }
        .dd-empty-state.compact { min-height: 140px; }
        .dd-empty-state svg { color: #94a3b8; }
        .dd-empty-state strong { color: #334155; }
        .dd-section-title { font-size: 1rem; font-weight: 900; margin-bottom: 16px; color: #0f172a; }

        /* ── Inputs ── */
        .dd-input { padding: 12px 14px; border-radius: 12px; border: 1.5px solid #e2e8f0; font-size: 0.9rem; outline: none; color: #0f172a; background: #fff; transition: border-color 0.2s, box-shadow 0.2s; font-weight: 500; }
        .dd-input:focus { border-color: #16a34a; box-shadow: 0 0 0 3px rgba(22,163,74,0.1); }
        .dd-input::placeholder { color: #94a3b8; }
        .dd-input-search { width: 100%; padding: 14px 16px; border-radius: 14px; border: 1.5px solid #e2e8f0; outline: none; font-size: 1rem; color: #0f172a; font-weight: 600; background: #f8fafc; transition: all 0.2s; }
        .dd-input-search:focus { border-color: #16a34a; background: #fff; box-shadow: 0 0 0 3px rgba(22,163,74,0.1); }
        .dd-textarea { width: 100%; height: 240px; padding: 18px; border-radius: 16px; border: 1.5px solid #e2e8f0; font-size: 0.95rem; font-family: inherit; resize: none; outline: none; color: #0f172a; transition: border-color 0.2s, box-shadow 0.2s; box-shadow: inset 0 2px 4px rgba(0,0,0,0.02); }
        .dd-textarea:focus { border-color: #4f46e5; box-shadow: 0 0 0 4px rgba(79,70,229,0.1), inset 0 2px 4px rgba(0,0,0,0.02); }
        .dd-select { width: 100%; padding: 14px; border-radius: 14px; border: 1.5px solid #e2e8f0; background: #fff; color: #0f172a; font-weight: 600; outline: none; transition: border-color 0.2s; }
        .dd-select:focus { border-color: #16a34a; }
        .dd-label { display: block; font-size: 0.85rem; font-weight: 700; color: #475569; margin-bottom: 8px; }
        .dd-search-wrapper { position: relative; }
        .dd-search-spinner { position: absolute; right: 16px; top: 50%; transform: translateY(-50%); }
        .dd-search-results { background: #fff; border: 1.5px solid #e2e8f0; border-radius: 16px; margin-top: 12px; padding: 8px; display: grid; gap: 6px; box-shadow: 0 10px 20px rgba(15,23,42,0.06); }
        .dd-search-result-item { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-radius: 12px; transition: background 0.2s; }
        .dd-search-result-item:hover { background: #f8fafc; }
        .dd-search-result-item strong { font-size: 0.95rem; color: #0f172a; display: block; }
        .dd-search-result-item span { font-size: 0.78rem; color: #64748b; }

        /* ── Buttons ── */
        .dd-btn-primary { background: linear-gradient(135deg, #16a34a, #059669); color: #fff; border: none; padding: 14px 24px; border-radius: 14px; font-weight: 800; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 14px rgba(22,163,74,0.2); font-size: 0.95rem; }
        .dd-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(22,163,74,0.3); }
        .dd-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; box-shadow: none; background: #94a3b8; }
        .dd-btn-full { width: 100%; }
        .dd-btn-dark { padding: 12px 24px; border-radius: 14px; background: #0f172a; color: #fff; border: none; font-weight: 800; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 8px; font-size: 0.88rem; }
        .dd-btn-dark:hover { background: #1e293b; transform: translateY(-1px); }
        .dd-btn-dark:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .dd-btn-dark-sm { padding: 8px 16px; background: #0f172a; color: #fff; border-radius: 10px; border: none; font-weight: 700; cursor: pointer; font-size: 0.82rem; transition: all 0.2s; }
        .dd-btn-dark-sm:hover { background: #1e293b; }
        .dd-btn-ai { padding: 14px; border-radius: 14px; background: linear-gradient(135deg, #4f46e5, #3730a3); color: #fff; border: none; font-weight: 800; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(79,70,229,0.2); transition: all 0.2s; }
        .dd-btn-ai:hover { transform: translateY(-1px); }
        .dd-btn-ai:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
        .dd-btn-sm { padding: 8px 12px; border-radius: 10px; border: none; font-weight: 700; cursor: pointer; font-size: 0.78rem; transition: all 0.2s; }
        .dd-btn-sm:hover { opacity: 0.9; }
        .dd-btn-dark-sm { background: #0f172a; color: #fff; }
        .dd-btn-green-sm { background: #f0fdf4; color: #16a34a; }
        .dd-btn-blue-sm { background: #e0f2fe; color: #0369a1; }
        .dd-btn-copy { background: #eff6ff; color: #1d4ed8; border: none; padding: 6px 12px; border-radius: 8px; font-size: 0.8rem; font-weight: 700; cursor: pointer; transition: background 0.2s; }
        .dd-btn-copy:hover { background: #dbeafe; }
        .dd-btn-add-med { align-self: flex-start; padding: 10px 18px; border-radius: 12px; background: #eff6ff; color: #1d4ed8; border: none; font-weight: 700; cursor: pointer; transition: background 0.2s; display: flex; align-items: center; gap: 6px; font-size: 0.88rem; }
        .dd-btn-add-med:hover { background: #dbeafe; }
        .dd-btn-remove-med { color: #ef4444; background: #fee2e2; border: none; font-weight: 800; border-radius: 8px; width: 32px; height: 32px; display: grid; place-items: center; cursor: pointer; font-size: 1.1rem; transition: background 0.2s; }
        .dd-btn-remove-med:hover { background: #fca5a5; }

        /* ── Notes Drawer ── */
        .dd-note-col { flex: 1; display: flex; flex-direction: column; gap: 12px; }
        .dd-note-col-header { display: flex; justify-content: space-between; align-items: center; }
        .dd-ai-label { font-weight: 850; font-size: 0.85rem; color: #4f46e5; text-transform: uppercase; letter-spacing: 0.5px; display: flex; align-items: center; gap: 6px; }
        .dd-note-preview { background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 16px; height: 240px; overflow-y: auto; font-size: 0.9rem; white-space: pre-wrap; color: #334155; line-height: 1.5; }
        .dd-note-editor-label { font-weight: 850; font-size: 0.85rem; color: #334155; text-transform: uppercase; letter-spacing: 0.5px; }
        .dd-note-actions { display: flex; flex-direction: column; gap: 14px; margin-top: 16px; }
        .dd-med-row { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr auto; gap: 10px; background: #f8fafc; padding: 14px; border-radius: 14px; align-items: center; }

        /* ── Prescription ── */
        .dd-presc-card { border: 1px solid #e2e8f0; border-radius: 16px; padding: 20px; background: #f8fafc; }
        .dd-presc-header { display: flex; justify-content: space-between; margin-bottom: 12px; }
        .dd-presc-date { font-weight: 800; font-size: 0.85rem; color: #334155; }
        .dd-presc-by { font-size: 0.8rem; color: #64748b; }
        .dd-presc-meds { display: flex; flex-direction: column; gap: 8px; margin-bottom: 12px; }
        .dd-presc-med-row { display: flex; justify-content: space-between; background: #fff; padding: 8px 12px; border-radius: 8px; font-size: 0.9rem; }
        .dd-presc-instructions { font-size: 0.85rem; color: #475569; border-top: 1px solid #e2e8f0; padding-top: 8px; }

        /* ── Briefing ── */
        .dd-symptom-box { background: #fffbeb; border: 1.5px solid #fde68a; border-radius: 16px; padding: 16px; margin-bottom: 16px; }
        .dd-symptom-box strong { display: block; font-size: 0.85rem; color: #b45309; text-transform: uppercase; margin-bottom: 4px; }
        .dd-symptom-box p { margin: 0; font-size: 0.9rem; color: #78350f; font-style: italic; }
        .dd-briefing-body { background: #f8fafc; border-radius: 20px; padding: 24px; min-height: 200px; }
        .dd-briefing-text { color: #334155; line-height: 1.6; white-space: pre-wrap; }

        /* ── Passport ── */
        .dd-passport-patient { display: flex; align-items: center; gap: 16px; margin-bottom: 32px; }
        .dd-passport-avatar { width: 64px; height: 64px; border-radius: 20px; background: #f0fdf4; display: flex; align-items: center; justify-content: center; color: #16a34a; font-size: 1.8rem; font-weight: 900; }
        .dd-passport-patient h2 { margin: 0; font-size: 1.5rem; font-weight: 900; color: #0f172a; }
        .dd-passport-patient p { margin: 0; color: #64748b; font-weight: 600; }
        .dd-passport-summary { background: linear-gradient(135deg, #0f172a, #1e293b); border-radius: 24px; padding: 28px; color: #fff; margin-bottom: 32px; }
        .dd-passport-summary h4 { margin: 0 0 12px 0; font-size: 0.75rem; font-weight: 800; color: #4ade80; text-transform: uppercase; }
        .dd-passport-summary p { margin: 0; font-size: 0.95rem; line-height: 1.6; }
        .dd-record-item { padding: 16px; background: #f8fafc; border-radius: 14px; border: 1px solid #e2e8f0; }

        /* ── Charts ── */
        .dd-chart-card { background: #f8fafc; padding: 20px; border-radius: 20px; border: 1px solid #e2e8f0; }
        .dd-chart-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .dd-chart-type { margin: 0; font-size: 0.85rem; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
        .dd-chart-value { font-size: 1.5rem; font-weight: 900; color: #0f172a; margin-top: 4px; }
        .dd-chart-logs { margin-top: 12px; border-top: 1px solid #e2e8f0; padding-top: 10px; }
        .dd-chart-logs-label { font-size: 0.75rem; font-weight: 800; color: #475569; }
        .dd-chart-log-row { display: flex; justify-content: space-between; font-size: 0.8rem; color: #334155; }

        /* ── Responsive ── */
        @media (max-width: 900px) {
          .dd-stats { grid-template-columns: repeat(2, 1fr); }
          .dd-content-grid.with-sidebar { grid-template-columns: 1fr; }
          .dd-hero { padding: 22px; }
        }
        @media (max-width: 640px) {
          .dd-shell { padding: 16px 12px; }
          .dd-hero { flex-direction: column; align-items: stretch; }
          .dd-hero-right { width: 100%; flex-direction: column; }
          .dd-stats { grid-template-columns: 1fr 1fr; }
          .dd-med-row { grid-template-columns: 1fr 1fr; }
          .dd-quick-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
};

export default DoctorDashboard;
