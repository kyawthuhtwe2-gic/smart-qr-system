import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth';
import { TOKEN_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [blocked, setBlocked] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) {
      return undefined;
    }
    let active = true;
    authApi
      .fetchMe()
      .then((u) => active && setUser(u))
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onLogout = () => setUser(null);
    const onBlocked = (e) => setBlocked(e.detail.reason);
    window.addEventListener('auth:logout', onLogout);
    window.addEventListener('package:blocked', onBlocked);
    return () => {
      window.removeEventListener('auth:logout', onLogout);
      window.removeEventListener('package:blocked', onBlocked);
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await authApi.login(email, password);
    localStorage.setItem(TOKEN_KEY, data.token);
    setBlocked(null);
    setUser(data.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      setBlocked(null);
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({ user, loading, blocked, login, logout }), [user, loading, blocked, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
