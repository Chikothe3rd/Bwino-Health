import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  ArrowLeft, User, Camera, Mail, Phone, MapPin, Loader2, Save, AlertCircle, BadgeCheck, School, Award, Briefcase, Building2
} from 'lucide-react';
import { API_BASE_URL as API_URL } from '../config/api';

type FormState = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  location: string;
  ageGroup: string;
  specialization: string;
  credentials: string;
  experience: string;
  university: string;
  whatsappNumber: string;
  consultationHours: string;
  gender: string;
  profilePicture: string;
  businessName: string;
  address: string;
  mobileMoneyNumber: string;
};

const initialForm: FormState = {
  firstName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
  location: '',
  ageGroup: '',
  specialization: '',
  credentials: '',
  experience: '',
  university: '',
  whatsappNumber: '',
  consultationHours: '',
  gender: '',
  profilePicture: '',
  businessName: '',
  address: '',
  mobileMoneyNumber: '',
};

const SPECIALIZATIONS = [
  "General Practitioner", "Pediatrician", "Gynecologist", "Cardiologist", 
  "Dermatologist", "Internal Medicine", "Surgeon", "Dentist", 
  "Psychiatrist", "Ophthalmologist", "Orthopedic Surgeon", "Neurologist", 
  "Pharmacist", "Clinical Officer", "Nurse"
];

const DAYS_OF_WEEK = [
  { id: 'mon', label: 'Monday' },
  { id: 'tue', label: 'Tuesday' },
  { id: 'wed', label: 'Wednesday' },
  { id: 'thu', label: 'Thursday' },
  { id: 'fri', label: 'Friday' },
  { id: 'sat', label: 'Saturday' },
  { id: 'sun', label: 'Sunday' },
];

