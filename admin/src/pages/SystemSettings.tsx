import { useState, useEffect } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Settings, Shield, Brain, Plug, Save, Check } from 'lucide-react';

const settingLabels: Record<string, { label: string; description: string; type: 'text' | 'toggle' | 'number' }> = {
  platform_name: { label: 'Platform Name', description: 'Display name of the platform', type: 'text' },
  maintenance_mode: { label: 'Maintenance Mode', description: 'Toggle to enable/disable maintenance page', type: 'toggle' },
  default_language: { label: 'Default Language', description: 'Default language for new users', type: 'text' },
  max_consultation_fee: { label: 'Max Consultation Fee (ZMW)', description: 'Upper limit for consultation pricing', type: 'number' },
  session_timeout_minutes: { label: 'Session Timeout', description: 'Auto-logout after inactivity (minutes)', type: 'number' },
  max_login_attempts: { label: 'Max Login Attempts', description: 'Lock account after failed attempts', type: 'number' },
  ai_model: { label: 'AI Model', description: 'Groq model used for health assistant', type: 'text' },
  ai_temperature: { label: 'AI Temperature', description: 'Creativity level (0.0 – 1.0)', type: 'text' },
  smtp_from_name: { label: 'Email From Name', description: 'Name shown in outgoing emails', type: 'text' },
};

const categoryIcons: Record<string, any> = {
  GENERAL: Settings,
  SECURITY: Shield,
  AI: Brain,
  INTEGRATIONS: Plug,
};

export default function SystemSettings() {
  const [settings, setSettings] = useState<Record<string, any[]>>({});
  const [modified, setModified] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    try {
      const data = await AdminApiService.getSystemSettings();
      setSettings(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const unsavedCount = Object.keys(modified).length;
  console.log('SETTINGS RENDER:', { unsavedCount, modified, settingsKeys: Object.keys(settings) });

  const handleChange = (key: string, value: string) => {
    console.log('handleChange:', { key, value });
    setModified(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const pairs = Object.entries(modified).map(([key, value]) => ({ key, value }));
      if (pairs.length > 0) {
        await AdminApiService.updateSystemSettings(pairs);
        setSaved(true);
        
        // Update local settings state with the saved modifications
        setSettings(prev => {
          const updated = { ...prev };
          Object.keys(updated).forEach(category => {
            updated[category] = updated[category].map(item => {
              if (modified[item.key] !== undefined) {
                return { ...item, value: modified[item.key] };
              }
              return item;
            });
          });
          return updated;
        });
        
        setModified({});
        setTimeout(() => setSaved(false), 2000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const getValue = (key: string, original: string) => {
    return modified[key] !== undefined ? modified[key] : original;
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" />
        <span className="loading-text">Loading settings profile...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>System Settings</h1>
          <p>Configure platform rules, AI credentials, and email behavior</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {unsavedCount > 0 && (
            <span style={{ fontSize: 13, color: 'var(--warning)', display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
              <span className="unsaved-dot" /> {unsavedCount} unsaved configuration{unsavedCount > 1 ? 's' : ''}
            </span>
          )}
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || unsavedCount === 0}
          >
            {saved ? <><Check size={16} /> Saved</> : saving ? 'Saving...' : <><Save size={16} /> Save Changes</>}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gap: 24 }}>
        {Object.entries(settings).map(([category, items]) => {
          const Icon = categoryIcons[category] || Settings;
          return (
            <div key={category} className="glass-card">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 14, marginBottom: 16 }}>
                <Icon size={18} style={{ color: 'var(--accent)' }} /> {category} Configurations
              </h3>
              <div style={{ display: 'grid', gap: 12 }}>
                {items.map((s: any) => {
                  const meta = settingLabels[s.key] || { label: s.key, description: '', type: 'text' };
                  const currentVal = getValue(s.key, s.value);
                  const isModified = modified[s.key] !== undefined;

                  return (
                    <div key={s.key} className="setting-row" style={{ borderLeft: isModified ? '3px solid var(--warning)' : '1px solid var(--border)' }}>
                      <div className="setting-info" style={{ flex: 1, marginRight: 24 }}>
                        <h4 style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {meta.label}
                          {isModified && <span className="badge badge-orange btn-sm" style={{ padding: '1px 6px', fontSize: 10 }}>Modified</span>}
                        </h4>
                        <p>{meta.description}</p>
                      </div>
                      <div>
                        {meta.type === 'toggle' ? (
                          <label className="toggle">
                            <input
                              type="checkbox"
                              checked={currentVal === 'true'}
                              onChange={e => handleChange(s.key, String(e.target.checked))}
                            />
                            <span className="toggle-slider" />
                          </label>
                        ) : (
                          <input
                            className="input"
                            type={meta.type === 'number' ? 'number' : 'text'}
                            value={currentVal}
                            onChange={e => handleChange(s.key, e.target.value)}
                            style={{ width: 220, textAlign: 'right', fontWeight: 500 }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
