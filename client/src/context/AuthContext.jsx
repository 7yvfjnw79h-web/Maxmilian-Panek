import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const AuthCtx = createContext(null);

const browserTimeZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading
  const [appConfig, setAppConfig] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const { user } = await api.get('/auth/me');
      setUser(user);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh();
    api.get('/config').then(setAppConfig).catch(() => {});
    const onUnauthorized = () => setUser(null);
    window.addEventListener('pp:unauthorized', onUnauthorized);
    return () => window.removeEventListener('pp:unauthorized', onUnauthorized);
  }, [refresh]);

  const value = {
    user,
    loading: user === undefined,
    appConfig,
    setUser,
    refresh,
    login: async (email, password) => { const r = await api.post('/auth/login', { email, password, timezone: browserTimeZone() }); setUser(r.user); return r.user; },
    signup: async (name, email, password) => { const r = await api.post('/auth/signup', { name, email, password, timezone: browserTimeZone() }); setUser(r.user); return r.user; },
    logout: async () => { await api.post('/auth/logout'); setUser(null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
