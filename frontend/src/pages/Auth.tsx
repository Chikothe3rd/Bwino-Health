/**
 * Auth.tsx
 * All four auth flows: Login, Register, ForgotPassword, ResetPassword.
 * Uses useAuth() context so auth state is shared across the app.
 * Redirects to the page the user originally tried to visit after login.
 */
import React, { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { API_BASE_URL } from '../config/api';

/* ── Shared logo ── */
const Logo = () => (
  <img src="/logo.svg" width="28" height="28" alt="Bwino Health Logo" />
);

/* ── Back button ── */
const BackBtn: React.FC<{ to?: string; label?: string }> = ({ to, label = 'Back' }) => {
  const navigate = useNavigate();
  return (
    <button
      onClick={() => to ? navigate(to) : navigate(-1 as any)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        color: '#64748b', fontSize: '0.875rem', fontWeight: 600,
        background: '#f8fafc', border: '1.5px solid #e2e8f0', 
        borderRadius: 12, padding: '10px 20px', cursor: 'pointer', fontFamily: 'inherit',
        transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
        marginTop: 20, width: '100%'
      }}
      onMouseEnter={e => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.transform = 'none'; }}
    >
      <ArrowLeft size={16} />
      {label}
    </button>
  );
};

/* ── Auth shell wrapping card ── */
const AuthShell: React.FC<{
  title: string; subtitle: string;
  backTo?: string; backLabel?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, backTo, backLabel, children }) => (
  <div style={{
    minHeight: '100vh',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '64px 24px', 
    background: 'radial-gradient(circle at top left, #16a34a 0%, #064e3b 100%)',
    position: 'relative',
    overflow: 'hidden'
  }}>
    {/* Decorative abstract medical shapes */}
    <div style={{ position: 'absolute', top: '-10%', right: '-5%', width: '40%', height: '40%', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', filter: 'blur(60px)' }} />
    <div style={{ position: 'absolute', bottom: '-15%', left: '-10%', width: '50%', height: '50%', borderRadius: '50%', background: 'rgba(0,0,0,0.1)', filter: 'blur(80px)' }} />



    <div style={{
      width: '100%', maxWidth: 440,
      background: 'rgba(255, 255, 255, 0.95)', 
      backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)',
      border: '1px solid rgba(255,255,255,0.3)',
      borderRadius: 24, padding: 'clamp(32px, 8vw, 48px)',
      boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
      position: 'relative', zIndex: 1
    }}>
      <div style={{ textAlign: 'center', marginBottom: 32 }}>
        <NavLink to="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
          <Logo />
          <span style={{ fontWeight: 900, fontSize: '1.25rem', letterSpacing: '-0.04em', color: '#0f172a' }}>
            Bwino<span style={{ color: '#16a34a' }}>Health</span>
          </span>
        </NavLink>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 900, letterSpacing: '-0.04em', color: '#0f172a', marginTop: 24, marginBottom: 8 }}>{title}</h1>
        <p style={{ color: '#475569', fontSize: '0.95rem', fontWeight: 500 }}>{subtitle}</p>
        {(backTo !== undefined) && <BackBtn to={backTo} label={backLabel} />}
      </div>

      {children}
    </div>
  </div>
);

/* ── Shared field ── */
const Field: React.FC<{
  label: string; hint?: React.ReactNode;
  id: string; type?: string; name: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string; required?: boolean; autoComplete?: string;
}> = ({ label, hint, id, type = 'text', name, value, onChange, placeholder, required, autoComplete }) => {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label htmlFor={id} style={{ fontSize: '0.875rem', fontWeight: 600, color: '#000' }}>{label}</label>
        {hint}
      </div>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input id={id} type={inputType} name={name} value={value} onChange={onChange}
          placeholder={placeholder} required={required} autoComplete={autoComplete}
          style={{
            width: '100%', padding: '13px 16px', paddingRight: isPassword ? 48 : 16, border: '1.5px solid #e2e8f0',
            borderRadius: 12, fontSize: '0.95rem', outline: 'none',
            transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            background: '#f8fafc', color: '#0f172a', fontFamily: 'inherit',
          }}
          onFocus={e => { e.target.style.borderColor = '#16a34a'; e.target.style.boxShadow = '0 0 0 4px rgba(22,163,74,0.12)'; e.target.style.background = '#fff'; }}
          onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; e.target.style.background = '#f8fafc'; }}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            style={{
              position: 'absolute', right: 12, background: 'none', border: 'none', 
              cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center',
              padding: 8, borderRadius: 8
            }}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
};

