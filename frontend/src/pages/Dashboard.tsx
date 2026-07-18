import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion } from 'framer-motion';
import { 
  ClipboardList, Stethoscope, Activity, 
  Heart, Droplets, Scale, Thermometer, History, User, 
  ShoppingBag, Shield, Zap, Calendar, LogOut, Bell,
  TrendingUp, FileText, PackageCheck, RefreshCw, Settings, Star,
  ArrowRight
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import OrderReceipt from '../components/OrderReceipt';
import JourneyTracker from '../components/JourneyTracker';
import JourneyDiscovery from '../components/JourneyDiscovery';
import { MonitoringService } from '../services/monitoring.service';
import { PharmacyService } from '../services/pharmacy.service';
import { PrescriptionService } from '../services/prescription.service';
import { API_BASE_URL } from '../config/api';
import { io } from 'socket.io-client';
import { Info } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';

/* ── Metric Card ── */
interface MetricCardProps {
  type: string;
  icon: any;
  color: string;
  value: string;
  unit: string;
  hint: string;
  isActive: boolean;
  onClick: () => void;
}

interface QuickActionButtonProps {
  onClick: () => void;
  icon: React.ElementType;
  label: string;
  subtitle?: string;
  gradient?: string;
}

interface SideCardProps {
  title: string;
  children: React.ReactNode;
}

const MetricCard: React.FC<MetricCardProps> = ({ type, icon: Icon, color, value, unit, hint, isActive, onClick }) => (
  <motion.div 
    whileHover={{ y: -2 }}
    whileTap={{ scale: 0.98 }}
    onClick={onClick}
    style={{
      padding: '20px', borderRadius: 24, cursor: 'pointer', minHeight: 132,
      background: '#ffffff',
      border: '1.5px solid', borderColor: isActive ? '#22c55e' : '#d1fae5',
      boxShadow: isActive ? '0 12px 24px rgba(22, 163, 74, 0.16)' : '0 6px 16px rgba(22, 163, 74, 0.08)',
      display: 'flex', flexDirection: 'column', gap: 12, transition: 'all 0.2s'
    }}
  >
    <div style={{ 
      width: 40, height: 40, borderRadius: 12, 
      background: `${color}10`,
      display: 'flex', alignItems: 'center', justifyContent: 'center'
    }}>
      <Icon color={color} size={20} />
    </div>
    <div>
      <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, color: '#166534', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{type}</p>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
        <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#14532d' }}>{value || '--'}</h3>
        <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#166534' }}>{unit}</span>
      </div>
      <p style={{ margin: '6px 0 0', fontSize: '0.72rem', fontWeight: 600, color: '#15803d' }}>{hint}</p>
    </div>
  </motion.div>
);

const getCardTheme = (label: string) => {
  switch (label) {
    case 'Talk to Expert AI':
      return {
        accent: '#0d9488',
        bgLight: '#f0fdfa',
        border: 'rgba(13, 148, 136, 0.18)',
        shadow: 'rgba(13, 148, 136, 0.12)'
      };
    case 'Log All Vitals':
      return {
        accent: '#2563eb',
        bgLight: '#eff6ff',
        border: 'rgba(37, 99, 235, 0.18)',
        shadow: 'rgba(37, 99, 235, 0.12)'
      };
    case 'Talk to Doctor':
      return {
        accent: '#ea580c',
        bgLight: '#fff7ed',
        border: 'rgba(234, 88, 12, 0.18)',
        shadow: 'rgba(234, 88, 12, 0.12)'
      };
    case 'Health Vault':
    default:
      return {
        accent: '#8b5cf6',
        bgLight: '#f5f3ff',
        border: 'rgba(139, 92, 246, 0.18)',
        shadow: 'rgba(139, 92, 246, 0.12)'
      };
  }
};

const QuickActionButton: React.FC<QuickActionButtonProps> = ({ onClick, icon: Icon, label, subtitle }) => {
  const theme = getCardTheme(label);
  return (
    <button
      onClick={onClick}
      className="action-card-modern"
      style={{
        '--accent-color': theme.accent,
        '--bg-light': theme.bgLight,
        '--border-light': theme.border,
        '--shadow-color': theme.shadow
      } as React.CSSProperties}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
        <div className="action-card-icon-wrapper">
          <Icon size={22} strokeWidth={2.2} />
        </div>
        <div className="action-card-arrow-wrapper">
          <ArrowRight size={18} strokeWidth={2.5} />
        </div>
      </div>
      <div className="action-card-body">
        <h4 className="action-card-title">{label}</h4>
        {subtitle && <p className="action-card-desc">{subtitle}</p>}
      </div>
    </button>
  );
};

const SideCard: React.FC<SideCardProps> = ({ title, children }) => (
  <div className="side-card">
    <div className="side-card-head">
      <h3>{title}</h3>
    </div>
    {children}
  </div>
);

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { showToast } = useNotifications();
  const isDoctor = user?.role === 'DOCTOR';

  const [metricType, setMetricType] = useState('Blood Pressure');
  const [metricValue, setMetricValue] = useState('');
  const [metricError, setMetricError] = useState('');
  const [metricFeedback, setMetricFeedback] = useState('');
  const [isLogging, setIsLogging] = useState(false);
  const [clinicalNotes, setClinicalNotes] = useState<any[]>([]);
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [pharmacySnapshot, setPharmacySnapshot] = useState<any[]>([]);
  const [lastPharmacySync, setLastPharmacySync] = useState('');
  const [reminders, setReminders] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [adherence, setAdherence] = useState<any>(null);
  const [latestMetrics, setLatestMetrics] = useState<Record<string, string>>({});
  const [metricSeries, setMetricSeries] = useState<Record<string, Array<{ v: number; v2?: number }>>>({});
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [consultations, setConsultations] = useState<any[]>([]);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [isRescheduling, setIsRescheduling] = useState(false);

  // Reviews state
  const [reviewingConsultation, setReviewingConsultation] = useState<any | null>(null);
  const [rating, setRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState<string>('');
  const [isSubmittingReview, setIsSubmittingReview] = useState<boolean>(false);

  // Refill Reminder state
  const [creatingReminderFor, setCreatingReminderFor] = useState<string | null>(null);
  const [reminderInterval, setReminderInterval] = useState<number>(30);
  const [lastRefillDate, setLastRefillDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isSavingReminder, setIsSavingReminder] = useState<boolean>(false);

  const handleReschedule = async (id: string) => {
    if (!rescheduleDate) return;
    setIsRescheduling(true);
    try {
      const res = await fetch(`${API_BASE_URL}/scheduling/consultations/${id}/reschedule`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({ scheduledFor: new Date(rescheduleDate).toISOString() })
      });
      if (res.ok) {
        showToast('success', 'Appointment Rescheduled', 'Your consultation has been rescheduled successfully.');
        setReschedulingId(null);
        setRescheduleDate('');
        fetchConsultations();
      } else {
        const err = await res.json();
        showToast('error', 'Rescheduling failed', err.message || 'Could not reschedule appointment.');
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Error', 'Failed to reschedule.');
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleSaveReview = async () => {
    if (!reviewingConsultation || rating === 0) return;
    setIsSubmittingReview(true);
    try {
      const res = await fetch(`${API_BASE_URL}/consultations/${reviewingConsultation.id}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({ rating, comment: reviewComment })
      });
      if (res.ok) {
        showToast('success', 'Thank You!', 'Your review has been submitted successfully.');
        setReviewingConsultation(null);
        setRating(0);
        setReviewComment('');
        fetchConsultations();
      } else {
        const err = await res.json();
        showToast('error', 'Error', err.message || 'Failed to submit review.');
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Error', 'Connection error.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleCreateReminder = async () => {
    if (!creatingReminderFor) return;
    setIsSavingReminder(true);
    try {
      const res = await fetch(`${API_BASE_URL}/patient-intelligence/reminders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user?.token}`
        },
        body: JSON.stringify({
          medicineName: creatingReminderFor,
          intervalDays: Number(reminderInterval),
          lastRefillDate: new Date(lastRefillDate).toISOString()
        })
      });
      if (res.ok) {
        showToast('success', 'Refill Reminder Set', `We will notify you every ${reminderInterval} days to refill ${creatingReminderFor}.`);
        setCreatingReminderFor(null);
        setReminderInterval(30);
        setLastRefillDate(new Date().toISOString().split('T')[0]);
        fetchPatientIntelligence();
      } else {
        const err = await res.json();
        showToast('error', 'Error', err.message || 'Failed to set reminder.');
      }
    } catch (err) {
      console.error(err);
      showToast('error', 'Error', 'Connection error.');
    } finally {
      setIsSavingReminder(false);
    }
  };
  const [journeyRefresh, setJourneyRefresh] = useState(0);
  const [healthInsight, setHealthInsight] = useState<string>('');
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<'prescriptions' | 'notes' | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'journey'>('overview');
  const [timelineEvents, setTimelineEvents] = useState<any[]>([]);
  const socketRef = React.useRef<any>(null);

  const Drawer: React.FC<{ isOpen: boolean, onClose: () => void, title: React.ReactNode, children: React.ReactNode, width?: number }> = ({ isOpen, onClose, title, children, width = 500 }) => {
    if (!isOpen) return null;
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.3)', backdropFilter: 'blur(4px)' }} onClick={onClose} />
        <div className="slide-left" style={{ position: 'relative', width: '100%', maxWidth: width, background: '#fff', height: '100%', boxShadow: '-20px 0 50px rgba(0,0,0,0.1)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '24px 32px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 12, color: '#000000' }}>{title}</h3>
            <button onClick={onClose} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', width: 36, height: 36, borderRadius: '50%', cursor: 'pointer', fontWeight: 800, color: '#000000', display: 'grid', placeItems: 'center', transition: 'all 0.2s' }} onMouseEnter={e => e.currentTarget.style.background = '#e2e8f0'} onMouseLeave={e => e.currentTarget.style.background = '#f8fafc'}>✕</button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '32px' }}>
            {children}
          </div>
        </div>
        <style>{`.slide-left { animation: slideLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1); } @keyframes slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }`}</style>
      </div>
    );
  };

  const metricConfig: Record<string, { icon: any; color: string; unit: string; hint: string; placeholder: string; parser: (value: string) => { v: number; v2?: number } | null }> = {
    'Blood Pressure': {
      icon: Activity,
      color: '#16a34a',
      unit: 'mmHg',
      hint: 'Format: systolic/diastolic (e.g., 120/80)',
      placeholder: 'Enter Blood Pressure (e.g. 120/80)',
      parser: (value: string) => {
        const m = value.trim().match(/^(\d{2,3})\/(\d{2,3})$/);
        if (!m) return null;
        return { v: Number(m[1]), v2: Number(m[2]) };
      },
    },
    'Blood Sugar': {
      icon: Droplets,
      color: '#ef4444',
      unit: 'mg/dL',
      hint: 'Typical fasting range ~70-99 mg/dL',
      placeholder: 'e.g., 95',
      parser: (value: string) => {
        const n = Number(value);
        return Number.isFinite(n) ? { v: n } : null;
      },
    },
    'Heart Rate': {
      icon: Heart,
      color: '#f97316',
      unit: 'BPM',
      hint: 'Resting range often ~60-100 BPM',
      placeholder: 'e.g., 72',
      parser: (value: string) => {
        const n = Number(value);
        return Number.isFinite(n) ? { v: n } : null;
      },
    },
    Temperature: {
      icon: Thermometer,
      color: '#3b82f6',
      unit: '°C',
      hint: 'Normal body temperature is around 36.5-37.5°C',
      placeholder: 'e.g., 36.8',
      parser: (value: string) => {
        const n = Number(value);
        return Number.isFinite(n) ? { v: n } : null;
      },
    },
    BMI: {
      icon: Scale,
      color: '#9333ea',
      unit: 'kg/m²',
      hint: 'Healthy adult range often ~18.5-24.9',
      placeholder: 'e.g., 22.1',
      parser: (value: string) => {
        const n = Number(value);
        return Number.isFinite(n) ? { v: n } : null;
      },
    },
  };

  const validateMetricValue = (type: string, rawValue: string): string | null => {
    if (!rawValue.trim()) return 'Please enter a value.';
    if (type === 'Blood Pressure') {
      if (!/^(\d{2,3})\/(\d{2,3})$/.test(rawValue.trim())) return 'Use blood pressure format like 120/80.';
      return null;
    }
    const n = Number(rawValue);
    if (!Number.isFinite(n)) return 'Enter a valid number.';
    if (type === 'Blood Sugar' && (n < 20 || n > 600)) return 'Blood sugar value seems out of valid range.';
    if (type === 'Heart Rate' && (n < 20 || n > 250)) return 'Heart rate value seems out of valid range.';
    if (type === 'Temperature' && (n < 30 || n > 45)) return 'Temperature value seems out of valid range.';
    if (type === 'BMI' && (n < 10 || n > 80)) return 'BMI value seems out of valid range.';
    return null;
  };

  const fetchOrders = React.useCallback(async () => {
    try {
      const data = await PharmacyService.getMyOrders();
      setOrders(data);
    } catch (err) { console.error(err); }
  }, []);

  const fetchPharmacySnapshot = React.useCallback(async () => {
    try {
      const data = await PharmacyService.getPharmacies();
      setPharmacySnapshot(data);
      setLastPharmacySync(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) { console.error(err); }
  }, []);

  const fetchPrescriptions = React.useCallback(async () => {
    try {
      const data = await PrescriptionService.getPatientPrescriptions();
      setPrescriptions(data);
    } catch (err) { console.error(err); }
  }, []);

  const fetchPatientIntelligence = React.useCallback(async () => {
    if (!user?.token) return;
    try {
      const [remRes, altRes, adhRes] = await Promise.all([
        fetch(`${API_BASE_URL}/patient-intelligence/reminders`, { headers: { Authorization: `Bearer ${user.token}` } }),
        fetch(`${API_BASE_URL}/patient-intelligence/alerts`, { headers: { Authorization: `Bearer ${user.token}` } }),
        fetch(`${API_BASE_URL}/patient-intelligence/adherence`, { headers: { Authorization: `Bearer ${user.token}` } }),
      ]);
      if (remRes.ok) setReminders(await remRes.json());
      if (altRes.ok) setAlerts(await altRes.json());
      if (adhRes.ok) setAdherence(await adhRes.json());
    } catch (err) { console.error(err); }
  }, [user?.token]);

  const fetchConsultations = React.useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/scheduling/patient-consultations`, {
        headers: { Authorization: `Bearer ${user?.token}` }
      });
      if (res.ok) setConsultations(await res.json());
    } catch (err) { console.error(err); }
  }, [user?.token]);

  const cancelConsultation = async (id: string) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      const res = await fetch(`${API_BASE_URL}/scheduling/consultations/${id}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user?.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Patient cancelled' })
      });
      if (res.ok) fetchConsultations();
    } catch (err) { console.error(err); }
  };

  const fetchNotes = React.useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await MonitoringService.getPatientNotes(user.id);
      const allNotes = data.flatMap((asgn: any) => 
        asgn.notes.map((n: any) => ({ ...n, doctorName: `${asgn.doctor.firstName} ${asgn.doctor.lastName}` }))
      ).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setClinicalNotes(allNotes);
    } catch (err) { console.error(err); }
  }, [user?.id]);

  const fetchLatestMetrics = React.useCallback(async () => {
    if (!user?.id) return;
    try {
       const data = await MonitoringService.getPatientMetrics(user.id);
       console.log('DEBUG metrics:', data);
       const map: Record<string, string> = {};
       const seriesMap: Record<string, Array<{ v: number; v2?: number; date: string }>> = {};
       
       // Build Timeline Events
       const events = data.map((m: any) => ({
         id: m.id,
         type: 'vitals',
         title: `Vital Recorded: ${m.type}`,
         description: `Value logged: ${m.value}`,
         date: m.measuredAt || m.createdAt
       })).sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
       console.log('Fetched timeline events:', events.length);
       setTimelineEvents(events);

       data.forEach((m: any) => {
        if (!map[m.type]) map[m.type] = m.value;
        const cfg = metricConfig[m.type];
        const parsed = cfg ? cfg.parser(String(m.value)) : null;
        if (parsed) {
          if (!seriesMap[m.type]) seriesMap[m.type] = [];
          seriesMap[m.type].push({ 
            ...parsed, 
            date: new Date(m.measuredAt).toLocaleDateString([], { month: 'short', day: 'numeric' }) 
          });
        }
      });
       Object.keys(seriesMap).forEach((key) => {
        seriesMap[key] = seriesMap[key].slice(0, 10).reverse();
       });
       setLatestMetrics(map);
       setMetricSeries(seriesMap);

       // Also fetch AI insight
       setIsLoadingInsight(true);
       try {
         const insightData = await MonitoringService.getHealthInsight();
         setHealthInsight(insightData.insight);
       } catch (err) {
         console.error('Failed to fetch insight', err);
       } finally {
         setIsLoadingInsight(false);
       }
    } catch (e) { console.error(e); }
  }, [user?.id]);

  useEffect(() => {
    if (!isDoctor && user?.id) {
      const init = async () => {
        await Promise.all([fetchNotes(), fetchPrescriptions(), fetchOrders(), fetchLatestMetrics(), fetchConsultations(), fetchPharmacySnapshot(), fetchPatientIntelligence()]);
      };
      init();

      // Initialize Socket for real-time sync — connect once per session
      socketRef.current = io(API_BASE_URL.replace('/api', ''), {
        auth: { token: user.token },
        transports: ['websocket']
      });

      socketRef.current.on('connect', () => {
        socketRef.current.emit('register', { userId: user.id, role: user.role });
      });

      socketRef.current.on('data-update', (payload: any) => {
        // Smart refresh based on payload type
        if (payload?.type === 'PRESCRIPTION') fetchPrescriptions();
        if (payload?.type === 'VITALS') fetchLatestMetrics();
        if (payload?.type === 'ORDER') fetchOrders();
      });

      socketRef.current.on('refill-reminder-alert', () => {
        fetchPatientIntelligence();
      });

      socketRef.current.on('medicine-available-alert', () => {
        fetchPatientIntelligence();
      });

      socketRef.current.on('inventory-updated', (payload: any) => {
        fetchPharmacySnapshot();
        showToast('info', 'Medicine availability updated', `Pharmacy stock refreshed (${payload?.reason || 'update'}).`);
      });

      socketRef.current.on('profile-updated', () => {
        fetchPharmacySnapshot();
      });

      socketRef.current.on('order-status-updated', () => {
        fetchOrders();
      });

      socketRef.current.on('consultation-updated', () => {
        fetchConsultations();
      });

      return () => socketRef.current?.disconnect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDoctor, user?.id, user?.token]);

  const pharmacyAvailability = React.useMemo(() => {
    const medicineCount = pharmacySnapshot.reduce((sum, pharmacy) => sum + (pharmacy.medicines?.length || 0), 0);
    const nearbyReady = pharmacySnapshot.filter((pharmacy) => (pharmacy.medicines?.length || 0) > 0).length;
    const deliveryReady = pharmacySnapshot.filter((pharmacy) => pharmacy.deliveryAvailable && (pharmacy.medicines?.length || 0) > 0).length;
    const latestRestock = pharmacySnapshot
      .map((pharmacy) => pharmacy.lastSyncAt)
      .filter(Boolean)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

    return { medicineCount, nearbyReady, deliveryReady, latestRestock };
  }, [pharmacySnapshot]);

  const handleLogMetric = async () => {
    console.log(`DEBUG [handleLogMetric]: Type=${metricType}, Value=${metricValue}`);
    const error = validateMetricValue(metricType, metricValue);
    if (error) {
      setMetricError(error);
      setMetricFeedback('');
      return;
    }
    setMetricError('');
    setIsLogging(true);
    try {
      await MonitoringService.logMetric({ type: metricType, value: metricValue });
      setLatestMetrics(prev => ({ ...prev, [metricType]: metricValue }));
      const cfg = metricConfig[metricType];
      const parsed = cfg?.parser(metricValue);
      if (parsed) {
        setMetricSeries(prev => ({
          ...prev,
          [metricType]: [...(prev[metricType] || []), { 
            ...parsed, 
            date: new Date().toLocaleDateString([], { month: 'short', day: 'numeric' }) 
          }].slice(-10),
        }));
      }
      setMetricFeedback(`${metricType} logged successfully.`);
      setMetricValue('');
      await fetchLatestMetrics();
      try {
        const insightData = await MonitoringService.getHealthInsight();
        setHealthInsight(insightData.insight);
      } catch (e) {
        console.warn('Silent failure fetching insight after log', e);
      }
    } catch (err) {
      console.error(err);
      setMetricError('Failed to log metric. Please try again.');
      setMetricFeedback('');
    } finally { setIsLogging(false); }
  };

  if (isDoctor) {
    return (
      <div style={{ padding: 100, textAlign: 'center' }}>
        <Shield size={48} color="var(--primary)" />
        <h2>Doctor Dashboard</h2>
        <p>Please use the professional dashboard for clinical tasks.</p>
        <button className="btn btn-primary" onClick={() => navigate('/doctor/dashboard')}>Go to Doctor Hub</button>
      </div>
    );
  }

  return (
    <div className="dash-container">
      {/* Top Welcome Bar */}
      <header className="dash-header">
        <div className="welcome-text">
          <h1>Hi, {user?.name?.split(' ')[0] || 'Patient'}</h1>
          <p className="welcome-sub">Track vitals, follow advice, and act quickly on what matters today.</p>
          <div className="status-pill">
            <Zap size={14} fill="var(--primary)" color="var(--primary)" />
            <span>Health ID: BWH-{user?.id?.slice(0,6).toUpperCase()}</span>
          </div>
        </div>
        <div className="header-actions">
           <button onClick={() => navigate('/profile/edit')} className="btn-soft" title="Edit Profile">
            <User size={16} />
            <span>Edit Profile</span>
          </button>
          <button onClick={() => navigate('/notifications')} className="btn-soft" title="Notifications">
            <Bell size={16} />
            <span>Notifications</span>
          </button>
           <button onClick={logout} className="btn-soft danger" title="Log Out">
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Drawers */}
      <Drawer 
        isOpen={activeDrawer === 'prescriptions'} 
        onClose={() => setActiveDrawer(null)} 
        title={<><Stethoscope size={20} color="#16a34a" /> Prescription History</>}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {prescriptions.length > 0 ? prescriptions.map((p: any) => (
            <div key={p.id} style={{ padding: 20, borderRadius: 16, background: '#f8fafc', border: '1px solid #e2e8f0', color: '#000000' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ fontWeight: 800, color: '#000000' }}>{new Date(p.createdAt).toLocaleDateString()}</span>
                <span style={{ fontSize: '0.75rem', color: '#16a34a', fontWeight: 800, background: '#f0fdf4', padding: '4px 8px', borderRadius: 6 }}>{p.status || 'ACTIVE'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {p.medications?.map((m: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#ffffff', padding: '10px 14px', borderRadius: 12, border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#16a34a' }} />
                      <div>
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a', display: 'block' }}>{m.name}</span>
                        <span style={{ color: '#64748b', fontSize: '0.8rem' }}>{m.dosage} {m.frequency ? `• ${m.frequency}` : ''} {m.duration ? `• ${m.duration}` : ''}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setCreatingReminderFor(m.name)}
                      style={{ padding: '6px 12px', background: '#f0fdf4', color: '#16a34a', border: '1px solid #bbf7d0', borderRadius: 8, fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                    >
                      ⏰ Remind
                    </button>
                  </div>
                ))}
              </div>
              <p style={{ margin: '12px 0 0', fontSize: '0.8rem', color: '#000000', borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
                Dr. {p.consultation?.doctor?.lastName || 'Physician'}
              </p>
            </div>
          )) : <p style={{ color: '#000000', textAlign: 'center' }}>No prescriptions found.</p>}
        </div>
      </Drawer>

      <Drawer 
        isOpen={activeDrawer === 'notes'} 
        onClose={() => setActiveDrawer(null)} 
        title={<><ClipboardList size={20} color="#3b82f6" /> Clinical Notes</>}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {clinicalNotes.length > 0 ? clinicalNotes.map((n: any) => (
            <div key={n.id} style={{ padding: 20, borderRadius: 16, background: '#f8fafc', border: '1px solid #e2e8f0', color: '#000000' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <span style={{ fontWeight: 800, color: '#000000' }}>{new Date(n.createdAt).toLocaleDateString()}</span>
                <span style={{ fontSize: '0.75rem', color: '#000000', fontWeight: 600 }}>By {n.doctorName}</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.95rem', color: '#000000', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{n.content}</p>
            </div>
          )) : <p style={{ color: '#000000', textAlign: 'center' }}>No clinical notes yet.</p>}
        </div>
      </Drawer>

      <section className="primary-actions-grid">
        <QuickActionButton onClick={() => navigate('/chat')} icon={Zap} label="Talk to Expert AI" subtitle="Get instant medical guidance" gradient="linear-gradient(135deg, #16a34a, #0d9488)" />
        <QuickActionButton onClick={() => navigate('/data-collection')} icon={ClipboardList} label="Log All Vitals" subtitle="Track your health metrics" gradient="linear-gradient(135deg, #3b82f6, #6366f1)" />
        <QuickActionButton onClick={() => navigate('/consultations')} icon={Stethoscope} label="Talk to Doctor" subtitle="Book or call a specialist" gradient="linear-gradient(135deg, #f97316, #ef4444)" />
        <QuickActionButton onClick={() => navigate('/health-vault')} icon={Shield} label="Health Vault" subtitle="View secure health records" gradient="linear-gradient(135deg, #8b5cf6, #a855f7)" />
      </section>

      <section className="patient-snapshot-grid">
        <div className="patient-snapshot-card dark">
          <div>
            <span>Care readiness</span>
            <strong>{consultations.length} upcoming</strong>
          </div>
          <Calendar size={22} />
        </div>
        <div className="patient-snapshot-card">
          <div>
            <span>Active prescriptions</span>
            <strong>{prescriptions.length}</strong>
          </div>
          <Stethoscope size={22} />
        </div>
        <div className="patient-snapshot-card">
          <div>
            <span>Available medicines</span>
            <strong>{pharmacyAvailability.medicineCount}</strong>
          </div>
          <PackageCheck size={22} />
        </div>
      </section>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, background: '#f1f5f9', padding: 4, borderRadius: 16, width: 'fit-content' }}>
        <button onClick={() => setActiveTab('overview')} style={{ padding: '10px 24px', borderRadius: 12, border: 'none', fontWeight: 700, background: activeTab === 'overview' ? '#fff' : 'transparent', color: activeTab === 'overview' ? '#0f172a' : '#64748b', cursor: 'pointer', transition: 'all 0.2s' }}>Overview</button>
        <button onClick={() => setActiveTab('journey')} style={{ padding: '10px 24px', borderRadius: 12, border: 'none', fontWeight: 700, background: activeTab === 'journey' ? '#fff' : 'transparent', color: activeTab === 'journey' ? '#0f172a' : '#64748b', cursor: 'pointer', transition: 'all 0.2s' }}>Health Journey</button>
      </div>

      {/* Main Grid Layout */}
      {activeTab === 'overview' ? (
        <div className="dash-grid">
        
        {/* Left Column: Metrics & Chart */}
        <section className="dash-col main-col">
          {consultations.filter((c: any) => c.status === 'COMPLETED' && !c.review).length > 0 && (
            <div style={{ background: 'linear-gradient(135deg, #fef3c7 0%, #fffbeb 100%)', border: '1.5px solid #fde68a', borderRadius: 24, padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Star size={20} color="#d97706" fill="#d97706" />
                <div style={{ flex: 1 }}>
                  <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#92400e' }}>Consultation Feedback</h4>
                  <p style={{ margin: '2px 0 0 0', color: '#b45309', fontSize: '0.85rem', fontWeight: 650 }}>
                    You have completed visit(s) awaiting your feedback. Help us keep care quality high!
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                {consultations.filter((c: any) => c.status === 'COMPLETED' && !c.review).map((c: any) => (
                  <button
                    key={c.id}
                    onClick={() => { setReviewingConsultation(c); }}
                    style={{ background: '#d97706', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: 10, fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', transition: 'background 0.2s' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#b45309'}
                    onMouseLeave={e => e.currentTarget.style.background = '#d97706'}
                  >
                    Rate Dr. {c.doctor?.lastName} ({new Date(c.scheduledFor).toLocaleDateString()})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="section-head">
            <div className="section-title">
              <TrendingUp size={18} color="var(--primary)" />
              <h2>Vitals Overview</h2>
            </div>
          </div>

          <div className="metrics-grid">
            {Object.keys(metricConfig).map((type) => {
              const cfg = metricConfig[type];
              return (
              <MetricCard 
                key={type}
                type={type}
                icon={cfg.icon}
                color={cfg.color}
                unit={cfg.unit}
                hint={cfg.hint}
                value={latestMetrics[type] || ''}
                isActive={metricType === type}
                onClick={() => {
                  setMetricType(type);
                  setMetricError('');
                  setMetricFeedback('');
                }}
              />
            )})}
          </div>

          <div className="chart-box">
             <div className="chart-info">
                <h3>{metricType} Trend</h3>
                <div className="chart-legend">
                   <span className="dot" style={{ background: 'var(--primary)' }} />
                   <span>{metricType === 'Blood Pressure' ? 'Systolic' : 'Value'}</span>
                   {metricType === 'Blood Pressure' && (
                     <>
                       <span className="dot" style={{ background: '#3b82f6', marginLeft: 12 }} />
                       <span>Diastolic</span>
                     </>
                   )}
                </div>
             </div>
             <div className="chart-area" style={{ marginTop: 16, height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart 
                    data={(metricSeries[metricType]?.length ? metricSeries[metricType] : [{ v: 0, date: '' }]) as any}
                    margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="chartGradient2" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis 
                      dataKey="date" 
                      fontSize={10} 
                      fontWeight={700} 
                      tick={{ fill: '#94a3b8' }} 
                      axisLine={false} 
                      tickLine={false} 
                      minTickGap={20}
                    />
                    <YAxis 
                      domain={metricType === 'Blood Pressure' ? [40, 200] : ['auto', 'auto']} 
                      fontSize={10} 
                      fontWeight={700} 
                      tick={{ fill: '#94a3b8' }} 
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        borderRadius: '12px', 
                        border: 'none', 
                        boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                        fontSize: '0.8rem',
                        fontWeight: 700
                      }}
                      formatter={(val: any, name: any) => {
                        const label = metricType === 'Blood Pressure' 
                          ? (name === 'v' ? 'Systolic' : 'Diastolic')
                          : 'Value';
                        return [`${val} ${metricConfig[metricType].unit}`, label];
                      }}
                    />
                    
                    {metricType === 'Blood Pressure' && (
                      <>
                        <ReferenceLine y={120} stroke="#16a34a" strokeDasharray="3 3" label={{ position: 'right', value: 'Normal Sys', fill: '#16a34a', fontSize: 9, fontWeight: 800 }} />
                        <ReferenceLine y={80} stroke="#3b82f6" strokeDasharray="3 3" label={{ position: 'right', value: 'Normal Dia', fill: '#3b82f6', fontSize: 9, fontWeight: 800 }} />
                        <Area type="monotone" dataKey="v2" stroke="#3b82f6" strokeWidth={3} fill="url(#chartGradient2)" animationDuration={1000} />
                      </>
                    )}
                    
                    <Area type="monotone" dataKey="v" stroke="var(--primary)" strokeWidth={3} fill="url(#chartGradient)" animationDuration={1000} />
                  </AreaChart>
                </ResponsiveContainer>
             </div>

             {/* AI Health Insight Section */}
             <div style={{
               marginTop: 20, padding: '16px 20px', background: '#f0fdf4', borderRadius: 16,
               border: '1.5px solid #bbf7d0', display: 'flex', gap: 14, alignItems: 'flex-start'
             }}>
                <div style={{
                  width: 32, height: 32, borderRadius: 10, background: '#16a34a',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  marginTop: 2
                }}>
                  <Zap size={18} color="white" fill="white" />
                </div>
                <div>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '0.85rem', fontWeight: 800, color: '#14532d', textTransform: 'uppercase', letterSpacing: '0.05em' }}>AI Health Insight</h4>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: '#166534', fontWeight: 600, lineHeight: 1.5 }}>
                    {isLoadingInsight ? 'Analyzing your health data...' : healthInsight || 'Logging more vitals helps generate better insights.'}
                  </p>
                </div>
             </div>

             <div className="log-input-row">
                <input 
                  type="text" 
                  value={metricValue} 
                  onChange={e => {
                    setMetricValue(e.target.value);
                    if (metricError) setMetricError('');
                    if (metricFeedback) setMetricFeedback('');
                  }}
                  placeholder={metricConfig[metricType]?.placeholder || `Enter ${metricType}...`}
                />
                <button disabled={isLogging || !metricValue} onClick={handleLogMetric} className="btn-log">
                  {isLogging ? 'Saving...' : 'Log Metric'}
                </button>
             </div>
             {metricError && <p className="metric-error">{metricError}</p>}
             {!metricError && metricFeedback && <p className="metric-success">{metricFeedback}</p>}
          </div>
          
          {/* Health Journey Tracker */}
          <div style={{ marginTop: 24 }}>
            <JourneyTracker key={journeyRefresh} />
          </div>

          <JourneyDiscovery onEnrolled={() => setJourneyRefresh(prev => prev + 1)} />

        </section>

        {/* Right Column: Quick Feed */}
        <aside className="dash-col side-col">
          <SideCard title="Upcoming Consultations">
            {consultations.filter(c => c.status === 'SCHEDULED' || c.status === 'CONFIRMED').length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {consultations.filter(c => c.status === 'SCHEDULED' || c.status === 'CONFIRMED').slice(0, 3).map((c: any) => (
                  <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 12, background: '#f8fafc', borderRadius: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <p style={{ margin: 0, fontWeight: 800, fontSize: '0.9rem', color: '#000000' }}>Dr. {c.doctor?.lastName}</p>
                        <p style={{ margin: 0, fontSize: '0.75rem', color: '#000000' }}>
                          {new Date(c.scheduledFor).toLocaleDateString()} at {new Date(c.scheduledFor).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <span className="status-tag accepted">{c.status}</span>
                    </div>
                    {c.patientNotes && (
                      <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: '#475569', background: '#f1f5f9', padding: '6px 10px', borderRadius: 8 }}>
                        <strong>Symptoms:</strong> {c.patientNotes}
                      </p>
                    )}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button 
                        onClick={() => navigate(`/video/${c.videoRoomId || c.id}`, {
                          state: {
                            doctorId: c.doctor?.userId,
                            doctorName: `Dr. ${c.doctor?.lastName}`,
                            doctorWhatsApp: c.doctor?.whatsappNumber
                          }
                        })}
                        style={{ flex: 1, padding: '8px', background: '#0f172a', color: '#fff', border: 'none', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem' }}
                      >
                        Join Call
                      </button>
                      <button 
                        onClick={() => {
                          setReschedulingId(c.id);
                          setRescheduleDate(new Date(c.scheduledFor).toISOString().slice(0, 16));
                        }}
                        style={{ padding: '8px', background: '#f1f5f9', color: '#0f172a', border: '1px solid #cbd5e1', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem' }}
                      >
                        Reschedule
                      </button>
                      <button 
                        onClick={() => cancelConsultation(c.id)}
                        style={{ padding: '8px', background: '#fef2f2', color: '#ef4444', border: '1px solid #fca5a5', borderRadius: 8, fontWeight: 700, cursor: 'pointer', fontSize: '0.8rem' }}
                      >
                        Cancel
                      </button>
                    </div>
                    {reschedulingId === c.id && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8, padding: 10, background: '#f1f5f9', borderRadius: 8 }}>
                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#000000' }}>Select new date & time:</label>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <input 
                            type="datetime-local" 
                            value={rescheduleDate}
                            onChange={e => setRescheduleDate(e.target.value)}
                            style={{ flex: 1, padding: '6px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: '0.85rem', color: '#000000' }}
                            min={new Date().toISOString().slice(0, 16)}
                          />
                          <button 
                            onClick={() => handleReschedule(c.id)}
                            disabled={isRescheduling}
                            style={{ padding: '6px 12px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                          >
                            {isRescheduling ? '...' : 'Save'}
                          </button>
                          <button 
                            onClick={() => setReschedulingId(null)}
                            style={{ padding: '6px 12px', background: '#cbd5e1', color: '#000000', border: 'none', borderRadius: 6, fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' }}
                          >
                            X
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty-msg">No scheduled consultations.</p>
            )}
            <button className="btn-inline-primary" onClick={() => navigate('/consultations')}>
              <Calendar size={14} />
              <span>Schedule Visit</span>
            </button>
          </SideCard>

          <SideCard title="Latest Prescription">
            {prescriptions.length > 0 ? (
              <div className="activity-item">
                <div className="activity-icon blue"><Stethoscope size={18} /></div>
                <div className="activity-content">
                  <p className="activity-title">{prescriptions[0].medications[0]?.name}</p>
                  <p className="activity-sub">By Dr. {prescriptions[0].consultation?.doctor?.lastName}</p>
                </div>
              </div>
            ) : (
              <p className="empty-msg">No active prescriptions yet.</p>
            )}
            <button className="btn-inline-primary" onClick={() => setActiveDrawer('prescriptions')}>
              <FileText size={14} />
              <span>{prescriptions.length > 0 ? 'View All History' : 'Book Consultation'}</span>
            </button>
          </SideCard>

          <SideCard title="Latest Clinical Note">
            {clinicalNotes.length > 0 ? (
              <div className="activity-item">
                <div className="activity-icon green"><ClipboardList size={18} /></div>
                <div className="activity-content">
                  <p className="activity-title">{clinicalNotes[0].content.substring(0, 40)}...</p>
                  <p className="activity-sub">{new Date(clinicalNotes[0].createdAt).toLocaleDateString()}</p>
                </div>
              </div>
            ) : (
              <p className="empty-msg">No clinical notes yet.</p>
            )}
            <button className="btn-inline-primary" onClick={() => setActiveDrawer('notes')}>
              <ClipboardList size={14} />
              <span>View Full History</span>
            </button>
          </SideCard>

          <SideCard title="Pharmacy Order">
            {orders.length > 0 ? (
              <div className="activity-item">
                <div className="activity-icon orange"><ShoppingBag size={18} /></div>
                <div className="activity-content">
                  <p className="activity-title">Order #{orders[0].id.slice(0,6).toUpperCase()}</p>
                  <p className={`status-tag ${orders[0].status.toLowerCase()}`}>{orders[0].status}</p>
                </div>
              </div>
            ) : (
              <div style={{ padding: '20px 0', textAlign: 'center' }}>
                <ShoppingBag size={32} color="#e2e8f0" style={{ marginBottom: 12 }} />
                <p className="empty-msg">No pharmacy orders yet.</p>
              </div>
            )}
            <div className="button-row">
              <button
                className="btn-inline-primary"
                disabled={orders.length === 0}
                onClick={() => orders.length > 0 && setSelectedOrder(orders[0])}
                style={{ opacity: orders.length === 0 ? 0.5 : 1 }}
              >
                <History size={14} />
                <span>View Receipt</span>
              </button>
              <button className="btn-inline-secondary" onClick={() => navigate('/pharmacies')}>
                <ShoppingBag size={14} />
                <span>{orders.length > 0 ? 'Browse Pharmacy' : 'Start Order'}</span>
              </button>
            </div>
          </SideCard>

          <SideCard title="My Medicines">
            <div style={{ padding: '16px 20px', background: '#fff', borderRadius: 16, border: '1px solid #e2e8f0', marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Activity size={18} color="#000000" />
                  <span style={{ fontWeight: 800, color: '#000000' }}>Adherence Score</span>
                </div>
                <div style={{ background: adherence?.score >= 80 ? '#dcfce7' : '#fef2f2', color: adherence?.score >= 80 ? '#166534' : '#991b1b', padding: '4px 10px', borderRadius: 12, fontWeight: 800, fontSize: '0.85rem' }}>
                  {adherence?.score || 0}%
                </div>
              </div>

              {reminders.filter(r => r.isActive).length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {reminders.filter(r => r.isActive).slice(0, 3).map((r: any) => {
                    const daysUntil = Math.max(0, Math.ceil((new Date(r.nextRefillDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24)));
                    return (
                      <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <p style={{ margin: 0, fontWeight: 700, fontSize: '0.85rem', color: '#000000' }}>{r.medicineName}</p>
                          <p style={{ margin: 0, fontSize: '0.75rem', color: '#000000' }}>Refill every {r.intervalDays} days</p>
                        </div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: daysUntil <= 3 ? '#ea580c' : '#16a34a' }}>
                          {daysUntil === 0 ? 'Due today' : `In ${daysUntil} day(s)`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {alerts.filter(a => a.isActive).length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase' }}>Waiting on stock</span>
                  {alerts.filter(a => a.isActive).slice(0, 3).map((a: any) => (
                    <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <p style={{ margin: 0, fontWeight: 700, fontSize: '0.85rem', color: '#000000' }}>{a.medicineName}</p>
                      <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>Alert active</span>
                    </div>
                  ))}
                </div>
              )}

              {reminders.filter(r => r.isActive).length === 0 && alerts.filter(a => a.isActive).length === 0 && (
                 <p style={{ margin: '12px 0 0', fontSize: '0.8rem', color: '#000000', textAlign: 'center' }}>No active reminders or alerts.</p>
              )}
            </div>
            <button className="btn-inline-secondary" onClick={() => navigate('/pharmacies')}>
              <Settings size={14} />
              <span>Manage Medicines</span>
            </button>
          </SideCard>

          <SideCard title="Medicine Availability">
            <div className="pharmacy-sync-card">
              <div className="sync-main">
                <PackageCheck size={20} />
                <div>
                  <strong>{pharmacyAvailability.nearbyReady} pharmacies ready</strong>
                  <span>{pharmacyAvailability.medicineCount} medicines currently visible to patients</span>
                </div>
              </div>
              <div className="sync-stats">
                <span><b>{pharmacyAvailability.deliveryReady}</b> delivery</span>
                <span><b>{pharmacyAvailability.latestRestock ? new Date(pharmacyAvailability.latestRestock).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : lastPharmacySync || 'Live'}</b> synced</span>
              </div>
              <button className="btn-inline-secondary" onClick={() => navigate('/pharmacies')}>
                <RefreshCw size={14} />
                <span>Check Stock</span>
              </button>
            </div>
          </SideCard>
        </aside>
      </div>
      ) : (
        <div style={{ background: '#fff', border: '1.5px solid #d1fae5', borderRadius: 32, padding: 40, boxShadow: '0 10px 25px rgba(22, 163, 74, 0.05)' }}>
           <h3 style={{ marginTop: 0, marginBottom: 40, fontSize: '1.5rem', fontWeight: 900, color: '#14532d' }}>Your Health Roadmap</h3>
           <div style={{ display: 'flex', flexDirection: 'column', gap: 0, position: 'relative' }}>
              <div style={{ position: 'absolute', left: 24, top: 0, bottom: 0, width: 2, background: '#f1f5f9' }} />
              {timelineEvents.map((ev) => (
                <div key={ev.id} style={{ display: 'flex', gap: 32, paddingBottom: 48, position: 'relative' }}>
                   <div style={{ width: 50, height: 50, borderRadius: '50%', background: '#fff', border: '2.5px solid #16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, boxShadow: '0 4px 10px rgba(0,0,0,0.05)' }}>
                      <Activity size={20} color="#16a34a" />
                   </div>
                   <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#000000', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{new Date(ev.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                      <h4 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#000000' }}>{ev.title}</h4>
                      <p style={{ margin: '6px 0 0', color: '#000000', fontSize: '0.95rem', lineHeight: 1.5 }}>{ev.description}</p>
                   </div>
                </div>
              ))}
              {timelineEvents.length === 0 && (
                <div style={{ textAlign: 'center', padding: '60px 20px' }}>
                  <Info size={48} color="#e2e8f0" style={{ marginBottom: 16 }} />
                  <p style={{ color: '#000000', fontSize: '1.1rem', fontWeight: 600 }}>Your journey will appear here as you log more metrics and receive advice.</p>
                </div>
              )}
           </div>
        </div>
      )}

      <style>{`
        .dash-container {
          max-width: 1100px;
          margin: 0 auto;
          padding: clamp(24px, 4vw, 40px) clamp(16px, 3vw, 24px);
          display: flex;
          flex-direction: column;
          gap: clamp(20px, 3vw, 32px);
          background: linear-gradient(180deg, #f5fff8 0%, #ffffff 40%);
        }

        .dash-header { display: flex; justify-content: space-between; align-items: center; }
        .welcome-text h1 { font-size: clamp(1.6rem, 3vw, 2rem); font-weight: 900; margin: 0; letter-spacing: -0.03em; color: #14532d; }
        .welcome-sub { margin: 8px 0 0; color: #166534; font-size: 0.92rem; font-weight: 600; }
        .status-pill {
          display: inline-flex; align-items: center; gap: 6px;
          margin-top: 8px; padding: 4px 10px; border-radius: var(--r-md);
          background: #ecfdf3; color: #166534;
          font-size: 0.75rem; font-weight: 700;
          border: 1px solid #bbf7d0;
        }

        .header-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; }
        .btn-soft {
          height: 42px; border-radius: 12px; border: 1px solid var(--primary);
          background: var(--white); color: var(--primary);
          display: inline-flex; align-items: center; justify-content: center; gap: 8px;
          padding: 0 14px; font-weight: 700; transition: 0.2s; cursor: pointer;
        }
        .btn-soft:hover { background: var(--primary-light); }
        .btn-soft:focus-visible {
          outline: 3px solid rgba(22, 163, 74, 0.25);
          outline-offset: 1px;
        }
        .btn-soft.danger { border-color: #fca5a5; color: #dc2626; }
        .btn-soft.danger:hover { background: #fef2f2; }

        .primary-actions-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 16px;
        }

        .action-card-modern {
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: space-between;
          padding: 24px;
          background: #ffffff;
          border: 1.5px solid var(--border-light);
          border-radius: 24px;
          cursor: pointer;
          text-align: left;
          min-height: 180px;
          width: 100%;
          box-sizing: border-box;
          overflow: hidden;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.02);
        }
        .action-card-modern::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 80px;
          background: linear-gradient(180deg, var(--bg-light) 0%, rgba(255, 255, 255, 0) 100%);
          opacity: 0.6;
          pointer-events: none;
          transition: opacity 0.3s ease;
        }
        .action-card-modern:hover {
          transform: translateY(-5px);
          box-shadow: 0 20px 32px -8px var(--shadow-color), 0 4px 12px rgba(0, 0, 0, 0.02);
          border-color: var(--accent-color);
        }
        .action-card-modern:active {
          transform: translateY(-2px) scale(0.985);
          box-shadow: 0 10px 20px -6px var(--shadow-color);
        }
        .action-card-modern:focus-visible {
          outline: 3px solid var(--accent-color);
          outline-offset: 2px;
        }

        .action-card-icon-wrapper {
          width: 46px;
          height: 46px;
          border-radius: 14px;
          background: var(--bg-light);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--accent-color);
          border: 1px solid var(--border-light);
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.01);
          transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
          z-index: 1;
        }
        .action-card-modern:hover .action-card-icon-wrapper {
          transform: scale(1.06);
        }

        .action-card-arrow-wrapper {
          color: #94a3b8;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), color 0.3s ease;
          z-index: 1;
        }
        .action-card-modern:hover .action-card-arrow-wrapper {
          transform: translateX(4px);
          color: var(--accent-color);
        }

        .action-card-body {
          margin-top: 24px;
          z-index: 1;
          display: flex;
          flex-direction: column;
          gap: 6px;
          width: 100%;
        }
        .action-card-title {
          margin: 0;
          font-size: 1rem;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: -0.01em;
          line-height: 1.2;
        }
        .action-card-desc {
          margin: 0;
          font-size: 0.8rem;
          font-weight: 550;
          color: #64748b;
          line-height: 1.4;
        }

        .patient-snapshot-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
        }
        .patient-snapshot-card {
          min-height: 96px;
          border-radius: 20px;
          border: 1.5px solid #e2e8f0;
          background: #fff;
          padding: 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
          color: #16a34a;
          transition: all 0.2s;
        }
        .patient-snapshot-card:hover {
          border-color: #bbf7d0;
          box-shadow: 0 8px 20px rgba(22, 163, 74, 0.08);
        }
        .patient-snapshot-card.dark {
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          border-color: transparent;
          color: #22c55e;
        }
        .patient-snapshot-card span {
          display: block;
          color: #64748b;
          font-size: 0.78rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .patient-snapshot-card.dark span { color: #94a3b8; }
        .patient-snapshot-card strong {
          display: block;
          color: #0f172a;
          font-size: 1.3rem;
          font-weight: 900;
          line-height: 1.2;
          margin-top: 4px;
        }
        .patient-snapshot-card.dark strong { color: #fff; }

        .dash-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: clamp(20px, 3vw, 32px); }
        .dash-col { display: flex; flex-direction: column; gap: clamp(16px, 2vw, 24px); }
        .section-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
        .section-title { display: flex; align-items: center; gap: 10px; }
        .section-title h2 { font-size: 1.1rem; font-weight: 800; margin: 0; color: #14532d; text-transform: uppercase; letter-spacing: 0.05em; }

        .metrics-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(165px, 1fr)); gap: 16px; }

        .chart-box {
          background: #ffffff; border-radius: 28px; border: 1.5px solid #d1fae5;
          padding: clamp(18px, 3vw, 24px); box-shadow: 0 8px 24px rgba(22, 163, 74, 0.08);
        }
        .chart-info h3 { margin: 0; font-size: 1rem; font-weight: 800; color: #14532d; }
        .chart-legend { display: flex; align-items: center; gap: 8px; font-size: 0.75rem; color: #166534; margin-top: 4px; font-weight: 600; }
        .chart-legend .dot { width: 6px; height: 6px; border-radius: 50%; }

        .log-input-row { display: flex; gap: 12px; margin-top: 24px; }
        .log-input-row input {
          flex: 1; padding: 14px 20px; border-radius: 16px; border: 1.5px solid var(--border);
          background: #ffffff; outline: none; font-size: 0.95rem; font-weight: 600; color: #14532d;
        }
        .log-input-row input:focus { border-color: var(--primary); background: var(--white); box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.15); }
        .btn-log {
          background: var(--primary); color: white; border: none; border-radius: 16px;
          padding: 0 24px; font-weight: 700; cursor: pointer; transition: 0.2s;
          min-width: 92px;
        }
        .btn-log:hover { background: var(--primary-hover); transform: translateY(-1px); }
        .btn-log:focus-visible {
          outline: 3px solid rgba(22, 163, 74, 0.28);
          outline-offset: 2px;
        }
        .metric-error {
          margin: 10px 2px 0;
          font-size: 0.82rem;
          color: #dc2626;
          font-weight: 700;
        }
        .metric-success {
          margin: 10px 2px 0;
          font-size: 0.82rem;
          color: #16a34a;
          font-weight: 700;
        }

        .side-card {
          background: #ffffff; border-radius: 28px; border: 1.5px solid #d1fae5;
          padding: clamp(16px, 2vw, 20px); display: flex; flex-direction: column; gap: 16px;
          box-shadow: 0 8px 24px rgba(22, 163, 74, 0.07);
          min-height: 188px;
        }
        .side-card-head h3 { font-size: 0.8rem; font-weight: 800; margin: 0; color: #166534; text-transform: uppercase; letter-spacing: 0.05em; }
        .view-all { font-size: 0.8rem; font-weight: 700; color: var(--primary); cursor: pointer; background: none; border: none; display: flex; align-items: center; gap: 4px; }

        .activity-item { display: flex; gap: 12px; align-items: center; }
        .activity-icon { width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; }
        .activity-icon.blue { background: #eff6ff; color: #3b82f6; }
        .activity-icon.green { background: var(--primary-light); color: var(--primary); }
        .activity-icon.orange { background: #fff7ed; color: #f97316; }

        .activity-title { font-size: 0.9rem; font-weight: 800; margin: 0; color: #14532d; }
        .activity-sub { font-size: 0.75rem; color: #166534; margin: 2px 0 0; font-weight: 600; }
        .status-tag { display: inline-block; font-size: 0.65rem; font-weight: 800; padding: 2px 8px; border-radius: 4px; margin-top: 4px; text-transform: uppercase; }
        .status-tag.pending { background: #fff7ed; color: #f97316; }
        .status-tag.accepted, .status-tag.paid, .status-tag.delivered { background: var(--primary-light); color: var(--primary); }
        .status-tag.cancelled { background: #fef2f2; color: #dc2626; }

        .empty-msg { font-size: 0.85rem; color: #15803d; font-style: italic; margin: 0; font-weight: 600; }
        .pharmacy-sync-card { display: grid; gap: 14px; }
        .sync-main { display: flex; gap: 12px; align-items: flex-start; }
        .sync-main svg { color: #16a34a; flex: 0 0 auto; margin-top: 2px; }
        .sync-main strong { display: block; color: #14532d; font-size: 0.95rem; }
        .sync-main span { display: block; color: #000000; font-size: 0.8rem; font-weight: 650; margin-top: 2px; }
        .sync-stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .sync-stats span { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; color: #000000; font-size: 0.74rem; font-weight: 800; }
        .sync-stats b { display: block; color: #000000; font-size: 0.95rem; }

        .button-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }
        .btn-inline-primary, .btn-inline-secondary {
          width: 100%;
          min-height: 40px;
          border-radius: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          font-weight: 700;
          font-size: 0.82rem;
          cursor: pointer;
          border: 1px solid var(--primary);
          transition: 0.2s;
        }
        .btn-inline-primary { background: var(--primary); color: var(--white); }
        .btn-inline-primary:hover:not(:disabled) { background: var(--primary-hover); }
        .btn-inline-primary:disabled { opacity: 0.55; cursor: not-allowed; }
        .btn-inline-secondary { background: var(--white); color: var(--primary); }
        .btn-inline-secondary:hover { background: var(--primary-light); }
        .btn-inline-primary:focus-visible, .btn-inline-secondary:focus-visible {
          outline: 3px solid rgba(22, 163, 74, 0.28);
          outline-offset: 2px;
        }

        @media (max-width: 900px) {
          .dash-grid { grid-template-columns: 1fr; }
          .side-col { order: 2; }
          .main-col { order: 1; }
          .primary-actions-grid { grid-template-columns: repeat(2, 1fr); }
          .patient-snapshot-grid { grid-template-columns: 1fr; }
        }

        @media (max-width: 640px) {
          .dash-header { align-items: flex-start; flex-direction: column; gap: 12px; }
          .header-actions { width: 100%; justify-content: stretch; }
          .header-actions .btn-soft { flex: 1; min-width: 0; }
          .primary-actions-grid { grid-template-columns: 1fr; }
          .action-card-modern { padding: 18px 16px; min-height: 160px; }
          .action-card-icon-wrapper { width: 40px; height: 40px; border-radius: 12px; }
          .button-row { grid-template-columns: 1fr; }
        }
      `}</style>

      {selectedOrder && (
        <OrderReceipt order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      )}

      {/* Rating modal */}
      {reviewingConsultation && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(15, 23, 42, 0.7)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{
            background: '#fff', borderRadius: 28, padding: 32, width: '90%', maxWidth: 460,
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', gap: 20
          }}>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#0f172a' }}>
              Rate Dr. {reviewingConsultation.doctor?.lastName}
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#4b5563' }}>
              Your feedback is anonymous and helps us maintain care quality in Bwino-Health.
            </p>
            
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', margin: '12px 0' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', outline: 'none' }}
                >
                  <Star
                    size={36}
                    fill={star <= rating ? "#fbbf24" : "none"}
                    color={star <= rating ? "#fbbf24" : "#cbd5e1"}
                  />
                </button>
              ))}
            </div>

            <textarea
              value={reviewComment}
              onChange={e => setReviewComment(e.target.value)}
              placeholder="Leave a comment about your visit (optional)..."
              style={{ width: '100%', height: 100, padding: 16, borderRadius: 16, border: '1.5px solid #cbd5e1', fontSize: '0.95rem', fontFamily: 'inherit', resize: 'none', outline: 'none', color: '#000000' }}
            />

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => { setReviewingConsultation(null); setRating(0); setReviewComment(''); }}
                style={{ flex: 1, padding: '12px', borderRadius: 12, background: '#f1f5f9', border: 'none', color: '#4b5563', fontWeight: 700, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveReview}
                disabled={rating === 0 || isSubmittingReview}
                style={{ flex: 1, padding: '12px', borderRadius: 12, background: rating === 0 ? '#cbd5e1' : '#16a34a', border: 'none', color: '#fff', fontWeight: 700, cursor: rating === 0 ? 'not-allowed' : 'pointer' }}
              >
                {isSubmittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Refill reminder modal */}
      {creatingReminderFor && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          background: 'rgba(15, 23, 42, 0.7)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div style={{
            background: '#fff', borderRadius: 28, padding: 32, width: '90%', maxWidth: 440,
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', gap: 20
          }}>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#0f172a' }}>
              Refill Reminder: {creatingReminderFor}
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#4b5563' }}>
              Set up a recurring alert to remind you when it's time to refill your medicine.
            </p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>Refill Interval (Days)</label>
              <input
                type="number"
                min={1}
                max={365}
                value={reminderInterval}
                onChange={e => setReminderInterval(Number(e.target.value))}
                style={{ width: '100%', padding: '12px', borderRadius: 12, border: '1.5px solid #cbd5e1', fontSize: '0.95rem', color: '#000000', fontWeight: 600 }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: '#475569' }}>Last Refill Date</label>
              <input
                type="date"
                value={lastRefillDate}
                onChange={e => setLastRefillDate(e.target.value)}
                style={{ width: '100%', padding: '12px', borderRadius: 12, border: '1.5px solid #cbd5e1', fontSize: '0.95rem', color: '#000000', fontWeight: 600 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <button
                onClick={() => { setCreatingReminderFor(null); setReminderInterval(30); }}
                style={{ flex: 1, padding: '12px', borderRadius: 12, background: '#f1f5f9', border: 'none', color: '#4b5563', fontWeight: 700, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={handleCreateReminder}
                disabled={isSavingReminder || !reminderInterval}
                style={{ flex: 1, padding: '12px', borderRadius: 12, background: '#16a34a', border: 'none', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
              >
                {isSavingReminder ? 'Saving...' : 'Set Reminder'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
