import React from 'react';
import { useLms } from '../../context/LmsContext';

export function NotificationsPage() {
  const { notifications, markNotifRead, markAllNotifsRead, navigateTo } = useLms();
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleAction = (notif) => {
    markNotifRead(notif.id);
    if (notif.actionTab) {
      navigateTo(notif.actionTab, null, true);
    }
  };

  return (
    <div className="card">
      <div className="card-header" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Notifications &amp; Activity Alerts</h2>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
            {unreadCount > 0 ? (
              <>
                You have <strong>{unreadCount}</strong> unread notification{unreadCount > 1 ? 's' : ''}.
              </>
            ) : (
              'All notifications are up to date.'
            )}
          </div>
        </div>
        {notifications.length > 0 && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={markAllNotifsRead}
              style={{ fontSize: 12, padding: '6px 12px' }}
            >
              Mark All as Read
            </button>
          </div>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="empty-box" style={{ padding: '44px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#0F172A', marginBottom: 4 }}>No Notifications</div>
          <p style={{ margin: '0 auto', fontSize: 13, color: 'var(--text-muted)', maxWidth: 420 }}>
            You are completely caught up! New approval alerts, webinar links, and course status changes will appear here in real-time.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
          {notifications.map((n) => (
            <div
              key={n.id}
              style={{
                border: '1px solid var(--line)',
                borderRadius: 8,
                padding: '14px 16px',
                background: n.isRead ? '#FFFFFF' : '#F8FAFC',
                borderLeft: `4px solid ${n.isRead ? 'var(--line)' : '#2E1065'}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`badge ${n.badgeClass}`}>{n.badge}</span>
                  {!n.isRead && (
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: '#DC2626', textTransform: 'uppercase' }}>New</span>
                  )}
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>{n.date}</span>
              </div>
              <h4 style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: '#0F172A' }}>{n.title}</h4>
              <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.5 }}>{n.desc}</p>
              {n.actionText && n.actionTab && (
                <div style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleAction(n)}
                    style={{ fontSize: 11.5, padding: '4px 12px', fontWeight: 600 }}
                  >
                    {n.actionText}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
