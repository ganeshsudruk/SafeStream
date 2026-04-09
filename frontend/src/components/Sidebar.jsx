import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Upload, Film, Users, Settings,
  LogOut, Shield, ChevronRight, Menu, X, Zap
} from 'lucide-react';

const NAV_ITEMS = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/upload', icon: Upload, label: 'Upload Video', roles: ['editor', 'admin'] },
  { to: '/library', icon: Film, label: 'Video Library' },
  { to: '/admin', icon: Users, label: 'User Management', roles: ['admin'] },
];

const Sidebar = ({ mobileOpen, onClose }) => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

  const filteredNav = NAV_ITEMS.filter(
    (item) => !item.roles || item.roles.includes(user?.role)
  );

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && <div className="mobile-overlay" onClick={onClose} />}

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        {/* Logo */}
        <div className="sidebar-logo">
          <div className="logo-icon"><Zap size={20} /></div>
          <span className="logo-text">SafeStream</span>
          <button className="sidebar-close" onClick={onClose}><X size={18} /></button>
        </div>

        {/* User info */}
        <div className="sidebar-user">
          <div className="user-avatar">{user?.name?.charAt(0).toUpperCase()}</div>
          <div className="user-info">
            <div className="user-name">{user?.name}</div>
            <span className={`badge badge-${user?.role}`}>{user?.role}</span>
          </div>
        </div>

        {/* Nav */}
        <nav className="sidebar-nav">
          <div className="nav-section-label">Navigation</div>
          {filteredNav.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <Icon size={18} />
              <span>{label}</span>
              <ChevronRight size={14} className="nav-chevron" />
            </NavLink>
          ))}
        </nav>

        {/* Bottom */}
        <div className="sidebar-bottom">
          <div className="sidebar-org">
            <Shield size={14} />
            <span>{user?.organisation || 'default'}</span>
          </div>
          <button className="nav-item logout-btn" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <style>{`
        .sidebar-logo {
          display: flex; align-items: center; gap: 12px;
          padding: 24px 20px; border-bottom: 1px solid var(--border-color);
        }
        .logo-icon {
          width: 36px; height: 36px;
          background: linear-gradient(135deg, var(--accent-primary), #a78bfa);
          border-radius: var(--radius-sm);
          display: flex; align-items: center; justify-content: center;
          color: white; flex-shrink: 0;
        }
        .logo-text { font-size: 18px; font-weight: 800; flex: 1; letter-spacing: -0.02em; }
        .sidebar-close { display: none; background: none; color: var(--text-muted); padding: 4px; }
        @media(max-width:768px) { .sidebar-close { display: flex; } }

        .sidebar-user {
          display: flex; align-items: center; gap: 12px;
          padding: 16px 20px; border-bottom: 1px solid var(--border-color);
          margin: 0;
        }
        .user-avatar {
          width: 40px; height: 40px; border-radius: 50%;
          background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary));
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 16px; flex-shrink: 0;
        }
        .user-name { font-size: 14px; font-weight: 600; margin-bottom: 4px; }

        .sidebar-nav { padding: 16px 12px; flex: 1; overflow-y: auto; }
        .nav-section-label {
          font-size: 11px; font-weight: 700; color: var(--text-muted);
          text-transform: uppercase; letter-spacing: 0.08em;
          padding: 0 8px; margin-bottom: 8px;
        }
        .nav-item {
          display: flex; align-items: center; gap: 12px;
          padding: 10px 12px; border-radius: var(--radius-sm);
          font-size: 14px; font-weight: 500; color: var(--text-secondary);
          transition: var(--transition); margin-bottom: 2px;
          background: none; width: 100%; text-align: left;
        }
        .nav-item:hover { background: var(--bg-elevated); color: var(--text-primary); }
        .nav-item.active { background: rgba(108,99,255,0.15); color: var(--accent-primary); font-weight: 600; }
        .nav-chevron { margin-left: auto; opacity: 0; transition: var(--transition); }
        .nav-item:hover .nav-chevron, .nav-item.active .nav-chevron { opacity: 1; }

        .sidebar-bottom { padding: 12px; border-top: 1px solid var(--border-color); }
        .sidebar-org {
          display: flex; align-items: center; gap: 8px;
          padding: 8px 12px; font-size: 12px; color: var(--text-muted); margin-bottom: 8px;
        }
        .logout-btn { color: var(--accent-danger) !important; }
        .logout-btn:hover { background: rgba(239,68,68,0.1) !important; }

        .mobile-overlay {
          position: fixed; inset: 0; background: rgba(0,0,0,0.6);
          z-index: 99; backdrop-filter: blur(4px);
        }
      `}</style>
    </>
  );
};

export const AppLayout = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="layout">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="main-content">
        <header className="topbar">
          <button className="topbar-menu" onClick={() => setMobileOpen(true)}>
            <Menu size={22} />
          </button>
        </header>
        <main>{children}</main>
      </div>
      <style>{`
        .topbar {
          height: 64px; background: var(--bg-secondary);
          border-bottom: 1px solid var(--border-color);
          display: flex; align-items: center; padding: 0 24px;
          position: sticky; top: 0; z-index: 50;
        }
        .topbar-menu { display: none; background: none; color: var(--text-secondary); padding: 8px; border-radius: var(--radius-sm); }
        .topbar-menu:hover { background: var(--bg-elevated); color: var(--text-primary); }
        @media(max-width:768px) { .topbar-menu { display: flex; } }
        main { padding: 32px 24px; max-width: 1200px; }
        @media(max-width:768px) { main { padding: 20px 16px; } }
      `}</style>
    </div>
  );
};

export default Sidebar;
