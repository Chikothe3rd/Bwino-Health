import React, { useState } from 'react';
import { Bell, X, Inbox, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';

export const NotificationBell: React.FC = () => {
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div style={{ position: 'relative', zIndex: 1000 }}>
      <motion.button 
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        style={{ 
          background: 'rgba(255, 255, 255, 0.7)', border: '1px solid #e2e8f0', 
          cursor: 'pointer', position: 'relative', padding: 8, color: '#64748b',
          borderRadius: 12, backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
        }}
      >
        <Bell size={20} />
        <AnimatePresence>
          {unreadCount > 0 && (
            <motion.span 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              style={{ 
                position: 'absolute', top: -4, right: -4, background: '#ef4444', color: 'white', 
                borderRadius: '50%', minWidth: 18, height: 18, fontSize: '0.65rem', fontWeight: 800,
                border: '2px solid white', display: 'flex', alignItems: 'center', justifyContent: 'center'
              }}
            >
              {unreadCount}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            style={{ 
              position: 'absolute', top: 'calc(100% + 12px)', right: 0, width: 340, maxHeight: 480, 
              background: 'rgba(255, 255, 255, 0.9)', borderRadius: 24, 
              boxShadow: '0 20px 40px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.05)', 
              zIndex: 1000, overflow: 'hidden', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(255,255,255,0.4)', display: 'flex', flexDirection: 'column'
            }}
          >
            <div style={{ padding: '20px 24px', borderBottom: '1px solid rgba(0,0,0,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ margin: 0, fontWeight: 800, fontSize: '1rem', color: '#0f172a' }}>Latest Updates</h4>
              <button onClick={() => setIsOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4 }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ overflowY: 'auto', maxHeight: 380, padding: '8px 0' }}>
              {notifications.length === 0 ? (
                <div style={{ padding: 48, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Inbox size={24} color="#94a3b8" />
                  </div>
                  <div style={{ color: '#94a3b8', fontSize: '0.85rem', fontWeight: 600 }}>All caught up!</div>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {notifications.map(n => (
                    <motion.div 
                      key={n.id} 
                      layout
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, x: 20, height: 0 }}
                      style={{ 
                        padding: '16px 24px', borderBottom: '1px solid rgba(0,0,0,0.03)',
                        background: n.isRead ? 'transparent' : 'rgba(22, 163, 74, 0.05)',
                        cursor: 'pointer', transition: 'background 0.2s', position: 'relative'
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(0,0,0,0.02)')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = n.isRead ? 'transparent' : 'rgba(22, 163, 74, 0.05)')}
                      onClick={() => markAsRead(n.id)}
                    >
                      {!n.isRead && (
                        <div style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', width: 6, height: 6, borderRadius: '50%', background: '#16a34a' }} />
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontWeight: 700, fontSize: '0.875rem', color: '#1e293b' }}>{n.title}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>{new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          <button 
                            onClick={(e) => { e.stopPropagation(); deleteNotification(n.id); }} 
                            style={{ background: 'none', border: 'none', padding: 2, color: '#cbd5e1', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                            onMouseLeave={e => e.currentTarget.style.color = '#cbd5e1'}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                      <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b', lineHeight: 1.5, paddingRight: 20 }}>{n.message}</p>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
            {notifications.length > 0 && (
              <div style={{ padding: '12px 24px', textAlign: 'center', borderTop: '1px solid rgba(0,0,0,0.05)', background: 'rgba(255,255,255,0.5)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button 
                  onClick={markAllAsRead}
                  style={{ background: 'none', border: 'none', color: '#16a34a', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Mark all as read
                </button>
                <div style={{ width: 1, height: 12, background: '#e2e8f0' }} />
                <button 
                  onClick={() => { setIsOpen(false); navigate('/notifications'); }}
                  style={{ background: 'none', border: 'none', color: '#0f172a', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer' }}
                >
                  View all
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
