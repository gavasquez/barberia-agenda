import React, { useState } from 'react';
import { Home, MapPin, MessageCircle, X } from 'lucide-react';
import { useAppServices } from '../../../context/AppServicesContext';
import {
  APPOINTMENT_STATUS_META,
  isInactiveAppointmentStatus,
  type Appointment,
  type BusinessConfig,
} from '../../../domain/entities/types';
import { formatCOP, formatFullDate, formatTime12h } from '../../../shared/utils/format';

interface Props {
  business: BusinessConfig;
  onClose: () => void;
  onCancelled?: () => void;
}

export function BookingLookupModal({ business, onClose }: Props) {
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

  const buildWhatsappChangeUrl = (apt: Appointment) => {
    const cleanPhone = (business.whatsapp || '').replace(/\D/g, '');
    const text = encodeURIComponent(
      `Hola ${business.name}, deseo solicitar un cambio o cancelación para mi cita ${apt.code} (${apt.serviceName} el ${formatFullDate(apt.date)} a las ${formatTime12h(apt.time)} con ${apt.barberName}).`
    );
    return cleanPhone ? `https://wa.me/${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-zinc-900 dark:text-zinc-100">Consultar mi cita</h3>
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
              results.map((apt) => {
                const meta = APPOINTMENT_STATUS_META[apt.status] || {
                  label: apt.status,
                  shortLabel: apt.status,
                  badgeClass: 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600',
                };
                const canRequestChange =
                  !isInactiveAppointmentStatus(apt.status) && apt.status !== 'completed';
                return (
                  <div
                    key={apt.id}
                    className="border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 text-xs flex flex-wrap items-center justify-between gap-2 bg-zinc-50 dark:bg-zinc-950/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-zinc-900 dark:text-zinc-100 flex flex-wrap items-center gap-1.5">
                        <span>{apt.serviceName}</span>
                        <span className="font-mono text-zinc-400">({apt.code})</span>
                        {apt.serviceType === 'home' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-600 dark:text-sky-400">
                            <Home className="w-2.5 h-2.5" />
                            A domicilio
                          </span>
                        )}
                      </div>
                      <div className="text-zinc-600 dark:text-zinc-400 capitalize mt-0.5">
                        {formatFullDate(apt.date)} · {formatTime12h(apt.time)} · {apt.barberName} ·{' '}
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          {formatCOP(apt.price)}
                        </span>
                      </div>
                      {apt.serviceType === 'home' && apt.homeAddress && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-sky-700 dark:text-sky-300">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="break-words">{apt.homeAddress}</span>
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(apt.homeAddress)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline font-bold"
                          >
                            Ver mapa
                          </a>
                        </div>
                      )}
                      <div className="mt-1">
                        <span className={`px-2 py-0.5 rounded-full font-semibold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </div>
                    </div>
                    {canRequestChange && (
                      <a
                        href={buildWhatsappChangeUrl(apt)}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 font-semibold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        WhatsApp
                      </a>
                    )}
                  </div>
                );
              })
            )}
            {results.length > 0 && (
              <p className="text-[11px] text-zinc-500 text-center pt-1">
                Para cancelar o reprogramar tu cita, comunícate directamente con tu barbero por WhatsApp.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
