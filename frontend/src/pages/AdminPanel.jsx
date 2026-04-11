import { useState, useEffect, useCallback } from 'react';
import { AppLayout } from '../components/Sidebar';
import { usersAPI } from '../services/api';
import { Users, Shield, UserCheck, UserX, RefreshCw, Search, ChevronDown, CheckCircle, AlertCircle } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const ROLES = ['viewer', 'editor', 'admin'];

const AdminPanel = () => {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [updating, setUpdating] = useState(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (roleFilter !== 'all') params.role = roleFilter;
      const [usersRes, statsRes] = await Promise.allSettled([
        usersAPI.list(params),
        usersAPI.stats(),
      ]);
      if (usersRes.status === 'fulfilled') setUsers(usersRes.value.data.users || []);
      if (statsRes.status === 'fulfilled') setStats(statsRes.value.data.stats);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleRoleChange = async (userId, role) => {
    setUpdating(userId + '_role');
    try {
      await usersAPI.update(userId, { role });
      toast.success('Role updated');
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update role');
    } finally {
      setUpdating(null);
    }
  };

  const handleToggleActive = async (userId, isActive) => {
    setUpdating(userId + '_active');
    try {
      await usersAPI.update(userId, { isActive: !isActive });
      toast.success(isActive ? 'User deactivated' : 'User activated');
      fetchUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update user');
    } finally {
      setUpdating(null);
    }
  };

  const filteredUsers = users.filter((u) =>
    search === '' ||
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppLayout>
      <div className="page fade-in">
        <div className="page-header">
          <div>
            <h1 className="page-title">User Management</h1>
            <p className="page-subtitle">Manage user accounts, roles, and permissions</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={fetchUsers} disabled={loading}>
            <RefreshCw size={14} className={loading ? 'spin' : ''} /> Refresh
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid-4" style={{ marginBottom: 32 }}>
            {[
              { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'var(--accent-primary)', bg: 'rgba(108,99,255,0.15)' },
              { label: 'Total Videos', value: stats.totalVideos, icon: Shield, color: 'var(--accent-success)', bg: 'rgba(34,211,165,0.15)' },
              { label: 'Safe Videos', value: stats.safeVideos, icon: CheckCircle, color: 'var(--accent-success)', bg: 'rgba(34,211,165,0.15)' },
              { label: 'Flagged Videos', value: stats.flaggedVideos, icon: AlertCircle, color: 'var(--accent-danger)', bg: 'rgba(239,68,68,0.15)' },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <div key={label} className="stat-card">
                <div className="stat-icon" style={{ background: bg, color }}><Icon size={20} /></div>
                <div className="stat-value" style={{ color }}>{value}</div>
                <div className="stat-label">{label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Filters */}
        <div className="card" style={{ marginBottom: 20, padding: '16px 20px', display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              id="admin-search"
              type="text"
              className="form-input"
              style={{ paddingLeft: 38 }}
              placeholder="Search by name or email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {['all', ...ROLES].map((r) => (
              <button
                key={r}
                className={`chip ${roleFilter === r ? 'active' : ''}`}
                onClick={() => setRoleFilter(r)}
              >
                {r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><div className="spinner" /></div>
        ) : filteredUsers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">User</div>
            <h3>No users found</h3>
            <p>Try adjusting your search or filters</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Organisation</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Last Login</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="table-avatar">{u.name.charAt(0).toUpperCase()}</div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{u.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{u.organisation || '—'}</td>
                    <td>
                      <select
                        id={`user-role-${u._id}`}
                        className="role-select"
                        value={u.role}
                        onChange={(e) => handleRoleChange(u._id, e.target.value)}
                        disabled={updating === u._id + '_role'}
                      >
                        {ROLES.map((r) => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.isActive ? 'badge-safe' : 'badge-flagged'}`}>
                        {u.isActive ? '● Active' : '● Inactive'}
                      </span>
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      {u.lastLogin ? formatDistanceToNow(new Date(u.lastLogin), { addSuffix: true }) : 'Never'}
                    </td>
                    <td>
                      <button
                        className={`btn btn-sm ${u.isActive ? 'btn-danger' : 'btn-secondary'}`}
                        onClick={() => handleToggleActive(u._id, u.isActive)}
                        disabled={updating === u._id + '_active'}
                        title={u.isActive ? 'Deactivate user' : 'Activate user'}
                      >
                        {updating === u._id + '_active' ? <div className="spinner spinner-sm" /> : u.isActive ? <UserX size={13} /> : <UserCheck size={13} />}
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style>{`
        .page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 32px; gap: 16px; flex-wrap: wrap; }
        .page-title { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; margin-bottom: 4px; }
        .page-subtitle { color: var(--text-secondary); font-size: 15px; }
        .table-avatar { width: 34px; height: 34px; min-width: 34px; border-radius: 50%; background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary)); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; }
        .role-select { background: var(--bg-elevated); border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 6px 10px; color: var(--text-primary); font-size: 13px; font-weight: 600; cursor: pointer; }
        .role-select:focus { outline: none; border-color: var(--accent-primary); }
        .chip { padding: 5px 12px; border-radius: 100px; font-size: 12px; font-weight: 600; border: 1px solid var(--border-color); background: var(--bg-secondary); color: var(--text-secondary); transition: var(--transition); cursor: pointer; }
        .chip:hover { border-color: var(--border-hover); color: var(--text-primary); }
        .chip.active { background: var(--accent-primary); border-color: var(--accent-primary); color: white; }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </AppLayout>
  );
};

export default AdminPanel;
