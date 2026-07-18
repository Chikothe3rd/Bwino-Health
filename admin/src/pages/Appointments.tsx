import { useState, useEffect, useCallback } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Search, ChevronLeft, ChevronRight, Calendar, Filter, Eye, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Appointments() {
  const [appointments, setAppointments] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: '15' };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res = await AdminApiService.getAppointments(params);
      setAppointments(res.appointments);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const getStatusBadge = (status: string) => {
    const map: Record<string, string> = {
      SCHEDULED: 'badge-blue',
      CONFIRMED: 'badge-green',
      COMPLETED: 'badge-gray',
      CANCELLED: 'badge-red',
      ACCEPTED: 'badge-yellow',
    };
    return <span className={`badge ${map[status] || 'badge-gray'}`}>{status}</span>;
  };

  const getPatientName = (a: any) => {
    if (a.patient) {
      return `${a.patient.firstName} ${a.patient.lastName}`;
    }
    return 'Unknown Patient';
  };

  const getDoctorName = (a: any) => {
    if (a.doctor) {
      return `Dr. ${a.doctor.firstName} ${a.doctor.lastName}`;
    }
    return 'Unknown Doctor';
  };

  const listContainerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const listItemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Appointments</h1>
          <p>{total} total booked consultations</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="toolbar">
        <div className="search-input" style={{ flex: 1, maxWidth: 320 }}>
          <Search />
          <input
            className="input"
            placeholder="Search by doctor or patient..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </div>

      {/* Main Table */}
      {loading ? (
        <div className="loading-spinner">
          <div className="spinner" />
          <span className="loading-text">Retrieving consultations...</span>
        </div>
      ) : (
        <>
          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Patient Name</th>
                  <th>Assigned Doctor</th>
                  <th>Scheduled Date & Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <motion.tbody
                variants={listContainerVariants}
                initial="hidden"
                animate="show"
              >
                {appointments.map(a => (
                  <motion.tr key={a.id} variants={listItemVariants}>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: 600 }}>{getPatientName(a)}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>ID: {a.patientId.slice(0, 8)}...</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontWeight: 600 }}>{getDoctorName(a)}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Specialty: {a.doctor?.specialization || 'General'}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Calendar size={14} style={{ color: 'var(--accent)' }} />
                        <span>
                          {new Date(a.scheduledFor).toLocaleString(undefined, {
                            dateStyle: 'medium',
                            timeStyle: 'short'
                          })}
                        </span>
                      </div>
                    </td>
                    <td>{getStatusBadge(a.status)}</td>
                    <td>
                      <button className="btn btn-outline btn-sm" title="View Notes" onClick={() => setSelectedAppointment(a)}>
                        <Eye size={14} /> View
                      </button>
                    </td>
                  </motion.tr>
                ))}
                {appointments.length === 0 && (
                  <tr><td colSpan={5} className="empty-state">No appointments found matching filters</td></tr>
                )}
              </motion.tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="pagination" style={{ marginTop: 20 }}>
            <span>Showing {appointments.length} of {total} results</span>
            <div className="pagination-btns">
              <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft size={14} /> Prev
              </button>
              <span style={{ padding: '6px 12px', fontSize: 13 }}>Page {page} of {totalPages}</span>
              <button className="btn btn-outline btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Appointment Detail Modal */}
      {selectedAppointment && (
        <div className="modal-overlay" onClick={() => setSelectedAppointment(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 500 }}>
            <div className="modal-header">
              <h2>Appointment Details</h2>
              <button className="btn btn-outline btn-icon" onClick={() => setSelectedAppointment(null)}><X size={16} /></button>
            </div>
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="setting-row">
                <div className="setting-info"><h4>Patient</h4></div>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{getPatientName(selectedAppointment)}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Doctor</h4></div>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{getDoctorName(selectedAppointment)}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Scheduled Date & Time</h4></div>
                <span style={{ fontSize: 13 }}>{new Date(selectedAppointment.scheduledFor).toLocaleString()}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Current Status</h4></div>
                {getStatusBadge(selectedAppointment.status)}
              </div>
              <div className="setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                <div className="setting-info"><h4>Patient Notes / Symptoms</h4></div>
                <p style={{
                  fontSize: 13, color: 'var(--text-secondary)', background: 'var(--bg-glass)',
                  padding: 12, borderRadius: 'var(--radius-md)', width: '100%', margin: 0,
                  whiteSpace: 'pre-wrap', border: '1px solid var(--border)'
                }}>
                  {selectedAppointment.patientNotes || 'No patient notes provided.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
