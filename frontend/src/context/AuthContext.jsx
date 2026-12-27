import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getToken, setToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api('/auth/me');
      setUser(data.user);
    } catch {
      setToken('');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
    const onUnauthorized = () => setUser(null);
    window.addEventListener('factoryiq:unauthorized', onUnauthorized);
    return () => window.removeEventListener('factoryiq:unauthorized', onUnauthorized);
  }, [loadMe]);

  const login = async (email, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const data = await api('/auth/register', { method: 'POST', body: payload });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch {}
    setToken('');
    setUser(null);
  };

  const isInternal = user ? user.access_level !== 'Customer' : false;
  const isAdmin = user?.access_level === 'Administrator';
  const isManagerOrAdmin = user?.access_level === 'Administrator' || user?.access_level === 'Manager';

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser: loadMe, isInternal, isAdmin, isManagerOrAdmin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
