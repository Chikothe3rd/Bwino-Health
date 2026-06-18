import React from 'react';
import { useNotifications } from '../context/NotificationContext';
import { Bell, CheckCircle2, Info, AlertTriangle, ArrowLeft, Trash2, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const NotificationsInbox: React.FC = () => {
  const { notifications, markAsRead, markAllAsRead, deleteNotification, deleteAllNotifications } = useNotifications();
  const navigate = useNavigate();

  const getIcon = (type: string) => {
    switch (type) {
      case 'SUCCESS': return <CheckCircle2 size={20} color="#16a34a" />;
      case 'WARNING': return <AlertTriangle size={20} color="#f59e0b" />;
      default: return <Info size={20} color="#3b82f6" />;
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: '80px auto', padding: '0 24px' }}>
      <button onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none', color: '#64748b', fontWeight: 600, cursor: 'pointer', marginBottom: 32 }}>
        <ArrowLeft size={18} /> Back
      </button>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 900, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: 16 }}>
          <Bell size={32} color="#0f172a" /> Notifications
        </h1>
        <div style={{ display: 'flex', gap: 12 }}>
          {notifications.length > 0 && (
            <>
              <button 
                onClick={markAllAsRead} 
                style={{ padding: '10px 20px', borderRadius: 12, border: '1px solid #e2e8f0', background: '#fff', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', color: '#64748b', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: 8 }}
                onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
              >
                <Check size={16} /> Mark all read
              </button>
              <button 
                onClick={deleteAllNotifications} 
                style={{ padding: '10px 20px', borderRadius: 12, border: '1px solid #fee2e2', background: '#fff', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', color: '#ef4444', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: 8 }}
                onMouseEnter={e => e.currentTarget.style.background = '#fef2f2'}
              >
                <Trash2 size={16} /> Clear all
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {notifications.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '100px 0', background: '#fff', borderRadius: 32, border: '1px dashed #cbd5e1' }}>
             <Bell size={48} color="#94a3b8" style={{ margin: '0 auto 16px', opacity: 0.5 }} />
             <p style={{ color: '#64748b', fontWeight: 600 }}>No notifications yet.</p>
          </div>
        ) : (
          notifications.map(n => (
            <div key={n.id} style={{ 
              background: '#fff', padding: 24, borderRadius: 24, border: '1px solid #f1f5f9', 
              display: 'flex', gap: 20, position: 'relative',
              boxShadow: n.isRead ? 'none' : '0 4px 12px rgba(0,0,0,0.03)',
              opacity: n.isRead ? 0.7 : 1
            }}>
              {!n.isRead && <div style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', width: 6, height: 6, background: '#16a34a', borderRadius: '50%' }} />}
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {getIcon(n.type)}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '1.05rem', marginBottom: 4 }}>{n.title}</div>
                <p style={{ margin: 0, color: '#4b5563', lineHeight: 1.5, fontSize: '0.95rem' }}>{n.message}</p>
                <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    {!n.isRead && (
                      <button 
                        onClick={() => markAsRead(n.id)}
                        style={{ padding: '6px 12px', borderRadius: 8, background: '#f0fdf4', color: '#16a34a', border: 'none', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Mark Read
                      </button>
                    )}
                    <button 
                      onClick={() => deleteNotification(n.id)}
                      style={{ padding: '6px', borderRadius: 8, background: 'none', color: '#94a3b8', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      onMouseEnter={e => e.currentTarget.style.color = '#ef4444'}
                      onMouseLeave={e => e.currentTarget.style.color = '#94a3b8'}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default NotificationsInbox;
