import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiClient, getStoredToken, setStoredToken } from '../services/apiClient.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    let active = true;
    if (!token) {
      setUser(null);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    apiClient
      .get('/auth/me', { token })
      .then((res) => {
        if (active) {
          setUser(res?.user || null);
        }
      })
      .catch((err) => {
        if (active && err?.status === 401) {
          setStoredToken('');
          setToken('');
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  const value = useMemo(
    () => ({
      token,
      user,
      loading,
      isAuthenticated: Boolean(token && user),
      setSession: ({ token: nextToken, user: nextUser }) => {
        setStoredToken(nextToken || '');
        setToken(nextToken || '');
        setUser(nextUser || null);
      },
      clearSession: () => {
        setStoredToken('');
        setToken('');
        setUser(null);
      },
    }),
    [token, user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