const SelectField: React.FC<{
  label: string; id: string; name: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  options: { label: string; value: string }[];
  required?: boolean;
}> = ({ label, id, name, value, onChange, options, required }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <label htmlFor={id} style={{ fontSize: '0.875rem', fontWeight: 600, color: '#000' }}>{label}</label>
    <div style={{ position: 'relative' }}>
      <select id={id} name={name} value={value} onChange={onChange} required={required}
        style={{
          width: '100%', padding: '13px 16px', border: '1.5px solid #e2e8f0',
          borderRadius: 12, fontSize: '0.95rem', outline: 'none',
          transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          background: '#f8fafc', color: '#0f172a', fontFamily: 'inherit',
          appearance: 'none', cursor: 'pointer'
        }}
        onFocus={e => { e.target.style.borderColor = '#16a34a'; e.target.style.boxShadow = '0 0 0 4px rgba(22,163,74,0.12)'; e.target.style.background = '#fff'; }}
        onBlur={e => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; e.target.style.background = '#f8fafc'; }}
      >
        <option value="" disabled>Select {label.toLowerCase()}</option>
        {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
      <div style={{ position: 'absolute', right: 16, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: '#64748b', display: 'flex' }}>
        <svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round'><path d='m6 9 6 6 6-6'/></svg>
      </div>
    </div>
  </div>
);

/* ── Role toggle ── */
const RoleToggle: React.FC<{ role: string; setRole: (r: 'PATIENT' | 'DOCTOR' | 'PHARMACY') => void }> = ({ role, setRole }) => (
  <div style={{ display: 'flex', background: '#f3f4f6', borderRadius: 8, padding: 3, gap: 3, marginBottom: 24 }}>
    {(['PATIENT', 'DOCTOR', 'PHARMACY'] as const).map(r => (
      <button key={r} type="button" onClick={() => setRole(r)}
        style={{
          flex: 1, padding: '9px', borderRadius: 6, fontWeight: 600,
          fontSize: '0.875rem', cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.15s',
          color: role === r ? '#16a34a' : '#888',
          background: role === r ? '#fff' : 'transparent',
          boxShadow: role === r ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
        }}>
        {r === 'PATIENT' ? 'Patient' : r === 'DOCTOR' ? 'Doctor' : 'Pharmacy'}
      </button>
    ))}
  </div>
);

/* ── Error banner ── */
const ErrorBanner: React.FC<{ msg: string }> = ({ msg }) => (
  <div style={{
    background: '#fef2f2', border: '1px solid #fca5a5', color: '#b91c1c',
    borderRadius: 8, padding: '10px 14px', fontSize: '0.875rem',
    fontWeight: 500, marginBottom: 16,
  }}>{msg}</div>
);

/* ── Submit button ── */
const SubmitBtn: React.FC<{ loading: boolean; label: string }> = ({ loading, label }) => (
  <button type="submit" disabled={loading}
    style={{
      width: '100%', padding: '14px',
      background: loading ? '#cbd5e1' : '#0f172a',
      color: '#fff', border: 'none', borderRadius: 12,
      fontSize: '1rem', fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
      fontFamily: 'inherit', transition: 'background 0.15s',
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4,
    }}
    onMouseEnter={e => { if (!loading) e.currentTarget.style.background = '#16a34a'; }}
    onMouseLeave={e => { if (!loading) e.currentTarget.style.background = '#000'; }}>
    {loading
      ? <span style={{ width: 18, height: 18, border: '2.5px solid rgba(255,255,255,0.3)', borderTopColor: '#fff', borderRadius: '50%', animation: 'authSpin 0.65s linear infinite', display: 'inline-block' }} />
      : label}
    <style>{`@keyframes authSpin { to { transform: rotate(360deg); } }`}</style>
  </button>
);

