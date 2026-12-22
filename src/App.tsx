import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { useAppServices } from './context/AppServicesContext';
import { useAuth } from './context/AuthContext';
import type { AppConfigSnapshot } from './domain/entities/types';
import { AdminDashboard } from './modules/admin/AdminDashboard';
import { BookingPage } from './modules/booking/BookingPage';
import { BarberLoader } from './shared/components/BarberLoader';
import { Footer } from './shared/components/Footer';
import { Navbar } from './shared/components/Navbar';

const DEFAULT_LOGO_URL = `${import.meta.env.BASE_URL}barber-logo.svg`;
const MODE_STORAGE_KEY = 'barberia_ui_mode_v1';
const TAB_STORAGE_KEY = 'barberia_admin_tab_v1';

function getStoredMode(): 'client' | 'admin' {
  try {
    return localStorage.getItem(MODE_STORAGE_KEY) === 'admin' ? 'admin' : 'client';
  } catch {
    return 'client';
  }
}

function applyFavicon(href: string) {
  let link = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
  if (href.endsWith('.svg') || href.startsWith('data:image/svg')) {
    link.type = 'image/svg+xml';
  } else if (href.startsWith('data:image/png') || href.toLowerCase().includes('.png')) {
    link.type = 'image/png';
  } else {
    link.removeAttribute('type');
  }
}

export default function App() {
  const { configService, realtimeClient } = useAppServices();
  const { user, loading: authLoading, login, logout } = useAuth();
  const [mode, setModeState] = useState<'client' | 'admin'>(() => getStoredMode());

  const setMode = useCallback((next: 'client' | 'admin') => {
    setModeState(next);
    try {
      localStorage.setItem(MODE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [config, setConfig] = useState<AppConfigSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const loadConfig = useCallback(async () => {
    try {
      const snapshot = await configService.getConfig();
      setConfig(snapshot);
      if (snapshot.business?.name) {
        document.title = `${snapshot.business.name} — Agendamiento`;
      }
      applyFavicon(snapshot.business?.logoUrl?.trim() || DEFAULT_LOGO_URL);
    } finally {
      setLoading(false);
    }
  }, [configService]);

  useEffect(() => {
    loadConfig();
    return realtimeClient.onConfigUpdate(() => {
      loadConfig();
    });
  }, [loadConfig, realtimeClient]);

  const handleOpenAdmin = () => {
    if (user) {
      setMode('admin');
    } else {
      setAuthError('');
      setPasswordInput('');
      setLoginModalOpen(true);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmittingAuth(true);
    try {
      await login(emailInput, passwordInput);
      setLoginModalOpen(false);
      setPasswordInput('');
      setMode('admin');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Credenciales inválidas.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user && mode === 'admin') {
      setMode('client');
    }
  }, [authLoading, user, mode, setMode]);

  const handleLogout = () => {
    logout();
    try {
      localStorage.removeItem(TAB_STORAGE_KEY);
    } catch {
      // ignore
    }
    setMode('client');
  };

  if (loading || !config || (mode === 'admin' && authLoading)) {
    return (
      <BarberLoader
        fullScreen
        label="Preparando tu barbería..."
        sublabel="Cargando horarios y disponibilidad en tiempo real"
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      <Navbar
        businessName={config.business.name}
        logoUrl={config.business.logoUrl}
        mode={mode}
        onSelectClient={() => setMode('client')}
        onSelectAdmin={handleOpenAdmin}
      />

      <main className="flex-1 w-full">
        {mode === 'client' || !user ? (
          <BookingPage config={config} onBookingCreated={loadConfig} />
        ) : (
          <AdminDashboard
            config={config}
            onConfigChanged={loadConfig}
            onLogout={handleLogout}
          />
        )}
      </main>

      <Footer business={config.business} />

      {loginModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleLoginSubmit}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4"
          >
            <div>
              <div className="flex items-center gap-2 font-extrabold text-zinc-900 dark:text-white text-base">
                <Lock className="w-4 h-4 text-amber-500" />
                Iniciar sesión — Panel Admin
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Ingresa tu correo y contraseña autorizados.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    autoFocus
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="admin@barberiaelclasico.co"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>

            {authError && (
              <div className="text-xs text-rose-500 font-semibold bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
                {authError}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingAuth}
                className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {submittingAuth ? 'Verificando...' : 'Entrar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
