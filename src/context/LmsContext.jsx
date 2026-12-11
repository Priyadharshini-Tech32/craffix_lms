import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { apiRequest } from '../api/client';

const EMPTY_DB = {
  users: [],
  courses: [],
  enrollments: [],
  certificateRequests: [],
  webinars: [],
  internships: [],
  notifications: [],
};

const LmsContext = createContext(null);

function clearLegacyBrowserStorage() {
  try {
    const keysToRemove = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('craffix_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage access errors
  }
}

export function LmsProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [db, setDb] = useState(EMPTY_DB);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [currentNav, setCurrentNav] = useState('Dashboard');
  const [navPayload, setNavPayload] = useState(null);
  const [alertState, setAlertState] = useState(null);
  const [blinkingNav, setBlinkingNav] = useState(null);
  const [headerAction, setHeaderAction] = useState(null);
  const [profileModal, setProfileModal] = useState(null);

  const showAlert = useCallback((msg, type = 'info') => {
    setAlertState({ msg, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!alertState) return;
    const timer = setTimeout(() => setAlertState(null), 4000);
    return () => clearTimeout(timer);
  }, [alertState]);

  // Clear any legacy localStorage keys and restore real-time session from Node.js HTTP-only cookie
  useEffect(() => {
    let active = true;
    clearLegacyBrowserStorage();

    apiRequest('/api/auth/me')
      .then((res) => {
        if (!active) return;
        setCurrentUser(res.user);
        setDb(res.state || EMPTY_DB);
      })
      .catch(() => {
        if (!active) return;
        setCurrentUser(null);
        setDb(EMPTY_DB);
      })
      .finally(() => {
        if (active) setLoadingAuth(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const refreshState = useCallback(async () => {
    const res = await apiRequest('/api/state');
    if (res?.state) setDb(res.state);
    return res?.state;
  }, []);

  const mutateState = useCallback(
    async (url, options = {}, successMsg = null, alertType = 'success') => {
      try {
        const res = await apiRequest(url, options);
        if (res?.user) setCurrentUser(res.user);
        if (res?.state) setDb(res.state);
        if (successMsg) showAlert(successMsg, alertType);
        return res;
      } catch (err) {
        showAlert(err.message || 'Operation failed', 'danger');
        throw err;
      }
    },
    [showAlert]
  );

  const loginUser = useCallback(async (email, password) => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    setCurrentUser(res.user);
    setDb(res.state || EMPTY_DB);
    setCurrentNav('Dashboard');
    setNavPayload(null);
    return res.user;
  }, []);

  const registerStudent = useCallback(
    async (name, email, password) => {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name, email, password },
      });
      setCurrentUser(res.user);
      setDb(res.state || EMPTY_DB);
      setCurrentNav('Dashboard');
      setNavPayload(null);
      showAlert('Account created successfully! Welcome to Craffix LMS.', 'success');
      return res.user;
    },
    [showAlert]
  );

  const logoutUser = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    setCurrentUser(null);
    setDb(EMPTY_DB);
    setCurrentNav('Dashboard');
    setNavPayload(null);
    setHeaderAction(null);
    setProfileModal(null);
  }, []);

  const updateProfile = useCallback(
    async (payload) => {
      const res = await mutateState(
        '/api/auth/profile',
        { method: 'PUT', body: payload },
        'Profile settings and security preferences saved successfully!',
        'success'
      );
      return res;
    },
    [mutateState]
  );

  const navigateTo = useCallback((tabName, payload = null, triggerBlink = false) => {
    setCurrentNav(tabName);
    setNavPayload(payload);
    setHeaderAction(null);
    if (triggerBlink) {
      setBlinkingNav(tabName);
      setTimeout(() => setBlinkingNav(null), 450);
    }
  }, []);

  const markNotifRead = useCallback(
    async (notifId) => {
      await mutateState('/api/notifications/read', { method: 'POST', body: { notifId } });
    },
    [mutateState]
  );

  const markAllNotifsRead = useCallback(async () => {
    await mutateState('/api/notifications/read-all', { method: 'POST' }, 'All notifications marked as read.', 'info');
  }, [mutateState]);

  const notifications = db.notifications || [];

  const value = {
    db,
    loadingAuth,
    currentUser,
    refreshState,
    mutateState,
    loginUser,
    registerStudent,
    logoutUser,
    updateProfile,
    currentNav,
    navPayload,
    navigateTo,
    blinkingNav,
    alertState,
    showAlert,
    headerAction,
    setHeaderAction,
    notifications,
    markNotifRead,
    markAllNotifsRead,
    profileModal,
    setProfileModal,
  };

  return <LmsContext.Provider value={value}>{children}</LmsContext.Provider>;
}

export function useLms() {
  const ctx = useContext(LmsContext);
  if (!ctx) throw new Error('useLms must be used within LmsProvider');
  return ctx;
}
