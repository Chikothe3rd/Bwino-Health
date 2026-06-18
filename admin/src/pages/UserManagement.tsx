import { useState, useEffect, useCallback } from 'react';
import { AdminApiService } from '../services/admin.service';
import { Search, Plus, ChevronLeft, ChevronRight, UserCog, Trash2, X, Eye } from 'lucide-react';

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
      showToast(`User ${status.toLowerCase()}`);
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
      showToast('User deleted');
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p>{total} total users</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> Create User
        </button>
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

      {/* Table */}
      <div className="data-table-container">
        {loading ? (
          <div className="loading-spinner"><div className="spinner" /></div>
        ) : (
          <>
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div className="sidebar-avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                          {getUserName(u).charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontWeight: 500 }}>{getUserName(u)}</span>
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
                      {new Date(u.createdAt).toLocaleDateString()}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-outline btn-sm" title="View Details" onClick={() => setSelectedUser(u)}>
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
                        <button className="btn btn-outline btn-sm" title="Delete" onClick={() => handleDelete(u.id)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={5} className="empty-state">No users found</td></tr>
                )}
              </tbody>
            </table>

            <div className="pagination">
              <span>Showing {users.length} of {total} users</span>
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

      {/* Create User Modal */}
      {showCreate && <CreateUserModal onClose={() => setShowCreate(false)} onCreated={() => { setShowCreate(false); loadUsers(); showToast('User created'); }} />}

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="modal-header">
              <h2>User Details</h2>
              <button className="btn btn-outline btn-icon" onClick={() => setSelectedUser(null)}><X size={16} /></button>
            </div>
            <div style={{ display: 'grid', gap: 12 }}>
              <div className="setting-row">
                <div className="setting-info"><h4>Email</h4></div>
                <span style={{ fontSize: 13 }}>{selectedUser.email}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Role</h4></div>
                {roleBadge(selectedUser.role)}
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Status</h4></div>
                {statusBadge(selectedUser.status)}
              </div>
              {(selectedUser.role === 'DOCTOR' || selectedUser.role === 'PHARMACY') && (
                <div className="setting-row">
                  <div className="setting-info">
                    <h4>Verification</h4>
                    <p style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified) ? 'Profile Verified' : 'Profile Unverified'}
                    </p>
                  </div>
                  <button
                    className={`btn ${(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified) ? 'btn-outline' : 'btn-primary'} btn-sm`}
                    onClick={async () => {
                      const isCurrentlyVerified = !!(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified);
                      try {
                        await AdminApiService.verifyUser(selectedUser.id, !isCurrentlyVerified);
                        showToast(isCurrentlyVerified ? 'Verification revoked' : 'User verified successfully');
                        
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
                    {(selectedUser.doctorProfile?.isVerified || selectedUser.pharmacyProfile?.isVerified) ? 'Revoke' : 'Verify'}
                  </button>
                </div>
              )}
              <div className="setting-row">
                <div className="setting-info"><h4>Phone</h4></div>
                <span style={{ fontSize: 13 }}>{selectedUser.phoneNumber || 'N/A'}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Joined</h4></div>
                <span style={{ fontSize: 13 }}>{new Date(selectedUser.createdAt).toLocaleString()}</span>
              </div>
              <div className="setting-row">
                <div className="setting-info"><h4>Change Role</h4></div>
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

      {/* Toast */}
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
          <h2><UserCog size={20} style={{ display: 'inline', marginRight: 8 }} />Create User</h2>
          <button className="btn btn-outline btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        {error && <div className="login-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Role</label>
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
              <label>Specialization</label>
              <input className="input" value={form.specialization} onChange={e => setForm({ ...form, specialization: e.target.value })} placeholder="e.g., General Practice" />
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
