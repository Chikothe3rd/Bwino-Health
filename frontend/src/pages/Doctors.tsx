import React, { useState, useEffect, useRef } from 'react';
import { Search, Stethoscope, Video, Loader2, MessageCircle, ShieldCheck, PhoneOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { io, Socket } from 'socket.io-client';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL as API_URL } from '../config/api';


  
  const Doctors: React.FC = () => {
    const [query, setQuery] = useState('');
    const [specialization, setSpecialization] = useState('All Specializations');
    const [doctors, setDoctors] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [callingDoctorId, setCallingDoctorId] = useState<string | null>(null);
    const callingDoctorRef = useRef<any>(null);
    const [isDataSaver, setIsDataSaver] = useState(false);
    const [onlineDoctorIds, setOnlineDoctorIds] = useState<Set<string>>(new Set());
    const [busyDoctorIds, setBusyDoctorIds] = useState<Set<string>>(new Set());
    const [callNotice, setCallNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);
    const dialingToneRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
      dialingToneRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/135/135-preview.mp3');
      dialingToneRef.current.loop = true;
      dialingToneRef.current.volume = 0.5;
    }, []);

    const startDialing = () => {
      dialingToneRef.current?.play().catch(e => console.warn('Dialing tone failed', e));
    };

    const stopDialing = () => {
      if (dialingToneRef.current) {
        dialingToneRef.current.pause();
        dialingToneRef.current.currentTime = 0;
      }
    };

    const specializations = [
      'All Specializations',
      'General Practitioner',
      'Cardiology',
      'Pediatrics',
      'Dermatology',
      'Neurology',
      'Orthopedics',
      'Psychiatry',
      'Ginecology',
      'Internal Medicine'
    ];
    
    const { user } = useAuth();
    const { showToast } = useNotifications();
    const navigate = useNavigate();
    const socketRef = useRef<Socket | null>(null);
  
    useEffect(() => {
      // 1. Fetch doctors from backend
      const fetchDoctors = async () => {
        setIsLoading(true);
        try {
          const specQuery = specialization !== 'All Specializations' ? `?specialization=${specialization}` : '';
          const res = await fetch(`${API_URL}/users/doctors${specQuery}`, {
            headers: { Authorization: `Bearer ${user?.token}` }
          });
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data)) {
              setDoctors(data);
            } else {
              setDoctors([]);
            }
          }
        } catch (err) {
          console.error('Failed to fetch doctors', err);
        } finally {
          setIsLoading(false);
        }
      };
      fetchDoctors();
  
      // 2. Setup Socket for placing calls
      socketRef.current = io(API_URL.replace('/api', ''), {
        auth: { token: user?.token },
        transports: ['websocket']
      });

      socketRef.current.on('connect', () => {
         console.log('SIGNALING: Patient socket connected:', socketRef.current?.id);
         socketRef.current?.emit('register', { userId: user?.id, role: user?.role });
      });
      
      socketRef.current.on('disconnect', () => {
         // Disconnected
      });

      socketRef.current.on('doctor-online', (doctorId: string) => {
        setOnlineDoctorIds(prev => new Set([...prev, doctorId]));
      });

      socketRef.current.on('doctor-busy', (doctorId: string) => {
        setBusyDoctorIds(prev => new Set([...prev, doctorId]));
      });

      socketRef.current.on('doctor-available', (doctorId: string) => {
        setBusyDoctorIds(prev => {
          const next = new Set(prev);
          next.delete(doctorId);
          return next;
        });
      });

      socketRef.current.on('doctor-offline', (doctorId: string) => {
        setOnlineDoctorIds(prev => {
          const next = new Set(prev);
          next.delete(doctorId);
          return next;
        });
        setBusyDoctorIds(prev => {
          const next = new Set(prev);
          next.delete(doctorId);
          return next;
        });
      });

      socketRef.current.on('connect_error', (err) => {
         console.error('SIGNALING: Connection Error:', err.message);
         setCallNotice({ type: 'error', text: 'Realtime connection failed. Please refresh and try again.' });
      });
  
      socketRef.current.on('call-accepted', ({ roomId, doctorId, doctorName }) => {
        stopDialing();
        setCallNotice(null);
        console.log('Doctor accepted call. Joining room:', roomId);
        navigate(`/video/${roomId}${isDataSaver ? '?audioOnly=true' : ''}`, {
          state: {
            doctorId: doctorId || callingDoctorRef.current?.userId,
            doctorName: doctorName || `${callingDoctorRef.current?.firstName || ''} ${callingDoctorRef.current?.lastName || ''}`.trim(),
            doctorWhatsApp: callingDoctorRef.current?.whatsappNumber
          }
        });
      });
  
      socketRef.current.on('call-rejected', () => {
        stopDialing();
        setCallNotice({ type: 'info', text: 'Doctor declined this call. Try scheduling a slot.' });
        setCallingDoctorId(null);
      });
  
      socketRef.current.on('call-failed', ({ reason, message }) => {
        stopDialing();
        if (reason === 'BUSY') {
          setCallNotice({ type: 'info', text: 'Doctor is in another consultation. You can book a schedule instead.' });
        } else {
          setCallNotice({ type: 'error', text: `Call failed: ${message || reason}` });
        }
        setCallingDoctorId(null);
      });
  
      // Initial online doctors fetch
      const fetchOnlineDoctors = async () => {
        try {
          const res = await fetch(`${API_URL}/notifications/online-doctors`, {
            headers: { Authorization: `Bearer ${user?.token}` }
          });
          if (res.ok) {
            const onlineIds = await res.json();
            setOnlineDoctorIds(new Set(onlineIds));
          }
        } catch (err) {
          console.error('Failed to fetch online doctors', err);
        }
      };
      fetchOnlineDoctors();
  
      return () => {
        socketRef.current?.disconnect();
        stopDialing();
      };
    }, [user?.token, user?.id, navigate, specialization]);
  
    const handleCallDoctor = (doctor: any) => {
      callingDoctorRef.current = doctor;
      if (busyDoctorIds.has(doctor.userId)) {
        setCallNotice({ type: 'info', text: 'Doctor is currently busy. Opening scheduling options.' });
        setSchedulingFor(doctor);
        return;
      }

      // Trigger call immediately (Financial ecosystem removed)
      startDialing();
      socketRef.current?.emit('call-user', {
        doctorId: doctor.userId,
        patientId: user?.id,
        patientName: user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : (user?.name || 'A Patient')
      });
      setCallingDoctorId(doctor.id);
      setCallNotice({ type: 'info', text: 'Calling doctor now. Please wait...' });
    };

    const handleCancelCall = () => {
      if (callingDoctorRef.current) {
        socketRef.current?.emit('cancel-call', { doctorId: callingDoctorRef.current.userId });
      }
      stopDialing();
      setCallingDoctorId(null);
      setCallNotice(null);
    };


    const [schedulingFor, setSchedulingFor] = useState<any | null>(null);
    const [scheduleDate, setScheduleDate] = useState('');
    const [selectedSlot, setSelectedSlot] = useState<any | null>(null);
    const [isBooking, setIsBooking] = useState(false);
    const [doctorSlots, setDoctorSlots] = useState<any[]>([]);
    const [patientNotes, setPatientNotes] = useState('');

    useEffect(() => {
      if (schedulingFor) {
        fetch(`${API_URL}/scheduling/slots/${schedulingFor.id}`, {
          headers: { Authorization: `Bearer ${user?.token}` }
        }).then(res => res.json()).then(data => {
          if (Array.isArray(data)) setDoctorSlots(data);
        }).catch(err => console.error(err));
      } else {
        setDoctorSlots([]);
        setSelectedSlot(null);
        setPatientNotes('');
      }
    }, [schedulingFor, user?.token]);

    const handleScheduleCall = async () => {
      if (!schedulingFor) return;
      if (!selectedSlot && !scheduleDate) return;
      setIsBooking(true);
      try {
        const url = selectedSlot 
          ? `${API_URL}/scheduling/book/${selectedSlot.id}` 
          : `${API_URL}/scheduling/schedule-call`;
        const body = selectedSlot 
          ? { doctorId: schedulingFor.id, patientNotes } 
          : { doctorId: schedulingFor.id, scheduledFor: new Date(scheduleDate).toISOString(), patientNotes };

        const res = await fetch(url, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user?.token}`
          },
          body: JSON.stringify(body)
        });
        if (res.ok) {
          showToast('success', 'Appointment Scheduled', `Your consultation with Dr. ${schedulingFor.lastName} has been booked successfully.`);
          setSchedulingFor(null);
          setScheduleDate('');
          setSelectedSlot(null);
          setPatientNotes('');
        } else {
          const err = await res.json();
          showToast('error', 'Scheduling failed', err.message || 'Could not book the appointment. Please try again.');
        }
      } catch (err) {
        console.error('Scheduling error', err);
      } finally {
        setIsBooking(false);
      }
    };

    // Real-time search filter with safety checks
    const filteredDoctors = doctors.filter(d => {
      const fullName = `${d?.firstName || ''} ${d?.lastName || ''}`.toLowerCase();
      return fullName.includes(query.toLowerCase()) ||
             (d?.specialization || '').toLowerCase().includes(query.toLowerCase());
    });

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 28 }}
      className="fade-up">
      {callNotice && (
        <div style={{
          background: callNotice.type === 'error' ? '#fff1f2' : '#eff6ff',
          color: callNotice.type === 'error' ? '#be123c' : '#1d4ed8',
          border: `1px solid ${callNotice.type === 'error' ? '#fecdd3' : '#bfdbfe'}`,
          borderRadius: 12,
          padding: '10px 14px',
          fontWeight: 700,
          fontSize: '0.9rem'
        }}>
          {callNotice.text}
        </div>
      )}

      {callingDoctorId && callingDoctorRef.current && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(12px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          animation: 'fadeIn 0.3s'
        }}>
          <div style={{
            background: '#fff',
            borderRadius: 32,
            padding: 48,
            width: '90%',
            maxWidth: 440,
            textAlign: 'center',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 24
          }}>
            <div style={{
              width: 84,
              height: 84,
              borderRadius: '50%',
              background: '#f0fdf4',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#16a34a',
              boxShadow: '0 0 0 10px rgba(22, 163, 74, 0.1)',
              animation: 'pulseRing 1.5s infinite'
            }}>
              <Video size={36} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 900, marginBottom: 8, color: '#000000' }}>Calling Doctor</h2>
              <p style={{ color: '#000000', fontSize: '1rem', margin: 0 }}>
                Ringing <strong>Dr. {callingDoctorRef.current.lastName}</strong>...
              </p>
              <p style={{ color: '#000000', fontSize: '0.85rem', marginTop: 8 }}>
                Please wait for the doctor to answer.
              </p>
            </div>
            
            <button 
              onClick={handleCancelCall} 
              style={{
                width: '100%',
                padding: '16px',
                borderRadius: 16,
                background: '#fee2e2',
                color: '#ef4444',
                border: 'none',
                fontWeight: 800,
                fontSize: '1rem',
                cursor: 'pointer',
                transition: 'background 0.2s',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8
              }}
            >
              <PhoneOff size={18} /> Cancel Call
            </button>
          </div>
        </div>
      )}

      {schedulingFor && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ background: '#fff', borderRadius: 24, padding: 32, width: '90%', maxWidth: 500 }}>
             <h3 style={{ fontWeight: 800, marginBottom: 8 }}>Schedule a Call</h3>
             <p style={{ color: '#000000', fontSize: '0.9rem', marginBottom: 24 }}>Select a date and time for your consultation with Dr. {schedulingFor.lastName}</p>
             
             <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
               {doctorSlots.length > 0 ? (
                 <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                   <p style={{ margin: 0, fontWeight: 700, fontSize: '0.9rem' }}>Available Slots:</p>
                   <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, maxHeight: 150, overflowY: 'auto' }}>
                     {doctorSlots.filter(s => !s.isBooked).map(s => (
                       <button
                         key={s.id}
                         onClick={() => { setSelectedSlot(s); setScheduleDate(''); }}
                         style={{
                           padding: '8px 14px', borderRadius: 10, fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
                           background: selectedSlot?.id === s.id ? '#16a34a' : '#f1f5f9',
                           color: selectedSlot?.id === s.id ? '#fff' : '#000000',
                           border: selectedSlot?.id === s.id ? 'none' : '1px solid #cbd5e1'
                         }}
                       >
                         {new Date(s.startTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                       </button>
                     ))}
                   </div>
                   <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 0' }}>
                     <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #cbd5e1' }} />
                     <span style={{ fontSize: '0.8rem', color: '#000000' }}>OR CUSTOM TIME</span>
                     <hr style={{ flex: 1, border: 'none', borderTop: '1px solid #cbd5e1' }} />
                   </div>
                 </div>
               ) : (
                 <p style={{ margin: 0, fontSize: '0.85rem', color: '#000000' }}>No pre-defined slots. Choose a time below:</p>
               )}
               <input 
                 type="datetime-local" 
                 value={scheduleDate} 
                 onChange={e => { setScheduleDate(e.target.value); setSelectedSlot(null); }} 
                 style={{ padding: '14px', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '1rem', outline: 'none' }} 
                 min={new Date().toISOString().slice(0, 16)}
               />
               
               <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                 <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#000' }}>Briefly describe your symptoms/reason for consultation (optional):</label>
                 <textarea
                   value={patientNotes}
                   onChange={e => setPatientNotes(e.target.value)}
                   placeholder="e.g. Fever for 2 days, headache..."
                   style={{ padding: '12px', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', minHeight: 80, resize: 'vertical', fontFamily: 'inherit', outline: 'none', color: '#000' }}
                 />
               </div>

               <button 
                 onClick={handleScheduleCall}
                 disabled={isBooking || (!scheduleDate && !selectedSlot)}
                 style={{ padding: '14px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '1rem', cursor: (isBooking || (!scheduleDate && !selectedSlot)) ? 'not-allowed' : 'pointer', transition: 'background 0.2s' }}>
                 {isBooking ? 'Scheduling...' : 'Schedule Call'}
               </button>
             </div>
             
             <button onClick={() => { setSchedulingFor(null); setScheduleDate(''); setSelectedSlot(null); setPatientNotes(''); }} style={{ width: '100%', padding: '12px', background: '#f1f5f9', border: 'none', borderRadius: 12, fontWeight: 700, cursor: 'pointer', transition: 'background 0.2s' }}>Cancel</button>
          </div>
        </div>
      )}

      <div>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, letterSpacing: '-0.03em', marginBottom: 6, color: '#000000' }}>
          Find a Healthcare Professional
        </h1>
        <p style={{ color: '#000000', fontSize: '0.95rem' }}>
          Connect securely via WebRTC or <strong style={{ color: '#16a34a' }}>Schedule</strong> a specific time.
        </p>
      </div>

      {/* Data Saver Toggle */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f8fafc', padding: '10px 16px', borderRadius: 12, border: '1px solid #e2e8f0', width: 'fit-content' }}>
        <input 
          type="checkbox" 
          id="dataSaverToggle" 
          checked={isDataSaver}
          onChange={(e) => setIsDataSaver(e.target.checked)}
          style={{ width: 18, height: 18, cursor: 'pointer', accentColor: '#16a34a' }}
        />
        <label htmlFor="dataSaverToggle" style={{ fontSize: '0.9rem', fontWeight: 600, color: '#000000', cursor: 'pointer' }}>
          Data Saver (Audio Only)
        </label>
      </div>

      {/* Search & Filter Bar */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div style={{
          flex: 2, display: 'flex', alignItems: 'center', gap: 12,
          background: '#fff', border: '1px solid #cbd5e1',
          borderRadius: 16, padding: '14px 20px',
          boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
        }}>
          <Search size={20} style={{ color: '#000000', flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Search by name, specialty, or condition..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            style={{
              flex: 1, background: 'none', border: 'none', outline: 'none',
              color: '#000000', fontSize: '1rem', fontFamily: 'inherit'
            }}
          />
        </div>

        <select 
          value={specialization}
          onChange={e => setSpecialization(e.target.value)}
          style={{
            flex: 1, minWidth: 200, padding: '14px 20px', borderRadius: 16,
            border: '1px solid #cbd5e1', background: '#fff', color: '#000000',
            fontSize: '0.95rem', fontWeight: 600, outline: 'none', cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
          }}>
          {specializations.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {isLoading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#000000' }}>
          <Loader2 className="spinner" size={32} style={{ animation: 'spin 2s linear infinite', margin: '0 auto 16px' }} />
          Loading doctors...
        </div>
      ) : filteredDoctors.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '80px 24px',
          border: '1px dashed #cbd5e1',
          borderRadius: 20, background: '#f8fafc',
          color: '#000000',
        }}>
          <div style={{ display: 'inline-flex', padding: 20, background: '#f1f5f9', borderRadius: '50%', marginBottom: 20 }}>
             <Stethoscope size={40} color="#000000" />
          </div>
          <h3 style={{ fontWeight: 700, marginBottom: 8, color: '#000000', fontSize: '1.2rem' }}>
            No doctors found
          </h3>
          <p style={{ fontSize: '0.95rem', lineHeight: 1.6, maxWidth: 420, margin: '0 auto' }}>
            There are currently no doctors matching your search criteria.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 24 }}>
          {filteredDoctors.map(doctor => {
            const isBusy = busyDoctorIds.has(doctor.userId);

            return (
              <div key={doctor.id} className="hover-lift" style={{
                display: 'flex', flexDirection: 'column',
                background: '#fff', borderRadius: 28, overflow: 'hidden',
                border: '1px solid #e2e8f0', boxShadow: '0 12px 32px -12px rgba(0,0,0,0.08)',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                position: 'relative'
              }}>
                {onlineDoctorIds.has(doctor.userId) && (
                  <div className="pulse" style={{ position: 'absolute', top: 20, right: 20, zIndex: 10, background: '#22c55e', color: '#fff', fontSize: '0.7rem', fontWeight: 900, padding: '4px 10px', borderRadius: 20, boxShadow: '0 4px 10px rgba(34,197,94,0.3)' }}>ONLINE</div>
                )}
                {/* Header Section */}
                <div style={{ padding: '28px 24px 20px', position: 'relative' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 100, background: 'linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)', zIndex: 0, borderBottom: '1px solid #f1f5f9' }} />
                  
                  <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 16 }}>
                    
                    <div style={{ position: 'relative' }}>
                      <div style={{
                        width: 90, height: 90, borderRadius: '50%', background: '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        color: '#16a34a', fontWeight: 900, fontSize: '2.5rem',
                        boxShadow: '0 12px 28px -6px rgba(22,163,74,0.2)',
                        border: '4px solid #fff', overflow: 'hidden'
                      }}>
                        {doctor?.profilePicture ? (
                          <img src={doctor.profilePicture} alt={doctor.firstName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          doctor?.firstName?.charAt(0) || 'D'
                        )}
                      </div>
                    </div>
                    
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 4 }}>
                        <h3 style={{ margin: 0, fontSize: '1.35rem', color: '#000000', fontWeight: 900, letterSpacing: '-0.02em' }}>
                          {`${doctor.firstName} ${doctor.lastName}`.toLowerCase().startsWith('dr.') 
                            ? `${doctor.firstName} ${doctor.lastName}` 
                            : `Dr. ${doctor.firstName} ${doctor.lastName}`}
                        </h3>
                        {doctor.isVerified && <ShieldCheck size={20} color="#3b82f6" fill="#eff6ff" />}
                      </div>
                      <p style={{ margin: 0, color: '#16a34a', fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                        <Stethoscope size={16} /> {doctor.specialization || 'General Practitioner'}
                      </p>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
                      <span style={{ padding: '6px 14px', background: '#eff6ff', color: '#1d4ed8', borderRadius: 99, fontSize: '0.8rem', fontWeight: 800, border: '1px solid #bfdbfe' }}>
                        {doctor.consultationHours || 'Mon-Fri, 9AM-5PM'}
                      </span>
                    </div>

                  </div>
                </div>

                {/* Info Grid Section */}
                <div style={{ padding: '0 24px 24px', display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
                  {doctor.experience && (
                    <span style={{ padding: '8px 12px', background: '#f8fafc', color: '#000000', borderRadius: 12, fontSize: '0.8rem', fontWeight: 600, border: '1px solid #e2e8f0' }}>
                      {doctor.experience} Exp
                    </span>
                  )}
                </div>

                {/* Actions Section */}
                <div style={{ background: '#f8fafc', padding: '24px', display: 'flex', flexDirection: 'column', gap: 12, borderTop: '1px solid #f1f5f9', marginTop: 'auto' }}>
                  <button 
                    onClick={() => setSchedulingFor(doctor)}
                    style={{ width: '100%', padding: '14px', borderRadius: 16, fontWeight: 800, fontSize: '0.95rem', border: '1.5px solid #cbd5e1', background: '#fff', color: '#000000', cursor: 'pointer', transition: 'all 0.2s', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}
                    onMouseEnter={e => e.currentTarget.style.background = '#f1f5f9'}
                    onMouseLeave={e => e.currentTarget.style.background = '#fff'}
                  >
                    Schedule Call
                  </button>
                  
                  <div style={{ display: 'flex', gap: 12 }}>
                    <button 
                      onClick={() => handleCallDoctor(doctor)}
                      disabled={callingDoctorId === doctor.id || isBusy}
                      style={{
                        flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                        padding: '14px', borderRadius: 16, fontWeight: 800, fontSize: '0.95rem',
                        background: (callingDoctorId === doctor.id || isBusy) ? '#94a3b8' : 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', 
                        color: '#fff', border: 'none', cursor: (callingDoctorId === doctor.id || isBusy) ? 'not-allowed' : 'pointer',
                        transition: 'all 0.2s', boxShadow: (callingDoctorId === doctor.id || isBusy) ? 'none' : '0 10px 24px -6px rgba(22,163,74,0.4)'
                      }}
                      onMouseEnter={e => { if(!callingDoctorId && !isBusy) e.currentTarget.style.transform = 'translateY(-2px)'}}
                      onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                    >
                      {callingDoctorId === doctor.id ? (
                        <><Loader2 size={18} style={{ animation: 'spin 2s linear infinite' }} /> Ringing...</>
                      ) : isBusy ? (
                        <>Busy</>
                      ) : (
                        <><Video size={18} /> Consult Now</>
                      )}
                    </button>

                    {doctor.whatsappNumber && (
                      <a 
                        href={`https://wa.me/${doctor.whatsappNumber.replace(/\D/g, '')}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        title="Chat on WhatsApp"
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          width: 52, height: 52, borderRadius: 16, background: '#25D366', color: '#fff',
                          boxShadow: '0 10px 24px -6px rgba(37, 211, 102, 0.4)', transition: 'transform 0.2s', flexShrink: 0
                        }}
                        onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.05) translateY(-2px)'}
                        onMouseLeave={e => e.currentTarget.style.transform = 'scale(1) translateY(0)'}
                      >
                        <MessageCircle fill="currentColor" size={24} />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Doctors;
