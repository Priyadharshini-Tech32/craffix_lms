import React from 'react';
import { useLms } from '../context/LmsContext';
import { NAV_BY_ROLE } from '../utils/helpers';
import { NAV_ICONS, IconNotification, IconSetting } from '../utils/icons';

export function Sidebar() {
  const { db, currentUser, currentNav, navigateTo, blinkingNav, notifications } = useLms();

  if (!currentUser) return null;

  const items = NAV_BY_ROLE[currentUser.role] || [];

  let pendingCount = 0;
  if (currentUser.role === 'admin') {
    const pCourses = (db.courses || []).filter((c) => c.status === 'pending').length;
    let pMats = 0;
    (db.courses || []).forEach((c) => {
      (c.materials || []).forEach((m) => {
        if (m.status === 'pending') pMats++;
      });
    });
    const pCerts = (db.certificateRequests || []).filter((r) => r.status === 'pending_admin').length;
    let pWebinars = 0;
    (db.webinars || []).forEach((w) => {
      (w.registrations || []).forEach((r) => {
        if (r.type === 'paid' && r.status === 'pending_approval') pWebinars++;
      });
    });
    pendingCount = pCourses + pMats + pCerts + pWebinars;
  } else if (currentUser.role === 'mentor') {
    const myCourseIds = (db.courses || []).filter((c) => c.mentorId === currentUser.email).map((c) => c.id);
    pendingCount = (db.certificateRequests || []).filter(
      (r) => myCourseIds.includes(r.courseId) && r.status === 'pending_mentor'
    ).length;
  }

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  return (
    <aside className="side">
      <div className="logo-plate">
        <img src="/logo.png" alt="Craffix LMS" />
      </div>

      <div className="nav-items">
        {items.map((tab) => {
          const IconComponent = NAV_ICONS[tab];
          const isActive = currentNav === tab;
          const isBlinking = blinkingNav === tab;
          const showAdminBadge = currentUser.role === 'admin' && tab === 'Approvals' && pendingCount > 0;
          const showMentorBadge = currentUser.role === 'mentor' && tab === 'Approve Certificates' && pendingCount > 0;

          return (
            <button
              key={tab}
              type="button"
              className={`nav ${isActive ? 'on' : ''} ${isBlinking ? 'blinking' : ''}`}
              onClick={() => navigateTo(tab, null, true)}
            >
              <span className="nav-icon">{IconComponent ? <IconComponent /> : null}</span>
              <span className="nav-label" style={{ flex: 1 }}>
                {tab}
              </span>
              {(showAdminBadge || showMentorBadge) && <span className="nav-badge">{pendingCount}</span>}
            </button>
          );
        })}
      </div>

      <div className="sidebar-bottom">
        <button
          type="button"
          className={`nav ${currentNav === 'Notification' ? 'on' : ''} ${blinkingNav === 'Notification' ? 'blinking' : ''}`}
          onClick={() => navigateTo('Notification', null, true)}
        >
          <span className="nav-icon">
            <IconNotification />
          </span>
          <span className="nav-label">Notification</span>
          {unreadNotifs > 0 && <span className="nav-badge">{unreadNotifs}</span>}
        </button>

        <button
          type="button"
          className={`nav ${currentNav === 'Setting' ? 'on' : ''} ${blinkingNav === 'Setting' ? 'blinking' : ''}`}
          onClick={() => navigateTo('Setting', null, true)}
        >
          <span className="nav-icon">
            <IconSetting />
          </span>
          <span className="nav-label">Setting</span>
        </button>
      </div>
    </aside>
  );
}
