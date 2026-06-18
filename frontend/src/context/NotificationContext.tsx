import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Phone } from 'lucide-react';
import Toast from '../components/Toast';
import type { ToastType } from '../components/Toast';
import { useAuth } from './AuthContext';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/api';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface Toast extends Omit<Notification, 'isRead' | 'createdAt'> {
  type: ToastType;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  showToast: (type: ToastType, title: string, message: string) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  deleteAllNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const { user } = useAuth();

  const [incomingCall, setIncomingCall] = useState<{
    patientId: string;
    patientName: string;
    callerSocketId: string;
    roomId?: string;
  } | null>(null);

  const socketRef = useRef<any>(null);
  const ringtoneRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    ringtoneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/135/135-preview.mp3');
    ringtoneRef.current.loop = true;
    ringtoneRef.current.volume = 0.5;

    return () => {
      if (ringtoneRef.current) {
        ringtoneRef.current.pause();
      }
    };
  }, []);

  const startRinging = () => {
    ringtoneRef.current?.play().catch(e => console.warn('Ringtone blocked/failed:', e));
  };

  const stopRinging = () => {
    if (ringtoneRef.current) {
      ringtoneRef.current.pause();
      ringtoneRef.current.currentTime = 0;
    }
  };

  const handleAcceptCall = useCallback(() => {
    if (!incomingCall || !socketRef.current) return;
    stopRinging();
    socketRef.current.emit('accept-call', { 
      callerSocketId: incomingCall.callerSocketId,
      roomId: incomingCall.roomId
    });
    setIncomingCall(null);
  }, [incomingCall]);

  const handleRejectCall = useCallback(() => {
    if (!incomingCall || !socketRef.current) return;
    stopRinging();
    socketRef.current.emit('reject-call', { callerSocketId: incomingCall.callerSocketId });
    setIncomingCall(null);
  }, [incomingCall]);

  const fetchNotifications = useCallback(async () => {
    if (!user?.token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/notifications`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (res.ok) setNotifications(await res.json());
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  }, [user]);

  const showToast = useCallback((type: ToastType, title: string, message: string) => {
    console.log(`DEBUG [showToast]: ${title} - ${message}`);
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, type, title, message }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const markAsRead = async (id: string) => {
    if (!user?.token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/notifications/read/${id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const markAllAsRead = async () => {
    if (!user?.token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/notifications/read-all`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteNotification = async (id: string) => {
    if (!user?.token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/notifications/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (res.ok) {
        setNotifications(prev => prev.filter(n => n.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const deleteAllNotifications = async () => {
    if (!user?.token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/notifications/all`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (res.ok) {
        setNotifications([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      setIncomingCall(null);
      stopRinging();
      return;
    }
    
    fetchNotifications();

    const socket = io(API_BASE_URL.replace('/api', ''), {
      auth: { token: user.token },
      transports: ['websocket']
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('register', { userId: user.id, role: user.role });
    });

    socket.on('notification', (payload: any) => {
      showToast(payload.type || 'info', payload.title, payload.message);
      fetchNotifications();
    });

    if (user.role === 'DOCTOR') {
      socket.on('incoming-call', (callData: any) => {
        console.log('[Global Call] Incoming call:', callData);
        setIncomingCall(callData);
        startRinging();
        showToast('info', 'Incoming Call', `Patient ${callData.patientName} is requesting a consultation.`);
      });

      socket.on('call-cancelled', () => {
        console.log('[Global Call] Patient cancelled the call');
        setIncomingCall(null);
        stopRinging();
      });

      socket.on('call-accepted', ({ roomId, patientId, patientName }) => {
        console.log('[Global Call] Call accepted. Navigating to:', roomId);
        setIncomingCall(null);
        stopRinging();
        navigate(`/video/${roomId}`, {
          state: {
            patientId,
            patientName
          }
        });
      });
    }

    return () => { 
      socket.disconnect(); 
      socketRef.current = null;
      stopRinging();
    };
  }, [user, showToast, fetchNotifications, navigate]);

  return (
    <NotificationContext.Provider value={{ 
      notifications, 
      unreadCount: notifications.filter(n => !n.isRead).length,
      showToast, 
      markAsRead, 
      markAllAsRead, 
      deleteNotification, 
      deleteAllNotifications 
    }}>
      {children}
      
      {/* Global Glassmorphic Incoming Call Modal (Doctor Only) */}
      {incomingCall && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: 'rgba(2, 6, 23, 0.75)',
          backdropFilter: 'blur(20px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'fadeIn 0.3s ease-out'
        }}>
          <div style={{
            background: 'rgba(255, 255, 255, 0.95)',
            border: '1.5px solid rgba(255, 255, 255, 0.5)',
            borderRadius: '32px',
            padding: '40px',
            width: '90%',
            maxWidth: '440px',
            textAlign: 'center',
            boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(40px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 24,
            animation: 'scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
          }}>
            <div style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: '#f0fdf4',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#16a34a',
              boxShadow: '0 0 0 10px rgba(22, 163, 74, 0.1)',
              animation: 'pulseRing 1.5s infinite'
            }}>
              <Phone size={36} fill="currentColor" />
            </div>
            
            <div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#16a34a', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                Incoming Call
              </span>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0f172a', margin: '8px 0 4px 0' }}>
                {incomingCall.patientName}
              </h2>
              <p style={{ color: '#475569', fontSize: '0.95rem', margin: 0, fontWeight: 500 }}>
                {incomingCall.roomId ? 'Scheduled Consultation Room' : 'Telehealth Request'}
              </p>
            </div>
            
            <div style={{ display: 'flex', gap: 16, width: '100%', marginTop: 8 }}>
              <button 
                onClick={handleRejectCall} 
                style={{
                  flex: 1,
                  padding: '16px',
                  borderRadius: '16px',
                  background: '#f1f5f9',
                  color: '#475569',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '1rem',
                  cursor: 'pointer',
                  transition: 'background 0.2s'
                }}
              >
                Decline
              </button>
              <button 
                onClick={handleAcceptCall} 
                style={{
                  flex: 1.5,
                  padding: '16px',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 800,
                  fontSize: '1rem',
                  cursor: 'pointer',
                  boxShadow: '0 10px 20px -6px rgba(22, 163, 74, 0.4)',
                  transition: 'transform 0.2s'
                }}
              >
                Accept Call
              </button>
            </div>
          </div>
          
          <style>{`
            @keyframes pulseRing {
              0% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0.4); }
              70% { box-shadow: 0 0 0 15px rgba(22, 163, 74, 0); }
              100% { box-shadow: 0 0 0 0 rgba(22, 163, 74, 0); }
            }
            @keyframes fadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes scaleIn {
              from { transform: scale(0.9); opacity: 0; }
              to { transform: scale(1); opacity: 1; }
            }
          `}</style>
        </div>
      )}

      <div style={{ position: 'fixed', bottom: 32, right: 32, zIndex: 10000, pointerEvents: 'none', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
        <AnimatePresence>
          {toasts.map(t => (
            <Toast key={t.id} {...t} onClose={removeToast} />
          ))}
        </AnimatePresence>
      </div>
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within a NotificationProvider');
  return context;
};
