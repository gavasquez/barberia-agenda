import React, { useCallback, useEffect, useState } from 'react';
import {
  Cake,
  IdCard,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Scissors,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import { useAuth } from '../../context/AuthContext';
import type { BusinessConfig, ClientProfile } from '../../domain/entities/types';
import { buildWhatsAppUrl, formatCOP, formatFullDate } from '../../shared/utils/format';

interface Props {
  business: BusinessConfig;
  onNotify?: (msg: string) => void;
}

const EMPTY_FORM = {
  documentType: 'CC',
  documentNumber: '',
  name: '',
  phone: '',
  email: '',
  birthDate: '',
  address: '',
  preferredStyle: '',
  notes: '',
};

export function ClientsModule({ business, onNotify }: Props) {
  const { bookingService } = useAppServices();
  const { token, user } = useAuth();
  const [clients, setClients] = useState<ClientProfile[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isStaticDemo, setIsStaticDemo] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      if (token && token !== 'static-demo-token') {
        const res = await fetch('/api/clients', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json') && res.ok) {
          const data = await res.json();
          setClients(data.clients || []);
          setIsStaticDemo(false);
          return;
        }
      }
      // Static fallback from appointments
      setIsStaticDemo(true);
      const summary = await bookingService.getClientDirectory();
      setClients(
        summary.map((s) => ({
          id: s.phone,
          documentType: 'CC',
          documentNumber: '',
          name: s.name,
          phone: s.phone,
          email: '',
          birthDate: '',
          address: '',
          preferredStyle: '',
          notes: '',
          totalVisits: s.totalVisits,
          confirmedVisits: s.confirmedVisits,
          totalSpent: s.totalSpent,
          lastVisitDate: s.lastVisitDate,
          preferredBarber: s.preferredBarber,
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [token, bookingService]);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (c: ClientProfile) => {
    setEditingId(c.id);
    setForm({
      documentType: c.documentType || 'CC',
      documentNumber: c.documentNumber || '',
      name: c.name || '',
      phone: c.phone || '',
      email: c.email || '',
      birthDate: c.birthDate || '',
      address: c.address || '',
      preferredStyle: c.preferredStyle || '',
      notes: c.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || token === 'static-demo-token') {
      setFormError('Guardar clientes requiere el backend con base de datos.');
      return;
    }
    setFormError('');
    setSaving(true);
    try {
      const url = editingId ? `/api/clients/${editingId}` : '/api/clients';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || 'No se pudo guardar el cliente.');
        return;
      }
      setModalOpen(false);
      onNotify?.(editingId ? 'Cliente actualizado' : 'Cliente registrado');
      await loadClients();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: ClientProfile) => {
    if (!token || token === 'static-demo-token') return;
    const res = await fetch(`/api/clients/${c.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onNotify?.('Cliente eliminado');
      await loadClients();
    }
  };

  const filtered = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.documentNumber || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-500" />
            Directorio CRM de clientes ({clients.length})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Registro por documento, historial de citas y preferencias de corte.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar documento, nombre o teléfono..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
          </div>
          {!isStaticDemo && (
            <button
              type="button"
              onClick={openCreateModal}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Nuevo cliente
            </button>
          )}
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
              key={client.id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-zinc-900 dark:text-white text-sm truncate">
                      {client.name}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                      {client.phone}
                    </div>
                    {client.documentNumber && (
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 font-mono inline-flex items-center gap-1 mt-0.5">
                        <IdCard className="w-3 h-3" />
                        {client.documentType || 'CC'} {client.documentNumber}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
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
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                    {!isStaticDemo && (
                      <button
                        type="button"
                        onClick={() => openEditModal(client)}
                        className="p-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                        title="Editar datos del cliente"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!isStaticDemo && user?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => handleDelete(client)}
                        className="p-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 cursor-pointer"
                        title="Eliminar cliente"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Extra CRM details */}
                <div className="space-y-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                  {client.email && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3 h-3 text-amber-500 shrink-0" />
                      <span className="truncate">{client.email}</span>
                    </div>
                  )}
                  {client.preferredStyle && (
                    <div className="flex items-center gap-1.5">
                      <Scissors className="w-3 h-3 text-amber-500 shrink-0" />
                      <span className="truncate">Estilo: {client.preferredStyle}</span>
                    </div>
                  )}
                  {client.birthDate && (
                    <div className="flex items-center gap-1.5">
                      <Cake className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>Cumpleaños: {client.birthDate}</span>
                    </div>
                  )}
                  {client.address && (
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3 h-3 text-amber-500 shrink-0" />
                      <span className="truncate">{client.address}</span>
                    </div>
                  )}
                  {client.notes && (
                    <p className="text-[11px] italic text-zinc-500 pt-0.5 line-clamp-2">
                      “{client.notes}”
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                  <div>
                    <div className="text-[11px] text-zinc-500">Citas agendadas</div>
                    <div className="font-extrabold text-zinc-900 dark:text-zinc-100">
                      {client.confirmedVisits}{' '}
                      <span className="text-[10px] font-normal text-zinc-500">
                        ({client.totalVisits} total)
                      </span>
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
                  <span className="capitalize">
                    {client.lastVisitDate ? formatFullDate(client.lastVisitDate) : 'Sin citas aún'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT CLIENT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-3.5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-zinc-900 dark:text-white text-base">
                {editingId ? 'Editar ficha del cliente' : 'Registrar nuevo cliente'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2 font-semibold">
                {formError}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Tipo de documento
                </label>
                <select
                  value={form.documentType}
                  onChange={(e) => setForm({ ...form, documentType: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                >
                  <option value="CC">C.C. (Cédula de ciudadanía)</option>
                  <option value="TI">T.I. (Tarjeta de identidad)</option>
                  <option value="CE">C.E. (Cédula de extranjería)</option>
                  <option value="PAS">Pasaporte</option>
                  <option value="NIT">NIT</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Número de documento
                </label>
                <input
                  type="text"
                  value={form.documentNumber}
                  onChange={(e) => setForm({ ...form, documentNumber: e.target.value })}
                  placeholder="Ej: 1075123456"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ej: Juan Pérez"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  WhatsApp / Teléfono *
                </label>
                <input
                  type="tel"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Ej: 3105551234"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="cliente@correo.com"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Fecha de nacimiento
                </label>
                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Dirección / Barrio
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Ej: Barrio Altico"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Corte o estilo preferido
              </label>
              <input
                type="text"
                value={form.preferredStyle}
                onChange={(e) => setForm({ ...form, preferredStyle: e.target.value })}
                placeholder="Ej: Degradado bajo con navaja y barba perfilada"
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Observaciones / Notas
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Alergias, bebida favorita, notas internas..."
                className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Registrar cliente'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
