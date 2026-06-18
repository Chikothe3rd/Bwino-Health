import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { 
  ArrowLeft, Activity, Heart, Droplets, Scale, 
  Thermometer, Save, Loader2, AlertCircle, CheckCircle2,
  ClipboardCheck, Info
} from 'lucide-react';
import { MonitoringService } from '../services/monitoring.service';

interface MetricField {
  id: string;
  label: string;
  type: string;
  icon: any;
  placeholder: string;
  unit: string;
  hint: string;
  validate: (val: string) => string | null;
}

const METRIC_FIELDS: MetricField[] = [
  {
    id: 'Blood Pressure',
    label: 'Blood Pressure',
    type: 'text',
    icon: Activity,
    placeholder: 'e.g. 120/80',
    unit: 'mmHg',
    hint: 'Systolic/Diastolic format',
    validate: (val) => {
      if (!val) return null;
      return /^(\d{2,3})\/(\d{2,3})$/.test(val) ? null : 'Use 120/80 format';
    }
  },
  {
    id: 'Heart Rate',
    label: 'Heart Rate',
    type: 'number',
    icon: Heart,
    placeholder: 'e.g. 72',
    unit: 'BPM',
    hint: 'Beats per minute',
    validate: (val) => {
      if (!val) return null;
      const n = Number(val);
      return (n >= 30 && n <= 220) ? null : 'Range 30-220 BPM';
    }
  },
  {
    id: 'Blood Sugar',
    label: 'Blood Sugar',
    type: 'number',
    icon: Droplets,
    placeholder: 'e.g. 95',
    unit: 'mg/dL',
    hint: 'Fasting or random',
    validate: (val) => {
      if (!val) return null;
      const n = Number(val);
      return (n >= 20 && n <= 600) ? null : 'Range 20-600 mg/dL';
    }
  },
  {
    id: 'Temperature',
    label: 'Temperature',
    type: 'number',
    icon: Thermometer,
    placeholder: 'e.g. 36.8',
    unit: '°C',
    hint: 'Body temperature',
    validate: (val) => {
      if (!val) return null;
      const n = Number(val);
      return (n >= 34 && n <= 43) ? null : 'Range 34-43 °C';
    }
  },
  {
    id: 'Weight',
    label: 'Weight',
    type: 'number',
    icon: Scale,
    placeholder: 'e.g. 70',
    unit: 'kg',
    hint: 'Current body weight',
    validate: (val) => {
      if (!val) return null;
      const n = Number(val);
      return (n >= 2 && n <= 300) ? null : 'Enter valid weight';
    }
  }
];

