import React, { useState, useEffect, useCallback } from 'react';
import { Scissors, Smartphone, LayoutDashboard, RotateCcw } from 'lucide-react';
import { api } from './utils/format';
import ClientBookingView from './components/ClientBookingView';
import BarberAdminView from './components/BarberAdminView';

export default function App() {
  const [mode, setMode] = useState('client'); // 'client' | 'admin'
  const [config, setConfig] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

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

  const handleResetDemo = async () => {
    await api('/api/reset-demo', { method: 'POST' });
    await loadConfig();
    setRefreshTrigger((n) => n + 1);
  };

  if (!config) {
    return (
      <div className="min-h-screen flex items-center justify-center text-stone-500 text-sm">
        Cargando agenda...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Top Demo Switcher Bar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-stone-200">
        <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-stone-900 text-amber-400 flex items-center justify-center shrink-0">
              <Scissors className="w-4 h-4" />
            </div>
            <div className="leading-tight truncate">
              <div className="text-xs font-extrabold text-stone-900 truncate">
                {config.business.name}
              </div>
              <div className="text-[10px] text-stone-500">Prototipo de agendamiento</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
                <Smartphone className="w-3.5 h-3.5" />
                <span>Cliente</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('admin')}
                className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition cursor-pointer ${
                  mode === 'admin'
                    ? 'bg-stone-900 text-amber-400 shadow-xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Peluquero</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reiniciar datos de demo"
              className="p-2 rounded-xl border border-stone-200 hover:bg-stone-100 text-stone-500 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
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
    </div>
  );
}
