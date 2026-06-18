import { useState, useEffect } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Users, Stethoscope, ShoppingCart, Brain, Activity, Database, Clock } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [dashboard, systemHealth] = await Promise.all([
        AdminApiService.getDashboard(),
        AdminApiService.getSystemHealth(),
      ]);
      setData(dashboard);
      setHealth(systemHealth);
    } catch (err) {
      console.error('Dashboard load error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Platform overview and real-time metrics</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon green"><Users size={22} /></div>
          <div className="kpi-content">
            <h3>Total Users</h3>
            <div className="kpi-value">{data?.totalUsers?.toLocaleString() || 0}</div>
            <div className="kpi-sub">
              {data?.usersByRole?.PATIENT || 0} patients · {data?.usersByRole?.DOCTOR || 0} doctors · {data?.usersByRole?.PHARMACY || 0} pharmacies
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon blue"><Stethoscope size={22} /></div>
          <div className="kpi-content">
            <h3>Total Consultations</h3>
            <div className="kpi-value">{data?.totalConsultations?.toLocaleString() || 0}</div>
            <div className="kpi-sub">{data?.activeConsultations || 0} currently active</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon orange"><ShoppingCart size={22} /></div>
          <div className="kpi-content">
            <h3>Total Orders</h3>
            <div className="kpi-value">{data?.totalOrders?.toLocaleString() || 0}</div>
            <div className="kpi-sub">Pharmacy orders processed</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon red"><Brain size={22} /></div>
          <div className="kpi-content">
            <h3>AI Queries</h3>
            <div className="kpi-value">{data?.totalAiQueries?.toLocaleString() || 0}</div>
            <div className="kpi-sub">Health assistant interactions</div>
          </div>
        </div>
      </div>

      {/* Charts + Health */}
      <div className="charts-grid">
        {/* User Growth Chart */}
        <div className="chart-container">
          <h3>User Growth (Last 6 Months)</h3>
          {data?.userGrowth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={data.userGrowth}>
                <defs>
                  <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 13 }}
                  labelStyle={{ color: '#94a3b8' }}
                />
                <Area type="monotone" dataKey="count" stroke="#22c55e" fill="url(#colorGrowth)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state"><p>No growth data available yet</p></div>
          )}
        </div>

        {/* System Health */}
        <div className="chart-container">
          <h3>System Health</h3>
          {health ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="setting-row">
                <div className="setting-info">
                  <h4><Database size={14} style={{ display: 'inline', marginRight: 6 }} />Database</h4>
                  <p>Latency: {health.database.latencyMs}ms</p>
                </div>
                <span className={`badge ${health.database.status === 'healthy' ? 'badge-green' : 'badge-red'}`}>
                  <span className={`status-dot ${health.database.status === 'healthy' ? 'healthy' : 'unhealthy'}`} />
                  {health.database.status}
                </span>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <h4><Activity size={14} style={{ display: 'inline', marginRight: 6 }} />Memory Usage</h4>
                  <p>Heap: {health.memory.heapUsedMB}MB / {health.memory.heapTotalMB}MB · RSS: {health.memory.rssMB}MB</p>
                </div>
                <span className={`badge ${health.memory.heapUsedMB < health.memory.heapTotalMB * 0.8 ? 'badge-green' : 'badge-orange'}`}>
                  {Math.round((health.memory.heapUsedMB / health.memory.heapTotalMB) * 100)}%
                </span>
              </div>

              <div className="setting-row">
                <div className="setting-info">
                  <h4><Clock size={14} style={{ display: 'inline', marginRight: 6 }} />Uptime</h4>
                  <p>{formatUptime(health.uptime)}</p>
                </div>
                <span className="badge badge-blue">Running</span>
              </div>
            </div>
          ) : (
            <div className="empty-state"><p>Unable to retrieve health data</p></div>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="glass-card">
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>Recent Activity</h3>
        {data?.recentLogs?.length > 0 ? (
          <div className="data-table-container" style={{ border: 'none' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>User ID</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLogs.map((log: any) => (
                  <tr key={log.id}>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <span className="badge badge-blue">{log.action}</span>
                    </td>
                    <td>{log.entityType}</td>
                    <td style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                      {log.userId?.substring(0, 8)}...
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state"><p>No recent activity</p></div>
        )}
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
