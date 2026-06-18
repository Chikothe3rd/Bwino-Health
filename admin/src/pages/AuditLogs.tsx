import { useState, useEffect, useCallback } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Search, ChevronLeft, ChevronRight, Download, ScrollText } from 'lucide-react';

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
    a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Audit Logs</h1>
          <p>{total} total entries</p>
        </div>
        <button className="btn btn-outline" onClick={exportCSV}>
          <Download size={16} /> Export CSV
        </button>
      </div>

      <div className="toolbar">
        <input className="input" type="text" placeholder="Filter by action..." value={action}
          onChange={e => { setAction(e.target.value); setPage(1); }} style={{ maxWidth: 200 }} />
        <input className="input" type="text" placeholder="Entity type..." value={entityType}
          onChange={e => { setEntityType(e.target.value); setPage(1); }} style={{ maxWidth: 180 }} />
        <input className="input" type="date" value={startDate}
          onChange={e => { setStartDate(e.target.value); setPage(1); }} style={{ maxWidth: 160 }} />
        <input className="input" type="date" value={endDate}
          onChange={e => { setEndDate(e.target.value); setPage(1); }} style={{ maxWidth: 160 }} />
      </div>

      <div className="data-table-container">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : (
          <>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Entity ID</th>
                  <th>User ID</th>
                  <th>IP</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => (
                  <tr key={log.id}>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td><span className="badge badge-blue">{log.action}</span></td>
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
                        <details>
                          <summary style={{ cursor: 'pointer', fontSize: 12, color: 'var(--accent-light)' }}>View</summary>
                          <pre style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'pre-wrap', maxWidth: 300, marginTop: 6 }}>
                            {JSON.stringify(log.details, null, 2)}
                          </pre>
                        </details>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={7}>
                      <div className="empty-state">
                        <ScrollText />
                        <h3>No logs found</h3>
                        <p>Adjust your filters or wait for activity</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="pagination">
              <span>Showing {logs.length} of {total} entries</span>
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
