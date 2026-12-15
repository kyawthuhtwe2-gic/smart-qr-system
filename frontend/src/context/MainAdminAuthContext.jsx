import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as api from '../api/mainAdmin';

const MainAdminAuthContext = createContext(null);

export function MainAdminAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(api.MAIN_ADMIN_TOKEN_KEY)));

  useEffect(() => {
    if (!localStorage.getItem(api.MAIN_ADMIN_TOKEN_KEY)) {
      return undefined;
    }
    let active = true;
    api
      .fetchMe()
      .then((u) => active && setUser(u))
      .catch(() => localStorage.removeItem(api.MAIN_ADMIN_TOKEN_KEY))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('main-admin:logout', onLogout);
    return () => window.removeEventListener('main-admin:logout', onLogout);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.login(email, password);
    localStorage.setItem(api.MAIN_ADMIN_TOKEN_KEY, data.token);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      localStorage.removeItem(api.MAIN_ADMIN_TOKEN_KEY);
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);

  return <MainAdminAuthContext.Provider value={value}>{children}</MainAdminAuthContext.Provider>;
}

export function useMainAdminAuth() {
  const ctx = useContext(MainAdminAuthContext);
  if (!ctx) {
    throw new Error('useMainAdminAuth must be used within MainAdminAuthProvider');
  }
  return ctx;
}
