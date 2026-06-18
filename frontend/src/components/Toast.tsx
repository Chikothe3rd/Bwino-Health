import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, AlertCircle, Info, Bell, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastProps {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  onClose: (id: string) => void;
}

const Toast: React.FC<ToastProps> = ({ id, type, title, message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => onClose(id), 5000);
    return () => clearTimeout(timer);
  }, [id, onClose]);

  const config = {
    success: { icon: CheckCircle, color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
    error: { icon: AlertCircle, color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
    info: { icon: Info, color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
    warning: { icon: Bell, color: '#d97706', bg: '#fffbeb', border: '#fde68a' },
  }[type];

  const Icon = config.icon;

  return (
    <motion.div
      initial={{ opacity: 0, x: 100, scale: 0.9 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
      style={{
        width: 320,
        padding: '16px',
        background: config.bg,
        border: `1.5px solid ${config.border}`,
        borderRadius: 20,
        display: 'flex',
        gap: 12,
        boxShadow: '0 12px 30px rgba(0,0,0,0.08)',
        position: 'relative',
        marginBottom: 12,
        pointerEvents: 'auto'
      }}
    >
      <div style={{ width: 36, height: 36, borderRadius: 10, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 4px 10px rgba(0,0,0,0.03)' }}>
        <Icon size={20} color={config.color} />
      </div>
      <div style={{ flex: 1 }}>
        <h4 style={{ margin: '0 0 4px 0', fontSize: '0.9rem', fontWeight: 800, color: '#0f172a' }}>{title}</h4>
        <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b', lineHeight: 1.4, fontWeight: 600 }}>{message}</p>
      </div>
      <button onClick={() => onClose(id)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <X size={16} />
      </button>
    </motion.div>
  );
};

export default Toast;
