import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { UserRole } from '../domain/entities/types';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  barberId?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

export const AUTH_TOKEN_KEY = 'barberia_auth_token_v1';
const AuthContext = createContext<AuthContextValue | null>(null);

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => getStoredAuthToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(getStoredAuthToken()));

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    if (token === 'static-demo-token') {
      setUser({
        id: 'usr-admin-demo',
        email: 'admin@barberiaelclasico.co',
        name: 'Administrador Principal',
        role: 'admin',
      });
      setLoading(false);
      return;
    }

    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) throw new TypeError('API_UNAVAILABLE');
        if (!res.ok) throw new Error('INVALID_TOKEN');
        const data = await res.json();
        setUser(data.user);
      })
      .catch((err) => {
        if (err instanceof TypeError) {
          setUser({
            id: 'usr-admin-demo',
            email: 'admin@barberiaelclasico.co',
            name: 'Administrador Principal',
            role: 'admin',
          });
        } else {
          logout();
        }
      })
      .finally(() => setLoading(false));
  }, [token, logout]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const isStatic = import.meta.env.VITE_STATIC_MODE === 'true';

    const fallbackDemoLogin = (): AuthUser => {
      if (
        email.trim().toLowerCase() === 'admin@barberiaelclasico.co' &&
        password === 'Admin123*'
      ) {
        const demoUser: AuthUser = {
          id: 'usr-admin-demo',
          email: 'admin@barberiaelclasico.co',
          name: 'Administrador Principal',
          role: 'admin',
        };
        localStorage.setItem(AUTH_TOKEN_KEY, 'static-demo-token');
        setToken('static-demo-token');
        setUser(demoUser);
        return demoUser;
      }
      throw new Error('Credenciales inválidas.');
    };

    if (isStatic) return fallbackDemoLogin();

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        return fallbackDemoLogin();
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Credenciales inválidas.');
      }
      localStorage.setItem(AUTH_TOKEN_KEY, data.token);
      setToken(data.token);
      setUser(data.user);
      return data.user as AuthUser;
    } catch (err) {
      if (err instanceof TypeError) {
        return fallbackDemoLogin();
      }
      throw err;
    }
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<void> => {
      if (!token || token === 'static-demo-token') {
        throw new Error('El cambio de contraseña requiere el servidor backend con base de datos.');
      }
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo cambiar la contraseña.');
      }
    },
    [token]
  );

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, changePassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
