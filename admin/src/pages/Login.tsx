import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, API_BASE_URL } from '../context/AuthContext';
import { Logo } from '../components/Logo';
import { Mail, Lock, Eye, EyeOff, Heart, Activity, Pill, Brain, Stethoscope } from 'lucide-react';
import { motion, Variants } from 'framer-motion';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Password reset states
  const [isResetMode, setIsResetMode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [pin, setPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (codeSent && newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (codeSent && newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/auth/${codeSent ? 'reset-password' : 'forgot-password'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(codeSent ? { email, pin, newPassword } : { email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || 'Password reset failed.');
      }
      if (!codeSent) {
        setCodeSent(true);
        setSuccessMsg('If this account exists, a 6-digit code is on its way by email.');
        return;
      }
      setSuccessMsg('Password changed. You can now sign in.');
      setIsResetMode(false);
      setCodeSent(false);
      setPin('');
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err.message || 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0, y: 30, scale: 0.96 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.6,
        ease: [0.16, 1, 0.3, 1],
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } }
  };

  // Pre-calculated style coordinate offsets for float icons
  const floatIcons = [
    { Icon: Heart, top: '15%', left: '10%', delay: 0 },
    { Icon: Activity, top: '25%', right: '15%', delay: 2 },
    { Icon: Pill, bottom: '20%', left: '15%', delay: 1 },
    { Icon: Brain, top: '70%', right: '12%', delay: 3 },
    { Icon: Stethoscope, bottom: '75%', left: '40%', delay: 4 },
  ];

  return (
    <div className="login-page">
      {/* ECG Background Line */}
      <div className="login-ecg">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
          <path
            className="login-ecg-path"
            d="M0,50 L200,50 L210,40 L220,60 L230,50 L280,50 L300,10 L320,90 L340,50 L400,50 L410,45 L420,55 L430,50 L600,50 L610,40 L620,60 L630,50 L680,50 L700,10 L720,90 L740,50 L800,50 L810,45 L820,55 L830,50 L1000,50"
          />
        </svg>
      </div>

      {/* Floating Medical Icons */}
      <div className="login-particles">
        {floatIcons.map(({ Icon, top, left, right, bottom, delay }, i) => (
          <div
            key={i}
            className="login-particle"
            style={{
              top, left, right, bottom,
              animationDelay: `${delay}s`,
              fontSize: '24px'
            }}
          >
            <Icon size={32} strokeWidth={1.5} />
          </div>
        ))}
      </div>

      <motion.div
        className="login-card"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div className="login-logo" variants={itemVariants}>
          <div className="login-logo-box">
            <Logo size={42} />
          </div>
        </motion.div>

        <motion.h1 variants={itemVariants} style={{ letterSpacing: '-0.5px' }}>
          Bwino<span style={{ color: 'var(--accent)' }}>Health</span>
        </motion.h1>
        <motion.p variants={itemVariants} style={{ marginTop: 4, marginBottom: 24, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          Sign in to Bwino Health Admin Portal
        </motion.p>

        {successMsg && <motion.div className="login-success" variants={itemVariants} style={{ background: 'var(--success-bg)', color: 'var(--success)', padding: '12px 14px', borderRadius: 8, fontSize: 13, marginBottom: 16, fontWeight: 600 }}>{successMsg}</motion.div>}
        {error && <motion.div className="login-error" variants={itemVariants}>{error}</motion.div>}

        {!isResetMode ? (
          <form onSubmit={handleSubmit}>
            <motion.div className="input-group" variants={itemVariants}>
              <label htmlFor="admin-email">Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }} />
                <input
                  id="admin-email"
                  className="input"
                  type="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  style={{ paddingLeft: 38 }}
                />
              </div>
            </motion.div>

            <motion.div className="input-group" variants={itemVariants}>
              <label htmlFor="admin-password">Password</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }} />
                <input
                  id="admin-password"
                  className="input"
                  type={showPass ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  style={{ paddingLeft: 38, paddingRight: 42 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  style={{
                    position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--text-muted)', padding: 4,
                  }}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </motion.div>

            <motion.div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -8, marginBottom: 16 }} variants={itemVariants}>
              <button type="button" onClick={() => { setIsResetMode(true); setCodeSent(false); setError(''); setSuccessMsg(''); }} style={{ fontSize: 12, color: 'var(--text-accent)', fontWeight: 600, border: 'none', background: 'none', cursor: 'pointer' }}>
                Forgot password?
              </button>
            </motion.div>

            <motion.button className="btn btn-primary" type="submit" disabled={loading} variants={itemVariants}>
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
                  Signing in...
                </span>
              ) : (
                'Sign In'
              )}
            </motion.button>
          </form>
        ) : (
          <form onSubmit={handleResetSubmit}>
            <motion.div className="input-group" variants={itemVariants}>
              <label htmlFor="admin-reset-email">Admin Email Address</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{
                  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }} />
                <input
                  id="admin-reset-email"
                  className="input"
                  type="email"
                  placeholder="Enter admin email address"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  style={{ paddingLeft: 38 }}
                />
              </div>
            </motion.div>

            {codeSent && (
              <>
                <motion.div className="input-group" variants={itemVariants} initial="hidden" animate="visible">
                  <label htmlFor="reset-code">6-digit Code from the Email</label>
                  <input
                    id="reset-code"
                    className="input"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={pin}
                    onChange={e => setPin(e.target.value.trim())}
                    required
                  />
                </motion.div>

                <motion.div className="input-group" variants={itemVariants} initial="hidden" animate="visible">
                  <label htmlFor="new-password">New Password (min 8 characters)</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={16} style={{
                      position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }} />
                    <input
                      id="new-password"
                      className="input"
                      type="password"
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      required
                      style={{ paddingLeft: 38 }}
                    />
                  </div>
                </motion.div>

                <motion.div className="input-group" variants={itemVariants} initial="hidden" animate="visible">
                  <label htmlFor="confirm-password">Confirm New Password</label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={16} style={{
                      position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }} />
                    <input
                      id="confirm-password"
                      className="input"
                      type="password"
                      placeholder="Confirm new password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      required
                      style={{ paddingLeft: 38 }}
                    />
                  </div>
                </motion.div>
              </>
            )}

            <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
              <motion.button className="btn btn-outline" type="button" onClick={() => setIsResetMode(false)} style={{ flex: 1 }} variants={itemVariants}>
                Cancel
              </motion.button>
              <motion.button className="btn btn-primary" type="submit" disabled={loading} style={{ flex: 2 }} variants={itemVariants}>
                {loading ? 'Please wait...' : codeSent ? 'Change Password' : 'Email Me a Code'}
              </motion.button>
            </div>
          </form>
        )}

        <motion.p style={{ marginTop: 24, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }} variants={itemVariants}>
          This portal is restricted to authorized administrators only.
        </motion.p>
      </motion.div>
    </div>
  );
}
