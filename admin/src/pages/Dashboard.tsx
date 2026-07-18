import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AdminApiService } from '../services/admin.service';
import {
  Users, Stethoscope, ShoppingCart, Brain, Activity, Database, Clock,
  ArrowUpRight, ArrowDownRight, Sparkles, UserPlus, Settings, ScrollText, BarChart3
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { motion, Variants } from 'framer-motion';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState('');

  useEffect(() => {
    loadData();
    determineGreeting();
  }, []);

  const determineGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) setGreeting('Good morning');
    else if (hr < 17) setGreeting('Good afternoon');
    else setGreeting('Good evening');
  };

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

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" />
        <span className="loading-text">Loading platform metrics...</span>
      </div>
    );
  }

  // Greeting name
  const adminName = user?.name || 'Administrator';

  // Card containers hover animations
  const cardVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: {
        delay: i * 0.05,
        duration: 0.5,
        ease: [0.16, 1, 0.3, 1]
      }
    })
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p>Platform overview and real-time metrics</p>
        </div>
      </div>

      {/* Premium Greeting Banner */}
      <motion.div
        className="greeting-banner"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <div>
            <h2>{greeting}, {adminName}</h2>
            <p>Welcome back! Here's the platform activity overview and health diagnostics for today.</p>
          </div>
        </div>
      </motion.div>

      {/* Quick Actions Row */}
      <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: 14 }}>
        Quick Access
      </h3>
      <div className="quick-actions">
        <Link to="/users" className="quick-action-card">
          <div className="quick-action-icon" style={{ background: 'var(--info-bg)', color: 'var(--info)' }}>
            <UserPlus size={18} />
          </div>
          <span>Create & Manage Users</span>
        </Link>
        <Link to="/settings" className="quick-action-card">
          <div className="quick-action-icon" style={{ background: 'var(--accent-subtle)', color: 'var(--text-accent)' }}>
            <Settings size={18} />
          </div>
          <span>System Config</span>
        </Link>
        <Link to="/audit-logs" className="quick-action-card">
          <div className="quick-action-icon" style={{ background: 'rgba(100, 116, 139, 0.12)', color: 'var(--text-secondary)' }}>
            <ScrollText size={18} />
          </div>
          <span>Audit & Security Logs</span>
        </Link>
        <Link to="/analytics" className="quick-action-card">
          <div className="quick-action-icon" style={{ background: 'var(--warning-bg)', color: 'var(--warning)' }}>
            <BarChart3 size={18} />
          </div>
          <span>Analytics Reports</span>
        </Link>
      </div>

      {/* KPI Cards Grid */}
      <div className="kpi-grid">
        <motion.div
          className="kpi-card"
          custom={0}
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          onClick={() => navigate('/users')}
          style={{ cursor: 'pointer' }}
        >
          <div className="kpi-icon green"><Users size={22} /></div>
          <div className="kpi-content">
            <h3>Total Users</h3>
            <div className="kpi-value">{data?.totalUsers?.toLocaleString() || 0}</div>
            <div className="kpi-sub">
              {data?.usersByRole?.PATIENT || 0} patients · {data?.usersByRole?.DOCTOR || 0} docs · {data?.usersByRole?.PHARMACY || 0} pharmacies
            </div>
          </div>
          <span className="kpi-trend up"><ArrowUpRight size={12} /> Live</span>
        </motion.div>

        <motion.div
          className="kpi-card"
          custom={1}
          variants={cardVariants}
          initial="hidden"
          animate="visible"
          onClick={() => navigate('/appointments')}
          style={{ cursor: 'pointer' }}
        >
          <div className="kpi-icon blue"><Stethoscope size={22} /></div>
          <div className="kpi-content">
            <h3>Total Consultations</h3>
            <div className="kpi-value">{data?.totalConsultations?.toLocaleString() || 0}</div>
            <div className="kpi-sub">{data?.activeConsultations || 0} active sessions</div>
          </div>
          <span className="kpi-trend up"><ArrowUpRight size={12} /> Active</span>
        </motion.div>

        <motion.div className="kpi-card" custom={2} variants={cardVariants} initial="hidden" animate="visible">
          <div className="kpi-icon orange"><ShoppingCart size={22} /></div>
          <div className="kpi-content">
            <h3>Total Orders</h3>
            <div className="kpi-value">{data?.totalOrders?.toLocaleString() || 0}</div>
            <div className="kpi-sub">Processed transactions</div>
          </div>
        </motion.div>

        <motion.div className="kpi-card" custom={3} variants={cardVariants} initial="hidden" animate="visible">
          <div className="kpi-icon red"><Brain size={22} /></div>
          <div className="kpi-content">
            <h3>AI Queries</h3>
            <div className="kpi-value">{data?.totalAiQueries?.toLocaleString() || 0}</div>
            <div className="kpi-sub">Medical chat sessions</div>
          </div>
          <span className="kpi-trend up" style={{ background: 'var(--success-bg)', color: 'var(--success)' }}><Sparkles size={11} /> AI</span>
        </motion.div>
      </div>

      {/* Charts + System Health Diagnostics */}
      <div className="charts-grid">
        {/* User Growth Chart */}
        <div className="chart-container">
          <h3><Activity size={16} style={{ color: 'var(--accent)' }} />User Growth (Last 6 Months)</h3>
          {data?.userGrowth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={data.userGrowth}>
                <defs>
                  <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" stroke="var(--text-muted)" fontSize={12} />
                <YAxis stroke="var(--text-muted)" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    fontSize: 13,
                    boxShadow: 'var(--shadow-lg)'
                  }}
                  labelStyle={{ color: 'var(--text-secondary)' }}
                />
                <Area type="monotone" dataKey="count" stroke="var(--accent)" fill="url(#colorGrowth)" strokeWidth={2.5} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state"><p>No growth data available yet</p></div>
          )}
        </div>

        {/* System Health Status */}
        <div className="chart-container">
          <h3><Database size={16} style={{ color: 'var(--info)' }} />System Health</h3>
          {health ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="setting-row" style={{ margin: 0 }}>
                <div className="setting-info">
                  <h4><Database size={14} style={{ display: 'inline', marginRight: 6, color: 'var(--text-muted)' }} />Database Storage</h4>
                  <p>Primary latency: {health.database.latencyMs}ms</p>
                </div>
                <span className={`badge ${health.database.status === 'healthy' ? 'badge-green' : 'badge-red'}`}>
                  <span className={`status-dot ${health.database.status === 'healthy' ? 'healthy' : 'unhealthy'}`} />
                  {health.database.status}
                </span>
              </div>

              <div className="setting-row" style={{ margin: 0 }}>
                <div className="setting-info">
                  <h4><Activity size={14} style={{ display: 'inline', marginRight: 6, color: 'var(--text-muted)' }} />Server Memory Usage</h4>
                  <p>Heap: {health.memory.heapUsedMB}MB / {health.memory.heapTotalMB}MB</p>
                </div>
                <span className={`badge ${(health.memory.heapUsedMB / health.memory.heapTotalMB) < 0.8 ? 'badge-green' : 'badge-orange'}`}>
                  {Math.round((health.memory.heapUsedMB / health.memory.heapTotalMB) * 100)}%
                </span>
              </div>

              <div className="setting-row" style={{ margin: 0 }}>
                <div className="setting-info">
                  <h4><Clock size={14} style={{ display: 'inline', marginRight: 6, color: 'var(--text-muted)' }} />Platform Uptime</h4>
                  <p>{formatUptime(health.uptime)}</p>
                </div>
                <span className="badge badge-blue">Online</span>
              </div>
            </div>
          ) : (
            <div className="empty-state"><p>Unable to retrieve system health diagnostics</p></div>
          )}
        </div>
      </div>

      {/* Recent Audit Trails */}
      <div className="glass-card">
        <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ScrollText size={18} style={{ color: 'var(--accent)' }} /> Recent Activity Logs
        </h3>
        {data?.recentLogs?.length > 0 ? (
          <div className="data-table-container" style={{ border: 'none' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Entity Type</th>
                  <th>Associated Account</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLogs.map((log: any) => (
                  <tr key={log.id}>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <span className="badge badge-accent">{log.action}</span>
                    </td>
                    <td><span className="badge badge-gray">{log.entityType}</span></td>
                    <td style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                      User: {log.userId?.substring(0, 8)}...
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state"><p>No recent platform events recorded</p></div>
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
