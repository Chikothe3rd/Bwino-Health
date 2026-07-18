/**
 * App.tsx
 * ─────────────────────────────────────────────────────────
 * Route configuration with proper access control:
 *
 *  PUBLIC  — anyone can visit (landing, auth pages)
 *  GUEST   — only unauthenticated users (login / register)
 *            → logged-in users are redirected to their dashboard
 *  PRIVATE — only authenticated users
 *            → unauthenticated users redirected to /login
 */
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Layout from './components/Layout';
import { ProtectedRoute, GuestRoute } from './components/ProtectedRoute';
import Home from './pages/Home';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Doctors from './pages/Doctors';
import VideoCall from './pages/VideoCall';
import DoctorDashboard from './pages/DoctorDashboard';
import ProfileEdit from './pages/ProfileEdit';
import Chat from './pages/Chat';
import PharmacyDashboard from './pages/PharmacyDashboard';
import PharmacyFinder from './pages/PharmacyFinder';
import HealthVault from './pages/HealthVault';
import DataCollection from './pages/DataCollection';
import DoctorPassportView from './pages/DoctorPassportView';
import NotificationsInbox from './pages/NotificationsInbox';
import { NotificationProvider } from './context/NotificationContext';

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10, filter: 'blur(10px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -10, filter: 'blur(10px)' }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      >
        <Routes location={location} key={location.pathname}>
          {/* ─ Public ─ (accessible by everyone) */}
          <Route path="/" element={<Home />} />
          <Route path="/chat" element={<Chat />} />

          {/* ─ Guest only ─ (redirect logged-in users away) */}
          <Route element={<GuestRoute />}>
            <Route path="/login"           element={<Login />} />
            <Route path="/register"        element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password"  element={<ResetPassword />} />
          </Route>

          {/* ─ Private ─ (require authentication) */}
          <Route element={<ProtectedRoute />}>
            <Route path="/consultations"    element={<Doctors />} />
            <Route path="/doctors"          element={<Navigate to="/consultations" replace />} />
            <Route path="/pharmacies"       element={<PharmacyFinder />} />
            <Route path="/profile"          element={<Dashboard />} />
            <Route path="/video/:roomId"    element={<VideoCall />} />
            <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
            <Route path="/profile/edit"     element={<ProfileEdit />} />
            <Route path="/pharmacy/dashboard" element={<PharmacyDashboard />} />
            <Route path="/health-vault"     element={<HealthVault />} />
            <Route path="/data-collection"  element={<DataCollection />} />
            <Route path="/doctor/scan/:token" element={<DoctorPassportView />} />
            <Route path="/notifications"    element={<NotificationsInbox />} />
          </Route>
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

function App() {
  return (
    <Router>
      <NotificationProvider>
        <Layout>
          <AnimatedRoutes />
        </Layout>
      </NotificationProvider>
    </Router>
  );
}

export default App;
