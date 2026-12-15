import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useAppServices } from '../../../context/AppServicesContext';
import type { Appointment, BusinessConfig } from '../../../domain/entities/types';
import { formatFullDate, formatTime12h } from '../../../shared/utils/format';

interface Props {
  business: BusinessConfig;
  onClose: () => void;
  onCancelled: () => void;
}

export function BookingLookupModal({ business, onClose, onCancelled }: Props) {
  const { bookingService } = useAppServices();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Appointment[] | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const list = await bookingService.listAppointments({ query: query.trim() });
      setResults(list);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id: string) => {
    await bookingService.cancelBooking(id, business);
    setResults((prev) =>
      prev ? prev.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a)) : prev
    );
    onCancelled();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">Consultar o cancelar cita</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Código (BC-101), documento o WhatsApp"
            className="flex-1 px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-sm font-bold cursor-pointer"
          >
            Buscar
          </button>
        </form>

        {results !== null && (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {results.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-4">
                No encontramos citas con ese dato.
              </p>
            ) : (
              results.map((apt) => (
                <div
                  key={apt.id}
                  className="border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 text-xs flex items-center justify-between gap-2 bg-zinc-50 dark:bg-zinc-950/60"
                >
                  <div>
                    <div className="font-bold text-zinc-900 dark:text-zinc-100">
                      {apt.serviceName}{' '}
                      <span className="font-mono text-zinc-400">({apt.code})</span>
                    </div>
                    <div className="text-zinc-600 dark:text-zinc-400 capitalize mt-0.5">
                      {formatFullDate(apt.date)} · {formatTime12h(apt.time)} · {apt.barberName}
                    </div>
                    <div className="mt-1">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          apt.status === 'cancelled'
                            ? 'bg-rose-500/15 text-rose-500'
                            : apt.status === 'pre_confirmed'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-emerald-500/15 text-emerald-500'
                        }`}
                      >
                        {apt.status === 'cancelled'
                          ? 'Cancelada'
                          : apt.status === 'pre_confirmed'
                          ? 'Pre-confirmada (Pend. abono)'
                          : apt.status === 'completed'
                          ? 'Atendida'
                          : 'Confirmada'}
                      </span>
                    </div>
                  </div>
                  {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => handleCancel(apt.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