const DataCollection: React.FC = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' });

  const handleInputChange = (id: string, value: string) => {
    setFormData(prev => ({ ...prev, [id]: value }));
    const field = METRIC_FIELDS.find(f => f.id === id);
    if (field) {
      const error = field.validate(value);
      setErrors(prev => ({ ...prev, [id]: error || '' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate all fields
    const newErrors: Record<string, string> = {};
    let hasData = false;
    METRIC_FIELDS.forEach(field => {
      const val = formData[field.id];
      if (val) {
        hasData = true;
        const err = field.validate(val);
        if (err) newErrors[field.id] = err;
      }
    });

    if (!hasData) {
      setStatus({ type: 'error', message: 'Please enter at least one health metric.' });
      return;
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setStatus({ type: 'error', message: 'Please fix the errors in the form.' });
      return;
    }

    setIsSubmitting(true);
    setStatus({ type: null, message: '' });

    try {
      const promises = Object.entries(formData)
        .filter(([_, value]) => !!value)
        .map(([type, value]) => MonitoringService.logMetric({ type, value }));

      await Promise.all(promises);
      
      setStatus({ type: 'success', message: 'All metrics saved successfully to your health record.' });
      setFormData({});
      setTimeout(() => navigate('/profile'), 2000);
    } catch (err) {
      setStatus({ type: 'error', message: 'Failed to save some metrics. Please try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="collection-page">
      <div className="collection-container">
        <button onClick={() => navigate(-1)} className="back-btn">
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>

        <header className="collection-header">
          <div className="icon-badge">
            <ClipboardCheck size={28} color="#16a34a" />
          </div>
          <div>
            <h1>Health Data Collection</h1>
            <p>Capture a complete set of vital signs for your daily health log.</p>
          </div>
        </header>

        {status.message && (
          <div className={`status-banner ${status.type}`}>
            {status.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
            <span>{status.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="collection-form">
          <div className="form-grid">
            {METRIC_FIELDS.map((field) => (
              <div key={field.id} className={`form-field ${errors[field.id] ? 'has-error' : ''}`}>
                <div className="field-info">
                  <label htmlFor={field.id}>
                    <field.icon size={16} />
                    <span>{field.label}</span>
                  </label>
                  <span className="field-unit">{field.unit}</span>
                </div>
                
                <div className="input-wrapper">
                  <input
                    id={field.id}
                    type={field.type}
                    placeholder={field.placeholder}
                    value={formData[field.id] || ''}
                    onChange={(e) => handleInputChange(field.id, e.target.value)}
                    disabled={isSubmitting}
                  />
                  {errors[field.id] && <span className="error-text">{errors[field.id]}</span>}
                </div>
                <p className="field-hint">{field.hint}</p>
              </div>
            ))}
          </div>

          <div className="form-info-box">
            <Info size={18} color="#0369a1" />
            <p>
              This data will be used to generate your <strong>AI Health Insights</strong> and will be visible to doctors during your next consultation.
            </p>
          </div>

          <div className="form-actions">
            <button 
              type="button" 
              onClick={() => navigate(-1)} 
              className="cancel-btn"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="submit-btn" 
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="spin" />
                  <span>Saving Metrics...</span>
                </>
              ) : (
                <>
                  <Save size={18} />
                  <span>Save All Vitals</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <style>{`
        .collection-page {
          min-height: 100vh;
          background: #f8fafc;
          padding: 40px 20px;
        }
        .collection-container {
          max-width: 800px;
          margin: 0 auto;
        }
        .back-btn {
          display: flex;
          align-items: center;
          gap: 8px;
          background: none;
          border: none;
          color: #64748b;
          font-weight: 700;
          cursor: pointer;
          margin-bottom: 32px;
          transition: 0.2s;
        }
        .back-btn:hover { color: #0f172a; }

        .collection-header {
          display: flex;
          align-items: center;
          gap: 20px;
          margin-bottom: 32px;
        }
        .icon-badge {
          width: 64px;
          height: 64px;
          background: #f0fdf4;
          border: 2px solid #bbf7d0;
          border-radius: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .collection-header h1 {
          margin: 0;
          font-size: 1.8rem;
          font-weight: 900;
          color: #0f172a;
          letter-spacing: -0.02em;
        }
        .collection-header p {
          margin: 4px 0 0;
          color: #64748b;
          font-size: 1rem;
          font-weight: 500;
        }

        .status-banner {
          padding: 16px 20px;
          border-radius: 16px;
          margin-bottom: 24px;
          display: flex;
          align-items: center;
          gap: 12px;
          font-weight: 700;
          font-size: 0.95rem;
        }
        .status-banner.success {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          color: #166534;
        }
        .status-banner.error {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
        }

        .collection-form {
          background: #ffffff;
          border: 1.5px solid #e2e8f0;
          border-radius: 32px;
          padding: 40px;
          box-shadow: 0 10px 25px rgba(0,0,0,0.03);
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 24px;
          margin-bottom: 32px;
        }

        .form-field {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .field-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .field-info label {
          display: flex;
          align-items: center;
          gap: 8px;
          font-weight: 800;
          font-size: 0.85rem;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .field-unit {
          font-size: 0.75rem;
          font-weight: 700;
          color: #94a3b8;
        }

        .input-wrapper {
          position: relative;
        }
        .input-wrapper input {
          width: 100%;
          padding: 14px 16px;
          border-radius: 14px;
          border: 1.5px solid #e2e8f0;
          background: #f8fafc;
          font-size: 1rem;
          font-weight: 700;
          color: #0f172a;
          outline: none;
          transition: all 0.2s;
        }
        .input-wrapper input:focus {
          background: #fff;
          border-color: #16a34a;
          box-shadow: 0 0 0 4px rgba(22, 163, 74, 0.1);
        }
        .form-field.has-error input {
          border-color: #ef4444;
          background: #fffafb;
        }
        .error-text {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          font-size: 0.75rem;
          font-weight: 700;
          color: #ef4444;
        }

        .field-hint {
          margin: 0;
          font-size: 0.75rem;
          color: #94a3b8;
          font-weight: 500;
        }

        .form-info-box {
          background: #f0f9ff;
          border: 1px solid #bae6fd;
          padding: 16px 20px;
          border-radius: 16px;
          display: flex;
          gap: 12px;
          align-items: flex-start;
          margin-bottom: 32px;
        }
        .form-info-box p {
          margin: 0;
          font-size: 0.9rem;
          color: #0369a1;
          font-weight: 600;
          line-height: 1.5;
        }

        .form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          padding-top: 24px;
          border-top: 1.5px solid #f1f5f9;
        }
        .cancel-btn {
          padding: 12px 24px;
          border-radius: 14px;
          border: 1.5px solid #e2e8f0;
          background: #fff;
          color: #64748b;
          font-weight: 700;
          cursor: pointer;
          transition: 0.2s;
        }
        .cancel-btn:hover { background: #f8fafc; color: #0f172a; }
        
        .submit-btn {
          padding: 12px 32px;
          border-radius: 14px;
          border: none;
          background: #16a34a;
          color: #fff;
          font-weight: 800;
          display: flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
          transition: all 0.2s;
        }
        .submit-btn:hover:not(:disabled) {
          background: #15803d;
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(22, 163, 74, 0.2);
        }
        .submit-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        @media (max-width: 640px) {
          .form-grid { grid-template-columns: 1fr; }
          .collection-form { padding: 24px; }
          .form-actions { flex-direction: column; }
          .submit-btn, .cancel-btn { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
};

export default DataCollection;
