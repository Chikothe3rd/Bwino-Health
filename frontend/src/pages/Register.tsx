import React, { useState } from 'react';
import { User, Stethoscope, Mail, Phone, Lock, BadgeCheck, ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const [role, setRole] = useState<'PATIENT' | 'DOCTOR'>('PATIENT');
  const [formData, setFormData] = useState({
    firstName: '', lastName: '', email: '',
    phoneNumber: '', password: '', credentials: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, role }),
      });
      const data = await res.json();
      if (res.ok) {
        login(
          data.access_token, 
          data.user?.role || role, 
          data.user?.id, 
          data.user?.name,
          data.user?.firstName,
          data.user?.lastName,
          data.user?.phoneNumber
        );
        navigate(role === 'DOCTOR' ? '/doctor/dashboard' : '/profile');
      } else {
        setError(data.message || 'Registration failed. Please try again.');
      }
    } catch {
      setError('Cannot reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page fade-in">
      <div className="auth-container">

        <button className="back-link" onClick={() => navigate('/')}>
          <ArrowLeft size={16} /> Back
        </button>

        <div className="auth-brand">
          <Stethoscope size={28} className="auth-brand-icon" />
          <span>BwinoHealth</span>
        </div>

        <div className="auth-heading">
          <h1>Create your account</h1>
          <p>Join thousands getting better healthcare today</p>
        </div>

        {/* Role Toggle */}
        <div className="role-toggle">
          <button className={role === 'PATIENT' ? 'active' : ''} onClick={() => setRole('PATIENT')}>
            <User size={16} /> Patient
          </button>
          <button className={role === 'DOCTOR' ? 'active' : ''} onClick={() => setRole('DOCTOR')}>
            <Stethoscope size={16} /> Doctor
          </button>
        </div>

        {error && <div className="auth-error">{error}</div>}

        <form className="auth-form" onSubmit={handleRegister}>
          <div className="field-row">
            <div className="field">
              <label>First Name</label>
              <div className="field-input">
                <User size={17} className="field-icon" />
                <input type="text" name="firstName" value={formData.firstName}
                  onChange={handleChange} placeholder="John" required />
              </div>
            </div>
            <div className="field">
              <label>Last Name</label>
              <div className="field-input">
                <User size={17} className="field-icon" />
                <input type="text" name="lastName" value={formData.lastName}
                  onChange={handleChange} placeholder="Banda" required />
              </div>
            </div>
          </div>

          <div className="field">
            <label>Email address</label>
            <div className="field-input">
              <Mail size={17} className="field-icon" />
              <input type="email" name="email" value={formData.email}
                onChange={handleChange} placeholder="you@example.com" required autoComplete="email" />
            </div>
          </div>

          <div className="field">
            <label>Phone Number <span className="optional">(Optional)</span></label>
            <div className="field-input">
              <Phone size={17} className="field-icon" />
              <input type="tel" name="phoneNumber" value={formData.phoneNumber}
                onChange={handleChange} placeholder="+260 97..." />
            </div>
          </div>

          {role === 'DOCTOR' && (
            <div className="field doctor-field">
              <label>Medical License / Credentials</label>
              <div className="field-input">
                <BadgeCheck size={17} className="field-icon" />
                <input type="text" name="credentials" value={formData.credentials}
                  onChange={handleChange} placeholder="HPCZ License Number" required />
              </div>
            </div>
          )}

          <div className="field">
            <label>Password</label>
            <div className="field-input">
              <Lock size={17} className="field-icon" />
              <input type="password" name="password" value={formData.password}
                onChange={handleChange} placeholder="Min. 8 characters" required autoComplete="new-password" />
            </div>
          </div>

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? (
              <span className="spinner" />
            ) : (
              role === 'DOCTOR' ? 'Apply as Doctor' : 'Create Free Account'
            )}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>

      <style>{`
        .auth-page {
          min-height: calc(100vh - 120px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: var(--space-xl) var(--space-md);
        }

        .auth-container {
          width: 100%;
          max-width: 460px;
          display: flex;
          flex-direction: column;
          gap: var(--space-lg);
        }

        .back-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--foreground);
          opacity: 0.5;
          transition: opacity 0.2s;
          cursor: pointer;
          width: fit-content;
        }
        .back-link:hover { opacity: 1; }

        .auth-brand {
          display: flex;
          align-items: center;
          gap: 8px;
          font-weight: 800;
          font-size: 1.125rem;
          letter-spacing: -0.03em;
          color: var(--foreground);
        }
        .auth-brand-icon { color: var(--primary); }

        .auth-heading h1 {
          font-size: 1.875rem;
          font-weight: 800;
          letter-spacing: -0.04em;
          margin-bottom: 4px;
        }
        .auth-heading p {
          color: var(--foreground);
          opacity: 0.6;
          font-size: 0.95rem;
        }

        .role-toggle {
          display: flex;
          background: var(--input);
          border-radius: var(--radius-md);
          padding: 4px;
          gap: 4px;
        }
        .role-toggle button {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px;
          border-radius: calc(var(--radius-md) - 2px);
          font-weight: 600;
          font-size: 0.875rem;
          color: var(--foreground);
          opacity: 0.55;
          transition: all 0.2s;
          cursor: pointer;
        }
        .role-toggle button.active {
          background: var(--card);
          opacity: 1;
          color: var(--primary);
          box-shadow: var(--shadow-sm);
        }

        .auth-error {
          background: hsl(0, 80%, 97%);
          border: 1px solid hsl(0, 80%, 88%);
          color: var(--danger);
          border-radius: var(--radius-md);
          padding: 12px 16px;
          font-size: 0.875rem;
          font-weight: 500;
        }

        .auth-form {
          display: flex;
          flex-direction: column;
          gap: var(--space-md);
        }

        .field-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: var(--space-md);
        }

        .field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .field label {
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--foreground);
        }

        .optional {
          font-weight: 400;
          opacity: 0.5;
          font-size: 0.8rem;
        }

        .field-input {
          position: relative;
          display: flex;
          align-items: center;
        }

        .field-icon {
          position: absolute;
          left: 14px;
          color: var(--foreground);
          opacity: 0.35;
          pointer-events: none;
        }

        .field-input input {
          width: 100%;
          padding: 13px 14px 13px 44px;
          border: 1.5px solid var(--border);
          border-radius: var(--radius-md);
          background: var(--card);
          font-size: 0.95rem;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
          color: var(--foreground);
        }

        .field-input input::placeholder { opacity: 0.4; }

        .field-input input:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px hsl(145, 75%, 40%, 0.12);
        }

        .doctor-field {
          background: var(--primary-light);
          border-radius: var(--radius-md);
          padding: var(--space-md);
          border: 1px solid hsl(145, 75%, 85%);
        }

        .auth-submit {
          margin-top: var(--space-sm);
          padding: 15px;
          background: var(--primary);
          color: white;
          border-radius: var(--radius-md);
          font-size: 1rem;
          font-weight: 700;
          letter-spacing: -0.01em;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
        }

        .auth-submit:hover:not(:disabled) {
          background: var(--primary-dark);
          transform: translateY(-1px);
          box-shadow: 0 4px 16px rgba(0,180,80,0.3);
        }

        .auth-submit:disabled { opacity: 0.6; cursor: not-allowed; }

        .spinner {
          width: 18px;
          height: 18px;
          border: 2.5px solid rgba(255,255,255,0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .auth-switch {
          text-align: center;
          font-size: 0.875rem;
          color: var(--foreground);
          opacity: 0.65;
        }
        .auth-switch a { font-weight: 700; color: var(--primary); opacity: 1; }
        .auth-switch a:hover { text-decoration: underline; }
      `}</style>
    </div>
  );
};

export default Register;
