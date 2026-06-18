/**
 * ProtectedRoute.tsx
 * ─────────────────────────────────────────────────────────
 * Wraps private pages so only authenticated users can see them.
 * Unauthenticated users are redirected to /login with the
 * original path stored in state so they can be returned after login.
 *
 * GuestRoute is the opposite — redirects logged-in users away
 * from /login and /register back to their dashboard.
 */
import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

/** Use on any route that requires authentication. */
export const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role-based Access Control (RBAC)
  const path = location.pathname;

  // 1. Patients cannot access Doctor Dashboard
  if (user?.role === 'PATIENT' && path.startsWith('/doctor')) {
    return <Navigate to="/profile" replace />;
  }

  // 2. Doctors cannot access Patient AI Chat (as per design)
  if (user?.role === 'DOCTOR' && path === '/chat') {
    return <Navigate to="/doctor/dashboard" replace />;
  }

  // 3. Doctors should not be on patient profile /consultations
  if (user?.role === 'DOCTOR' && (path === '/profile' || path === '/consultations' || path === '/health-vault' || path === '/pharmacies')) {
    return <Navigate to="/doctor/dashboard" replace />;
  }

  // 4. Pharmacy should not access patient or doctor pages
  if (user?.role === 'PHARMACY' && (path === '/profile' || path === '/consultations' || path === '/chat' || path === '/health-vault' || path === '/pharmacies' || path.startsWith('/doctor'))) {
    return <Navigate to="/pharmacy/dashboard" replace />;
  }

  return <Outlet />;
};

/** Use on /login, /register etc. to redirect already-logged-in users. */
export const GuestRoute: React.FC = () => {
  const { isAuthenticated, user } = useAuth();

  if (isAuthenticated) {
    const destination = user?.role === 'DOCTOR' ? '/doctor/dashboard' : user?.role === 'PHARMACY' ? '/pharmacy/dashboard' : '/profile';
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
};
