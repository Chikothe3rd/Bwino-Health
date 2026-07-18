import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Stethoscope,
  User, RefreshCw, MessageCircle, Zap, Shield, Calendar, Settings, Clock, ClipboardList, Video, Trash2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { io, Socket } from 'socket.io-client';
import { motion } from 'framer-motion';
import { API_BASE_URL as API_URL } from '../config/api';
import { useNotifications } from '../context/NotificationContext';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const Drawer: React.FC<{ isOpen: boolean, onClose: () => void, title: React.ReactNode, children: React.ReactNode, width?: number, centered?: boolean }> = ({ isOpen, onClose, title, children, width = 500, centered = false }) => {
    if (!isOpen) return null;
    return (
      <div style={{ 
        position: 'fixed', 
        inset: 0, 
        zIndex: 9999, 
        display: 'flex', 
        justifyContent: centered ? 'center' : 'flex-end', 
        alignItems: centered ? 'center' : 'stretch' 
      }}>
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.3)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
        <div className={centered ? "scale-in" : "slide-left"} style={{ 
          position: 'relative', 
          width: centered ? '90%' : '100%', 
          maxWidth: width, 
          background: '#fff', 
          height: centered ? 'auto' : '100%', 
          maxHeight: centered ? '90vh' : '100%',
          borderRadius: centered ? '24px' : '0px',
          boxShadow: centered ? '0 25px 50px -12px rgba(0,0,0,0.25)' : '-20px 0 50px rgba(0,0,0,0.1)', 
          display: 'flex', 
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          <div style={{ padding: '24px 32px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 12 }}>{title}</h3>
            <button onClick={onClose} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', width: 36, height: 36, borderRadius: '50%', cursor: 'pointer', fontWeight: 800, color: '#000000', display: 'grid', placeItems: 'center', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = '#e2e8f0'} onMouseLeave={e => e.currentTarget.style.background = '#f8fafc'}>✕</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '32px' }}>
            {children}
          </div>
        </div>
        <style>{`
          .slide-left { animation: slideLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1); } 
          @keyframes slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }
          .scale-in { animation: scaleIn 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
          @keyframes scaleIn { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        `}</style>
      </div>
    );
  };

const getRiskStyles = (riskLevel: string) => {
  switch (riskLevel) {
    case 'CRITICAL':
      return {
        borderColor: '#fca5a5',
        bgColor: 'linear-gradient(135deg, #fffdfd 0%, #fff5f5 100%)',
        accentColor: '#dc2626',
        badgeBg: '#fef2f2',
        badgeColor: '#991b1b',
        shadow: '0 12px 28px rgba(220, 38, 38, 0.1)'
      };
    case 'WARNING':
      return {
        borderColor: '#fde68a',
        bgColor: 'linear-gradient(135deg, #fffbeb 0%, #fffbeb 100%)',
        accentColor: '#d97706',
        badgeBg: '#fef9c3',
        badgeColor: '#854d0e',
        shadow: '0 12px 28px rgba(217, 119, 6, 0.1)'
      };
    default:
      return {
        borderColor: '#e2e8f0',
        bgColor: '#ffffff',
        accentColor: '#3b82f6',
        badgeBg: '#eff6ff',
        badgeColor: '#1d4ed8',
        shadow: '0 12px 28px rgba(59, 130, 246, 0.05)'
      };
  }
};

const DoctorDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useNotifications();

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
    if (!query.trim()) {
      setMatchingPatients([]);
      return;
    }
    setIsSearchingPatients(true);
    try {
      const res = await fetch(`${API_URL}/monitoring/patients?query=${encodeURIComponent(query)}`, {
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (res.ok) {
        setMatchingPatients(await res.json());
      }
    } catch (err) {
      console.error('Error searching patients:', err);
    } finally {
      setIsSearchingPatients(false);
    }
  };

  const handleAssignPatient = async (patientUserId: string) => {
    try {
      const res = await fetch(`${API_URL}/monitoring/assign`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}` 
        },
        body: JSON.stringify({ patientId: patientUserId, doctorId: user?.id })
      });
      if (res.ok) {
        showToast('success', 'Patient Assigned', 'The patient is now under your active remote monitoring.');
        setSearchPatientQuery('');
        setMatchingPatients([]);
        fetchData(true);
      } else {
        alert('Failed to assign patient. Patient may already be monitored.');
      }
    } catch (err) {
      console.error('Error assigning patient:', err);
      alert('Failed to assign patient due to connection error.');
    }
  };

  useEffect(() => {
    if (!user || user.role !== 'DOCTOR') return;
    
    fetchData();
    const pollInterval = setInterval(() => fetchData(true), 30000);

    // Ringing sound
    ringingToneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    ringingToneRef.current.loop = true;
    ringingToneRef.current.volume = 0.6;

    socketRef.current = io(API_URL.replace('/api', ''), { auth: { token: user.token }, transports: ['websocket'] });
    socketRef.current.on('connect', () => { socketRef.current?.emit('register', { userId: user.id, role: user.role }); });
    
    socketRef.current.on('patient-update', (data: any) => {
      showToast('success', 'Patient Update', `Patient ${data.patientName} has logged a new ${data.type}.`);
      fetchData(true);
    });

    socketRef.current.on('inventory-updated', () => {
      fetchData(true);
    });

    socketRef.current.on('profile-updated', () => {
      fetchData(true);
    });

    socketRef.current.on('consultation-updated', () => {
      fetchScheduledConsultations();
    });

    // ── Incoming Call Handler (BUG 3 FIX) ──
    socketRef.current.on('incoming-call', (data: { patientId: string; patientName: string; callerSocketId: string; roomId?: string }) => {
      console.log('[DoctorDashboard] Incoming call from', data.patientName);
      setIncomingCall(data);
      ringingToneRef.current?.play().catch(e => console.warn('Ringing tone failed:', e));
    });

    socketRef.current.on('call-cancelled', () => {
      console.log('[DoctorDashboard] Call cancelled by patient');
      setIncomingCall(null);
      if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
    });

    return () => {
      socketRef.current?.disconnect();
      clearInterval(pollInterval);
      if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.token]);

  // ── Accept / Reject Incoming Call ──
  const handleAcceptCall = () => {
    if (!incomingCall || !socketRef.current) return;
    if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
    socketRef.current.emit('accept-call', {
      callerSocketId: incomingCall.callerSocketId,
      roomId: incomingCall.roomId,
    });
    // Navigate happens via call-accepted event below
  };

  const handleRejectCall = () => {
    if (!incomingCall || !socketRef.current) return;
    if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
    socketRef.current.emit('reject-call', { callerSocketId: incomingCall.callerSocketId });
    setIncomingCall(null);
  };

  // Listen for call-accepted (comes back from server after we emit accept-call)
  useEffect(() => {
    if (!socketRef.current) return;
    const handleCallAccepted = (data: { roomId: string; patientId?: string; patientName?: string }) => {
      setIncomingCall(null);
      if (ringingToneRef.current) { ringingToneRef.current.pause(); ringingToneRef.current.currentTime = 0; }
      navigate(`/video/${data.roomId}`, {
        state: {
          patientName: data.patientName || incomingCall?.patientName,
        }
      });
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
        if (parts.length === 2) {
          val = parseFloat(parts[0]);
          val2 = parseFloat(parts[1]);
        }
      }
      groups[m.type].push({
        date: new Date(m.measuredAt || m.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' }),
        timestamp: new Date(m.measuredAt || m.createdAt).getTime(),
        v: isNaN(val) ? 0 : val,
        v2: val2,
        rawValue: m.value
      });
    });
    Object.keys(groups).forEach(k => {
      groups[k].sort((a, b) => a.timestamp - b.timestamp);
    });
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
      const res = await fetch(`${API_URL}/scheduling/consultations/${id}/confirm`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' }
      });
      if (res.ok) fetchScheduledConsultations();
    } catch (err) { console.error(err); }
  };

  const cancelConsultation = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      const res = await fetch(`${API_URL}/scheduling/consultations/${id}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Doctor cancelled' })
      });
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


  const openNoteDrawer = (asgnId: string, patientName: string) => {
    setWritingNoteFor({ asgnId, patientName });
    setNoteContent('');
    setAiDraftContent('');
  };

  const fetchPrescriptionHistory = async (patientId: string) => {
    setIsLoadingPrescHistory(true);
    try {
      const res = await fetch(`${API_URL}/prescriptions/patient-history/${patientId}`, {
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (res.ok) {
        setPrescriptionHistory(await res.json());
      } else {
        setPrescriptionHistory([]);
      }
    } catch (err) {
      console.error(err);
      setPrescriptionHistory([]);
    } finally {
      setIsLoadingPrescHistory(false);
    }
  };

  const handleAddNote = async () => {
    if (!writingNoteFor || !noteContent.trim()) return;
    setIsSavingNote(true);
    try {
      const res = await fetch(`${API_URL}/monitoring/note`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user?.token}` },
        body: JSON.stringify({ assignmentId: writingNoteFor.asgnId, content: noteContent })
      });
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
    setBriefingFor({ patientId, patientName });
    setIsLoadingBriefing(true);
    setBriefingContent('');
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
      const res = await fetch(`${API_URL}/scheduling/slots/${slotId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user?.token}` },
      });
      if (res.ok) {
        setAvailabilitySlots(availabilitySlots.filter(s => s.id !== slotId));
        showToast('success', 'Slot removed', 'The availability slot has been deleted.');
      } else {
        const err = await res.json().catch(() => ({}));
        showToast('error', 'Cannot delete slot', err.message || 'This slot could not be deleted.');
      }
    } catch (err) { console.error(err); }
  };

  const handleResolveFollowUp = async (assignmentId: string) => {
    if (!window.confirm('Are you sure you want to mark this follow-up as resolved?')) return;
    try {
      const res = await fetch(`${API_URL}/monitoring/resolve/${assignmentId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (res.ok) {
        showToast('success', 'Follow-up Resolved', 'The patient issue has been marked resolved.');
        fetchData(true);
      } else {
        showToast('error', 'Error', 'Failed to resolve follow-up.');
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Error', 'Connection error.');
    }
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
        body: JSON.stringify({ 
          // Use patientUserId for standalone monitoring-context prescriptions
          // (avoids the consultationId unique-constraint collision)
          patientUserId: issuingPrescriptionFor.patientUserId,
          medications: meds, 
          instructions: prescNotes,
          pharmacyId: selectedPharmacyId || undefined
        }) 
      });
      if (res.ok) { 
        setIssuingPrescriptionFor(null); 
        setMeds([{ name: '', dosage: '', frequency: '', duration: '' }]); 
        setPrescNotes(''); 
        setSelectedPharmacyId('');
        showToast('success', 'Prescription issued', 'The prescription is now available to the patient and pharmacy network.');
        fetchData(true);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast('error', 'Prescription failed', err?.message || 'Could not issue prescription. Please try again.');
      }
    } catch (err) { console.error(err); showToast('error', 'Network error', 'Could not reach the server.'); }
    finally { setIsSavingPresc(false); }
  };

  return (
    <div className="doctor-dashboard-shell">
      
      {whatsappMissing && (
        <div style={{ background: '#fffbeb', border: '1px solid #fcd34d', borderRadius: 16, padding: '16px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ background: '#f59e0b', width: 44, height: 44, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}><MessageCircle size={22} fill="currentColor" /></div>
            <div>
              <h4 style={{ margin: 0, color: '#92400e', fontWeight: 800 }}>WhatsApp Fallback Missing!</h4>
              <p style={{ margin: '4px 0 0', color: '#b45309', fontSize: '0.9rem', fontWeight: 600 }}>Set up your WhatsApp number so patients can reach you if the video network drops.</p>
            </div>
          </div>
          <button onClick={() => navigate('/profile/edit')} style={{ background: '#d97706', color: '#fff', border: 'none', padding: '10px 24px', borderRadius: 12, fontWeight: 800, cursor: 'pointer' }}>Setup Now</button>
        </div>
      )}

      {/* ── Incoming Call Modal (BUG 3 FIX) ── */}
      {incomingCall && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(15, 23, 42, 0.7)', backdropFilter: 'blur(16px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'fadeIn 0.3s'
        }}>
          <div style={{
            background: '#fff', borderRadius: 32, padding: 48, width: '90%', maxWidth: 440,
            textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24
          }}>
            <div style={{
              width: 100, height: 100, borderRadius: '50%',
              background: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#16a34a', boxShadow: '0 0 0 12px rgba(22, 163, 74, 0.1)',
              animation: 'pulseRing 1.5s infinite'
            }}>
              <Video size={44} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 900, marginBottom: 8, color: '#000000' }}>Incoming Call</h2>
              <p style={{ color: '#000000', fontSize: '1.1rem', margin: 0 }}>
                <strong>{incomingCall.patientName || 'A Patient'}</strong> is calling you
              </p>
            </div>
            <div style={{ display: 'flex', gap: 16, width: '100%' }}>
              <button
                onClick={handleRejectCall}
                style={{
                  flex: 1, padding: '16px', borderRadius: 16,
                  background: '#fee2e2', color: '#ef4444', border: 'none',
                  fontWeight: 800, fontSize: '1rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  transition: 'background 0.2s'
                }}
              >
                Decline
              </button>
              <button
                onClick={handleAcceptCall}
                style={{
                  flex: 1, padding: '16px', borderRadius: 16,
                  background: '#16a34a', color: '#fff', border: 'none',
                  fontWeight: 800, fontSize: '1rem', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  boxShadow: '0 10px 24px -6px rgba(22, 163, 74, 0.4)',
                  transition: 'all 0.2s'
                }}
              >
                <Video size={20} /> Accept
              </button>
            </div>
          </div>
        </div>
      )}


      <Drawer isOpen={!!writingNoteFor} onClose={() => setWritingNoteFor(null)} title={`Clinical Notes: ${writingNoteFor?.patientName}`} width={aiDraftContent ? 900 : 560} centered={true}>
        <div style={{ display: 'flex', gap: aiDraftContent ? 24 : 0, flexDirection: aiDraftContent ? 'row' : 'column' }}>
          {aiDraftContent && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 850, fontSize: '0.85rem', color: '#4f46e5', textTransform: 'uppercase', letterSpacing: 0.5, display: 'flex', alignItems: 'center', gap: 6 }}><Zap size={14} /> AI SOAP Draft</span>
                <button onClick={() => setNoteContent(aiDraftContent)} style={{ background: '#eff6ff', color: '#1d4ed8', border: 'none', padding: '6px 12px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', transition: 'background 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = '#dbeafe'} onMouseLeave={e => e.currentTarget.style.background = '#eff6ff'}>Copy to Editor →</button>
              </div>
              <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 16, padding: 16, height: 260, overflowY: 'auto', fontSize: '0.9rem', whiteSpace: 'pre-wrap', color: '#000000', lineHeight: 1.5 }}>
                {aiDraftContent}
              </div>
            </div>
          )}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontWeight: 850, fontSize: '0.85rem', color: '#000000', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 }}>Clinical Note (Editable)</span>
            <textarea 
              value={noteContent} 
              onChange={e => setNoteContent(e.target.value)} 
              placeholder="Type clinical observations, assessment details, plans..." 
              style={{ 
                width: '100%', 
                height: 260, 
                padding: 20, 
                borderRadius: 16, 
                border: '1.5px solid #e2e8f0', 
                marginBottom: 24, 
                fontSize: '1rem', 
                fontFamily: 'inherit', 
                resize: 'none', 
                outline: 'none',
                boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                color: '#000000'
              }}
              onFocus={e => {
                e.target.style.borderColor = '#4f46e5';
                e.target.style.boxShadow = '0 0 0 4px rgba(79, 70, 229, 0.1), inset 0 2px 4px rgba(0,0,0,0.02)';
              }}
              onBlur={e => {
                e.target.style.borderColor = '#e2e8f0';
                e.target.style.boxShadow = 'inset 0 2px 4px rgba(0,0,0,0.02)';
              }}
            />
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          {!aiDraftContent && (
            <button 
              onClick={handleAutoDraft} 
              disabled={isDraftingNote} 
              style={{ 
                padding: '14px', 
                borderRadius: 14, 
                background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)', 
                color: '#fff', 
                border: 'none', 
                fontWeight: 800, 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: 8, 
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(79, 70, 229, 0.2)',
                transition: 'all 0.2s' 
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              {isDraftingNote ? <RefreshCw className="spinner" size={18} /> : <Zap size={18} />} 
              Auto-draft with AI
            </button>
          )}
          <button 
            onClick={handleAddNote} 
            disabled={isSavingNote || !noteContent.trim()} 
            style={{ 
              padding: '14px', 
              borderRadius: 14, 
              background: (isSavingNote || !noteContent.trim()) ? '#94a3b8' : '#0f172a', 
              color: '#fff', 
              border: 'none', 
              fontWeight: 800, 
              cursor: (isSavingNote || !noteContent.trim()) ? 'not-allowed' : 'pointer',
              boxShadow: (isSavingNote || !noteContent.trim()) ? 'none' : '0 4px 12px rgba(15, 23, 42, 0.15)',
              transition: 'all 0.2s'
            }}
            onMouseEnter={e => { if (!isSavingNote && noteContent.trim()) e.currentTarget.style.transform = 'translateY(-1px)'; }}
            onMouseLeave={e => { if (!isSavingNote && noteContent.trim()) e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            {isSavingNote ? 'Saving...' : 'Approve and Save Clinical Notes'}
          </button>
        </div>
      </Drawer>

      <Drawer isOpen={!!viewingPrescriptionsFor} onClose={() => setViewingPrescriptionsFor(null)} title={<><ClipboardList size={20} color="#16a34a" /> Prescription History: {viewingPrescriptionsFor?.patientName}</>} width={600}>
        {isLoadingPrescHistory ? (
          <div style={{ textAlign: 'center', padding: 40 }}><RefreshCw className="spinner" size={32} /><p>Loading history...</p></div>
        ) : prescriptionHistory.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#000000' }}>No prescriptions found for this patient.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {prescriptionHistory.map((p) => (
              <div key={p.id} style={{ border: '1px solid #e2e8f0', borderRadius: 16, padding: 20, background: '#f8fafc' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div>
                    <span style={{ fontWeight: 800, fontSize: '0.85rem', color: '#000000' }}>Issued: {new Date(p.createdAt).toLocaleDateString()}</span>
                    <div style={{ fontSize: '0.8rem', color: '#000000' }}>By: {p.consultation?.doctor ? `Dr. ${p.consultation.doctor.lastName}` : 'System'}</div>
                  </div>
                  <span style={{ 
                    padding: '4px 10px', 
                    borderRadius: 8, 
                    fontSize: '0.75rem', 
                    fontWeight: 800, 
                    background: p.status === 'DISPENSED' ? '#dcfce7' : '#fef9c3',
                    color: p.status === 'DISPENSED' ? '#166534' : '#854d0e'
                  }}>
                    {p.status}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                  {Array.isArray(p.medications) && p.medications.map((med: any, i: number) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', background: '#fff', padding: '8px 12px', borderRadius: 8, fontSize: '0.9rem' }}>
                      <span style={{ fontWeight: 700 }}>{med.name}</span>
                      <span style={{ color: '#000000' }}>{med.dosage} • {med.frequency} • {med.duration}</span>
                    </div>
                  ))}
                </div>
                {p.instructions && (
                  <div style={{ fontSize: '0.85rem', color: '#000000', borderTop: '1px solid #e2e8f0', paddingTop: 8 }}>
                    <strong>Instructions:</strong> {p.instructions}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Drawer>

      <Drawer isOpen={!!issuingPrescriptionFor} onClose={() => setIssuingPrescriptionFor(null)} title={<><Stethoscope size={20} color="#16a34a" /> E-Prescription</>} width={620} centered={true}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
          {meds.map((med, idx) => (
            <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr auto', gap: 12, background: '#f8fafc', padding: 16, borderRadius: 16, alignItems: 'center' }}>
              <input 
                value={med.name} 
                onChange={e => handleMedChange(idx, 'name', e.target.value)} 
                placeholder="Medication" 
                style={{ 
                  padding: '10px 12px', 
                  borderRadius: 10, 
                  border: '1.5px solid #cbd5e1', 
                  fontSize: '0.9rem', 
                  outline: 'none', 
                  transition: 'border-color 0.2s', 
                  background: '#fff',
                  color: '#000'
                }} 
                onFocus={e => e.target.style.borderColor = '#16a34a'}
                onBlur={e => e.target.style.borderColor = '#cbd5e1'}
              />
              <input 
                value={med.dosage} 
                onChange={e => handleMedChange(idx, 'dosage', e.target.value)} 
                placeholder="Dosage" 
                style={{ 
                  padding: '10px 12px', 
                  borderRadius: 10, 
                  border: '1.5px solid #cbd5e1', 
                  fontSize: '0.9rem', 
                  outline: 'none', 
                  transition: 'border-color 0.2s', 
                  background: '#fff',
                  color: '#000'
                }} 
                onFocus={e => e.target.style.borderColor = '#16a34a'}
                onBlur={e => e.target.style.borderColor = '#cbd5e1'}
              />
              <input 
                value={med.frequency} 
                onChange={e => handleMedChange(idx, 'frequency', e.target.value)} 
                placeholder="Freq" 
                style={{ 
                  padding: '10px 12px', 
                  borderRadius: 10, 
                  border: '1.5px solid #cbd5e1', 
                  fontSize: '0.9rem', 
                  outline: 'none', 
                  transition: 'border-color 0.2s', 
                  background: '#fff',
                  color: '#000'
                }} 
                onFocus={e => e.target.style.borderColor = '#16a34a'}
                onBlur={e => e.target.style.borderColor = '#cbd5e1'}
              />
              <input 
                value={med.duration} 
                onChange={e => handleMedChange(idx, 'duration', e.target.value)} 
                placeholder="Dur" 
                style={{ 
                  padding: '10px 12px', 
                  borderRadius: 10, 
                  border: '1.5px solid #cbd5e1', 
                  fontSize: '0.9rem', 
                  outline: 'none', 
                  transition: 'border-color 0.2s', 
                  background: '#fff',
                  color: '#000'
                }} 
                onFocus={e => e.target.style.borderColor = '#16a34a'}
                onBlur={e => e.target.style.borderColor = '#cbd5e1'}
              />
              <button 
                onClick={() => handleRemoveMed(idx)} 
                style={{ 
                  color: '#ef4444', 
                  background: '#fee2e2', 
                  border: 'none', 
                  fontWeight: 800, 
                  borderRadius: 8, 
                  width: 32, 
                  height: 32, 
                  display: 'grid', 
                  placeItems: 'center', 
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
                onMouseEnter={e => e.currentTarget.style.background = '#fca5a5'}
                onMouseLeave={e => e.currentTarget.style.background = '#fee2e2'}
              >
                ×
              </button>
            </div>
          ))}
          <button 
            onClick={handleAddMed} 
            style={{ 
              alignSelf: 'flex-start', 
              padding: '10px 20px', 
              borderRadius: 12, 
              background: '#eff6ff', 
              color: '#1d4ed8', 
              border: 'none', 
              fontWeight: 700, 
              cursor: 'pointer', 
              transition: 'background 0.2s' 
            }}
            onMouseEnter={e => e.currentTarget.style.background = '#dbeafe'}
            onMouseLeave={e => e.currentTarget.style.background = '#eff6ff'}
          >
            + Add Med
          </button>
        </div>
        
        <textarea 
          value={prescNotes} 
          onChange={e => setPrescNotes(e.target.value)} 
          placeholder="Instructions..." 
          style={{ 
            width: '100%', 
            height: 100, 
            padding: 16, 
            borderRadius: 16, 
            border: '1.5px solid #cbd5e1', 
            marginBottom: 24,
            outline: 'none',
            fontSize: '0.95rem',
            fontFamily: 'inherit',
            resize: 'none',
            color: '#000',
            transition: 'border-color 0.2s'
          }} 
          onFocus={e => e.target.style.borderColor = '#16a34a'}
          onBlur={e => e.target.style.borderColor = '#cbd5e1'}
        />
        
        <div style={{ marginBottom: 32 }}>
          <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: '#000000', marginBottom: 8 }}>Target Pharmacy (Optional)</label>
          <select 
            value={selectedPharmacyId} 
            onChange={e => setSelectedPharmacyId(e.target.value)}
            style={{ 
              width: '100%', 
              padding: '14px', 
              borderRadius: 14, 
              border: '1.5px solid #cbd5e1', 
              background: '#fff', 
              color: '#000',
              fontWeight: 600, 
              outline: 'none',
              transition: 'border-color 0.2s'
            }}
            onFocus={e => e.target.style.borderColor = '#16a34a'}
            onBlur={e => e.target.style.borderColor = '#cbd5e1'}
          >
            <option value="">Broadcast to All Pharmacies</option>
            {pharmacies.map(p => (
              <option key={p.id} value={p.id}>{p.name} ({p.address?.substring(0, 20)}...)</option>
            ))}
          </select>
        </div>

        <button 
          onClick={handleIssuePrescription} 
          disabled={isSavingPresc || meds.some(m => !m.name)} 
          style={{ 
            width: '100%', 
            padding: '16px', 
            borderRadius: 16, 
            background: (isSavingPresc || meds.some(m => !m.name)) ? '#cbd5e1' : '#16a34a', 
            color: '#fff', 
            border: 'none', 
            fontWeight: 800, 
            cursor: (isSavingPresc || meds.some(m => !m.name)) ? 'not-allowed' : 'pointer',
            boxShadow: (isSavingPresc || meds.some(m => !m.name)) ? 'none' : '0 4px 14px rgba(22, 163, 74, 0.2)',
            transition: 'all 0.2s'
          }}
          onMouseEnter={e => { if (!isSavingPresc && !meds.some(m => !m.name)) e.currentTarget.style.transform = 'translateY(-1px)'; }}
          onMouseLeave={e => { if (!isSavingPresc && !meds.some(m => !m.name)) e.currentTarget.style.transform = 'translateY(0)'; }}
        >
          {isSavingPresc ? 'Issuing...' : 'Issue Prescription'}
        </button>
      </Drawer>

      <Drawer isOpen={!!briefingFor} onClose={() => setBriefingFor(null)} title={<><Zap size={20} color="#f59e0b" /> AI Briefing: {briefingFor?.patientName}</>}>
        {(() => {
          const notes = scheduledConsultations.find(c => c.patientId === briefingFor?.patientId && c.patientNotes)?.patientNotes;
          return notes ? (
            <div style={{ background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: 16, padding: 16, marginBottom: 16 }}>
              <strong style={{ display: 'block', fontSize: '0.85rem', color: '#b45309', textTransform: 'uppercase', marginBottom: 4 }}>Pre-Consultation Symptoms</strong>
              <p style={{ margin: 0, fontSize: '0.9rem', color: '#78350f', fontStyle: 'italic' }}>"{notes}"</p>
            </div>
          ) : null;
        })()}
        <div style={{ background: '#f8fafc', borderRadius: 20, padding: 24, minHeight: 200 }}>
          {isLoadingBriefing ? <div style={{ textAlign: 'center', padding: 40 }}><RefreshCw className="spinner" size={32} /><p>Analyzing...</p></div> : <div style={{ color: '#000000', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{briefingContent}</div>}
        </div>
      </Drawer>

      <Drawer isOpen={!!scannedPatient} onClose={() => setScannedPatient(null)} title={<><Shield size={20} color="#16a34a" /> Health Passport Result</>} width={700}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 32 }}>
            <div style={{ width: 64, height: 64, borderRadius: 20, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#16a34a', fontSize: '1.8rem', fontWeight: 900 }}>{scannedPatient?.patient?.firstName[0]}</div>
            <div><h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 900 }}>{scannedPatient?.patient?.firstName} {scannedPatient?.patient?.lastName}</h2><p style={{ margin: 0, color: '#000000', fontWeight: 600 }}>{scannedPatient?.patient?.gender} • {scannedPatient?.patient?.ageGroup}</p></div>
        </div>
        <div style={{ background: '#0f172a', borderRadius: 24, padding: 28, color: '#fff', marginBottom: 32 }}><h4 style={{ margin: '0 0 12px 0', fontSize: '0.75rem', fontWeight: 800, color: '#16a34a', textTransform: 'uppercase' }}>AI Medical Summary</h4><p style={{ margin: 0, fontSize: '0.95rem', lineHeight: 1.6 }}>{scannedPatient?.summary}</p></div>
        <div style={{ display: 'grid', gap: 32 }}>
            <div><h4 style={{ fontSize: '1rem', fontWeight: 900, marginBottom: 16 }}>External Records</h4><div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{(scannedPatient?.records || []).map((r: any, i: number) => (<div key={i} style={{ padding: 18, background: '#f8fafc', borderRadius: 16, border: '1px solid #e2e8f0' }}><div style={{ fontWeight: 800, color: '#000000' }}>{r.title}</div><div style={{ fontSize: '0.8rem', color: '#000000' }}>{r.category} • {new Date(r.createdAt).toLocaleDateString()}</div></div>))}</div></div>
            <div><h4 style={{ fontSize: '1rem', fontWeight: 900, marginBottom: 16 }}>Consultation History</h4><div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{(scannedPatient?.consultations || []).map((c: any, i: number) => (<div key={i} style={{ padding: 18, background: '#f8fafc', borderRadius: 16, border: '1px solid #e2e8f0' }}><div style={{ fontWeight: 800, color: '#000000' }}>{c.doctor}</div><div style={{ fontSize: '0.75rem', color: '#000000' }}>{new Date(c.date).toLocaleDateString()}</div><div style={{ fontSize: '0.85rem', marginTop: 8, color: '#000000' }}>{c.notes}</div></div>))}</div></div>
        </div>
      </Drawer>

      <Drawer isOpen={!!chartFor} onClose={() => setChartFor(null)} title={<><User size={20} color="#3b82f6" /> Patient Chart: {chartFor?.patientName}</>} width={600}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {Object.keys(patientMetricsGrouped).length === 0 ? (
            <p style={{ textAlign: 'center', color: '#64748b' }}>No vitals recorded for this patient.</p>
          ) : (
            Object.entries(patientMetricsGrouped).map(([type, list]) => {
              const latest = list[list.length - 1];
              return (
                <div key={type} style={{ background: '#f8fafc', padding: 20, borderRadius: 20, border: '1px solid #cbd5e1' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.85rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 }}>{type}</h4>
                      <div style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', marginTop: 4 }}>
                        {latest.rawValue}
                      </div>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Latest: {latest.date}</span>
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
                          {type === 'Blood Pressure' && (
                            <Area type="monotone" dataKey="v2" stroke="#3b82f6" strokeWidth={2.5} fill="none" />
                          )}
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  <div style={{ marginTop: 12, borderTop: '1px solid #cbd5e1', paddingTop: 8 }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569' }}>Historical Logs:</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                      {list.slice().reverse().slice(0, 5).map((m, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#000000' }}>
                          <span>{m.rawValue}</span>
                          <span style={{ color: '#64748b' }}>{m.date}</span>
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

      <header className="doctor-hero">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <h1 style={{ fontSize: '2rem', fontWeight: 900, margin: 0, color: '#000000' }}>Dr. {user?.name?.split(' ')[1] || 'Specialist'}</h1>
            <span style={{ background: '#f0fdf4', color: '#16a34a', padding: '4px 12px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 800 }}>Verified Practitioner</span>
          </div>
          <p style={{ color: '#000000', margin: 0, fontWeight: 600 }}>Health & Patient Management Workstation</p>
        </div>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div onClick={toggleOnline} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 20px', borderRadius: 99, background: isOnline ? '#f0fdf4' : '#f8fafc', border: `1.5px solid ${isOnline ? '#bbf7d0' : '#e2e8f0'}`, cursor: 'pointer', transition: 'all 0.2s' }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: isOnline ? '#22c55e' : '#94a3b8', boxShadow: isOnline ? '0 0 10px #22c55e' : 'none' }} />
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: isOnline ? '#166534' : '#000000' }}>{isOnline ? 'ONLINE' : 'OFFLINE'}</span>
          </div>
          <button onClick={() => fetchData(true)} disabled={isRefreshing} style={{ padding: '12px 18px', borderRadius: 14, background: '#fff', border: '1.5px solid #e2e8f0', fontWeight: 700, cursor: isRefreshing ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
            <RefreshCw className={isRefreshing ? 'spinner' : ''} size={18} /> {isRefreshing ? 'Refreshing' : 'Refresh'}
          </button>
          <button onClick={() => navigate('/profile/edit')} style={{ padding: '12px 24px', borderRadius: 14, background: '#fff', border: '1.5px solid #e2e8f0', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }} onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'} onMouseLeave={e => e.currentTarget.style.background = '#fff'}>
            <Settings size={18} /> Manage Profile
          </button>
        </div>
      </header>

      <section className="doctor-stat-grid">
        <div className="doctor-stat-card dark"><User size={22} /><span>Monitored patients</span><strong>{assignments.length}</strong></div>
        <div className="doctor-stat-card"><Calendar size={22} /><span>Confirmed visits</span><strong>{dashboardStats.confirmed}</strong></div>
        <div className="doctor-stat-card"><Clock size={22} /><span>Open slots</span><strong>{dashboardStats.openSlots}</strong></div>
        <div className="doctor-stat-card"><ClipboardList size={22} /><span>Recent vitals</span><strong>{dashboardStats.patientUpdates}</strong></div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 24 }}>
         <div style={{ background: '#0f172a', borderRadius: 32, padding: 32, color: '#fff', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', top: -20, right: -20, width: 120, height: 120, background: 'rgba(22, 163, 74, 0.2)', borderRadius: '50%', filter: 'blur(40px)' }} />
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 10 }}><Shield size={20} color="#16a34a" /> Passport Scanner</h3>
            <p style={{ color: '#cbd5e1', fontSize: '0.9rem', marginBottom: 20 }}>Scan a patient's Health Passport token to view their clinical history and AI summary.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <input type="text" placeholder="Enter token..." value={passportToken} onChange={e => setPassportScannerToken(e.target.value)} style={{ flex: 1, background: '#1e293b', border: '1px solid #334155', borderRadius: 14, padding: '12px 16px', color: '#fff', outline: 'none' }} />
              <button onClick={handleScanPassport} disabled={isScanning || !passportToken} style={{ background: '#16a34a', color: '#fff', border: 'none', borderRadius: 14, padding: '0 24px', fontWeight: 800, cursor: 'pointer' }}>{isScanning ? '...' : 'Scan'}</button>
            </div>
         </div>
         
         <div style={{ background: '#fff', borderRadius: 32, padding: 32, border: '1.5px solid #f1f5f9', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10, color: '#000000' }}><User size={20} color="#3b82f6" /> Patient Queue</h3>
              <p style={{ color: '#000000', fontSize: '0.9rem' }}>You have {assignments.length} patients under active remote monitoring.</p>
            </div>
            <button onClick={() => setActiveTab('monitoring')} style={{ width: '100%', padding: '14px', background: '#f1f5f9', border: 'none', borderRadius: 14, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = '#e2e8f0'} onMouseLeave={e => e.currentTarget.style.background = '#f1f5f9'}>Open Monitoring Hub</button>
         </div>

         <div style={{ background: '#fff', borderRadius: 32, padding: 32, border: '1.5px solid #f1f5f9', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10, color: '#000000' }}><Calendar size={20} color="#f97316" /> Schedule</h3>
              <p style={{ color: '#000000', fontSize: '0.9rem' }}>{scheduledConsultations.length} appointments booked for your upcoming sessions.</p>
            </div>
            <button onClick={() => setActiveTab('scheduling')} style={{ width: '100%', padding: '14px', background: '#fff7ed', color: '#c2410c', border: 'none', borderRadius: 14, fontWeight: 700, cursor: 'pointer', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = '#ffedd5'} onMouseLeave={e => e.currentTarget.style.background = '#fff7ed'}>View Appointments</button>
         </div>
      </div>

      <div style={{ display: 'flex', gap: 8, background: '#f1f5f9', padding: 4, borderRadius: 16, width: 'fit-content' }}>{['monitoring', 'scheduling'].map(t => (<button key={t} onClick={() => setActiveTab(t as any)} style={{ padding: '10px 24px', borderRadius: 12, border: 'none', fontWeight: 700, background: activeTab === t ? '#fff' : 'transparent', color: '#000000' }}>{t}</button>))}</div>

      <div style={{ display: 'grid', gridTemplateColumns: activeTab === 'monitoring' ? '1fr 320px' : '1fr', gap: 28 }}>
        <div>
          {activeTab === 'monitoring' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
              {/* Patient Search and Monitoring Assignment */}
              <div style={{ background: '#fff', borderRadius: 32, padding: 32, border: '1.5px solid #f1f5f9' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10, color: '#000000' }}><User size={20} color="#16a34a" /> Add Patient to Remote Monitoring</h3>
                <p style={{ color: '#000000', fontSize: '0.9rem', marginBottom: 20, fontWeight: 650 }}>Search patients by name or ID to monitor them directly from your dashboard.</p>
                <div style={{ position: 'relative' }}>
                  <input 
                    type="text" 
                    placeholder="Search patient to monitor (e.g. John, Mary)..." 
                    value={searchPatientQuery} 
                    onChange={e => handleSearchPatients(e.target.value)} 
                    style={{ width: '100%', padding: '14px 16px', borderRadius: 14, border: '1.5px solid #cbd5e1', outline: 'none', fontSize: '1rem', color: '#000000', fontWeight: 600 }} 
                  />
                  {isSearchingPatients && (
                    <div style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)' }}>
                      <RefreshCw className="spinner" size={18} color="#16a34a" />
                    </div>
                  )}
                </div>
                {matchingPatients.length > 0 && (
                  <div style={{ background: '#fff', border: '1.5px solid #cbd5e1', borderRadius: 16, marginTop: 12, padding: 10, display: 'grid', gap: 10, boxShadow: '0 10px 15px -3px rgba(0,0,0,0.05)' }}>
                    {matchingPatients.map(p => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #f1f5f9' }}>
                        <div>
                          <strong style={{ fontSize: '0.95rem', color: '#000000', display: 'block' }}>{p.firstName} {p.lastName}</strong>
                          <span style={{ fontSize: '0.8rem', color: '#000000' }}>ID: BWH-{p.userId.slice(0, 6).toUpperCase()} • {p.gender} • {p.ageGroup}</span>
                        </div>
                        <button 
                          onClick={() => handleAssignPatient(p.userId)} 
                          style={{ padding: '8px 16px', borderRadius: 10, background: '#16a34a', color: '#fff', border: 'none', fontWeight: 800, cursor: 'pointer' }}
                        >
                          Monitor
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Prioritized Follow-Up Queue Section */}
              {!isLoading && followUpQueue.length > 0 && (
                <div style={{ background: '#fff', borderRadius: 32, padding: 32, border: '1.5px solid #f1f5f9' }}>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 10, color: '#000000' }}>
                    <Zap size={20} color="#f59e0b" /> Prioritized Follow-Up Queue
                  </h3>
                  <p style={{ color: '#000000', fontSize: '0.9rem', marginBottom: 24 }}>
                    Patients ranked by clinical risk level, staleness of vitals, and time since last note.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                    {followUpQueue.slice(0, 3).map(item => {
                      const theme = getRiskStyles(item.riskLevel);
                      return (
                        <motion.div 
                          key={item.assignmentId}
                          whileHover={{ y: -4, boxShadow: theme.shadow, borderColor: theme.accentColor }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => {
                            const element = document.getElementById(`patient-card-${item.assignmentId}`);
                            if (element) {
                              element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              setHighlightedAssignmentId(item.assignmentId);
                              setTimeout(() => setHighlightedAssignmentId(null), 3000);
                            }
                          }}
                          style={{ 
                            padding: 24, 
                            borderRadius: 24, 
                            border: `1.5px solid ${theme.borderColor}`,
                            background: theme.bgColor,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            transition: 'border-color 0.2s, box-shadow 0.2s',
                            cursor: 'pointer',
                            minHeight: '200px'
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <strong style={{ fontSize: '1.05rem', color: '#000000' }}>{item.patientName}</strong>
                              <span style={{ 
                                padding: '4px 10px', 
                                borderRadius: 8, 
                                fontSize: '0.75rem', 
                                fontWeight: 800, 
                                background: theme.badgeBg,
                                color: theme.badgeColor
                              }}>
                                Urgency: {item.urgencyScore}
                              </span>
                            </div>
                            <p style={{ margin: '0 0 12px 0', fontSize: '0.85rem', color: theme.accentColor, fontWeight: 700 }}>{item.reason}</p>
                            <div style={{ fontSize: '0.75rem', color: '#4b5563', display: 'flex', flexDirection: 'column', gap: 4 }}>
                              {item.lastMetricDate && <span>Last Vitals: {new Date(item.lastMetricDate).toLocaleDateString()}</span>}
                              {item.lastNoteDate && <span>Last Note: {new Date(item.lastNoteDate).toLocaleDateString()}</span>}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                            <button 
                              onClick={(e) => { e.stopPropagation(); openNoteDrawer(item.assignmentId, item.patientName); }} 
                              style={{ flex: 1, minWidth: '70px', padding: '10px 8px', fontSize: '0.8rem', borderRadius: 10, background: '#0f172a', color: '#fff', border: 'none', fontWeight: 700, cursor: 'pointer', transition: 'opacity 0.2s' }}
                              onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                            >
                              Write Note
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); setIssuingPrescriptionFor({ asgnId: item.assignmentId, patientId: item.patientId, patientName: item.patientName, patientUserId: item.patientUserId }); }} 
                              style={{ flex: 1, minWidth: '70px', padding: '10px 8px', fontSize: '0.8rem', borderRadius: 10, background: '#f0fdf4', color: '#16a34a', border: 'none', fontWeight: 700, cursor: 'pointer', transition: 'opacity 0.2s' }}
                              onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                            >
                              Prescribe
                            </button>
                            <button 
                              onClick={(e) => { e.stopPropagation(); handleResolveFollowUp(item.assignmentId); }} 
                              style={{ flex: 1, minWidth: '75px', padding: '10px 8px', fontSize: '0.8rem', borderRadius: 10, background: '#e0f2fe', color: '#0369a1', border: 'none', fontWeight: 700, cursor: 'pointer', transition: 'opacity 0.2s' }}
                              onMouseEnter={e => e.currentTarget.style.opacity = '0.9'}
                              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                            >
                              Resolve
                            </button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Main Monitoring Hub */}
              {isLoading ? <RefreshCw className="spinner" /> : assignments.length === 0 ? <div className="doctor-empty-state"><User size={34} /><strong>No monitored patients yet</strong><span>Accepted calls and monitoring assignments will appear here.</span></div> : (
                <div style={{ display: 'grid', gap: 20 }}>
                  {assignments.map(asgn => {
                    const queueItem = followUpQueue.find(q => q.patientId === asgn.patientId);
                    const isHighlighted = highlightedAssignmentId === asgn.id;
                    const queueTheme = queueItem ? getRiskStyles(queueItem.riskLevel) : null;
                    return (
                      <div 
                        key={asgn.id} 
                        id={`patient-card-${asgn.id}`}
                        style={{ 
                          background: '#fff', 
                          borderRadius: 28, 
                          padding: 28, 
                          border: isHighlighted 
                            ? '2.5px solid #22c55e' 
                            : `1.5px solid ${queueTheme ? queueTheme.borderColor : '#e2e8f0'}`,
                          boxShadow: isHighlighted 
                            ? '0 20px 40px rgba(34, 197, 94, 0.12)' 
                            : '0 10px 20px rgba(15, 23, 42, 0.02)',
                          transform: isHighlighted ? 'scale(1.015)' : 'scale(1)',
                          transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 16 }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <h3 style={{ margin: 0, color: '#000000' }}>{asgn.patient?.firstName} {asgn.patient?.lastName}</h3>
                              {queueItem && (
                                <span style={{ 
                                  padding: '2px 8px', 
                                  borderRadius: 6, 
                                  fontSize: '0.7rem', 
                                  fontWeight: 800, 
                                  background: queueItem.riskLevel === 'CRITICAL' ? '#fee2e2' : queueItem.riskLevel === 'WARNING' ? '#fef9c3' : '#dcfce7',
                                  color: queueItem.riskLevel === 'CRITICAL' ? '#991b1b' : queueItem.riskLevel === 'WARNING' ? '#854d0e' : '#166534'
                                }}>
                                  {queueItem.riskLevel}
                                </span>
                              )}
                            </div>
                            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#000000' }}>Monitoring started {new Date(asgn.createdAt).toLocaleDateString()}</p>
                            {queueItem && queueItem.flags && queueItem.flags.length > 0 && (
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                                {queueItem.flags.map((flag: string, idx: number) => (
                                  <span key={idx} style={{ background: '#fef2f2', color: '#ef4444', border: '1px solid #fee2e2', borderRadius: 4, padding: '2px 6px', fontSize: '0.7rem', fontWeight: 600 }}>
                                    {flag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button onClick={() => setChartFor({ asgnId: asgn.id, patientId: asgn.patientId, patientName: `${asgn.patient?.firstName} ${asgn.patient?.lastName}` })} style={{ padding: '8px 14px', borderRadius: 10, background: '#eff6ff', color: '#1d4ed8', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Chart</button>
                            <button onClick={() => { setViewingPrescriptionsFor({ patientId: asgn.patientId, patientName: `${asgn.patient?.firstName} ${asgn.patient?.lastName}` }); fetchPrescriptionHistory(asgn.patientId); }} style={{ padding: '8px 14px', borderRadius: 10, background: '#f0fdf4', color: '#16a34a', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Prescriptions</button>
                            <button onClick={() => handleFetchBriefing(asgn.patientId, `${asgn.patient?.firstName} ${asgn.patient?.lastName}`)} style={{ padding: '8px 14px', borderRadius: 10, background: '#fefce8', color: '#ca8a04', border: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 700 }}><Zap size={14} /> Briefing</button>
                            <button onClick={() => openNoteDrawer(asgn.id, `${asgn.patient?.firstName} ${asgn.patient?.lastName}`)} style={{ padding: '8px 14px', borderRadius: 10, border: '1px solid #cbd5e1', cursor: 'pointer', fontWeight: 700 }}>Note</button>
                            <button onClick={() => navigate(`/video/${asgn.id}`)} style={{ padding: '8px 14px', borderRadius: 10, background: '#0f172a', color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontWeight: 700 }}><Video size={14} /> Call</button>
                            <button onClick={() => setIssuingPrescriptionFor({ asgnId: asgn.id, patientId: asgn.patientId, patientName: `${asgn.patient?.firstName} ${asgn.patient?.lastName}`, patientUserId: asgn.patient?.userId || '' })} style={{ padding: '8px 14px', borderRadius: 10, background: '#f0fdf4', color: '#16a34a', border: 'none', cursor: 'pointer', fontWeight: 700 }}>Prescribe</button>
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>{(metrics[asgn.patientId] || []).slice(0, 3).map((m: any, i: number) => (<div key={i} style={{ background: '#f8fafc', padding: 16, borderRadius: 16 }}><div style={{ fontSize: '0.7rem', color: '#000000' }}>{m.type}</div><div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#000000' }}>{m.value}</div></div>))}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) }

          {activeTab === 'scheduling' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 32 }}>
               <div style={{ background: '#fff', borderRadius: 32, padding: 32, border: '1.5px solid #f1f5f9' }}>
                  <h3 style={{ color: '#000000' }}>Manage Availability</h3>
                  <div style={{ display: 'flex', gap: 16, marginBottom: 32, flexWrap: 'wrap' }}>
                    <input type="datetime-local" value={newSlotStart} onChange={e => setNewSlotStart(e.target.value)} style={{ padding: 14, borderRadius: 12, border: '1px solid #cbd5e1' }} />
                    <input type="datetime-local" value={newSlotEnd} onChange={e => setNewSlotEnd(e.target.value)} style={{ padding: 14, borderRadius: 12, border: '1px solid #cbd5e1' }} />
                    <button onClick={handleAddSlot} disabled={isAddingSlot} style={{ padding: '14px 28px', borderRadius: 12, background: '#0f172a', color: '#fff' }}>+ Open Slot</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
                    {availabilitySlots.map(s => (
                      <div key={s.id} style={{ padding: 16, borderRadius: 16, border: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#000000' }}>
                        <div>
                          <div style={{ fontWeight: 800 }}>{new Date(s.startTime).toLocaleDateString()}</div>
                          <div style={{ fontSize: '0.8rem', color: '#000000' }}>{new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ color: s.isBooked ? '#2563eb' : '#16a34a', fontWeight: 800, fontSize: '0.8rem' }}>{s.isBooked ? 'BOOKED' : 'OPEN'}</span>
                          {!s.isBooked && (
                            <button
                              onClick={() => handleDeleteSlot(s.id)}
                              title="Delete slot"
                              style={{ background: '#fef2f2', border: 'none', borderRadius: 8, padding: '6px 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#ef4444' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
               </div>
               <div style={{ background: '#fff', borderRadius: 32, padding: 32, border: '1.5px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 16 }}>
                    <h3 style={{ color: '#000000', margin: 0 }}>Appointments</h3>
                    <div style={{ display: 'flex', gap: 8, background: '#f1f5f9', padding: 4, borderRadius: 12 }}>
                      <button 
                        onClick={() => setSchedulingSubTab('upcoming')}
                        style={{ padding: '6px 16px', borderRadius: 8, border: 'none', fontWeight: 700, fontSize: '0.85rem', background: schedulingSubTab === 'upcoming' ? '#fff' : 'transparent', color: schedulingSubTab === 'upcoming' ? '#0f172a' : '#64748b', cursor: 'pointer' }}
                      >
                        Upcoming
                      </button>
                      <button 
                        onClick={() => setSchedulingSubTab('history')}
                        style={{ padding: '6px 16px', borderRadius: 8, border: 'none', fontWeight: 700, fontSize: '0.85rem', background: schedulingSubTab === 'history' ? '#fff' : 'transparent', color: schedulingSubTab === 'history' ? '#0f172a' : '#64748b', cursor: 'pointer' }}
                      >
                        History
                      </button>
                    </div>
                  </div>

                  {schedulingSubTab === 'upcoming' ? (
                    <div style={{ display: 'grid', gap: 16 }}>
                      {scheduledConsultations.filter(c => c.status === 'SCHEDULED' || c.status === 'CONFIRMED' || c.status === 'ACCEPTED').length > 0 ? (
                        scheduledConsultations.filter(c => c.status === 'SCHEDULED' || c.status === 'CONFIRMED' || c.status === 'ACCEPTED').map(c => (
                          <div key={c.id} style={{ padding: 20, background: '#f8fafc', borderRadius: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                            <div>
                               <h4 style={{ margin: 0, fontSize: '1.1rem', color: '#000000' }}>{c.patient?.firstName} {c.patient?.lastName}</h4>
                               {c.patientNotes && (
                                 <p style={{ margin: '6px 0', fontSize: '0.85rem', color: '#4b5563', fontStyle: 'italic', background: '#f3f4f6', padding: '6px 12px', borderRadius: 8 }}>
                                   <strong>Symptoms:</strong> {c.patientNotes}
                                 </p>
                               )}
                               <p style={{ margin: '4px 0 8px 0', color: '#000000' }}>{new Date(c.scheduledFor).toLocaleString()}</p>
                               <span style={{ padding: '4px 8px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 800, background: c.status === 'CONFIRMED' ? '#dcfce7' : '#fef9c3', color: c.status === 'CONFIRMED' ? '#166534' : '#854d0e' }}>{c.status || 'SCHEDULED'}</span>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              {c.status !== 'CONFIRMED' && (
                                <button onClick={() => confirmConsultation(c.id)} style={{ padding: '8px 16px', background: '#e0f2fe', color: '#0369a1', borderRadius: 12, border: 'none', fontWeight: 700, cursor: 'pointer' }}>Confirm</button>
                              )}
                              <button onClick={() => cancelConsultation(c.id)} style={{ padding: '8px 16px', background: '#fef2f2', color: '#ef4444', borderRadius: 12, border: 'none', fontWeight: 700, cursor: 'pointer' }}>Cancel</button>
                              <button onClick={() => navigate(`/video/${c.videoRoomId || c.id}`, { state: { patientName: `${c.patient?.firstName || ''} ${c.patient?.lastName || ''}`.trim() } })} style={{ padding: '8px 16px', background: '#0f172a', color: '#fff', borderRadius: 12, border: 'none', fontWeight: 700, cursor: 'pointer' }}>Join</button>
                              <button onClick={() => setIssuingPrescriptionFor({ asgnId: c.id, patientId: c.patientId, patientName: `${c.patient?.firstName} ${c.patient?.lastName}`, patientUserId: c.patient?.userId || c.patient?.user?.id || '' })} style={{ padding: '8px 16px', background: '#f0fdf4', color: '#16a34a', borderRadius: 12, border: 'none', fontWeight: 700, cursor: 'pointer' }}>Prescribe</button>
                              <button onClick={() => setWritingNoteFor({ asgnId: c.id, patientName: `${c.patient?.firstName} ${c.patient?.lastName}` })} style={{ padding: '8px 16px', background: '#f8fafc', color: '#000000', borderRadius: 12, border: '1px solid #cbd5e1', fontWeight: 700, cursor: 'pointer' }}>Notes</button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="doctor-empty-state compact"><Calendar size={30} /><strong>No upcoming appointments</strong><span>Confirmed and pending appointments will appear here.</span></div>
                      )}
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gap: 16 }}>
                      {scheduledConsultations.filter(c => c.status === 'COMPLETED' || c.status === 'CANCELLED').length > 0 ? (
                        scheduledConsultations.filter(c => c.status === 'COMPLETED' || c.status === 'CANCELLED').map(c => (
                          <div key={c.id} style={{ padding: 20, background: '#f8fafc', borderRadius: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
                            <div>
                               <h4 style={{ margin: 0, fontSize: '1.1rem', color: '#000000' }}>{c.patient?.firstName} {c.patient?.lastName}</h4>
                               {c.patientNotes && (
                                 <p style={{ margin: '6px 0', fontSize: '0.85rem', color: '#4b5563', fontStyle: 'italic', background: '#f3f4f6', padding: '6px 12px', borderRadius: 8 }}>
                                   <strong>Symptoms:</strong> {c.patientNotes}
                                 </p>
                               )}
                               <p style={{ margin: '4px 0 8px 0', color: '#000000' }}>{new Date(c.scheduledFor).toLocaleString()}</p>
                               <span style={{ padding: '4px 8px', borderRadius: 6, fontSize: '0.75rem', fontWeight: 800, background: c.status === 'COMPLETED' ? '#dcfce7' : '#fee2e2', color: c.status === 'COMPLETED' ? '#166534' : '#991b1b' }}>{c.status || 'CANCELLED'}</span>
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                              <button onClick={() => { setViewingPrescriptionsFor({ patientId: c.patientId, patientName: `${c.patient?.firstName} ${c.patient?.lastName}` }); fetchPrescriptionHistory(c.patientId); }} style={{ padding: '8px 16px', background: '#f0fdf4', color: '#16a34a', borderRadius: 12, border: 'none', fontWeight: 700, cursor: 'pointer' }}>View Prescriptions</button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="doctor-empty-state compact"><Calendar size={30} /><strong>No history found</strong><span>Cancelled and completed consultations will appear here.</span></div>
                      )}
                    </div>
                  )}
               </div>
            </div>
          )}
        </div>

        {activeTab === 'monitoring' && (
          <aside style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
              <div style={{ background: '#fff', borderRadius: 24, padding: 24, border: '1.5px solid #f1f5f9' }}>
                 <h4 style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, color: '#000000' }}><Clock size={18} color="#16a34a" /> Consultation Hours</h4>
                 <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                   {(() => {
                     try {
                       const hours = JSON.parse(user?.consultationHours || '{}');
                       const activeDays = Object.entries(hours).filter(([_, cfg]: any) => cfg.active);
                       if (activeDays.length === 0) return <p style={{ fontSize: '0.8rem', color: '#000000', margin: 0 }}>No hours set yet. Update in profile.</p>;
                       return activeDays.map(([day, cfg]: any) => (
                         <div key={day} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                           <span style={{ fontWeight: 700, textTransform: 'capitalize', color: '#000000' }}>{day}</span>
                           <span style={{ color: '#000000' }}>{cfg.start} - {cfg.end}</span>
                         </div>
                       ));
                     } catch(e) { 
                       return <p style={{ fontSize: '0.8rem', color: '#000000', margin: 0 }}>{user?.consultationHours || 'Not set'}</p>; 
                     }
                   })()}
                 </div>
                 <button onClick={() => navigate('/profile/edit')} style={{ width: '100%', marginTop: 16, padding: '10px', borderRadius: 10, border: '1.5px solid #e2e8f0', background: '#fff', fontWeight: 700, color: '#16a34a', cursor: 'pointer' }}>Update Hours</button>
              </div>

              <div style={{ background: '#fff', borderRadius: 24, padding: 24, border: '1.5px solid #f1f5f9' }}>
                 <h4 style={{ marginBottom: 16, color: '#000000' }}>Clinical Tools</h4>
                 <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{['Drug Reference', 'Triage Guide', 'Lab Codes', 'Referrals'].map((t, i) => (<button key={i} style={{ width: '100%', padding: '10px', borderRadius: 10, border: '1px solid #f1f5f9', background: '#fff', textAlign: 'left', fontWeight: 600, color: '#000000' }}>{t}</button>))}</div>
              </div>

             <div style={{ background: '#fff', borderRadius: 24, padding: 24, border: '1.5px solid #f1f5f9' }}>
                <h4 style={{ color: '#000000' }}>Activity</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{assignments.slice(0, 3).map((a, i) => (<div key={i} style={{ display: 'flex', gap: 10 }}><div style={{ width: 6, height: 6, borderRadius: '50%', background: '#cbd5e1', marginTop: 6 }} /><div><p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, color: '#000000' }}>Patient Active</p><p style={{ margin: 0, fontSize: '0.7rem', color: '#000000' }}>{a.patient?.firstName}</p></div></div>))}</div>
             </div>
          </aside>
        )}
      </div>

      <style>{`
        .doctor-dashboard-shell {
          max-width: 1200px;
          margin: 0 auto;
          padding: 32px 24px;
          display: flex;
          flex-direction: column;
          gap: 28px;
          background: #f8fafc;
        }
        .doctor-hero {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 24px;
          background: #fff;
          padding: 28px;
          border-radius: 8px;
          border: 1px solid #e2e8f0;
          box-shadow: 0 10px 20px rgba(15, 23, 42, 0.04);
        }
        .doctor-stat-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }
        .doctor-stat-card {
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 18px;
          min-height: 112px;
          display: grid;
          gap: 8px;
          color: #16a34a;
          box-shadow: 0 10px 20px rgba(15, 23, 42, 0.04);
        }
        .doctor-stat-card.dark {
          background: #0f172a;
          border-color: #0f172a;
        }
        .doctor-stat-card span {
          color: #000000;
          font-size: 0.78rem;
          font-weight: 850;
          text-transform: uppercase;
        }
        .doctor-stat-card.dark span { color: #94a3b8; }
        .doctor-stat-card strong {
          color: #000000;
          font-size: 1.65rem;
          line-height: 1;
        }
        .doctor-stat-card.dark strong { color: #fff; }
        .doctor-empty-state {
          min-height: 220px;
          border: 1px dashed #cbd5e1;
          border-radius: 8px;
          background: #fff;
          display: grid;
          place-items: center;
          align-content: center;
          gap: 8px;
          color: #000000;
          text-align: center;
          padding: 28px;
        }
        .doctor-empty-state.compact { min-height: 160px; }
        .doctor-empty-state svg { color: #000000; }
        .doctor-empty-state strong { color: #000000; }
        .spinner { animation: doctorSpin 0.9s linear infinite; }
        @keyframes doctorSpin { to { transform: rotate(360deg); } }
        @media (max-width: 900px) {
          .doctor-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .doctor-dashboard-shell > div[style*="grid-template-columns"] { grid-template-columns: 1fr !important; }
        }
        @media (max-width: 640px) {
          .doctor-dashboard-shell { padding: 20px 16px; }
          .doctor-hero { align-items: stretch; flex-direction: column; padding: 22px; }
          .doctor-hero > div:last-child { width: 100%; flex-direction: column; align-items: stretch !important; }
          .doctor-stat-grid { grid-template-columns: 1fr; }
        }
      `}</style>
    </div>
  );
};

export default DoctorDashboard;
