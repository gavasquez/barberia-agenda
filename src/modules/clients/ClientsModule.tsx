import React, { useEffect, useState } from 'react';
import { MessageCircle, Search, Users } from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import type { BusinessConfig, ClientSummary } from '../../domain/entities/types';
import { buildWhatsAppUrl, formatCOP, formatFullDate } from '../../shared/utils/format';

interface Props {
  business: BusinessConfig;
}

export function ClientsModule({ business }: Props) {
  const { bookingService } = useAppServices();
  const [clients, setClients] = useState<ClientSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    bookingService
      .getClientDirectory()
      .then(setClients)
      .finally(() => setLoading(false));
  }, [bookingService]);

  const filtered = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-500" />
            Directorio e historial de clientes ({clients.length})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Consolidado automáticamente a partir de las reservas registradas.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nombre o teléfono..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-zinc-400">Cargando clientes...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center text-sm text-zinc-500">
          No hay clientes que coincidan con tu búsqueda.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((client) => (
            <div
              key={client.phone}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-bold text-zinc-900 dark:text-white text-sm truncate">
                    {client.name}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                    {client.phone}
                  </div>
                </div>
                <a
                  href={buildWhatsAppUrl(
                    client.phone,
                    `Hola ${client.name}, te saludamos de ${business.name}. ¿Deseas agendar tu próximo corte?`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400"
                  title="Escribir por WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                </a>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                <div>
                  <div className="text-[11px] text-zinc-500">Visitas</div>
                  <div className="font-extrabold text-zinc-900 dark:text-zinc-100">
                    {client.confirmedVisits} / {client.totalVisits}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">Total facturado</div>
                  <div className="font-extrabold text-amber-600 dark:text-amber-400">
                    {formatCOP(client.totalSpent)}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex justify-between pt-1">
                <span>Barbero fav: {client.preferredBarber}</span>
                <span className="capitalize">{formatFullDate(client.lastVisitDate)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
