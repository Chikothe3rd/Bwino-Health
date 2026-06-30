import { useState, useEffect } from 'react';
import { AdminApiService } from '../services/admin.service';
import { BarChart3, TrendingUp, Users, Pill, Sparkles, Star, Calendar } from 'lucide-react';
import {
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { motion } from 'framer-motion';

export default function Analytics() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AdminApiService.getAnalytics()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner" />
        <span className="loading-text">Synthesizing platform telemetry...</span>
      </div>
    );
  }

  const cardVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: { delay: i * 0.05, duration: 0.5 }
    })
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Platform Analytics</h1>
          <p>Historical trends, clinic metrics, and AI health statistics</p>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="kpi-grid">
        <motion.div className="kpi-card" custom={0} variants={cardVariants} initial="hidden" animate="visible">
          <div className="kpi-icon blue"><Users size={22} /></div>
          <div className="kpi-content">
            <h3>Registered Doctors</h3>
            <div className="kpi-value">{data?.doctorStats?.totalDoctors || 0}</div>
            <div className="kpi-sub">{data?.doctorStats?.verifiedDoctors || 0} verified practitioners</div>
          </div>
        </motion.div>
        
        <motion.div className="kpi-card" custom={1} variants={cardVariants} initial="hidden" animate="visible">
          <div className="kpi-icon orange"><Pill size={22} /></div>
          <div className="kpi-content">
            <h3>Registered Pharmacies</h3>
            <div className="kpi-value">{data?.pharmacyStats?.totalPharmacies || 0}</div>
            <div className="kpi-sub">{data?.pharmacyStats?.verifiedPharmacies || 0} verified stores</div>
          </div>
        </motion.div>

        <motion.div className="kpi-card" custom={2} variants={cardVariants} initial="hidden" animate="visible">
          <div className="kpi-icon green"><Pill size={22} /></div>
          <div className="kpi-content">
            <h3>Total Cataloged Medicines</h3>
            <div className="kpi-value">{data?.pharmacyStats?.totalMedicines || 0}</div>
            <div className="kpi-sub" style={{ color: 'var(--danger)' }}>{data?.pharmacyStats?.lowStockCount || 0} items low stock</div>
          </div>
        </motion.div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="charts-grid">
        {/* Consultations Area Chart */}
        <div className="chart-container">
          <h3><TrendingUp size={16} style={{ color: 'var(--info)' }} />Consultations (6 Months Trend)</h3>
          {data?.consultationsByMonth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={data.consultationsByMonth}>
                <defs>
                  <linearGradient id="colorConsult" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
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
                />
                <Area type="monotone" dataKey="count" stroke="#3b82f6" fill="url(#colorConsult)" strokeWidth={2.5} name="Consultations" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No consultations registered yet</p></div>}
        </div>

        {/* Pharmacy Orders Bar Chart */}
        <div className="chart-container">
          <h3><BarChart3 size={16} style={{ color: 'var(--warning)' }} />Prescription & Pharmacy Orders</h3>
          {data?.ordersByMonth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.ordersByMonth}>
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
                />
                <Bar dataKey="count" fill="#f59e0b" radius={[6, 6, 0, 0]} name="Orders" />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No orders registered yet</p></div>}
        </div>

        {/* AI Assistant Usage Bar Chart */}
        <div className="chart-container" style={{ gridColumn: '1 / -1' }}>
          <h3><Sparkles size={16} style={{ color: 'var(--accent)' }} />AI Assistant Usage History (Queries)</h3>
          {data?.aiUsageByMonth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.aiUsageByMonth}>
                <defs>
                  <linearGradient id="colorAi" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="var(--accent-dark)" stopOpacity={0.8} />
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
                />
                <Bar dataKey="count" fill="url(#colorAi)" radius={[6, 6, 0, 0]} name="AI Queries" />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No queries registered yet</p></div>}
        </div>
      </div>

      {/* Top Doctors Rating Panel */}
      {data?.doctorStats?.topDoctors?.length > 0 && (
        <div className="glass-card">
          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Star size={18} style={{ color: 'var(--warning)' }} /> Top Rated Practitioners
          </h3>
          <div className="data-table-container" style={{ border: 'none' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Clinician Name</th>
                  <th>Clinical Specialization</th>
                  <th>Patient Rating</th>
                  <th>Reviews Count</th>
                </tr>
              </thead>
              <tbody>
                {data.doctorStats.topDoctors.map((d: any, i: number) => (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 600 }}>Dr. {d.firstName} {d.lastName}</td>
                    <td><span className="badge badge-blue">{d.specialization}</span></td>
                    <td style={{ fontWeight: 700, color: 'var(--warning)' }}>
                      ⭐ {d.rating?.toFixed(1) || '5.0'}
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{d.reviewCount || 0} patient reviews</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
