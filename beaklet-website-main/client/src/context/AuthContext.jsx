import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';

/**
 * Who is signed in. The login itself is a cookie the page cannot read,
 * so the only way to know is to ask the server (GET /auth/me).
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false); // false until the first answer, so pages do not flash a login form

  const refresh = useCallback(
    () =>
      api
        .me()
        .then((r) => setUser(r.user || null))
        .catch(() => setUser(null))
        .finally(() => setReady(true)),
    []
  );
  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email, password, remember, code) => {
    const r = await api.login(email, password, remember, code);
    setUser(r.user);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, refresh, login, logout }), [user, ready, refresh, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
