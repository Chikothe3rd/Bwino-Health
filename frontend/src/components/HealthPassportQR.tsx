import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Shield, RefreshCw, Loader2, Calendar, ClipboardCheck, AlertCircle } from 'lucide-react';
import { API_BASE_URL as API_URL } from '../config/api';

interface HealthPassportQRProps {
  token: string;
}

const HealthPassportQR: React.FC<HealthPassportQRProps> = ({ token }) => {
  const [passportToken, setPassportToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchToken = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/health-vault/passport-token`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setPassportToken(data.token);
      } else {
        setError('Failed to generate token');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchToken();
  }, [token]);

  // The QR code will link to the doctor scan view
  const qrValue = passportToken 
    ? `${window.location.origin}/doctor/scan/${passportToken}` 
    : '';

  return (
    <div style={{
      background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      borderRadius: 28, padding: 32, color: '#fff',
      boxShadow: '0 20px 40px rgba(15, 23, 42, 0.2)',
      position: 'relative', overflow: 'hidden'
    }}>
      {/* Background Decor */}
      <div style={{
        position: 'absolute', top: -20, right: -20, width: 120, height: 120,
        background: 'rgba(255,255,255,0.05)', borderRadius: '50%', filter: 'blur(20px)'
      }} />

      <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', padding: 12, background: 'rgba(255,255,255,0.1)', borderRadius: 16, marginBottom: 16 }}>
          <Shield color="#bbf7d0" size={24} />
        </div>
        <h3 style={{ margin: '0 0 8px', fontSize: '1.25rem', fontWeight: 800 }}>Digital Health Passport</h3>
        <p style={{ margin: '0 0 24px', fontSize: '0.85rem', color: '#94a3b8', maxWidth: 220, marginLeft: 'auto', marginRight: 'auto' }}>
            Doctors can scan this QR code to view your full medical history securely.
        </p>

        <div style={{ 
          background: '#fff', padding: 20, borderRadius: 24, 
          display: 'inline-block', position: 'relative',
          boxShadow: '0 10px 25px rgba(0,0,0,0.1)'
        }}>
          {loading ? (
            <div style={{ width: 160, height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Loader2 className="animate-spin" color="#16a34a" size={40} />
            </div>
          ) : qrValue ? (
            <QRCodeSVG value={qrValue} size={160} />
          ) : (
            <div style={{ width: 160, height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ef4444' }}>
              <AlertCircle size={40} />
            </div>
          )}
        </div>

        {error && (
          <div style={{ marginTop: 12, fontSize: '0.75rem', color: '#fca5a5', fontWeight: 600 }}>
            {error}
          </div>
        )}

        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: '0.75rem', color: '#94a3b8' }}>
            <ClipboardCheck size={14} color="#16a34a" /> Aggregated detailed records
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: '0.75rem', color: '#94a3b8' }}>
            <Calendar size={14} color="#16a34a" /> Clean-timeline history
          </div>
        </div>

        <button 
          onClick={fetchToken}
          style={{
            marginTop: 24, padding: '12px 20px', borderRadius: 12, 
            background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.2)',
            color: '#fff', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
            display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
        >
          <RefreshCw size={14} /> Refresh Token
        </button>
      </div>
    </div>
  );
};

export default HealthPassportQR;
