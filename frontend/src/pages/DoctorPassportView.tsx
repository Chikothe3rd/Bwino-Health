import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Shield, FileText, Calendar, User, AlertCircle, Loader2, ArrowLeft, ClipboardList } from 'lucide-react';
import { API_BASE_URL as API_URL } from '../config/api';
import { openHealthFile } from '../services/healthFile';

const DoctorPassportView: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(`${API_URL}/health-vault/passport/${token}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        });
        if (res.ok) {
          setData(await res.json());
        } else {
          const reply = await res.json().catch(() => ({}));
          setError(reply.message || 'Invalid or expired health passport.');
        }
      } catch (err) {
        setError('Connection error. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [token]);

  if (loading) {
    return (
      <div style={{ height: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
        <Loader2 size={48} className="animate-spin" color="#16a34a" />
        <p style={{ fontWeight: 600, color: '#000000' }}>Decrypting Secure Health Passport...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ maxWidth: 480, margin: '80px auto', textAlign: 'center', padding: 40, background: '#fff', borderRadius: 24, border: '1px solid #fee2e2' }}>
        <AlertCircle size={48} color="#ef4444" style={{ marginBottom: 20 }} />
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: 12 }}>Access Denied</h2>
        <p style={{ color: '#000000', marginBottom: 24 }}>{error}</p>
        <button 
          onClick={() => navigate('/')}
          style={{ padding: '12px 24px', background: '#0f172a', color: '#fff', borderRadius: 12, border: 'none', fontWeight: 700, cursor: 'pointer' }}
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 800, margin: '40px auto', padding: '0 24px pb-60' }}>
      <button 
        onClick={() => navigate(-1)}
        style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#000000', fontSize: '0.9rem', fontWeight: 600, background: 'none', border: 'none', cursor: 'pointer', marginBottom: 24 }}
      >
        <ArrowLeft size={16} /> Back
      </button>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <User size={32} color="#16a34a" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, letterSpacing: '-0.02em' }}>{data.patient.firstName} {data.patient.lastName}</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#000000', fontSize: '0.85rem' }}>
              <Shield size={14} color="#16a34a" /> Verified Digital Health Passport
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#000000', textTransform: 'uppercase' }}>Scan Date</div>
          <div style={{ fontWeight: 600, color: '#000000' }}>{new Date().toLocaleDateString()}</div>
        </div>
      </div>

      {/* AI Summary */}
      <div style={{ 
        background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', 
        borderRadius: 24, padding: 32, color: '#fff', marginBottom: 32,
        boxShadow: '0 10px 30px rgba(22, 163, 74, 0.2)'
      }}>
        <h3 style={{ margin: '0 0 16px', fontSize: '1.1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 10 }}>
          <ClipboardList size={22} /> AI-Generated Medical Profile
        </h3>
        <p style={{ margin: 0, fontSize: '1rem', lineHeight: 1.7, opacity: 0.95, whiteSpace: 'pre-wrap' }}>
          {data.summary}
        </p>
      </div>

      {/* Timeline */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0 }}>Unified Clinical Timeline</h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, borderLeft: '2px solid #e2e8f0', paddingLeft: 24, marginLeft: 12 }}>
          {/* Combine and Sort History */}
          {[
            ...data.records.map((r: any) => ({ ...r, type: 'RECORD' })),
            ...data.consultations.map((c: any) => ({ ...c, type: 'CONSULTATION', createdAt: c.date }))
          ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((item, idx) => (
            <div key={idx} style={{ position: 'relative', marginBottom: 8 }}>
              {/* Dot */}
              <div style={{ 
                position: 'absolute', left: -33, top: 4, width: 16, height: 16, 
                borderRadius: '50%', background: '#fff', border: `3px solid ${item.type === 'RECORD' ? '#3b82f6' : '#16a34a'}` 
              }} />
              
              <div style={{ background: '#fff', borderRadius: 20, padding: 24, border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div>
                    <span style={{ 
                      fontSize: '0.7rem', fontWeight: 800, padding: '4px 8px', borderRadius: 6,
                      background: item.type === 'RECORD' ? '#eff6ff' : '#f0fdf4',
                      color: item.type === 'RECORD' ? '#3b82f6' : '#16a34a',
                      textTransform: 'uppercase', marginBottom: 8, display: 'inline-block'
                    }}>
                      {item.type === 'RECORD' ? (item.category || 'EXTERNAL RECORD') : 'PLATFORM CONSULTATION'}
                    </span>
                    <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>{item.title || item.doctor}</h4>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#000000', fontSize: '0.8rem' }}>
                    <Calendar size={14} /> {new Date(item.createdAt).toLocaleDateString()}
                  </div>
                </div>
                
                <p style={{ margin: 0, fontSize: '0.9rem', color: '#000000', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {item.content || item.notes || (item.fileUrl && 'Medical document attached to profile.')}
                </p>

                {item.fileUrl && (
                  <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#f8fafc', borderRadius: 12, border: '1px solid #f1f5f9' }}>
                    <FileText size={18} color="#3b82f6" />
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#000000' }}>External Document Attached</span>
                    <button
                      type="button"
                      onClick={() => openHealthFile(item.id)}
                      style={{ background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', marginLeft: 'auto', fontSize: '0.8rem', fontWeight: 700, color: '#3b82f6', textDecoration: 'none' }}
                    >
                      View File
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer Info */}
      <div style={{ marginTop: 48, textAlign: 'center', padding: 32, borderTop: '1px solid #f1f5f9' }}>
        <p style={{ margin: 0, fontSize: '0.8rem', color: '#000000' }}>
          This data is generated by Bwino Health for clinical reference. <br />
          Always verify identities and critical information directly with the patient.
        </p>
      </div>
    </div>
  );
};

export default DoctorPassportView;
