import { useState, useEffect } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Settings, Shield, Brain, Plug, Save, Check, Key } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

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
  const [activeTab, setActiveTab] = useState<string>('GENERAL');

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    try {
      const data = await AdminApiService.getSystemSettings();
      setSettings(data);
      // Set first loaded category as active if not preset
      const cats = Object.keys(data);
      if (cats.length > 0 && !cats.includes(activeTab)) {
        setActiveTab(cats[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (key: string, value: string) => {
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

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" />
        <span className="loading-text">Loading settings profile...</span>
      </div>
    );
  }

  const categories = Object.keys(settings);
  const unsavedCount = Object.keys(modified).length;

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
            {saved ? (
              <><Check size={16} /> Saved</>
            ) : saving ? (
              'Saving...'
            ) : (
              <><Save size={16} /> Save Changes</>
            )}
          </button>
        </div>
      </div>

      {/* Tabs Layout */}
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* Tab Sidebar */}
        <div className="glass-card" style={{ padding: 12, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 4, width: '25%' }}>
          <h3 style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', padding: '8px 12px', letterSpacing: '1px' }}>
            Categories
          </h3>
          {categories.map(cat => {
            const Icon = categoryIcons[cat] || Settings;
            const hasUnsavedInCategory = settings[cat]?.some(s => modified[s.key] !== undefined);

            return (
              <button
                key={cat}
                className={`sidebar-link ${activeTab === cat ? 'active' : ''}`}
                onClick={() => setActiveTab(cat)}
                style={{ padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Icon size={16} />
                  {cat}
                </span>
                {hasUnsavedInCategory && <span className="unsaved-dot" />}
              </button>
            );
          })}
        </div>

        {/* Tab Panel */}
        <div style={{ flex: 1, minWidth: 320 }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="glass-card"
              style={{ display: 'grid', gap: 16 }}
            >
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--border)', paddingBottom: 14, marginBottom: 4 }}>
                {categoryIcons[activeTab] && (() => {
                  const Icon = categoryIcons[activeTab];
                  return <Icon size={20} style={{ color: 'var(--accent)' }} />;
                })()}
                {activeTab} Configurations
              </h3>

              {settings[activeTab]?.map((s: any) => {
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
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
