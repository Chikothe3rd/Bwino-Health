/**
 * AuthContext.tsx
 * ─────────────────────────────────────────────────────────
 * Single source of truth for authentication state.
 * Provides: user token, role, login helper, logout helper.
 * Any component can call `useAuth()` to read/modify auth state.
 */
import React, { createContext, useContext, useState, useCallback } from 'react';
import type { ReactNode } from 'react';

interface AuthUser {
  token: string;
  role: 'PATIENT' | 'DOCTOR' | 'PHARMACY';
  id?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  consultationHours?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  login: (token: string, role: string, id?: string, name?: string, firstName?: string, lastName?: string, phoneNumber?: string, consultationHours?: string) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const getInitialUser = (): AuthUser | null => {
  const token = localStorage.getItem('token');
  const role = localStorage.getItem('userRole') as 'PATIENT' | 'DOCTOR' | 'PHARMACY' | null;
  const id = localStorage.getItem('userId') || undefined;
  const name = localStorage.getItem('userName') || undefined;
  const firstName = localStorage.getItem('userFirstName') || undefined;
  const lastName = localStorage.getItem('userLastName') || undefined;
  const phoneNumber = localStorage.getItem('userPhone') || undefined;
  const consultationHours = localStorage.getItem('userConsultationHours') || undefined;
  if (token && role) return { token, role, id, name, firstName, lastName, phoneNumber, consultationHours };
  return null;
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(getInitialUser);

  const login = useCallback((token: string, role: string, id?: string, name?: string, firstName?: string, lastName?: string, phoneNumber?: string, consultationHours?: string) => {
    const typedRole = role as 'PATIENT' | 'DOCTOR' | 'PHARMACY';
    localStorage.setItem('token', token);
    localStorage.setItem('userRole', typedRole);
    if (id) localStorage.setItem('userId', id);
    if (name) localStorage.setItem('userName', name);
    if (firstName) localStorage.setItem('userFirstName', firstName);
    if (lastName) localStorage.setItem('userLastName', lastName);
    if (phoneNumber) localStorage.setItem('userPhone', phoneNumber);
    if (consultationHours) localStorage.setItem('userConsultationHours', consultationHours);
    setUser({ token, role: typedRole, id, name, firstName, lastName, phoneNumber, consultationHours });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userId');
    localStorage.removeItem('userName');
    localStorage.removeItem('userFirstName');
    localStorage.removeItem('userLastName');
    localStorage.removeItem('userPhone');
    localStorage.removeItem('userConsultationHours');
    // Phones are often shared: don't leave saved health data behind.
    if ('caches' in window) {
      void caches.delete('clinical-metrics-cache');
      void caches.delete('user-profile-cache');
    }
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!user?.token) return;
    try {
      const { API_BASE_URL } = await import('../config/api');
      const res = await fetch(`${API_BASE_URL}/users/profile`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      if (res.ok) {
        const data = await res.json();
        const profile = user.role === 'DOCTOR' ? data.doctorProfile : user.role === 'PHARMACY' ? data.pharmacyProfile : data.patientProfile;
        
        const firstName = profile?.firstName || undefined;
        const lastName = profile?.lastName || undefined;
        const name = profile?.name || undefined;
        const phoneNumber = data.phoneNumber || undefined;
        const consultationHours = profile?.consultationHours || undefined;

        if (firstName) localStorage.setItem('userFirstName', firstName);
        if (lastName) localStorage.setItem('userLastName', lastName);
        if (name) localStorage.setItem('userName', name);
        if (phoneNumber) localStorage.setItem('userPhone', phoneNumber);
        if (consultationHours) localStorage.setItem('userConsultationHours', consultationHours);

        setUser(prev => prev ? { ...prev, firstName, lastName, name, phoneNumber, consultationHours } : null);
      }
    } catch (err) {
      console.error('Failed to refresh user', err);
    }
  }, [user?.token, user?.role]);

  return (
    <AuthContext.Provider value={{ user, login, logout, refreshUser, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

/** Hook — throws if used outside AuthProvider (programming guard). */
export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
