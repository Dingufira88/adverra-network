import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, clearToken, getToken, setToken } from './api';

export type Role = 'admin' | 'advertiser' | 'creator' | 'publisher';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'pending' | 'suspended' | 'rejected';
  avatar_color?: string;
  created_at?: string;
  profile?: any;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: Record<string, any>) => Promise<AuthUser>;
  logout: () => void;
  refresh: () => Promise<void>;
  setUser: (user: AuthUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!getToken()) { setLoading(false); return; }
    api.get('/auth/me')
      .then((d) => { if (active) setUser(d.user); })
      .catch(() => { clearToken(); if (active) setUser(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const login = async (email: string, password: string) => {
    const d = await api.post('/auth/login', { email, password }, { auth: false });
    setToken(d.token);
    setUser(d.user);
    return d.user as AuthUser;
  };

  const register = async (payload: Record<string, any>) => {
    const d = await api.post('/auth/register', payload, { auth: false });
    setToken(d.token);
    setUser(d.user);
    return d.user as AuthUser;
  };

  const logout = () => {
    clearToken();
    setUser(null);
  };

  const refresh = async () => {
    try {
      const d = await api.get('/auth/me');
      setUser(d.user);
    } catch { /* handled globally */ }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function roleHome(role?: Role | string | null) {
  switch (role) {
    case 'admin': return '/admin';
    case 'advertiser': return '/advertiser';
    case 'creator': return '/creator';
    case 'publisher': return '/publisher';
    default: return '/login';
  }
}

export function roleLabel(role?: Role | string | null) {
  switch (role) {
    case 'admin': return 'Platform admin';
    case 'advertiser': return 'Advertiser';
    case 'creator': return 'Creator';
    case 'publisher': return 'Publisher';
    default: return 'Member';
  }
}