/* ════════════ LOGIN ════════════ */
export const Login: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [role, setRole] = useState<'PATIENT' | 'DOCTOR' | 'PHARMACY'>('PATIENT');
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const handle = (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError('');
    try {
      const BASE_URL = API_BASE_URL;
      const trimmedForm = {
        email: form.email.trim(),
        password: form.password.trim(),
      };
      const res = await fetch(`${BASE_URL}/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(trimmedForm),
      });
      const data = await res.json();
      if (res.ok && data.access_token) {
        const userRole = data.user?.role || role;
        login(data.access_token, userRole, data.user?.id, data.user?.name || form.email.split('@')[0]);
        // Return user to page they originally tried to visit, or default dashboard
        const from = (location.state as any)?.from?.pathname;
        const fallback = userRole === 'DOCTOR' ? '/doctor/dashboard' : userRole === 'PHARMACY' ? '/pharmacy/dashboard' : '/profile';
        navigate(from || fallback, { replace: true });
      } else {
        setError(data.message || 'Incorrect email or password.');
      }
    } catch { setError('Cannot connect to server. Is the backend running?'); }
    finally { setLoading(false); }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your BwinoHealth account" backTo="/" backLabel="Back to Home">
      <RoleToggle role={role} setRole={setRole} />
      {error && <ErrorBanner msg={error} />}
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Field label="Email address" id="email" type="email" name="email" value={form.email} onChange={handle} placeholder="you@example.com" required autoComplete="email" />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Field label="Password" id="password" type="password" name="password" value={form.password} onChange={handle} placeholder="••••••••" required autoComplete="current-password" />
          <div style={{ textAlign: 'right' }}>
            <NavLink to="/forgot-password" style={{ fontSize: '0.875rem', color: '#16a34a', fontWeight: 700, textDecoration: 'none' }}>
              Forgot password?
            </NavLink>
          </div>
        </div>
        <SubmitBtn loading={loading} label={`Sign in as ${role === 'DOCTOR' ? 'Doctor' : role === 'PHARMACY' ? 'Pharmacy' : 'Patient'}`} />
      </form>
      <p style={{ textAlign: 'center', fontSize: '0.875rem', color: '#666', marginTop: 20 }}>
        Don't have an account?{' '}
        <NavLink to="/register" style={{ color: '#16a34a', fontWeight: 700 }}>Create one free</NavLink>
      </p>
    </AuthShell>
  );
};

/* ════════════ REGISTER ════════════ */
export const Register: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [role, setRole] = useState<'PATIENT' | 'DOCTOR' | 'PHARMACY'>('PATIENT');
  const [form, setForm] = useState({ 
    firstName: '', lastName: '', email: '', phoneNumber: '', password: '', 
    credentials: '', businessName: '', address: '',
    gender: '', age: '', ageGroup: '', university: '', experience: '', location: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const handle = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError('');
    try {
      const BASE_URL = API_BASE_URL;
      const trimmedForm = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])
      );
      const res = await fetch(`${BASE_URL}/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...trimmedForm, role }),
      });
      const data = await res.json();
      if (res.ok && data.access_token) {
        login(data.access_token, role, data.user?.id, role === 'PHARMACY' ? form.businessName : `${form.firstName} ${form.lastName}`);
        const fallback = role === 'DOCTOR' ? '/doctor/dashboard' : role === 'PHARMACY' ? '/pharmacy/dashboard' : '/profile';
        navigate(fallback, { replace: true });
      } else { setError(data.message || 'Registration failed.'); }
    } catch { setError('Cannot connect to server.'); }
    finally { setLoading(false); }
  };

  return (
    <AuthShell title="Create your account" subtitle="Free for patients · Doctors apply separately" backTo="/" backLabel="Back to Home">
      <RoleToggle role={role} setRole={setRole} />
      {error && <ErrorBanner msg={error} />}
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {role !== 'PHARMACY' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="First name" id="fn" name="firstName" value={form.firstName} onChange={handle} placeholder="John" required />
            <Field label="Last name" id="ln" name="lastName" value={form.lastName} onChange={handle} placeholder="Banda" required />
          </div>
        ) : (
          <>
            <Field label="Pharmacy Name" id="bn" name="businessName" value={form.businessName} onChange={handle} placeholder="Bwino Central Pharmacy" required />
            <Field label="Business Address" id="addr" name="address" value={form.address} onChange={handle} placeholder="Plot 123, Cairo Road, Lusaka" required />
          </>
        )}
        <Field label="Email" id="email" type="email" name="email" value={form.email} onChange={handle} placeholder="you@example.com" required autoComplete="email" />
        <Field label="Phone" id="phone" type="tel" name="phoneNumber" value={form.phoneNumber} onChange={handle} placeholder="+260 97…" required />
        {role === 'DOCTOR' && (
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <SelectField label="Gender" id="gender" name="gender" value={form.gender} onChange={handle} required options={[{label:'Male',value:'MALE'},{label:'Female',value:'FEMALE'},{label:'Other',value:'OTHER'}]} />
              <Field label="Age" id="age" name="age" type="number" value={form.age} onChange={handle} placeholder="35" required />
            </div>
            <Field label="University / Medical Degree" id="univ" name="university" value={form.university} onChange={handle} placeholder="University of Zambia" required />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <SelectField label="Experience" id="exp" name="experience" value={form.experience} onChange={handle} required options={[{label:'0-2 years',value:'0-2'},{label:'3-5 years',value:'3-5'},{label:'5-10 years',value:'5-10'},{label:'10+ years',value:'10+'}]} />
              <Field label="Specialty" id="spec" name="credentials" value={form.credentials} onChange={handle} placeholder="Gynecology" required />
            </div>
          </div>
        )}
        {role === 'PATIENT' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <SelectField label="Gender" id="gender" name="gender" value={form.gender} onChange={handle} required options={[{label:'Male',value:'MALE'},{label:'Female',value:'FEMALE'}]} />
            <SelectField label="Age Group" id="ageGroup" name="ageGroup" value={form.ageGroup} onChange={handle} required options={[{label:'Baby',value:'BABY'},{label:'Adult',value:'ADULT'}]} />
          </div>
        )}
        {role === 'PATIENT' && <Field label="Location (City/Area)" id="loc" name="location" value={form.location} onChange={handle} placeholder="Lusaka, Zambia" required />}
        <Field label="Password" id="pw" type="password" name="password" value={form.password} onChange={handle} placeholder="Min. 8 characters" required autoComplete="new-password" />
        <SubmitBtn loading={loading} label={role === 'DOCTOR' ? 'Apply as Doctor' : role === 'PHARMACY' ? 'Register Pharmacy' : 'Create Free Account'} />
      </form>
      <p style={{ textAlign: 'center', fontSize: '0.875rem', color: '#666', marginTop: 20 }}>
        Already registered?{' '}
        <NavLink to="/login" style={{ color: '#16a34a', fontWeight: 700 }}>Sign in</NavLink>
      </p>
    </AuthShell>
  );
};

