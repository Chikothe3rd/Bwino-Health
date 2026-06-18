import React, { useState } from 'react';
import { Upload, FileText, CheckCircle, AlertCircle, Loader2, X } from 'lucide-react';
import { API_BASE_URL as API_URL } from '../config/api';

interface DocumentUploadProps {
  token: string;
  onUploadSuccess: () => void;
}

const DocumentUpload: React.FC<DocumentUploadProps> = ({ token, onUploadSuccess }) => {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('GENERAL');
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      const validTypes = ['.pdf', '.doc', '.docx'];
      const extension = selectedFile.name.substring(selectedFile.name.lastIndexOf('.')).toLowerCase();
      
      if (!validTypes.includes(extension)) {
        setError('Only PDF and Word documents are allowed');
        setFile(null);
        return;
      }
      
      setError('');
      setFile(selectedFile);
      if (!title) setTitle(selectedFile.name.split('.')[0]);
      
      // Haptic feedback for mobile users
      if (window.navigator?.vibrate) {
        window.navigator.vibrate(50);
      }
    }
  };

  const handleUpload = async () => {
    if (!file || !title) return;
    setUploading(true);
    setStatus('idle');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('category', category);

    try {
      const res = await fetch(`${API_URL}/health-vault/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      if (res.ok) {
        setStatus('success');
        setFile(null);
        setTitle('');
        if (window.navigator?.vibrate) {
          window.navigator.vibrate([50, 30, 50]); // Double pulse for success
        }
        onUploadSuccess();
      } else {
        const data = await res.json();
        setError(data.message || 'Upload failed');
        setStatus('error');
      }
    } catch (err) {
      setError('Network error');
      setStatus('error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{
      background: '#fff', borderRadius: 24, padding: 24, border: '1px solid #e2e8f0',
      boxShadow: '0 4px 12px rgba(0,0,0,0.02)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div style={{ width: 40, height: 40, borderRadius: 12, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Upload size={20} color="#16a34a" />
        </div>
        <div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>Upload Medical Records</h3>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>PDF or Word documents (Lab results, Scans, etc.)</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div 
          style={{
            border: '2px dashed #cbd5e1', borderRadius: 16, padding: '32px 20px',
            textAlign: 'center', cursor: 'pointer', transition: 'all 0.2s',
            background: file ? '#f8fafc' : 'transparent',
            borderColor: error ? '#ef4444' : file ? '#16a34a' : '#cbd5e1',
            position: 'relative', overflow: 'hidden'
          }}
          onClick={() => !uploading && document.getElementById('file-input')?.click()}
        >
          <input 
            id="file-input" 
            type="file" 
            hidden 
            onChange={handleFileChange}
            accept=".pdf,.doc,.docx"
            disabled={uploading}
          />
          
          {uploading && (
            <>
              {/* Sonic Scan Beam */}
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: 2,
                background: '#22c55e', boxShadow: '0 0 15px #22c55e, 0 0 30px #22c55e',
                zIndex: 10, animation: 'scanMove 2s infinite ease-in-out'
              }} />
              <style>{`
                @keyframes scanMove {
                  0% { top: 0% }
                  50% { top: 100% }
                  100% { top: 0% }
                }
              `}</style>
              {/* Holographic Overlay */}
              <div style={{
                position: 'absolute', inset: 0, background: 'rgba(34,197,94,0.05)',
                zIndex: 5, pointerEvents: 'none'
              }} />
            </>
          )}

          {file ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
              <FileText color="#16a34a" />
              <div style={{ textAlign: 'left' }}>
                <span style={{ fontWeight: 600, color: '#0f172a', display: 'block' }}>{file.name}</span>
                {uploading && (
                  <span style={{ 
                    fontSize: '0.7rem', color: '#16a34a', fontWeight: 700, 
                    textTransform: 'uppercase', letterSpacing: '0.1em',
                    animation: 'decipher 0.5s infinite'
                  }}>
                    Deciphering Bio-Data...
                  </span>
                )}
              </div>
              {!uploading && (
                <X 
                  size={16} 
                  color="#94a3b8" 
                  onClick={(e) => { e.stopPropagation(); setFile(null); }} 
                />
              )}
            </div>
          ) : (
            <div>
              <p style={{ margin: 0, fontWeight: 600, color: '#334155' }}>Click to select file</p>
              <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: '#94a3b8' }}>Max size 10MB</p>
            </div>
          )}
        </div>

        <style>{`
          @keyframes decipher {
            0% { opacity: 1; }
            50% { opacity: 0.3; }
            100% { opacity: 1; }
          }
        `}</style>

        {file && (
          <div style={{ display: 'flex', gap: 12 }}>
            <input 
              type="text" 
              placeholder="Record Title"
              value={title}
              onChange={e => setTitle(e.target.value)}
              style={{ flex: 1, padding: '12px 16px', borderRadius: 12, border: '1.5px solid #e2e8f0', outline: 'none' }}
            />
            <select 
              value={category}
              onChange={e => setCategory(e.target.value)}
              style={{ padding: '12px 16px', borderRadius: 12, border: '1.5px solid #e2e8f0', outline: 'none' }}
            >
              <option value="GENERAL">General</option>
              <option value="LAB_RESULT">Lab Result</option>
              <option value="XRAY">X-Ray / Scan</option>
              <option value="PRESCRIPTION">Prescription</option>
            </select>
          </div>
        )}

        {status === 'success' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#16a34a', fontSize: '0.85rem', fontWeight: 600 }}>
            <CheckCircle size={16} /> Uploaded successfully!
          </div>
        )}

        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ef4444', fontSize: '0.85rem', fontWeight: 600 }}>
            <AlertCircle size={16} /> {error}
          </div>
        )}

        <button
          onClick={handleUpload}
          disabled={!file || uploading}
          style={{
            width: '100%', padding: '16px', borderRadius: 16, border: 'none',
            background: !file ? '#f1f5f9' : '#0f172a', color: '#fff',
            fontWeight: 700, cursor: !file || uploading ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            transition: 'all 0.2s'
          }}
        >
          {uploading ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
          {uploading ? 'Uploading...' : 'Upload Document'}
        </button>
      </div>
    </div>
  );
};

export default DocumentUpload;
