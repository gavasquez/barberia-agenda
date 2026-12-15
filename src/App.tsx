import React, { useCallback, useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { useAppServices } from './context/AppServicesContext';
import type { AppConfigSnapshot } from './domain/entities/types';
import { AdminDashboard } from './modules/admin/AdminDashboard';
import { BookingPage } from './modules/booking/BookingPage';
import { Footer } from './shared/components/Footer';
import { Navbar } from './shared/components/Navbar';

export default function App() {
  const { configService, realtimeClient } = useAppServices();
  const [mode, setMode] = useState<'client' | 'admin'>('client');
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [config, setConfig] = useState<AppConfigSnapshot | null>(null);
  const [loading, setLoading] = useState(true);

  const loadConfig = useCallback(async () => {
    try {
      const snapshot = await configService.getConfig();
      setConfig(snapshot);
      if (snapshot.business?.name) {
        document.title = `${snapshot.business.name} — Agendamiento`;
      }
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
    if (adminUnlocked || !config?.business?.adminPin) {
      setMode('admin');
    } else {
      setPinInput('');
      setPinError('');
      setPinModalOpen(true);
    }
  };

  const handleVerifyPin = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = config?.business?.adminPin || '1234';
    if (pinInput.trim() === expected) {
      setAdminUnlocked(true);
      setPinModalOpen(false);
      setMode('admin');
    } else {
      setPinError('PIN incorrecto. Por defecto es 1234.');
    }
  };

  if (loading || !config) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 dark:bg-zinc-950 text-zinc-500 text-sm">
        Cargando sistema de agendamiento...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      <Navbar
        businessName={config.business.name}
        mode={mode}
        onSelectClient={() => setMode('client')}
        onSelectAdmin={handleOpenAdmin}
      />

      <main className="flex-1 w-full">
        {mode === 'client' ? (
          <BookingPage config={config} onBookingCreated={loadConfig} />
        ) : (
          <AdminDashboard config={config} onConfigChanged={loadConfig} />
        )}
      </main>

      <Footer business={config.business} />

      {pinModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleVerifyPin}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-xs w-full p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center gap-2 font-bold text-zinc-900 dark:text-white text-sm">
              <Lock className="w-4 h-4 text-amber-500" />
              Acceso al Panel Administrador
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Ingresa el PIN de administrador (por defecto <strong>1234</strong>).
            </p>
            <input
              type="password"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="PIN"
              className="w-full px-3 py-2.5 text-center font-mono tracking-widest text-base border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            {pinError && <div className="text-xs text-rose-500 font-medium">{pinError}</div>}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="flex-1 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold cursor-pointer"
              >
                Entrar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
