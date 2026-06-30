import { useState, useEffect, useCallback } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Plus, Edit3, Trash2, X, FileText, ChevronLeft, ChevronRight, Grid, List, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function ContentManagement() {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('grid');
  const [search, setSearch] = useState('');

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
    if (!confirm('Delete this article? This updates the live RAG context database.')) return;
    try {
      await AdminApiService.deleteHealthContent(id);
      showToast('Article removed from knowledge base');
      load();
    } catch (err: any) { showToast(err.message, 'error'); }
  };

  const filteredItems = items.filter(item => 
    item.title?.toLowerCase().includes(search.toLowerCase()) ||
    item.content?.toLowerCase().includes(search.toLowerCase())
  );

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    show: { opacity: 1, y: 0 }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Content Management</h1>
          <p>Curate & index articles for AI health assistant context query</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {/* View Toggler */}
          <div className="view-toggle" style={{ marginRight: 8 }}>
            <button 
              className={`view-toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
              title="Table View"
            >
              <List size={14} /> Table
            </button>
            <button 
              className={`view-toggle-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Grid View"
            >
              <Grid size={14} /> Cards
            </button>
          </div>

          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Add Article
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="toolbar" style={{ marginBottom: 24 }}>
        <div className="search-input" style={{ flex: 1, maxWidth: 360 }}>
          <Search />
          <input
            className="input"
            placeholder="Search articles title or content..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="data-table-container" style={{ background: viewMode === 'grid' ? 'transparent' : 'var(--bg-card)', border: viewMode === 'grid' ? 'none' : '1px solid var(--border)' }}>
        {loading ? (
          <div className="loading-spinner">
            <div className="spinner" />
            <span className="loading-text">Loading indexed articles...</span>
          </div>
        ) : (
          <>
            <AnimatePresence mode="wait">
              {viewMode === 'table' ? (
                <motion.div 
                  key="table" 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  exit={{ opacity: 0 }}
                >
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Knowledge Snippet Preview</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <motion.tbody variants={containerVariants} initial="hidden" animate="show">
                      {filteredItems.map(item => (
                        <motion.tr key={item.id} variants={itemVariants}>
                          <td style={{ fontWeight: 600 }}>{item.title}</td>
                          <td style={{ fontSize: 13, color: 'var(--text-secondary)', maxWidth: 440, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.content}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button className="btn btn-outline btn-sm" onClick={() => setEditing(item)}>
                                <Edit3 size={14} />
                              </button>
                              <button className="btn btn-outline btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(item.id)}>
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                      {filteredItems.length === 0 && (
                        <tr>
                          <td colSpan={3}>
                            <div className="empty-state">
                              <FileText />
                              <h3>No content indexed</h3>
                              <p>Register malaria guides or other clinical context cards</p>
                            </div>
                          </td>
                        </tr>
                      )}
                    </motion.tbody>
                  </table>
                </motion.div>
              ) : (
                <motion.div 
                  key="grid" 
                  className="user-grid" 
                  variants={containerVariants} 
                  initial="hidden" 
                  animate="show"
                  exit={{ opacity: 0 }}
                >
                  {filteredItems.map(item => (
                    <motion.div key={item.id} className="user-grid-card" variants={itemVariants} style={{ display: 'flex', flexDirection: 'column', minHeight: 220 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent)', marginBottom: 12 }}>
                        <FileText size={16} />
                        <h4 style={{ fontSize: 14, fontWeight: 700, margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', width: '90%' }}>
                          {item.title}
                        </h4>
                      </div>
                      <p style={{ 
                        fontSize: 13, 
                        color: 'var(--text-secondary)', 
                        flex: 1, 
                        lineHeight: 1.5,
                        display: '-webkit-box',
                        WebkitLineClamp: 5,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        marginBottom: 16
                      }}>
                        {item.content}
                      </p>
                      <div style={{ display: 'flex', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 14, justifyContent: 'flex-end' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => setEditing(item)}>
                          <Edit3 size={13} style={{ marginRight: 4 }} /> Edit
                        </button>
                        <button className="btn btn-outline btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(item.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                  {filteredItems.length === 0 && (
                    <div className="empty-state" style={{ gridColumn: '1/-1' }}>
                      <FileText />
                      <h3>No content indexed</h3>
                      <p>Create malaria guides or other clinical context cards</p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {viewMode === 'table' && (
              <div className="pagination">
                <span>{total} articles total</span>
                <div className="pagination-btns">
                  <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                    <ChevronLeft size={14} />
                  </button>
                  <span style={{ padding: '6px 12px', fontSize: 13 }}>Page {page} of {totalPages}</span>
                  <button className="btn btn-outline btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create / Edit Modal */}
      {(showCreate || editing) && (
        <ContentModal
          initial={editing}
          onClose={() => { setShowCreate(false); setEditing(null); }}
          onSaved={() => { setShowCreate(false); setEditing(null); load(); showToast(editing ? 'Article updated' : 'Article indexed successfully'); }}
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
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 680 }}>
        <div className="modal-header">
          <h2>{initial ? 'Edit Knowledge Article' : 'Index Knowledge Article'}</h2>
          <button className="btn btn-outline btn-icon" onClick={onClose}><X size={16} /></button>
        </div>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Article Title *</label>
            <input className="input" value={title} onChange={e => setTitle(e.target.value)} required placeholder="e.g., Clinical Guidelines for Pediatric Malaria Treatment" />
          </div>
          <div className="input-group">
            <label style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Knowledge Content (Plaintext/Markdown) *</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{content.length} characters</span>
            </label>
            <textarea
              className="input"
              rows={12}
              value={content}
              onChange={e => setContent(e.target.value)}
              required
              placeholder="Paste or write the full medical guidelines or context card data here. This is directly loaded by RAG query triggers..."
              style={{ resize: 'vertical', minHeight: 240, fontFamily: 'sans-serif', lineHeight: 1.5 }}
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'indexing...' : initial ? 'Update Article' : 'Index Article'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
