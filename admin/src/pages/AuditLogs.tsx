import { useState, useEffect, useCallback } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Search, ChevronLeft, ChevronRight, Download, ScrollText, Calendar, Filter } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function AuditLogs() {
  const [logs, setLogs] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: '25' };
      if (action) params.action = action;
      if (entityType) params.entityType = entityType;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const res = await AdminApiService.getAuditLogs(params);
      setLogs(res.logs);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, action, entityType, startDate, endDate]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const exportCSV = () => {
    if (logs.length === 0) return;
    const headers = ['Timestamp', 'Action', 'Entity Type', 'Entity ID', 'User ID', 'IP Address'];
    const rows = logs.map(l => [
      new Date(l.createdAt).toISOString(),
      l.action, l.entityType, l.entityId, l.userId, l.ipAddress || ''
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bwino-audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getActionBadgeClass = (act: string) => {
    const a = act.toUpperCase();
    if (a.includes('CREATE') || a.includes('REGISTER') || a.includes('VERIFY')) return 'badge-green';
    if (a.includes('UPDATE') || a.includes('PATCH') || a.includes('ROLE')) return 'badge-blue';
    if (a.includes('DELETE') || a.includes('REMOVE') || a.includes('REVOKE')) return 'badge-red';
    if (a.includes('SUSPEND') || a.includes('WARN')) return 'badge-orange';
    return 'badge-gray';
  };

  const listContainerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.03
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
          <h1>Audit Logs</h1>
          <p>{total} total system events cataloged</p>
        </div>
        <button className="btn btn-outline" onClick={exportCSV}>
          <Download size={16} /> Export CSV
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="toolbar" style={{ background: 'var(--bg-glass)', padding: '16px', borderRadius: 'var(--radius-md)', gap: 14, marginBottom: 24, border: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
          <Filter size={15} style={{ color: 'var(--accent)' }} /> Filters
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1 }}>
          <input className="input" type="text" placeholder="Filter by action..." value={action}
            onChange={e => { setAction(e.target.value); setPage(1); }} style={{ maxWidth: 180, background: 'var(--bg-secondary)' }} />
          
          <input className="input" type="text" placeholder="Entity type..." value={entityType}
            onChange={e => { setEntityType(e.target.value); setPage(1); }} style={{ maxWidth: 180, background: 'var(--bg-secondary)' }} />
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>From</span>
            <input className="input" type="date" value={startDate}
              onChange={e => { setStartDate(e.target.value); setPage(1); }} style={{ maxWidth: 160, background: 'var(--bg-secondary)' }} />
          </div>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>To</span>
            <input className="input" type="date" value={endDate}
              onChange={e => { setEndDate(e.target.value); setPage(1); }} style={{ maxWidth: 160, background: 'var(--bg-secondary)' }} />
          </div>
        </div>
      </div>

      <div className="data-table-container">
        {loading ? (
          <div className="loading-spinner">
            <div className="spinner" />
            <span className="loading-text">Loading events journal...</span>
          </div>
        ) : (
          <>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Entity Type</th>
                  <th>Entity Reference</th>
                  <th>User ID</th>
                  <th>IP Address</th>
                  <th>Payload Data</th>
                </tr>
              </thead>
              <motion.tbody
                variants={listContainerVariants}
                initial="hidden"
                animate="show"
              >
                {logs.map(log => (
                  <motion.tr key={log.id} variants={listItemVariants}>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      <Calendar size={12} style={{ display: 'inline', marginRight: 5, verticalAlign: 'middle' }} />
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td><span className={`badge ${getActionBadgeClass(log.action)}`}>{log.action}</span></td>
                    <td><span className="badge badge-gray">{log.entityType}</span></td>
                    <td style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                      {log.entityId?.substring(0, 12)}...
                    </td>
                    <td style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)' }}>
                      {log.userId?.substring(0, 8)}...
                    </td>
                    <td style={{ fontSize: 12 }}>{log.ipAddress || '—'}</td>
                    <td>
                      {log.details ? (
                        <details style={{ width: '100%' }}>
                          <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--accent-light)', fontWeight: 600, outline: 'none' }}>View JSON</summary>
                          <pre style={{ 
                            fontSize: 11, 
                            color: 'var(--text-secondary)', 
                            whiteSpace: 'pre-wrap', 
                            maxWidth: 320, 
                            marginTop: 8,
                            background: 'var(--bg-primary)',
                            padding: 10,
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border)',
                            fontFamily: 'monospace'
                          }}>
                            {JSON.stringify(log.details, null, 2)}
                          </pre>
                        </details>
                      ) : '—'}
                    </td>
                  </motion.tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <div className="empty-state">
                        <ScrollText />
                        <h3>No events cataloged</h3>
                        <p>Adjust parameters or filters to find desired entries</p>
                      </div>
                    </td>
                  </tr>
                )}
              </motion.tbody>
            </table>
            <div className="pagination">
              <span>Showing {logs.length} of {total} events</span>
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
      </div>
    </div>
  );
}
