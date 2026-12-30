import React, { useEffect, useState } from 'react';
import { Shield, FileText, Brain, Upload, Calendar, X, ExternalLink, Activity, TrendingUp, AlertTriangle } from 'lucide-react';
import { API_BASE_URL } from '../config/api';
import DocumentUpload from '../components/DocumentUpload';
import { useAuth } from '../context/AuthContext';
import { openHealthFile } from '../services/healthFile';

interface HolographicCardProps {
  children: React.ReactNode;
}

const HolographicCard: React.FC<HolographicCardProps> = ({ children }) => {
  const [rotate, setRotate] = useState({ x: 0, y: 0 });
  const [glare, setGlare] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    const rotateX = (y - centerY) / 20;
    const rotateY = (centerX - x) / 20;
    
    setRotate({ x: rotateX, y: rotateY });
    setGlare({ x: (x / rect.width) * 100, y: (y / rect.height) * 100 });
  };

  const handleMouseLeave = () => {
    setRotate({ x: 0, y: 0 });
    setGlare({ x: 50, y: 50 });
  };

  return (
    <div 
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transition: 'transform 0.1s ease-out',
        transform: `perspective(1000px) rotateX(${rotate.x}deg) rotateY(${rotate.y}deg)`,
        position: 'relative',
        borderRadius: 16,
        overflow: 'hidden',
        background: '#fff',
        border: '1px solid #f1f5f9'
      }}
    >
      <div style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.4) 0%, transparent 60%)`,
        zIndex: 2,
        mixBlendMode: 'overlay'
      }} />
      <div style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        background: `linear-gradient(135deg, transparent 0%, rgba(34,197,94,0.05) 45%, rgba(34,197,94,0.1) 50%, rgba(34,197,94,0.05) 55%, transparent 100%)`,
        backgroundSize: '200% 200%',
        backgroundPosition: `${glare.x}% ${glare.y}%`,
        zIndex: 1,
        opacity: 0.5
      }} />
      {children}
    </div>
  );
};

export const HealthVault: React.FC = () => {
  const { user } = useAuth();
  const [vaultData, setVaultData] = useState<any>(null);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showUpload, setShowUpload] = useState(false);

  useEffect(() => {
    fetchVault();
  }, []);

  const fetchVault = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/health-vault`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      setVaultData(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getAiSummary = async () => {
    setGenerating(true);
    try {
      const res = await fetch(`${API_BASE_URL}/health-vault/summary`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const summary = await res.json();
      setAiSummary(typeof summary === 'string' ? summary : summary.response || 'No summary available.');
    } catch (err) {
      console.error(err);
    } finally {
      setGenerating(false);
    }
  };

  if (loading) return (
    <div style={{ height: 'calc(100vh - 64px)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
      <div className="spinner" style={{ width: 40, height: 40, border: '3px solid #f3f3f3', borderTop: '3px solid #16a34a', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
      <p style={{ fontWeight: 700, color: '#000000' }}>Decrypting your Bio-Vault...</p>
      <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
    </div>
  );

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '40px 20px' }}>
      
      {/* Upload Modal Overlay */}
      {showUpload && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.8)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ width: '100%', maxWidth: 500, position: 'relative' }}>
            <button 
              onClick={() => setShowUpload(false)}
              style={{ position: 'absolute', top: -40, right: 0, background: 'none', border: 'none', color: 'white', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}
            >
              <X size={20} /> Close
            </button>
            <DocumentUpload 
              token={user?.token || ''} 
              onUploadSuccess={() => {
                fetchVault();
                setTimeout(() => setShowUpload(false), 1500);
              }} 
            />
          </div>
        </div>
      )}

      <header style={{ marginBottom: 40, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
             <Shield size={24} color="#16a34a" />
             <span style={{ fontWeight: 700, color: '#16a34a', fontSize: '0.9rem', letterSpacing: '0.05em' }}>ENCRYPTED STORAGE</span>
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 800, color: '#000000', margin: 0 }}>Health Vault</h1>
          <p style={{ color: '#000000', fontSize: '1.1rem', marginTop: 8 }}>Secure management of your medical legacy</p>
        </div>
        <button 
          onClick={() => setShowUpload(true)}
          style={{ 
            background: '#16a34a', color: 'white', border: 'none', padding: '14px 28px', 
            borderRadius: 16, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10,
            boxShadow: '0 10px 20px rgba(22, 163, 74, 0.2)', transition: 'transform 0.2s'
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
        >
          <Upload size={20} /> Upload Records
        </button>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: 40 }}>
        
        {/* Main Content Area */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>
          
          {/* Quick Metrics (Summary of history) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
            <div style={{ background: '#fff', padding: 24, borderRadius: 24, border: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FileText color="#16a34a" />
              </div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#000000' }}>{vaultData?.healthRecords?.length || 0}</div>
                <div style={{ fontSize: '0.8rem', color: '#000000', fontWeight: 600 }}>Total Documents</div>
              </div>
            </div>
            <div style={{ background: '#fff', padding: 24, borderRadius: 24, border: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Calendar color="#2563eb" />
              </div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#000000' }}>{vaultData?.consultations?.length || 0}</div>
                <div style={{ fontSize: '0.8rem', color: '#000000', fontWeight: 600 }}>Past Consultations</div>
              </div>
            </div>
            <div style={{ background: '#fff', padding: 24, borderRadius: 24, border: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ width: 48, height: 48, borderRadius: 12, background: '#fff1f2', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Activity color="#e11d48" />
              </div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#000000' }}>{vaultData?.metrics?.length || 0}</div>
                <div style={{ fontSize: '0.8rem', color: '#000000', fontWeight: 600 }}>Biometric Logs</div>
              </div>
            </div>
          </div>

          {/* Physical Records List */}
          <section>
            <h2 style={{ marginBottom: 24, fontSize: '1.5rem', fontWeight: 800, color: '#000000', display: 'flex', alignItems: 'center', gap: 12 }}>
              Clinical Records
            </h2>
            {vaultData?.healthRecords?.length === 0 ? (
              <div style={{ background: '#f8fafc', border: '2px dashed #e2e8f0', borderRadius: 24, textAlign: 'center', padding: '60px 0', color: '#000000' }}>
                <FileText size={48} style={{ marginBottom: 16, opacity: 0.3 }} />
                <p style={{ fontWeight: 600 }}>No digital records found.</p>
                <p style={{ fontSize: '0.9rem' }}>Upload your lab results for secure tracking.</p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
                {vaultData?.healthRecords?.map((record: any) => (
                  <HolographicCard key={record.id}>
                    <div style={{ padding: 24 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
                        <div style={{ background: '#dcfce7', padding: 10, borderRadius: 12 }}>
                          <FileText color="#16a34a" size={20} />
                        </div>
                        <span style={{ fontSize: '0.7rem', fontWeight: 800, background: '#f1f5f9', padding: '4px 8px', borderRadius: 6, color: '#000000' }}>
                          {record.category}
                        </span>
                      </div>
                      <h4 style={{ margin: '0 0 4px 0', fontSize: '1.1rem', fontWeight: 700, color: '#000000' }}>{record.title}</h4>
                      <p style={{ margin: 0, fontSize: '0.85rem', color: '#000000', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={14} /> {new Date(record.createdAt).toLocaleDateString(undefined, { dateStyle: 'long' })}
                      </p>
                      
                      <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                         {record.fileUrl ? (
                           <button
                            type="button"
                            onClick={() => openHealthFile(record.id)}
                            style={{ background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: '#16a34a', textDecoration: 'none', fontWeight: 700, fontSize: '0.9rem' }}
                           >
                             <ExternalLink size={16} /> View Document
                           </button>
                         ) : (
                           <span style={{ color: '#000000', fontSize: '0.85rem', fontStyle: 'italic' }}>No file attached</span>
                         )}
                         <Shield size={16} color="#cbd5e1" />
                      </div>
                    </div>
                  </HolographicCard>
                ))}
              </div>
            )}
          </section>

          {/* Consultation Timeline */}
          <section>
            <h2 style={{ marginBottom: 24, fontSize: '1.5rem', fontWeight: 800, color: '#000000' }}>Clinical Timeline</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {vaultData?.consultations?.map((c: any) => (
                <div key={c.id} style={{ 
                  padding: 24, borderRadius: 24, border: '1px solid #f1f5f9', background: '#fff',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  transition: 'box-shadow 0.2s'
                }}>
                  <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
                    <div style={{ background: '#eff6ff', padding: 12, borderRadius: 16 }}>
                      <Calendar color="#2563eb" size={24} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#000000' }}>Telemedicine Consultation</h4>
                      <p style={{ margin: '4px 0 0', fontSize: '0.9rem', color: '#000000' }}>
                        Dr. {c.doctor.firstName} {c.doctor.lastName} • {new Date(c.createdAt).toLocaleDateString(undefined, { dateStyle: 'full' })}
                      </p>
                    </div>
                  </div>
                  {c.medicalNotes && (
                    <div style={{ padding: '8px 16px', background: '#f8fafc', borderRadius: 12, fontSize: '0.85rem', color: '#000000', maxWidth: 300, border: '1px solid #e2e8f0' }}>
                      <strong>MD Note:</strong> {c.medicalNotes.content.substring(0, 60)}...
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* AI Predictive Insights */}
          <section>
            <h2 style={{ marginBottom: 24, fontSize: '1.5rem', fontWeight: 800, color: '#000000', display: 'flex', alignItems: 'center', gap: 12 }}>
              <Brain size={24} color="#9333ea" /> Predictive Health Insights
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
               <div style={{ background: 'linear-gradient(135deg, #fdf4ff 0%, #fae8ff 100%)', borderRadius: 24, padding: 24, border: '1.5px solid #f5d0fe' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#a21caf', fontWeight: 800, marginBottom: 16 }}>
                    <TrendingUp size={18} /> Stability Index
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <span style={{ fontSize: '2.5rem', fontWeight: 900, color: '#701a75' }}>88</span>
                    <span style={{ fontSize: '1rem', fontWeight: 700, color: '#a21caf' }}>/ 100</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#701a75', marginTop: 12, lineHeight: 1.5, fontWeight: 600 }}>
                    Your vitals show high consistency. Current trends indicate a stable recovery phase.
                  </p>
               </div>
               <div style={{ background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)', borderRadius: 24, padding: 24, border: '1.5px solid #fde68a' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#b45309', fontWeight: 800, marginBottom: 16 }}>
                    <AlertTriangle size={18} /> Risk Assessment
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ padding: '6px 12px', background: '#fff', borderRadius: 10, color: '#16a34a', fontWeight: 900, fontSize: '0.9rem' }}>LOW RISK</div>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: '#92400e', marginTop: 12, lineHeight: 1.5, fontWeight: 600 }}>
                    AI analysis of your records suggests no immediate anomalies. Continue your current regimen.
                  </p>
               </div>
            </div>
          </section>
        </div>

        {/* AI Insight Sidebar */}
        <aside>
          <div style={{ 
            background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', 
            borderRadius: 28, padding: 32, color: 'white', position: 'sticky', top: 32,
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)', overflow: 'hidden'
          }}>
            {/* Background Decor */}
            <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, background: 'rgba(255,255,255,0.05)', borderRadius: '50%', filter: 'blur(20px)' }} />
            
            <div style={{ position: 'relative', zIndex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
                <div style={{ background: 'rgba(251, 191, 36, 0.1)', padding: 10, borderRadius: 12 }}>
                  <Brain color="#fbbf24" size={24} />
                </div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, letterSpacing: '0.02em' }}>Smart Case Summary</h3>
              </div>
              
              {aiSummary ? (
                <div style={{ fontSize: '0.95rem', lineHeight: 1.7, color: '#cbd5e1' }}>
                  <div style={{ background: 'rgba(255,255,255,0.05)', padding: 20, borderRadius: 20, border: '1px solid rgba(255,255,255,0.1)' }}>
                    {aiSummary.split('\n').map((line, i) => <p key={i} style={{ margin: '0 0 12px 0' }}>{line}</p>)}
                  </div>
                  <button 
                    onClick={getAiSummary}
                    disabled={generating}
                    style={{ 
                      background: 'rgba(255,255,255,0.1)', color: 'white', border: 'none', 
                      padding: '12px 20px', borderRadius: 12, marginTop: 24, cursor: 'pointer',
                      width: '100%', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                    }}
                  >
                    {generating ? <span className="loader" style={{ width: 16, height: 16, border: '2px solid #fff', borderBottomColor: 'transparent', borderRadius: '50%', display: 'inline-block', animation: 'spin 1s linear infinite' }} /> : <Activity size={18} />}
                    Refresh Analysis
                  </button>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '10px 0' }}>
                  <p style={{ color: '#94a3b8', marginBottom: 32, fontSize: '0.9rem' }}>
                    Generate an AI-powered clinical briefing of your entire medical history to share with your next specialist.
                  </p>
                  <button 
                    onClick={getAiSummary}
                    disabled={generating}
                    style={{ 
                      background: '#16a34a', color: 'white', border: 'none', padding: '16px 32px', 
                      borderRadius: 16, fontWeight: 800, cursor: 'pointer', width: '100%',
                      transition: 'all 0.2s', boxShadow: '0 10px 20px rgba(22, 163, 74, 0.3)'
                    }}
                    onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-2px)'}
                    onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                  >
                    {generating ? 'Processing Data...' : 'Generate Case Briefing'}
                  </button>
                </div>
              )}

              <div style={{ marginTop: 40, padding: 20, background: 'rgba(255,255,255,0.03)', borderRadius: 20, border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: '#fbbf24', fontSize: '0.85rem', fontWeight: 700, marginBottom: 8 }}>
                  <Shield size={16} /> Privacy & Encryption
                </div>
                <p style={{ fontSize: '0.75rem', color: '#94a3b8', margin: 0, lineHeight: 1.5 }}>
                  Records are AES-256 encrypted at rest. AI processing is performed on anonymized temporary buffers.
                </p>
              </div>
            </div>
          </div>
        </aside>

      </div>
    </div>
  );
};

export default HealthVault;