/* ── FORGOT PASSWORD ── */
export const ForgotPassword: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState<'EMAIL' | 'PIN' | 'RESET'>('EMAIL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (res.ok) {
        setStep('PIN');
        setMsg(`We've sent a 6-digit code to ${email}`);
      } else { setError(data.message || 'Failed to send code.'); }
    } catch { setError('Connection error.'); }
    finally { setLoading(false); }
  };

  const submitPin = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true); setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/auth/verify-pin`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, pin })
      });
      const data = await res.json();
      if (res.ok) {
        setStep('RESET');
        setError('');
      } else { setError(data.message || 'Invalid PIN.'); }
    } catch { setError('Connection error.'); }
    finally { setLoading(false); }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPassword = newPassword.trim();
    if (cleanPassword !== confirmPassword.trim()) { setError('Passwords do not match.'); return; }
    if (cleanPassword.length < 8) { setError('Minimum 8 characters.'); return; }

    setLoading(true); setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/auth/reset-password`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), pin: pin.trim(), newPassword: cleanPassword })
      });
      const data = await res.json();
      if (res.ok) {
        navigate('/login?reset=success');
      } else { setError(data.message || 'Reset failed.'); }
    } catch { setError('Connection error.'); }
    finally { setLoading(false); }
  };

  if (step === 'EMAIL') return (
    <AuthShell title="Forgot password?" subtitle="Enter your email to receive a 6-digit PIN" backTo="/login" backLabel="Back to Login">
      {error && <ErrorBanner msg={error} />}
      <form onSubmit={submitEmail} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="Email" id="email" type="email" name="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
        <SubmitBtn loading={loading} label="Send Code" />
      </form>
    </AuthShell>
  );

  if (step === 'PIN') return (
    <AuthShell title="Verify PIN" subtitle={msg} backTo="/login">
      {error && <ErrorBanner msg={error} />}
      <form onSubmit={submitPin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="6-Digit Code" id="pin" name="pin" value={pin} onChange={e => setPin(e.target.value)} placeholder="000000" required />
        <SubmitBtn loading={loading} label="Verify Code" />
        <button type="button" onClick={() => setStep('EMAIL')} style={{ background: 'none', border: 'none', color: '#16a34a', fontWeight: 700, cursor: 'pointer', fontSize: '0.875rem' }}>
          Resend code
        </button>
      </form>
    </AuthShell>
  );

  return (
    <AuthShell title="New password" subtitle="Set a secure password for your account">
      {error && <ErrorBanner msg={error} />}
      <form onSubmit={submitReset} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Field label="New Password" id="pw" type="password" name="newPassword" value={newPassword} onChange={e => setNewPassword(e.target.value)} required />
        <Field label="Confirm Password" id="cpw" type="password" name="confirmPassword" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
        <SubmitBtn loading={loading} label="Update Password" />
      </form>
    </AuthShell>
  );
};

/* ── RESET PASSWORD (Legacy Support) ── */
// Since we switched to PINs, we no longer need the legacy token redirect
export const ResetPassword: React.FC = () => {

  return (
    <AuthShell title="Reset your password" subtitle="We've switched to a simpler PIN-based reset system.">
      <NavLink to="/forgot-password" style={{ display: 'block', textAlign: 'center', padding: 14, background: '#0f172a', color: '#fff', borderRadius: 12, textDecoration: 'none', fontWeight: 600 }}>
        Go to PIN Reset
      </NavLink>
    </AuthShell>
  );
};
