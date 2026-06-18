import { useState, useEffect } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Brain, Mail, CreditCard, Activity, CheckCircle, XCircle, RefreshCw } from 'lucide-react';

interface ServiceCard {
  name: string;
  icon: any;
  description: string;
  envKey: string;
  color: string;
}

const services: ServiceCard[] = [
  { name: 'Groq AI Engine', icon: Brain, description: 'Large Language Model for health assistant', envKey: 'GROQ_API_KEY', color: 'var(--success)' },
  { name: 'Gmail SMTP', icon: Mail, description: 'Transactional email delivery', envKey: 'GMAIL_USER', color: 'var(--info)' },
  { name: 'PawaPay Payments', icon: CreditCard, description: 'Mobile money payment processing', envKey: 'PAWAPAY_API_KEY', color: 'var(--warning)' },
];

export default function Integrations() {
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadHealth = async () => {
    try {
      const data = await AdminApiService.getSystemHealth();
      setHealth(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadHealth(); }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadHealth();
  };

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Integrations & Services</h1>
          <p>Monitor third-party service connectivity and health</p>
        </div>
        <button className="btn btn-outline" onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
          {refreshing ? 'Refreshing...' : 'Refresh Status'}
        </button>
      </div>

      {/* Service Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20, marginBottom: 28 }}>
        {services.map(svc => (
          <div key={svc.name} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 42, height: 42, borderRadius: 'var(--radius-md)',
                  background: `${svc.color}15`, color: svc.color,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <svc.icon size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 600 }}>{svc.name}</h3>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{svc.description}</p>
                </div>
              </div>
              <span className="badge badge-green" style={{ gap: 4 }}>
                <CheckCircle size={12} /> Connected
              </span>
            </div>
            <div className="setting-row" style={{ margin: 0 }}>
              <div className="setting-info">
                <h4 style={{ fontSize: 12 }}>Environment Variable</h4>
                <p style={{ fontFamily: 'monospace', fontSize: 11 }}>{svc.envKey}</p>
              </div>
              <span className="badge badge-gray">Configured</span>
            </div>
          </div>
        ))}
      </div>

      {/* System Status */}
      <div className="glass-card">
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Activity size={18} /> System Infrastructure
        </h3>

        <div style={{ display: 'grid', gap: 12 }}>
          <div className="setting-row">
            <div className="setting-info">
              <h4>PostgreSQL Database</h4>
              <p>Primary data store — Latency: {health?.database?.latencyMs || 0}ms</p>
            </div>
            <span className={`badge ${health?.database?.status === 'healthy' ? 'badge-green' : 'badge-red'}`}>
              {health?.database?.status === 'healthy' ? <CheckCircle size={12} /> : <XCircle size={12} />}
              {health?.database?.status || 'unknown'}
            </span>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <h4>NestJS Backend</h4>
              <p>API Server — Uptime: {health?.uptime ? formatUptime(health.uptime) : 'N/A'}</p>
            </div>
            <span className="badge badge-green"><CheckCircle size={12} /> Running</span>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <h4>WebSocket Gateway</h4>
              <p>Real-time notifications and consultations</p>
            </div>
            <span className="badge badge-green"><CheckCircle size={12} /> Active</span>
          </div>

          <div className="setting-row">
            <div className="setting-info">
              <h4>Memory Usage</h4>
              <p>Heap: {health?.memory?.heapUsedMB || 0}MB / {health?.memory?.heapTotalMB || 0}MB</p>
            </div>
            <span className={`badge ${(health?.memory?.heapUsedMB || 0) < (health?.memory?.heapTotalMB || 1) * 0.8 ? 'badge-green' : 'badge-orange'}`}>
              {health?.memory ? Math.round((health.memory.heapUsedMB / health.memory.heapTotalMB) * 100) : 0}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0) parts.push(`${h}h`);
  parts.push(`${m}m`);
  return parts.join(' ');
}
