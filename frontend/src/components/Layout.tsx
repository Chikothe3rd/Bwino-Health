/**
 * Layout.tsx
 * ─────────────────────────────────────────────────────────
 * Top navbar + footer shell.
 * Auth-aware: shows app nav links when logged in, shows Logout button,
 * and shows Sign In / Get Started when logged out.
 */
import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MessageSquare, LayoutDashboard, LogOut, Menu, X, ShieldPlus, ChevronRight, Shield, ShoppingBag } from 'lucide-react';
import { NotificationBell } from './NotificationBell';
// API URL removed (unused)

interface LayoutProps { children: React.ReactNode; }

// Removed LogoMark in favor of public/logo.svg

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { isAuthenticated, user, logout } = useAuth();

  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
    // Force a full refresh to clear any cached states if needed, 
    // but navigate('/') is usually enough.
  };

  // Dynamically filter links based on Roles
  // Doctors only see Dashboard and Find Doctors.
  // Patients see AI Chat, Dashboard, and Find Doctors.
  const appLinks = [];
  if (isAuthenticated) {
    if (user?.role !== 'DOCTOR' && user?.role !== 'PHARMACY') {
      appLinks.push({ to: '/chat', label: 'AI Chat', icon: <MessageSquare size={16} /> });
      appLinks.push({ to: '/pharmacies', label: 'Pharmacy', icon: <ShoppingBag size={16} /> });
      appLinks.push({ to: '/health-vault', label: 'Health Vault', icon: <Shield size={16} /> });
    }
    
    // Set Dashboard route based on role
    let dashboardRoute = '/profile';
    if (user?.role === 'DOCTOR') dashboardRoute = '/doctor/dashboard';
    if (user?.role === 'PHARMACY') dashboardRoute = '/pharmacy/dashboard';

    appLinks.push({ 
      to: dashboardRoute, 
      label: 'Dashboard', 
      icon: <LayoutDashboard size={16} /> 
    });
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', fontFamily: "'Inter',system-ui,sans-serif", backgroundColor: '#f8fafc' }}>

      {/* ── Modern Premium Navbar ── */}
      <nav style={{ 
        position: 'sticky', top: 0, zIndex: 200, 
        background: 'rgba(255, 255, 255, 0.85)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(0,0,0,0.06)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.03)'
      }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>

          {/* Brand */}
          <NavLink to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
            <img src="/logo.svg" width="30" height="30" alt="Bwino Health Logo" />
            <span style={{ fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em', color: '#0f172a' }}>
              Bwino<span style={{ color: '#16a34a' }}>Health</span>
            </span>
          </NavLink>

          {/* Desktop nav — strictly app links */}
          {isAuthenticated && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="nav-desktop">
              {appLinks.map(l => (
                <NavLink key={l.to} to={l.to}
                  className="nav-link"
                  style={({ isActive }) => ({
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '8px 14px', borderRadius: 10, fontWeight: 600,
                    fontSize: '0.875rem', textDecoration: 'none',
                    color: isActive ? '#16a34a' : '#64748b',
                    background: isActive ? '#dcfce7' : 'transparent',
                    transition: 'all 0.2s',
                  })}>
                  {l.icon} {l.label}
                </NavLink>
              ))}
            </div>
          )}

          {/* Right side actions - Desktop */}
          <div className="nav-desktop" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isAuthenticated ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#334155' }}>
                  {user?.name || (user?.role === 'DOCTOR' ? 'Dr. Professional' : 'Patient')}
                </span>
                <NotificationBell />
                <button onClick={handleLogout} className="logout-btn"
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '8px 16px', borderRadius: 10, fontWeight: 600,
                    fontSize: '0.875rem', background: 'white',
                    color: '#ef4444', border: '1px solid #fee2e2',
                    cursor: 'pointer', fontFamily: 'inherit', transition: 'all 0.2s',
                  }}>
                  <LogOut size={16} /> Sign Out
                </button>
              </div>
            ) : (
              <>
                <NavLink to="/login" style={{ padding: '8px 16px', borderRadius: 10, fontWeight: 600, fontSize: '0.875rem', color: '#64748b', textDecoration: 'none', transition: 'color 0.2s' }}
                  onMouseEnter={e => (e.currentTarget.style.color = '#0f172a')}
                  onMouseLeave={e => (e.currentTarget.style.color = '#64748b')}>
                  Sign In
                </NavLink>
                <NavLink to="/register" style={{ padding: '8px 20px', borderRadius: 10, fontWeight: 600, fontSize: '0.875rem', background: '#0f172a', color: '#fff', textDecoration: 'none', transition: 'all 0.2s', boxShadow: '0 4px 12px rgba(15,23,42,0.15)' }}
                  onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 6px 16px rgba(15,23,42,0.2)'; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(15,23,42,0.15)'; }}>
                  Get Started
                </NavLink>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button className="mobile-menu-btn" 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            style={{ display: 'none', background: 'none', border: 'none', color: '#0f172a', cursor: 'pointer', padding: 4 }}>
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Slide-In Drawer */}
        <div style={{
          position: 'fixed', inset: 0, zIndex: 999, pointerEvents: mobileMenuOpen ? 'auto' : 'none',
          display: 'flex', justifyContent: 'flex-end', transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }} className="mobile-nav-container">
          
          {/* Backdrop */}
          <div onClick={() => setMobileMenuOpen(false)} style={{
            position: 'absolute', inset: 0, background: 'rgba(15,23,42,0.6)', 
            backdropFilter: 'blur(4px)', opacity: mobileMenuOpen ? 1 : 0, transition: 'opacity 0.3s ease'
          }} />

          {/* Drawer */}
          <div style={{
            position: 'relative', width: '85%', maxWidth: 320, background: '#fff', height: '100%',
            transform: mobileMenuOpen ? 'translateX(0)' : 'translateX(100%)',
            transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
            display: 'flex', flexDirection: 'column', boxShadow: '-10px 0 30px rgba(0,0,0,0.1)'
          }}>
            <div style={{ padding: '24px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img src="/logo.svg" width="24" height="24" alt="Bwino Health Logo" />
                <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#0f172a' }}>Menu</span>
              </div>
              <button onClick={() => setMobileMenuOpen(false)} style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 4 }}>
                <X size={24} />
              </button>
            </div>
            
            <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1, overflowY: 'auto' }}>
            {isAuthenticated ? (
              <>
                {appLinks.map(l => (
                  <NavLink key={l.to} to={l.to}
                    onClick={() => setMobileMenuOpen(false)}
                    style={({ isActive }) => ({
                      display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px',
                      borderRadius: 12, fontWeight: 600, fontSize: '1rem',
                      color: isActive ? '#16a34a' : '#334155',
                      background: isActive ? '#dcfce7' : '#f8fafc',
                      textDecoration: 'none', transition: 'all 0.2s'
                    })}>
                    {l.icon} {l.label}
                  </NavLink>
                ))}
                <div style={{ flex: 1 }} />
                <button onClick={() => { setMobileMenuOpen(false); handleLogout(); }}
                  style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                    padding: '14px', borderRadius: 12, fontWeight: 600, fontSize: '1rem',
                    background: '#fef2f2', color: '#ef4444', border: '1px solid #fee2e2', cursor: 'pointer', marginTop: 'auto'
                  }}>
                  <LogOut size={18} /> Sign Out
                </button>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                 <NavLink to="/login" onClick={() => setMobileMenuOpen(false)} style={{ padding: '14px', borderRadius: 12, fontWeight: 600, fontSize: '1rem', color: '#334155', textAlign: 'center', textDecoration: 'none', background: '#f8fafc' }}>
                  Sign In
                </NavLink>
                <NavLink to="/register" onClick={() => setMobileMenuOpen(false)} style={{ padding: '14px', borderRadius: 12, fontWeight: 600, fontSize: '1rem', background: '#0f172a', color: 'white', textAlign: 'center', textDecoration: 'none' }}>
                  Get Started
                </NavLink>
              </div>
            )}
            </div>
          </div>
        </div>
      </nav>

      {/* ── Main content ── */}
      <main style={{ flex: 1 }}>{children}</main>

      {/* ══════════ MODERN FOOTER ══════════ */}
      <footer style={{ background: '#0f172a', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', padding: '64px 24px 40px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 40 }}>

          {/* Brand */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img src="/logo.svg" width="30" height="30" alt="Bwino Health Logo" />
              <span style={{ fontWeight: 800, fontSize: '1.2rem', letterSpacing: '-0.02em', color: '#fff' }}>
                Bwino<span style={{ color: '#22c55e' }}>Health</span>
              </span>
            </div>
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: 1.6, maxWidth: 280 }}>
              Modern healthcare built for Zambia. Accessible, affordable, and AI-driven clinical guidance.
            </p>
          </div>

          {/* Platform */}
          <div>
            <p style={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem', marginBottom: 16 }}>Platform</p>
            {[['AI Health Chat', '/chat'], ['Dashboard', '/profile']].map(([label, to]) => (
              <NavLink key={to} to={to} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', fontSize: '0.9rem', textDecoration: 'none', marginBottom: 12, transition: 'color 0.2s' }}
                onMouseEnter={e => (e.currentTarget.style.color = '#fff')}
                onMouseLeave={e => (e.currentTarget.style.color = '#94a3b8')}>
                <ChevronRight size={14} /> {label}
              </NavLink>
            ))}
          </div>

          {/* Account */}
          <div>
            <p style={{ color: '#fff', fontWeight: 600, fontSize: '0.9rem', marginBottom: 16 }}>Account</p>
            {[['Sign Up Free', '/register'], ['Sign In', '/login'], ['Reset Password', '/forgot-password']].map(([label, to]) => (
              <NavLink key={to} to={to} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8', fontSize: '0.9rem', textDecoration: 'none', marginBottom: 12, transition: 'color 0.2s' }}
                onMouseEnter={e => (e.currentTarget.style.color = '#fff')}
                onMouseLeave={e => (e.currentTarget.style.color = '#94a3b8')}>
                <ChevronRight size={14} /> {label}
              </NavLink>
            ))}
          </div>

          {/* Emergency */}
          <div>
            <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 16, padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <ShieldPlus size={24} color="#f87171" />
                <p style={{ color: '#fff', fontWeight: 700, fontSize: '1.1rem', margin: 0 }}>Emergency</p>
              </div>
              <p style={{ color: '#94a3b8', fontSize: '0.85rem', lineHeight: 1.5, margin: '0 0 12px 0' }}>
                For medical emergencies call 999 or go to your nearest hospital immediately.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', maxWidth: 1200, margin: '0 auto', padding: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <p style={{ color: '#64748b', fontSize: '0.85rem', margin: 0 }}>© 2026 BwinoHealth. All rights reserved.</p>
          <div style={{ display: 'flex', gap: 24 }}>
            {['Privacy Policy', 'Terms of Service'].map(t => (
              <a key={t} href="#" style={{ color: '#64748b', fontSize: '0.85rem', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseEnter={e => (e.currentTarget.style.color = '#94a3b8')}
                onMouseLeave={e => (e.currentTarget.style.color = '#64748b')}>
                {t}
              </a>
            ))}
          </div>
        </div>
      </footer>

      <style>{`
        .nav-link:hover {
          background: #f1f5f9 !important;
        }
        .logout-btn:hover {
          background: #fef2f2 !important;
          border-color: #fca5a5 !important;
        }
        @media (max-width: 768px) { 
          .nav-desktop { display: none !important; } 
          .mobile-menu-btn { display: block !important; }
        }
        @media (min-width: 769px) {
          .mobile-nav-container { display: none !important; }
        }
      `}</style>
    </div>
  );
};

export default Layout;
