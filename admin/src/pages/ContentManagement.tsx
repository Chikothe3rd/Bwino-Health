import { useState, useEffect, useCallback } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Plus, Edit3, Trash2, X, FileText, ChevronLeft, ChevronRight } from 'lucide-react';

export default function ContentManagement() {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AdminApiService.getHealthContent({ page: String(page), limit: '15' });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  const showToast = (msg: string, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this content entry?')) return;
    try {
      await AdminApiService.deleteHealthContent(id);
      showToast('Content deleted');
      load();
    } catch (err: any) { showToast(err.message, 'error'); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Content Management</h1>
          <p>Manage RAG knowledge base articles ({total} entries)</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> Add Article
        </button>
      </div>

      <div className="data-table-container">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : (
          <>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Content Preview</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 500 }}>{item.title}</td>
                    <td style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.content?.substring(0, 120)}...
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" onClick={() => setEditing(item)}>
                          <Edit3 size={14} />
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => handleDelete(item.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={3}>
                      <div className="empty-state">
                        <FileText />
                        <h3>No content yet</h3>
                        <p>Add your first health knowledge article</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="pagination">
              <span>{total} total articles</span>
              <div className="pagination-btns">
                <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                  <ChevronLeft size={14} />
                </button>
                <span style={{ padding: '6px 12px', fontSize: 13 }}>Page {page}/{totalPages}</span>
                <button className="btn btn-outline btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      {(showCreate || editing) && (
        <ContentModal
          initial={editing}
          onClose={() => { setShowCreate(false); setEditing(null); }}
          onSaved={() => { setShowCreate(false); setEditing(null); load(); showToast(editing ? 'Content updated' : 'Content created'); }}
        />
      )}

      {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}

function ContentModal({ initial, onClose, onSaved }: { initial?: any; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [content, setContent] = useState(initial?.content || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (initial) {
        await AdminApiService.updateHealthContent(initial.id, { title, content });
      } else {
        await AdminApiService.createHealthContent({ title, content });
      }
      onSaved();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 640 }}>
        <div className="modal-header">
          <h2>{initial ? 'Edit Article' : 'New Article'}</h2>
          <button className="btn btn-outline btn-icon" onClick={onClose}><X size={16} /></button>
        </div>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Title</label>
            <input className="input" value={title} onChange={e => setTitle(e.target.value)} required placeholder="e.g., Malaria Prevention Guide" />
          </div>
          <div className="input-group">
            <label>Content</label>
            <textarea
              className="input"
              rows={10}
              value={content}
              onChange={e => setContent(e.target.value)}
              required
              placeholder="Enter the full article content..."
              style={{ resize: 'vertical', minHeight: 200 }}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : initial ? 'Update' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
