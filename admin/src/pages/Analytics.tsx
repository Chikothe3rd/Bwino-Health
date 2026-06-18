import { useState, useEffect } from 'react';
import { AdminApiService } from '../services/admin.service';
import { BarChart3, TrendingUp, Users, Pill } from 'lucide-react';
import {
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';

export default function Analytics() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AdminApiService.getAnalytics()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-spinner"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Platform Analytics</h1>
          <p>Detailed insights into platform usage and performance</p>
        </div>
      </div>

      {/* Doctor & Pharmacy KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon blue"><Users size={22} /></div>
          <div className="kpi-content">
            <h3>Total Doctors</h3>
            <div className="kpi-value">{data?.doctorStats?.totalDoctors || 0}</div>
            <div className="kpi-sub">{data?.doctorStats?.verifiedDoctors || 0} verified</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon orange"><Pill size={22} /></div>
          <div className="kpi-content">
            <h3>Pharmacies</h3>
            <div className="kpi-value">{data?.pharmacyStats?.totalPharmacies || 0}</div>
            <div className="kpi-sub">{data?.pharmacyStats?.verifiedPharmacies || 0} verified</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon green"><Pill size={22} /></div>
          <div className="kpi-content">
            <h3>Total Medicines</h3>
            <div className="kpi-value">{data?.pharmacyStats?.totalMedicines || 0}</div>
            <div className="kpi-sub">{data?.pharmacyStats?.lowStockCount || 0} low stock</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="charts-grid">
        <div className="chart-container">
          <h3><TrendingUp size={16} style={{ display: 'inline', marginRight: 8 }} />Consultations (6 Months)</h3>
          {data?.consultationsByMonth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={data.consultationsByMonth}>
                <defs>
                  <linearGradient id="colorConsult" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 13 }} />
                <Area type="monotone" dataKey="count" stroke="#3b82f6" fill="url(#colorConsult)" strokeWidth={2} name="Consultations" />
              </AreaChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No consultation data</p></div>}
        </div>

        <div className="chart-container">
          <h3><BarChart3 size={16} style={{ display: 'inline', marginRight: 8 }} />Orders (6 Months)</h3>
          {data?.ordersByMonth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.ordersByMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 13 }} />
                <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Orders" />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No order data</p></div>}
        </div>

        <div className="chart-container">
          <h3><BarChart3 size={16} style={{ display: 'inline', marginRight: 8 }} />AI Usage (6 Months)</h3>
          {data?.aiUsageByMonth?.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.aiUsageByMonth}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                <YAxis stroke="#64748b" fontSize={12} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 13 }} />
                <Bar dataKey="count" fill="#22c55e" radius={[4, 4, 0, 0]} name="AI Queries" />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="empty-state"><p>No AI usage data</p></div>}
        </div>
      </div>

      {/* Top Doctors */}
      {data?.doctorStats?.topDoctors?.length > 0 && (
        <div className="glass-card" style={{ marginTop: 20 }}>
          <h3 style={{ fontSize: 15, fontWeight: 600, marginBottom: 16 }}>Top Rated Doctors</h3>
          <div className="data-table-container" style={{ border: 'none' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Doctor</th>
                  <th>Specialization</th>
                  <th>Rating</th>
                  <th>Reviews</th>
                </tr>
              </thead>
              <tbody>
                {data.doctorStats.topDoctors.map((d: any) => (
                  <tr key={d.id}>
                    <td style={{ fontWeight: 500 }}>Dr. {d.firstName} {d.lastName}</td>
                    <td><span className="badge badge-blue">{d.specialization}</span></td>
                    <td>⭐ {d.rating?.toFixed(1)}</td>
                    <td>{d.reviewCount}</td>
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
