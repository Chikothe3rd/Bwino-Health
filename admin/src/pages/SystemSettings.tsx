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

  useEffect(() => {
    console.log("SystemSettings mounted");
    loadSettings();
    return () => console.log("SystemSettings unmounted");
  }, []);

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

  console.log("Render SystemSettings, modified:", modified);

  const handleChange = (key: string, value: string) => {
    console.log("handleChange called for:", key, "value:", value);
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
        setModified({});
        loadSettings();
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

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>System Settings</h1>
          <p>Configure platform behavior and integrations</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleSave}
          disabled={saving || Object.keys(modified).length === 0}
        >
          {saved ? <><Check size={16} /> Saved</> : saving ? 'Saving...' : <><Save size={16} /> Save Changes</>}
        </button>
      </div>

      {Object.entries(settings).map(([category, items]) => {
        const Icon = categoryIcons[category] || Settings;
        return (
          <div key={category} className="settings-group">
            <h3><Icon size={18} /> {category}</h3>
            {items.map((s: any) => {
              const meta = settingLabels[s.key] || { label: s.key, description: '', type: 'text' };
              const currentVal = getValue(s.key, s.value);

              return (
                <div key={s.key} className="setting-row">
                  <div className="setting-info">
                    <h4>{meta.label}</h4>
                    <p>{meta.description}</p>
                  </div>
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
                      style={{ width: 200, textAlign: 'right' }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
