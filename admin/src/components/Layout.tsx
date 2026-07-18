import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Logo } from './Logo';
import {
  LayoutDashboard, Users, ScrollText, Settings, FileText,
  BarChart3, Plug, LogOut, Menu, X, Shield, Clock, Calendar, Sun, Moon
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', section: 'OVERVIEW' },
  { to: '/users', icon: Users, label: 'User Management', section: 'MANAGEMENT' },
  { to: '/appointments', icon: Calendar, label: 'Appointments', section: 'MANAGEMENT' },
  { to: '/audit-logs', icon: ScrollText, label: 'Audit Logs', section: 'MANAGEMENT' },
  { to: '/settings', icon: Settings, label: 'System Settings', section: 'CONFIGURATION' },
  { to: '/content', icon: FileText, label: 'Content', section: 'CONFIGURATION' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics', section: 'INSIGHTS' },
  { to: '/integrations', icon: Plug, label: 'Integrations', section: 'INSIGHTS' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [time, setTime] = useState(new Date());
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('admin_dark_mode') === 'true';
  });

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark-mode');
    } else {
      document.documentElement.classList.remove('dark-mode');
    }
    localStorage.setItem('admin_dark_mode', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sections = navItems.reduce((acc, item) => {
    if (!acc[item.section]) acc[item.section] = [];
    acc[item.section].push(item);
    return acc;
  }, {} as Record<string, typeof navItems>);

  // Helper to get active page title
  const getPageTitle = () => {
    const activeItem = navItems.find(item => {
      if (item.to === '/') return location.pathname === '/';
      return location.pathname.startsWith(item.to);
    });
    return activeItem ? activeItem.label : 'Admin Portal';
  };

  return (
    <div className="admin-layout">
      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Logo size={36} />
          <div className="sidebar-brand-text">
            <h2>Bwino<span style={{ color: 'var(--accent)' }}>Health</span></h2>
            <span>Admin Portal</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {Object.entries(sections).map(([section, items]) => (
            <div key={section}>
              <div className="sidebar-section-label">{section}</div>
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <item.icon size={18} />
                  {item.label}
                  {location.pathname === item.to && (
                    <motion.div
                      layoutId="activeIndicator"
                      className="sidebar-active-indicator"
                      style={{
                        position: 'absolute',
                        left: '-10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '3px',
                        height: '24px',
                        background: 'linear-gradient(180deg, var(--accent-light), var(--accent-dark))',
                        borderRadius: '0 3px 3px 0'
                      }}
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            <div className="sidebar-user-info">
              <p>{user?.name || 'Admin'}</p>
              <span>{user?.email}</span>
            </div>
          </div>
          <button
            className="btn btn-outline btn-sm btn-full"
            style={{ marginTop: 10 }}
            onClick={handleLogout}
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      <div
        className={`mobile-overlay ${sidebarOpen ? 'visible' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Main Content */}
      <div className="admin-main">
        <header className="admin-header">
          <div className="header-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
              {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <span className="badge badge-accent" style={{ gap: 4 }}>
              <Shield size={12} /> Super Admin
            </span>
            <span style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-secondary)', marginLeft: '12px' }} className="nav-desktop">
              {getPageTitle()}
            </span>
          </div>
          
          <div className="header-right">
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="btn btn-outline btn-icon"
              style={{ padding: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun size={18} style={{ color: '#fbbf24' }} /> : <Moon size={18} />}
            </button>
            <div className="header-divider" />
            <div className="header-time">
              <Calendar size={14} />
              <span>{time.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            </div>
            <div className="header-divider" />
            <div className="header-time">
              <Clock size={14} />
              <span>{time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</span>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
