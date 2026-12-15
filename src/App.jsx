import React, { useState, useEffect, useCallback } from 'react';
import { Scissors, Calendar, LayoutDashboard, Lock, X } from 'lucide-react';
import { api } from './utils/format';
import ClientBookingView from './components/ClientBookingView';
import BarberAdminView from './components/BarberAdminView';

export default function App() {
  const [mode, setMode] = useState('client'); // 'client' | 'admin'
  const [config, setConfig] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Admin PIN modal
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const loadConfig = useCallback(async () => {
    try {
      const res = await api('/api/config');
      setConfig(res);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleOpenAdmin = () => {
    const requiredPin = (config?.business?.adminPin || '').trim();
    if (!requiredPin || adminUnlocked) {
      setMode('admin');
    } else {
      setPinInput('');
      setPinError('');
      setShowPinModal(true);
    }
  };

  const handlePinSubmit = (e) => {
    e.preventDefault();
    const requiredPin = (config?.business?.adminPin || '').trim();
    if (pinInput.trim() === requiredPin) {
      setAdminUnlocked(true);
      setShowPinModal(false);
      setMode('admin');
    } else {
      setPinError('PIN incorrecto. Verifica e intenta de nuevo.');
    }
  };

  if (!config) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-500 text-sm">
        Cargando sistema de agendamiento...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100/70">
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-stone-200">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMode('client')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-stone-900 text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
              <Scissors className="w-4 h-4" />
            </div>
            <div className="leading-tight truncate">
              <div className="text-sm font-extrabold text-stone-900 truncate">
                {config.business.name}
              </div>
              <div className="text-[11px] text-stone-500 truncate">Sistema de agendamiento</div>
            </div>
          </button>

          <div className="inline-flex rounded-xl bg-stone-100 p-0.5 border border-stone-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode('client')}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'client'
                  ? 'bg-stone-900 text-amber-400 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Reservar</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAdmin}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'admin'
                  ? 'bg-stone-900 text-amber-400 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Panel Admin</span>
            </button>
          </div>
        </div>
      </header>

      <main className="px-4 pt-5">
        {mode === 'client' ? (
          <ClientBookingView
            config={config}
            onBookingCreated={() => setRefreshTrigger((n) => n + 1)}
          />
        ) : (
          <BarberAdminView
            config={config}
            onConfigUpdated={loadConfig}
            refreshTrigger={refreshTrigger}
          />
        )}
      </main>

      {/* Admin PIN Gate Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handlePinSubmit}
            className="bg-white rounded-2xl max-w-xs w-full p-5 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-stone-900 text-sm">
                <Lock className="w-4 h-4 text-amber-600" />
                Acceso Administrador
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Ingresa el PIN de administrador
              </label>
              <input
                type="password"
                autoFocus
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="PIN (por defecto: 1234)"
                className="w-full px-3 py-2.5 text-center tracking-widest font-mono text-base border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              {pinError && <p className="text-xs text-rose-600 mt-1.5">{pinError}</p>}
              <p className="text-[11px] text-stone-400 mt-1.5 text-center">
                PIN inicial configurable: <strong>1234</strong>
              </p>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-sm font-bold cursor-pointer"
            >
              Ingresar al panel
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