const ProfileEdit: React.FC = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<FormState>(initialForm);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });

  const isPatient = user?.role === 'PATIENT';
  const isDoctor = user?.role === 'DOCTOR';
  const isPharmacy = user?.role === 'PHARMACY';

  useEffect(() => {
    if (!user) return;
    const fetchProfile = async () => {
      try {
        const res = await fetch(`${API_URL}/users/profile`, {
          headers: { Authorization: `Bearer ${user.token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        const profile = isDoctor ? data.doctorProfile : isPharmacy ? data.pharmacyProfile : data.patientProfile;

        setFormData({
          firstName: profile?.firstName || '',
          lastName: profile?.lastName || '',
          email: data.email || '',
          phoneNumber: data.phoneNumber || '',
          location: profile?.location || '',
          ageGroup: profile?.ageGroup || '',
          specialization: profile?.specialization || '',
          credentials: profile?.credentials || '',
          experience: profile?.experience || '',
          university: profile?.university || '',
          whatsappNumber: profile?.whatsappNumber || '',
          consultationHours: profile?.consultationHours || '',
          gender: profile?.gender || '',
          profilePicture: profile?.profilePicture || '',
          businessName: profile?.name || '',
          address: profile?.address || '',
          mobileMoneyNumber: profile?.mobileMoneyNumber || '',
        });
      } catch (err) {
        console.error('Failed to fetch profile', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [user, isDoctor, isPharmacy]);

  const canSave = useMemo(() => {
    if (saving) return false;
    if (isPharmacy) return !!formData.businessName.trim() && !!formData.phoneNumber.trim();
    return !!formData.firstName.trim() && !!formData.phoneNumber.trim();
  }, [formData, isPharmacy, saving]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setFormData((prev) => ({ ...prev, profilePicture: reader.result as string }));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !canSave) return;
    setSaving(true);
    setMessage({ type: '', text: '' });

    const endpoint = isDoctor ? 'doctor' : 'patient';
    const payload: Record<string, unknown> = {
      firstName: formData.firstName.trim(),
      lastName: formData.lastName.trim(),
      phoneNumber: formData.phoneNumber.trim(),
      profilePicture: formData.profilePicture,
      location: formData.location.trim(),
    };

    if (isDoctor) {
      payload.specialization = formData.specialization.trim();
      payload.credentials = formData.credentials.trim();
      payload.experience = formData.experience.trim();
      payload.university = formData.university.trim();
      payload.whatsappNumber = formData.whatsappNumber.trim();
      payload.consultationHours = formData.consultationHours.trim();
    }

    try {
      const url = isPharmacy ? `${API_URL}/pharmacy/profile` : `${API_URL}/users/profile/${endpoint}`;
      const body = isPharmacy
        ? JSON.stringify({
            name: formData.businessName.trim(),
            address: formData.address.trim(),
            mobileMoneyNumber: formData.mobileMoneyNumber.trim(),
          })
        : JSON.stringify(payload);

      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMessage({ type: 'error', text: data.message || 'Failed to update profile.' });
      } else {
        setMessage({ type: 'success', text: 'Profile updated successfully.' });
        await refreshUser();
        setTimeout(() => navigate(isDoctor ? '/doctor/dashboard' : '/profile'), 1200);
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Unexpected network error. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader2 size={38} color="#16a34a" className="spin" />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: '32px 20px 56px' }}>
      <button aria-label="Go back" onClick={() => navigate(-1)} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#000000', marginBottom: 24 }}>
        <ArrowLeft size={17} /> Back
      </button>

      <h1 style={{ fontSize: '2rem', fontWeight: 900, color: '#000000', marginBottom: 6 }}>Edit Profile</h1>
      <p style={{ color: '#000000', marginBottom: 24 }}>Update your details to keep consultations and notifications accurate.</p>

      {message.text && (
        <div role="status" aria-live="polite" style={{
          marginBottom: 20, borderRadius: 14, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 8,
          background: message.type === 'success' ? '#f0fdf4' : '#fef2f2',
          border: `1px solid ${message.type === 'success' ? '#bbf7d0' : '#fecaca'}`,
          color: message.type === 'success' ? '#166534' : '#b91c1c',
          fontWeight: 700,
        }}>
          {message.type === 'success' ? <BadgeCheck size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ background: '#fff', border: '1px solid #eaf5ec', borderRadius: 24, padding: 24, boxShadow: '0 12px 30px rgba(22,163,74,0.08)' }}>
        <section style={{ display: 'flex', gap: 20, alignItems: 'center', paddingBottom: 20, borderBottom: '1px solid #eef7f0', marginBottom: 22 }}>
          <button aria-label="Upload profile photo" type="button" onClick={handleImageClick} style={{ position: 'relative', width: 100, height: 100, borderRadius: 26, overflow: 'hidden', background: '#f8fafc', border: '2px solid #dcfce7' }}>
            {formData.profilePicture ? (
              <img src={formData.profilePicture} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <div style={{ height: '100%', display: 'grid', placeItems: 'center', color: '#9ca3af' }}><User size={34} /></div>
            )}
            <div style={{ position: 'absolute', right: 6, bottom: 6, width: 28, height: 28, borderRadius: 9, background: '#0f172a', color: '#fff', display: 'grid', placeItems: 'center' }}>
              <Camera size={14} />
            </div>
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChange} />
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#000000', marginBottom: 4 }}>Profile Photo</h3>
            <p style={{ color: '#000000', fontSize: '0.9rem' }}>Tap to upload a clear photo for easier recognition.</p>
          </div>
        </section>

        <section style={{ marginBottom: 20 }}>
          <h3 style={{ fontSize: '0.92rem', color: '#166534', fontWeight: 800, letterSpacing: '0.03em', marginBottom: 12 }}>BASIC DETAILS</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {isPharmacy ? (
              <Field label="Pharmacy Name" name="businessName" value={formData.businessName} onChange={handleChange} icon={<Building2 size={14} />} />
            ) : (
              <>
                <Field label="First Name" name="firstName" value={formData.firstName} onChange={handleChange} icon={<User size={14} />} />
                <Field label="Last Name" name="lastName" value={formData.lastName} onChange={handleChange} icon={<User size={14} />} />
              </>
            )}
            <Field label="Email" name="email" value={formData.email} onChange={handleChange} icon={<Mail size={14} />} disabled />
            <Field label="Phone Number" name="phoneNumber" value={formData.phoneNumber} onChange={handleChange} icon={<Phone size={14} />} />
          </div>
        </section>

        {!isPharmacy && (
          <section style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: '0.92rem', color: '#166534', fontWeight: 800, letterSpacing: '0.03em', marginBottom: 12 }}>CARE DETAILS</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              {isPatient && (
                <>
                  <Field label="Location" name="location" value={formData.location} onChange={handleChange} icon={<MapPin size={14} />} />
                  <Field label="Age Group" name="ageGroup" value={formData.ageGroup} onChange={handleChange} icon={<User size={14} />} disabled />
                </>
              )}
              {isDoctor && (
                <>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#000000', display: 'inline-flex', alignItems: 'center', gap: 6 }}><Award size={14} />Specialization</span>
                    <select
                      name="specialization"
                      value={formData.specialization}
                      onChange={(e) => setFormData(prev => ({ ...prev, specialization: e.target.value }))}
                      style={{ border: '1.5px solid #d9efe0', borderRadius: 12, padding: '11px 13px', background: '#fff', outline: 'none' }}
                    >
                      <option value="">Select Specialization...</option>
                      {SPECIALIZATIONS.map(s => <option key={s} value={s}>{s}</option>)}
                      <option value="Other">Other (Type below)</option>
                    </select>
                  </label>
                  {formData.specialization === 'Other' && (
                    <Field label="Custom Specialization" name="specialization" value={formData.specialization === 'Other' ? '' : formData.specialization} onChange={handleChange} icon={<Award size={14} />} />
                  )}
                  <Field label="Credentials" name="credentials" value={formData.credentials} onChange={handleChange} icon={<Award size={14} />} />
                  <Field label="Experience (Years)" name="experience" value={formData.experience} onChange={handleChange} icon={<Briefcase size={14} />} />
                  <Field label="University" name="university" value={formData.university} onChange={handleChange} icon={<School size={14} />} />
                  <Field label="WhatsApp Number" name="whatsappNumber" value={formData.whatsappNumber} onChange={handleChange} icon={<Phone size={14} />} />
                  
                  <div style={{ gridColumn: '1 / -1', marginTop: 20 }}>
                    <h3 style={{ fontSize: '0.92rem', color: '#166534', fontWeight: 800, letterSpacing: '0.03em', marginBottom: 16 }}>CONSULTATION HOURS</h3>
                    <div style={{ display: 'grid', gap: 12 }}>
                      {DAYS_OF_WEEK.map(day => {
                        let config = { active: false, start: '08:00', end: '17:00' };
                        try {
                          const parsed = JSON.parse(formData.consultationHours);
                          if (parsed[day.id]) config = parsed[day.id];
                        } catch (e) { /* ignore old format */ }

                        const updateHours = (updates: any) => {
                          let current = {};
                          try { current = JSON.parse(formData.consultationHours); } catch(e) {}
                          const newData = { ...current, [day.id]: { ...config, ...updates } };
                          setFormData(prev => ({ ...prev, consultationHours: JSON.stringify(newData) }));
                        };

                        return (
                          <div key={day.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', background: config.active ? '#f0fdf4' : '#f8fafc', borderRadius: 14, border: `1.5px solid ${config.active ? '#bbf7d0' : '#f1f5f9'}` }}>
                            <input 
                              type="checkbox" 
                              checked={config.active} 
                              onChange={e => updateHours({ active: e.target.checked })}
                              style={{ width: 18, height: 18, cursor: 'pointer' }}
                            />
                            <span style={{ width: 100, fontWeight: 700, color: config.active ? '#166534' : '#000000' }}>{day.label}</span>
                            {config.active && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <input type="time" value={config.start} onChange={e => updateHours({ start: e.target.value })} style={{ border: 'none', background: '#fff', padding: '6px 10px', borderRadius: 8, fontWeight: 600 }} />
                                <span style={{ color: '#000000' }}>to</span>
                                <input type="time" value={config.end} onChange={e => updateHours({ end: e.target.value })} style={{ border: 'none', background: '#fff', padding: '6px 10px', borderRadius: 8, fontWeight: 600 }} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {isPharmacy && (
          <>
            <section style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: '0.92rem', color: '#166534', fontWeight: 800, letterSpacing: '0.03em', marginBottom: 12 }}>LOCATION</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 14 }}>
                <Field label="Address" name="address" value={formData.address} onChange={handleChange} icon={<MapPin size={14} />} />
              </div>
            </section>

            <section style={{ marginBottom: 20 }}>
              <h3 style={{ fontSize: '0.92rem', color: '#166534', fontWeight: 800, letterSpacing: '0.03em', marginBottom: 12 }}>MOBILE MONEY DETAILS</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 14 }}>
                <Field label="Mobile Money Number" name="mobileMoneyNumber" value={formData.mobileMoneyNumber} onChange={handleChange} icon={<Phone size={14} />} />
              </div>
            </section>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 18, borderTop: '1px solid #eef7f0' }}>
          <p style={{ color: '#000000', fontSize: '0.82rem' }}>Changes save immediately to your account profile.</p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" onClick={() => navigate(-1)} className="btn btn-outline" style={{ color: '#000000', borderColor: '#000000' }}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={!canSave}>
              {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>

      <style>{`
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 760px) {
          form section > div { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
};

const Field: React.FC<{
  label: string;
  name: keyof FormState;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  icon: React.ReactNode;
  disabled?: boolean;
  type?: string;
}> = ({ label, name, value, onChange, icon, disabled, type }) => (
  <label style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#000000', display: 'inline-flex', alignItems: 'center', gap: 6 }}>{icon}{label}</span>
    <input
      name={name}
      type={type || 'text'}
      value={value}
      onChange={onChange}
      disabled={disabled}
      aria-label={label}
      style={{
        border: '1.5px solid #d9efe0',
        borderRadius: 12,
        padding: '11px 13px',
        background: disabled ? '#f8fafc' : '#fff',
        color: disabled ? '#555555' : '#000000',
        outline: 'none',
      }}
    />
  </label>
);

export default ProfileEdit;
