import { useState, useEffect } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Brain, Mail, CreditCard, Activity, CheckCircle, XCircle, RefreshCw, Download, Database } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { motion } from 'framer-motion';

interface ServiceCard {
  name: string;
  icon: any;
  description: string;
  envKey: string;
  color: string;
}

const services: ServiceCard[] = [
  { name: 'Groq AI Engine', icon: Brain, description: 'Large Language Model for health assistant RAG answering', envKey: 'GROQ_API_KEY', color: 'var(--success)' },
  { name: 'Gmail SMTP', icon: Mail, description: 'Transactional emails & security code delivery', envKey: 'GMAIL_USER', color: 'var(--info)' },
  { name: 'PawaPay Payments', icon: CreditCard, description: 'Mobile money gateway API integrations', envKey: 'PAWAPAY_API_KEY', color: 'var(--warning)' },
];

export default function Integrations() {
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [latencyHistory, setLatencyHistory] = useState<{ time: string; latency: number }[]>([]);

  const loadHealth = async (isPoll = false) => {
    try {
      const data = await AdminApiService.getSystemHealth();
      setHealth(data);

      const newPoint = {
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        latency: data.database.latencyMs,
      };
      setLatencyHistory(prev => {
        const next = [...prev, newPoint];
        if (next.length > 10) next.shift();
        return next;
      });
    } catch (err) {
      console.error(err);
    } finally {
      if (!isPoll) setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadHealth();
    const interval = setInterval(() => {
      loadHealth(true);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadHealth();
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      const backup = await AdminApiService.getDatabaseBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bwino-db-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export backup failed:', err);
      alert('Failed to export database backup.');
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" />
        <span className="loading-text">Analyzing network nodes & backup keys...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Integrations & Service Health</h1>
          <p>Monitor real-time network latency, environment configurations, and server systems</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-primary" onClick={handleExportBackup} disabled={exporting}>
            <Download size={16} />
            {exporting ? 'Exporting...' : 'Export DB Backup'}
          </button>
          <button className="btn btn-outline" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw size={16} className={refreshing ? 'spin' : ''} />
            {refreshing ? 'Refreshing...' : 'Refresh Status'}
          </button>
        </div>
      </div>

      {/* Service Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, marginBottom: 28 }}>
        {services.map(svc => (
          <div key={svc.name} className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 'var(--radius-md)',
                  background: `${svc.color}12`, color: svc.color,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <svc.icon size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: 15, fontWeight: 700 }}>{svc.name}</h3>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{svc.description}</p>
                </div>
              </div>
              <span className="badge badge-green" style={{ gap: 4 }}>
                <span className="status-dot healthy" /> Active
              </span>
            </div>
            <div className="setting-row" style={{ margin: 0 }}>
              <div className="setting-info">
                <h4 style={{ fontSize: 12 }}>Credentials Context Key</h4>
                <p style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-muted)' }}>{svc.envKey}</p>
              </div>
              <span className="badge badge-gray">Configured</span>
            </div>
          </div>
        ))}
      </div>

      {/* System Infrastructure Detail Grid */}
      <div className="glass-card">
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Activity size={18} style={{ color: 'var(--accent)' }} /> Infrastructure Status
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: 24 }}>
          {/* Infrastructure Metrics */}
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="setting-row" style={{ margin: 0 }}>
              <div className="setting-info">
                <h4>PostgreSQL Cluster Database</h4>
                <p>Health check ping latency: {health?.database?.latencyMs || 0}ms</p>
              </div>
              <span className={`badge ${health?.database?.status === 'healthy' ? 'badge-green' : 'badge-red'}`}>
                <span className={`status-dot ${health?.database?.status === 'healthy' ? 'healthy' : 'unhealthy'}`} />
                {health?.database?.status || 'unknown'}
              </span>
            </div>

            <div className="setting-row" style={{ margin: 0 }}>
              <div className="setting-info">
                <h4>NestJS API Application Engine</h4>
                <p>Platform Uptime: {health?.uptime ? formatUptime(health.uptime) : 'N/A'}</p>
              </div>
              <span className="badge badge-green">
                <span className="status-dot healthy" /> Running
              </span>
            </div>

            <div className="setting-row" style={{ margin: 0 }}>
              <div className="setting-info">
                <h4>Real-time Gateway WS Server</h4>
                <p>Bi-directional consultations connections</p>
              </div>
              <span className="badge badge-green">
                <span className="status-dot healthy" /> Active
              </span>
            </div>

            <div className="setting-row" style={{ margin: 0 }}>
              <div className="setting-info">
                <h4>System Memory Footprint</h4>
                <p>Heap usage: {health?.memory?.heapUsedMB || 0}MB / {health?.memory?.heapTotalMB || 0}MB</p>
              </div>
              <span className={`badge ${(health?.memory?.heapUsedMB || 0) < (health?.memory?.heapTotalMB || 1) * 0.8 ? 'badge-green' : 'badge-orange'}`}>
                {health?.memory ? Math.round((health.memory.heapUsedMB / health.memory.heapTotalMB) * 100) : 0}%
              </span>
            </div>
          </div>

          {/* Interactive Latency Line Chart */}
          <div className="chart-container" style={{ margin: 0, padding: 20, background: 'var(--bg-glass)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', minHeight: 240 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h4 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Database size={14} style={{ color: 'var(--info)' }} /> Database Latency Stream
              </h4>
              <span className="live-indicator">Live</span>
            </div>
            
            {latencyHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height={150}>
                <LineChart data={latencyHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="time" stroke="var(--text-muted)" fontSize={9} tickLine={false} />
                  <YAxis stroke="var(--text-muted)" fontSize={9} tickLine={false} />
                  <Tooltip contentStyle={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 6, fontSize: 10 }} />
                  <Line type="monotone" dataKey="latency" stroke="var(--accent)" strokeWidth={2} activeDot={{ r: 5 }} dot={{ r: 2 }} name="Latency (ms)" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state" style={{ padding: '20px 0', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <p style={{ fontSize: 12 }}>Gathering latency timeline parameters...</p>
              </div>
            )}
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
