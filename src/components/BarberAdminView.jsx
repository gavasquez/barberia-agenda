import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Clock,
  DollarSign,
  Users,
  Check,
  X,
  MessageCircle,
  Plus,
  Lock,
  Unlock,
  Image as ImageIcon,
  Settings,
  Trash2,
  Ban,
} from 'lucide-react';
import {
  api,
  formatCOP,
  formatFullDate,
  formatShortDay,
  formatDayNumber,
  formatTime12h,
  buildWhatsAppUrl,
} from '../utils/format';
import AvailabilityImageGenerator from './AvailabilityImageGenerator';

const STATUS_META = {
  pending: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-800' },
  confirmed: { label: 'Confirmada', cls: 'bg-emerald-100 text-emerald-800' },
  completed: { label: 'Completada', cls: 'bg-stone-200 text-stone-700' },
  cancelled: { label: 'Cancelada', cls: 'bg-rose-100 text-rose-700' },
};

export default function BarberAdminView({ config, onConfigUpdated, refreshTrigger }) {
  const { business, services, today } = config;
  const [tab, setTab] = useState('agenda'); // agenda | image | blocks | settings
  const [selectedDate, setSelectedDate] = useState(today);
  const [days, setDays] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [daySlots, setDaySlots] = useState(null);

  // Manual appointment modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    serviceId: services[0]?.id || '',
    time: '',
    clientName: '',
    clientPhone: '',
    notes: '',
  });
  const [manualError, setManualError] = useState('');

  // Business settings form
  const [bizForm, setBizForm] = useState(business);
  const [savedMsg, setSavedMsg] = useState('');
  const [newService, setNewService] = useState({
    name: '',
    description: '',
    duration: 30,
    price: 20000,
  });

  useEffect(() => {
    setBizForm(business);
  }, [business]);

  const loadAll = useCallback(async () => {
    try {
      const [daysRes, aptsRes, slotsRes] = await Promise.all([
        api('/api/availability/days?days=14'),
        api(`/api/appointments?date=${encodeURIComponent(selectedDate)}`),
        api(`/api/availability?date=${encodeURIComponent(selectedDate)}`),
      ]);
      setDays(daysRes.days);
      setAppointments(aptsRes.appointments);
      setDaySlots(slotsRes);
    } catch {
      // ignore
    }
  }, [selectedDate]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshTrigger]);

  const handleStatusChange = async (id, status) => {
    await api(`/api/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    loadAll();
  };

  const handleToggleBlock = async (time) => {
    await api('/api/blocks/toggle', {
      method: 'POST',
      body: JSON.stringify({ date: selectedDate, time }),
    });
    loadAll();
  };

  const handleToggleClosedDay = async () => {
    await api('/api/blocks/day', {
      method: 'POST',
      body: JSON.stringify({ date: selectedDate }),
    });
    loadAll();
  };

  const handleCreateManual = async (e) => {
    e.preventDefault();
    setManualError('');
    try {
      await api('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          date: selectedDate,
          ...manualForm,
          status: 'confirmed',
        }),
      });
      setShowManualModal(false);
      setManualForm({
        serviceId: services[0]?.id || '',
        time: '',
        clientName: '',
        clientPhone: '',
        notes: '',
      });
      loadAll();
    } catch (err) {
      setManualError(err.message);
    }
  };

  const handleSaveBusiness = async (e) => {
    e.preventDefault();
    await api('/api/config', {
      method: 'PUT',
      body: JSON.stringify(bizForm),
    });
    setSavedMsg('Cambios guardados');
    setTimeout(() => setSavedMsg(''), 2000);
    onConfigUpdated();
    loadAll();
  };

  const handleAddService = async (e) => {
    e.preventDefault();
    if (!newService.name.trim()) return;
    await api('/api/services', {
      method: 'POST',
      body: JSON.stringify(newService),
    });
    setNewService({ name: '', description: '', duration: 30, price: 20000 });
    onConfigUpdated();
  };

  const handleDeleteService = async (id) => {
    await api(`/api/services/${id}`, { method: 'DELETE' });
    onConfigUpdated();
  };

  const activeAppointments = appointments.filter((a) => a.status !== 'cancelled');
  const estimatedRevenue = activeAppointments.reduce((sum, a) => sum + (a.price || 0), 0);
  const availableSlotsList = (daySlots?.slots || []).filter((s) => s.status === 'available');

  return (
    <div className="max-w-4xl mx-auto pb-16 space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>Citas del día</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1">
            {activeAppointments.length}
          </div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>Ingreso estimado</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-stone-900 mt-1">
            {formatCOP(estimatedRevenue)}
          </div>
        </div>
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>Cupos libres</span>
            <Clock className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1">
            {daySlots?.isClosedDay ? 0 : availableSlotsList.length}
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar bg-stone-200/70 p-1 rounded-2xl">
        {[
          { id: 'agenda', label: 'Agenda', icon: Calendar },
          { id: 'image', label: 'Imagen para estados', icon: ImageIcon },
          { id: 'blocks', label: 'Bloquear horarios', icon: Lock },
          { id: 'settings', label: 'Servicios y negocio', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 min-w-fit px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                active
                  ? 'bg-stone-900 text-amber-400 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Day strip for agenda & blocks */}
      {(tab === 'agenda' || tab === 'blocks') && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {days.map((d) => {
            const isSelected = d.date === selectedDate;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => setSelectedDate(d.date)}
                className={`shrink-0 w-[70px] rounded-2xl py-2 px-2 border text-center transition cursor-pointer ${
                  isSelected
                    ? 'bg-stone-900 text-white border-stone-900 shadow-sm'
                    : 'bg-white text-stone-800 border-stone-200 hover:border-amber-400'
                }`}
              >
                <div
                  className={`text-[11px] font-medium ${
                    isSelected ? 'text-amber-400' : 'text-stone-500'
                  }`}
                >
                  {formatShortDay(d.date, today)}
                </div>
                <div className="text-base font-bold">{formatDayNumber(d.date)}</div>
                <div
                  className={`text-[10px] font-semibold mt-0.5 ${
                    d.isClosedDay
                      ? 'text-rose-500'
                      : isSelected
                      ? 'text-stone-300'
                      : 'text-stone-500'
                  }`}
                >
                  {d.isClosedDay ? 'Cerrado' : `${d.bookedCount} citas`}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 1: AGENDA */}
      {tab === 'agenda' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-stone-900 capitalize">
              {formatFullDate(selectedDate)}
            </h2>
            <button
              type="button"
              onClick={() => {
                setManualForm((prev) => ({
                  ...prev,
                  serviceId: services[0]?.id || '',
                  time: availableSlotsList[0]?.time || '',
                }));
                setManualError('');
                setShowManualModal(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Cita manual
            </button>
          </div>

          {appointments.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center">
              <p className="text-sm font-semibold text-stone-700">
                No hay citas agendadas para este día
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Comparte el enlace de reservas o genera la imagen de cupos para tus estados.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {appointments.map((apt) => {
                const meta = STATUS_META[apt.status] || STATUS_META.pending;
                const reminderUrl = buildWhatsAppUrl(
                  apt.clientPhone,
                  `Hola ${apt.clientName}, te recordamos tu cita en *${business.name}* hoy ${formatFullDate(apt.date)} a las *${formatTime12h(apt.time)}* (${apt.serviceName}). ¡Te esperamos!`
                );
                return (
                  <div
                    key={apt.id}
                    className={`bg-white border rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      apt.status === 'cancelled'
                        ? 'border-stone-200 opacity-60'
                        : 'border-stone-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="bg-stone-900 text-amber-400 rounded-xl px-3 py-2 text-center shrink-0 min-w-[78px]">
                        <div className="text-xs font-extrabold">
                          {formatTime12h(apt.time)}
                        </div>
                        <div className="text-[10px] text-stone-300">
                          {apt.duration} min
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900 text-sm">
                            {apt.clientName}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.cls}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] font-mono text-stone-400">
                            {apt.code}
                          </span>
                        </div>
                        <div className="text-xs text-stone-600 mt-0.5">
                          {apt.serviceName} ·{' '}
                          <span className="font-semibold text-stone-900">
                            {formatCOP(apt.price)}
                          </span>{' '}
                          · {apt.clientPhone}
                        </div>
                        {apt.notes && (
                          <div className="text-xs text-amber-800 bg-amber-50 px-2 py-1 rounded-lg mt-1.5 inline-block">
                            Nota: {apt.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <a
                        href={reminderUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Recordar
                      </a>
                      {apt.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt.id, 'confirmed')}
                          className="px-2.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Confirmar
                        </button>
                      )}
                      {apt.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt.id, 'completed')}
                          className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Atendido
                        </button>
                      )}
                      {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt.id, 'cancelled')}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AVAILABILITY IMAGE GENERATOR */}
      {tab === 'image' && (
        <AvailabilityImageGenerator
          business={business}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          days={days}
        />
      )}

      {/* TAB 3: BLOCKS */}
      {tab === 'blocks' && daySlots && (
        <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 capitalize">
                Bloqueos — {formatFullDate(selectedDate)}
              </h2>
              <p className="text-xs text-stone-500">
                Toca cualquier hora libre para bloquearla (ej. diligencia o descanso). El cliente
                dejará de verla al instante.
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleClosedDay}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                daySlots.isClosedDay
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
              }`}
            >
              <Ban className="w-4 h-4" />
              {daySlots.isClosedDay ? 'Reabrir este día' : 'Cerrar día completo'}
            </button>
          </div>

          {daySlots.isClosedDay ? (
            <div className="py-8 text-center bg-stone-50 rounded-xl text-sm text-stone-600">
              Este día está marcado como <strong>Cerrado</strong>. Nadie podrá agendar.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {daySlots.slots.map((slot) => {
                const isBlocked = slot.status === 'blocked';
                const isBooked = slot.status === 'booked';
                const isLunch = slot.status === 'lunch';
                const canToggle = slot.status === 'available' || isBlocked;
                return (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!canToggle}
                    onClick={() => canToggle && handleToggleBlock(slot.time)}
                    className={`p-3 rounded-xl border text-left transition ${
                      isBooked
                        ? 'bg-amber-50 border-amber-200 text-amber-900 cursor-default'
                        : isLunch
                        ? 'bg-stone-100 border-stone-200 text-stone-500 cursor-default'
                        : isBlocked
                        ? 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100 cursor-pointer'
                        : 'bg-emerald-50/50 border-emerald-200 text-stone-800 hover:bg-emerald-100/70 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs">{slot.label}</span>
                      {isBlocked ? (
                        <Lock className="w-3.5 h-3.5 text-rose-600" />
                      ) : canToggle ? (
                        <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                      ) : null}
                    </div>
                    <div className="text-[11px] mt-1 truncate">
                      {isBooked
                        ? `Cita: ${slot.clientName}`
                        : isLunch
                        ? 'Almuerzo'
                        : isBlocked
                        ? 'Bloqueado (toca para abrir)'
                        : 'Disponible'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SETTINGS & SERVICES */}
      {tab === 'settings' && (
        <div className="grid md:grid-cols-2 gap-4">
          {/* Business info */}
          <form
            onSubmit={handleSaveBusiness}
            className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
          >
            <h2 className="text-sm font-bold text-stone-900">Datos de la barbería</h2>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Nombre del negocio
              </label>
              <input
                type="text"
                value={bizForm.name}
                onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Nombre del peluquero
              </label>
              <input
                type="text"
                value={bizForm.barberName}
                onChange={(e) => setBizForm({ ...bizForm, barberName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                WhatsApp (con código país, ej. 57310...)
              </label>
              <input
                type="text"
                value={bizForm.whatsapp}
                onChange={(e) => setBizForm({ ...bizForm, whatsapp: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Dirección
              </label>
              <input
                type="text"
                value={bizForm.address}
                onChange={(e) => setBizForm({ ...bizForm, address: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Apertura
                </label>
                <input
                  type="time"
                  value={bizForm.openTime}
                  onChange={(e) => setBizForm({ ...bizForm, openTime: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Cierre
                </label>
                <input
                  type="time"
                  value={bizForm.closeTime}
                  onChange={(e) => setBizForm({ ...bizForm, closeTime: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold cursor-pointer"
              >
                Guardar configuración
              </button>
              {savedMsg && (
                <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>
              )}
            </div>
          </form>

          {/* Services management */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-stone-900">Servicios y precios</h2>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {services.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between border border-stone-200 rounded-xl px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-stone-900">{s.name}</div>
                    <div className="text-stone-500">
                      {s.duration} min · {formatCOP(s.price)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteService(s.id)}
                    className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                    title="Eliminar servicio"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddService} className="pt-3 border-t border-stone-200 space-y-2">
              <div className="text-xs font-bold text-stone-700">Agregar nuevo servicio</div>
              <input
                type="text"
                required
                placeholder="Nombre (ej. Cejas con navaja)"
                value={newService.name}
                onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newService.duration}
                  onChange={(e) =>
                    setNewService({ ...newService, duration: Number(e.target.value) })
                  }
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl bg-white"
                >
                  <option value={30}>30 minutos</option>
                  <option value={60}>60 minutos</option>
                </select>
                <input
                  type="number"
                  step={1000}
                  min={0}
                  value={newService.price}
                  onChange={(e) =>
                    setNewService({ ...newService, price: Number(e.target.value) })
                  }
                  placeholder="Precio COP"
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-bold cursor-pointer"
              >
                + Agregar servicio
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manual Appointment Modal */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManual}
            className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900 text-sm">
                Registrar cita manual ({formatFullDate(selectedDate)})
              </h3>
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {manualError && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">
                {manualError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Servicio</label>
              <select
                value={manualForm.serviceId}
                onChange={(e) => setManualForm({ ...manualForm, serviceId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl bg-white"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.duration} min - {formatCOP(s.price)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Hora disponible
              </label>
              <select
                required
                value={manualForm.time}
                onChange={(e) => setManualForm({ ...manualForm, time: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl bg-white"
              >
                <option value="">Selecciona una hora...</option>
                {availableSlotsList.map((s) => (
                  <option key={s.time} value={s.time}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Nombre del cliente
              </label>
              <input
                type="text"
                required
                value={manualForm.clientName}
                onChange={(e) => setManualForm({ ...manualForm, clientName: e.target.value })}
                placeholder="Ej: David Morales"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">WhatsApp</label>
              <input
                type="tel"
                required
                value={manualForm.clientPhone}
                onChange={(e) => setManualForm({ ...manualForm, clientPhone: e.target.value })}
                placeholder="Ej: 3112223344"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-sm font-bold cursor-pointer"
            >
              Guardar cita
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
