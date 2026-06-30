import { useState, useEffect, useCallback } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Search, Plus, ChevronLeft, ChevronRight, UserCog, Trash2, X, Eye, Grid, List, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function UserManagement() {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), limit: '15' };
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;
      const res = await AdminApiService.getUsers(params);
      setUsers(res.users);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const showToast = (msg: string, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await AdminApiService.updateUserStatus(id, status);
      showToast(`User status set to ${status.toLowerCase()}`);
      loadUsers();
    } catch (err: any) { showToast(err.message, 'error'); }
  };

  const handleRoleChange = async (id: string, role: string) => {
    try {
      await AdminApiService.updateUserRole(id, role);
      showToast(`Role updated to ${role}`);
      loadUsers();
    } catch (err: any) { showToast(err.message, 'error'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this user? This action cannot be undone.')) return;
    try {
      await AdminApiService.deleteUser(id);
      showToast('User successfully removed');
      loadUsers();
    } catch (err: any) { showToast(err.message, 'error'); }
  };

  const getUserName = (u: any) => {
    if (u.doctorProfile) return `Dr. ${u.doctorProfile.firstName} ${u.doctorProfile.lastName}`;
    if (u.patientProfile) return `${u.patientProfile.firstName} ${u.patientProfile.lastName}`;
    if (u.pharmacyProfile) return u.pharmacyProfile.name;
    return u.email.split('@')[0];
  };

  const roleBadge = (role: string) => {
    const map: Record<string, string> = { ADMIN: 'badge-green', DOCTOR: 'badge-blue', PATIENT: 'badge-gray', PHARMACY: 'badge-orange' };
    return <span className={`badge ${map[role] || 'badge-gray'}`}>{role}</span>;
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = { ACTIVE: 'badge-green', SUSPENDED: 'badge-orange', DEACTIVATED: 'badge-red' };
    return <span className={`badge ${map[status] || 'badge-gray'}`}>{status || 'ACTIVE'}</span>;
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
          <h1>User Management</h1>
          <p>{total} total registered accounts</p>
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
            <Plus size={16} /> Create User
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="toolbar">
        <div className="search-input" style={{ flex: 1, maxWidth: 320 }}>
          <Search />
          <input
            className="input"
            placeholder="Search by name or email..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select value={roleFilter} onChange={e => { setRoleFilter(e.target.value); setPage(1); }}>
          <option value="">All Roles</option>
          <option value="PATIENT">Patient</option>
          <option value="DOCTOR">Doctor</option>
          <option value="PHARMACY">Pharmacy</option>
          <option value="ADMIN">Admin</option>
        </select>
        <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="DEACTIVATED">Deactivated</option>
        </select>
      </div>

      {/* Main List Area */}
      {loading ? (
        <div className="loading-spinner">
          <div className="spinner" />
          <span className="loading-text">Retrieving accounts...</span>
        </div>
      ) : (
        <>
          <AnimatePresence mode="wait">
            {viewMode === 'table' ? (
              <motion.div 
                key="table-view"
                className="data-table-container"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>User Details</th>
                      <th>Role</th>
                      <th>Account Status</th>
                      <th>Registration Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <motion.tbody 
                    variants={listContainerVariants}
                    initial="hidden"
                    animate="show"
                  >
                    {users.map(u => (
                      <motion.tr key={u.id} variants={listItemVariants}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div className="sidebar-avatar" style={{ width: 34, height: 34, fontSize: 13 }}>
                              {getUserName(u).charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span style={{ fontWeight: 600 }}>{getUserName(u)}</span>
                                {(u.doctorProfile?.isVerified || u.pharmacyProfile?.isVerified) && (
                                  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 14, height: 14, borderRadius: '50%', background: 'var(--success)', color: 'white', fontSize: 9, fontWeight: 700 }} title="Verified profile">✓</span>
                                )}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>{roleBadge(u.role)}</td>
                        <td>{statusBadge(u.status)}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {new Date(u.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button className="btn btn-outline btn-sm" title="View Profile" onClick={() => setSelectedUser(u)}>
                              <Eye size={14} />
                            </button>
                            <select
                              className="input"
                              style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                              value={u.status || 'ACTIVE'}
                              onChange={e => handleStatusChange(u.id, e.target.value)}
                            >
                              <option value="ACTIVE">Active</option>
                              <option value="SUSPENDED">Suspend</option>
                              <option value="DEACTIVATED">Deactivate</option>
                            </select>
                            <button className="btn btn-outline btn-sm" style={{ color: 'var(--danger)' }} title="Remove Account" onClick={() => handleDelete(u.id)}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                    {users.length === 0 && (
                      <tr><td colSpan={5} className="empty-state">No user records match filter criteria</td></tr>
                    )}
                  </motion.tbody>
                </table>
              </motion.div>
            ) : (
              <motion.div 
                key="grid-view"
                className="user-grid"
                variants={listContainerVariants}
                initial="hidden"
                animate="show"
                exit={{ opacity: 0 }}
              >
                {users.map(u => (
                  <motion.div key={u.id} className="user-grid-card" variants={listItemVariants}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 16 }}>
                      <div className="sidebar-avatar" style={{ width: 44, height: 44, fontSize: 16 }}>
                        {getUserName(u).charAt(0).toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <h4 style={{ fontWeight: 700, fontSize: 14, margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '80%' }}>
                            {getUserName(u)}
                          </h4>
                          {(u.doctorProfile?.isVerified || u.pharmacyProfile?.isVerified) && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 14, height: 14, borderRadius: '50%', background: 'var(--success)', color: 'white', fontSize: 9, fontWeight: 700 }} title="Verified profile">✓</span>
                          )}
                        </div>
                        <p style={{ fontSize: 12, color: 'var(--text-muted)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{u.email}</p>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                      {roleBadge(u.role)}
                      {statusBadge(u.status)}
                    </div>

                    <div style={{ display: 'flex', gap: 6, justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                      <button className="btn btn-outline btn-sm" onClick={() => setSelectedUser(u)} style={{ flex: 1 }}>
                        <Eye size={13} style={{ marginRight: 4 }} /> Profile
                      </button>
                      <button className="btn btn-outline btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDelete(u.id)} title="Delete">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </motion.div>
                ))}
                {users.length === 0 && (
                  <div className="empty-state" style={{ gridColumn: '1/-1' }}>No user records match filter criteria</div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Pagination */}
          <div className="pagination" style={{ marginTop: 20 }}>
            <span>Showing {users.length} of {total} results</span>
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

      {/* Create User Modal */}
      {showCreate && (
        <CreateUserModal 
          onClose={() => setShowCreate(false)} 
          onCreated={() => { 
            setShowCreate(false); 
            loadUsers(); 
            showToast('User registration complete'); 
          }} 
        />
      )}

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="modal-header">
              <h2>Account Profiles</h2>
              <button className="btn btn-outline btn-icon" onClick={() => setSelectedUser(null)}><X size={16} /></button>
            </div>
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', background: 'var(--bg-glass)', padding: 16, borderRadius: 'var(--radius-md)', marginBottom: 8 }}>
                <div className="sidebar-avatar" style={{ width: 52, height: 52, fontSize: 20 }}>
                  {getUserName(selectedUser).charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>{getUserName(selectedUser)}</h3>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>ID: {selectedUser.id}</p>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-info"><h4>Email Address</h4></div>
                <span style={{ fontSize: 13 }}>{selectedUser.email}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Access Role</h4></div>
                {roleBadge(selectedUser.role)}
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Account State</h4></div>
                {statusBadge(selectedUser.status)}
              </div>

              {(selectedUser.role === 'DOCTOR' || selectedUser.role === 'PHARMACY') && (
                <div className="setting-row">
                  <div className="setting-info">
                    <h4>Clinical Verification</h4>
                    <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified) ? 'Credential Verified' : 'Awaiting Credential Verification'}
                    </p>
                  </div>
                  <button
                    className={`btn ${(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified) ? 'btn-outline' : 'btn-primary'} btn-sm`}
                    onClick={async () => {
                      const isCurrentlyVerified = !!(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified);
                      try {
                        await AdminApiService.verifyUser(selectedUser.id, !isCurrentlyVerified);
                        showToast(isCurrentlyVerified ? 'Credential verification revoked' : 'Credentials verified and active');
                        
                        const updatedUser = { ...selectedUser };
                        if (updatedUser.doctorProfile) {
                          updatedUser.doctorProfile = { ...updatedUser.doctorProfile, isVerified: !isCurrentlyVerified };
                        }
                        if (updatedUser.pharmacyProfile) {
                          updatedUser.pharmacyProfile = { ...updatedUser.pharmacyProfile, isVerified: !isCurrentlyVerified };
                        }
                        setSelectedUser(updatedUser);
                        loadUsers();
                      } catch (err: any) {
                        showToast(err.message, 'error');
                      }
                    }}
                  >
                    {(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified) ? 'Revoke Verification' : 'Verify Credentials'}
                  </button>
                </div>
              )}
              <div className="setting-row">
                <div className="setting-info"><h4>Contact Number</h4></div>
                <span style={{ fontSize: 13 }}>{selectedUser.phoneNumber || 'N/A'}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Registration Date</h4></div>
                <span style={{ fontSize: 13 }}>{new Date(selectedUser.createdAt).toLocaleString()}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Modify Authority Role</h4></div>
                <select
                  className="input"
                  style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
                  value={selectedUser.role}
                  onChange={e => { handleRoleChange(selectedUser.id, e.target.value); setSelectedUser({ ...selectedUser, role: e.target.value }); }}
                >
                  <option value="PATIENT">Patient</option>
                  <option value="DOCTOR">Doctor</option>
                  <option value="PHARMACY">Pharmacy</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast notifications */}
      {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
    </div>
  );
}

function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ email: '', password: '', role: 'PATIENT', firstName: '', lastName: '', phoneNumber: '', specialization: '', businessName: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await AdminApiService.createUser(form);
      onCreated();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2><UserCog size={20} style={{ display: 'inline', marginRight: 8, color: 'var(--accent)' }} />Register Account</h2>
          <button className="btn btn-outline btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Access Level Role</label>
            <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
              <option value="PATIENT">Patient</option>
              <option value="DOCTOR">Doctor</option>
              <option value="PHARMACY">Pharmacy</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="input-group">
              <label>Email *</label>
              <input className="input" type="email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="input-group">
              <label>Password *</label>
              <input className="input" type="password" required minLength={6} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
            </div>
          </div>

          {form.role !== 'ADMIN' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="input-group">
                <label>{form.role === 'PHARMACY' ? 'Business Name' : 'First Name'}</label>
                <input className="input" value={form.role === 'PHARMACY' ? form.businessName : form.firstName}
                  onChange={e => setForm({ ...form, [form.role === 'PHARMACY' ? 'businessName' : 'firstName']: e.target.value })} />
              </div>
              {form.role !== 'PHARMACY' && (
                <div className="input-group">
                  <label>Last Name</label>
                  <input className="input" value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })} />
                </div>
              )}
            </div>
          )}

          <div className="input-group">
            <label>Phone Number</label>
            <input className="input" value={form.phoneNumber} onChange={e => setForm({ ...form, phoneNumber: e.target.value })} />
          </div>

          {form.role === 'DOCTOR' && (
            <div className="input-group">
              <label>Medical Specialization</label>
              <input className="input" value={form.specialization} onChange={e => setForm({ ...form, specialization: e.target.value })} placeholder="e.g., General Practitioner, Cardiologist" />
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Register User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
