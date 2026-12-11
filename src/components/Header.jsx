import React from 'react';
import { useLms } from '../context/LmsContext';

const TITLE_OVERRIDES = {
  course_editor: 'Manage Course',
  course_player: 'Course Player',
};

export function Header() {
  const { currentUser, currentNav, headerAction, logoutUser } = useLms();

  const title = TITLE_OVERRIDES[currentNav] || currentNav || 'Dashboard';

  return (
    <header>
      <div>
        <h1>{title}</h1>
        <small>
          {currentUser ? `${currentUser.name} (${currentUser.role})` : 'Welcome back'}
        </small>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div>{headerAction}</div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={logoutUser}>
          Sign Out
        </button>
      </div>
    </header>
  );
}
