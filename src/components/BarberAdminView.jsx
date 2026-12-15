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
  CreditCard,
  ShieldCheck,
  Upload,
  RotateCcw,
  Scissors,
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
import { DEFAULT_HERO_IMAGE } from '../utils/localStore';
import AvailabilityImageGenerator from './AvailabilityImageGenerator';

const STATUS_META = {
  pre_confirmed: { label: 'Pre-confirmada · Pend. abono', cls: 'bg-amber-100 text-amber-800' },
  pending: { label: 'Pendiente', cls: 'bg-amber-100 text-amber-800' },
  confirmed: { label: 'Confirmada', cls: 'bg-emerald-100 text-emerald-800' },
  completed: { label: 'Atendida', cls: 'bg-stone-200 text-stone-700' },
  cancelled: { label: 'Cancelada', cls: 'bg-rose-100 text-rose-700' },
};

const AVATAR_COLORS = ['#d97706', '#059669', '#2563eb', '#7c3aed', '#e11d48', '#0f172a'];

export default function BarberAdminView({ config, onConfigUpdated, refreshTrigger }) {
  const { business, barbers = [], paymentAccounts = [], services = [], today } = config;

  const [tab, setTab] = useState('agenda'); // agenda | barbers | payments | blocks | image | settings
  const [selectedDate, setSelectedDate] = useState(today);
  const [filterBarberId, setFilterBarberId] = useState('all');
  const [blockBarberId, setBlockBarberId] = useState('all');

  const [days, setDays] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [daySlots, setDaySlots] = useState(null);

  // Manual appointment modal
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    serviceId: services[0]?.id || '',
    barberId: barbers[0]?.id || 'any',
    time: '',
    clientName: '',
    clientPhone: '',
    notes: '',
    depositPaid: true,
  });
  const [manualError, setManualError] = useState('');

  // Business & Design settings
  const [bizForm, setBizForm] = useState(business);
  const [savedMsg, setSavedMsg] = useState('');

  // New Service
  const [newService, setNewService] = useState({
    name: '',
    category: 'Cortes',
    description: '',
    duration: 30,
    price: 20000,
  });

  // New Barber
  const [newBarber, setNewBarber] = useState({
    name: '',
    role: 'Barbero · Fade & Clásicos',
    bio: '',
    whatsapp: '',
    photoUrl: '',
    avatarColor: '#d97706',
  });

  // New Payment Account
  const [newAccount, setNewAccount] = useState({
    bankName: '',
    accountType: 'Cuenta de Ahorros',
    accountNumber: '',
    accountHolder: '',
    notes: '',
  });

  useEffect(() => {
    setBizForm(business);
  }, [business]);

  const loadAll = useCallback(async () => {
    try {
      const slotBarber = tab === 'blocks' && blockBarberId !== 'all' ? blockBarberId : 'any';
      const [daysRes, aptsRes, slotsRes] = await Promise.all([
        api('/api/availability/days?days=14'),
        api(
          `/api/appointments?date=${encodeURIComponent(selectedDate)}&barberId=${encodeURIComponent(
            filterBarberId
          )}`
        ),
        api(
          `/api/availability?date=${encodeURIComponent(selectedDate)}&barberId=${encodeURIComponent(
            slotBarber
          )}`
        ),
      ]);
      setDays(daysRes.days);
      setAppointments(aptsRes.appointments);
      setDaySlots(slotsRes);
    } catch {
      // ignore
    }
  }, [selectedDate, filterBarberId, blockBarberId, tab]);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshTrigger]);

  const handleStatusChange = async (id, patch) => {
    await api(`/api/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    loadAll();
  };

  const handleToggleBlock = async (time) => {
    await api('/api/blocks/toggle', {
      method: 'POST',
      body: JSON.stringify({ date: selectedDate, time, barberId: blockBarberId }),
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
        barberId: barbers[0]?.id || 'any',
        time: '',
        clientName: '',
        clientPhone: '',
        notes: '',
        depositPaid: true,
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
      body: JSON.stringify({
        ...bizForm,
        depositPercentage: Math.max(0, Math.min(100, Number(bizForm.depositPercentage) || 0)),
        depositDeadlineMinutes: Number(bizForm.depositDeadlineMinutes) || 30,
      }),
    });
    setSavedMsg('Configuración guardada');
    setTimeout(() => setSavedMsg(''), 2200);
    onConfigUpdated();
    loadAll();
  };

  const handleHeroImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBizForm((prev) => ({ ...prev, heroImageUrl: reader.result }));
      }
    };
    reader.readAsDataURL(file);
  };

  // Barber CRUD
  const handleAddBarber = async (e) => {
    e.preventDefault();
    if (!newBarber.name.trim()) return;
    await api('/api/barbers', { method: 'POST', body: JSON.stringify(newBarber) });
    setNewBarber({
      name: '',
      role: 'Barbero · Fade & Clásicos',
      bio: '',
      whatsapp: '',
      photoUrl: '',
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    });
    onConfigUpdated();
  };

  const handleToggleBarberActive = async (barber) => {
    await api(`/api/barbers/${barber.id}`, {
      method: 'PUT',
      body: JSON.stringify({ active: barber.active === false }),
    });
    onConfigUpdated();
  };

  const handleDeleteBarber = async (id) => {
    await api(`/api/barbers/${id}`, { method: 'DELETE' });
    onConfigUpdated();
  };

  // Payment Account CRUD
  const handleAddAccount = async (e) => {
    e.preventDefault();
    if (!newAccount.bankName.trim() || !newAccount.accountNumber.trim()) return;
    await api('/api/payment-accounts', { method: 'POST', body: JSON.stringify(newAccount) });
    setNewAccount({
      bankName: '',
      accountType: 'Cuenta de Ahorros',
      accountNumber: '',
      accountHolder: '',
      notes: '',
    });
    onConfigUpdated();
  };

  const handleToggleAccountActive = async (acc) => {
    await api(`/api/payment-accounts/${acc.id}`, {
      method: 'PUT',
      body: JSON.stringify({ active: acc.active === false }),
    });
    onConfigUpdated();
  };

  const handleDeleteAccount = async (id) => {
    await api(`/api/payment-accounts/${id}`, { method: 'DELETE' });
    onConfigUpdated();
  };

  // Service CRUD
  const handleAddService = async (e) => {
    e.preventDefault();
    if (!newService.name.trim()) return;
    await api('/api/services', { method: 'POST', body: JSON.stringify(newService) });
    setNewService({ name: '', category: 'Cortes', description: '', duration: 30, price: 20000 });
    onConfigUpdated();
  };

  const handleDeleteService = async (id) => {
    await api(`/api/services/${id}`, { method: 'DELETE' });
    onConfigUpdated();
  };

  const activeAppointments = appointments.filter((a) => a.status !== 'cancelled');
  const preConfirmedCount = activeAppointments.filter((a) => a.status === 'pre_confirmed').length;
  const estimatedRevenue = activeAppointments.reduce((sum, a) => sum + (a.price || 0), 0);
  const availableSlotsList = (daySlots?.slots || []).filter((s) => s.status === 'available');

  return (
    <div className="max-w-5xl mx-auto pb-16 space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-stone-500 font-medium">
            <span>Citas del día</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1">
            {activeAppointments.length}
          </div>
        </div>
        <div className="bg-white border border-amber-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-amber-800 font-semibold">
            <span>Por verificar abono</span>
            <ShieldCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">{preConfirmedCount}</div>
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

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar bg-stone-200/70 p-1 rounded-2xl">
        {[
          { id: 'agenda', label: 'Agenda y Pagos', icon: Calendar },
          { id: 'barbers', label: 'Barberos', icon: Users },
          { id: 'payments', label: 'Abono y Cuentas', icon: CreditCard },
          { id: 'blocks', label: 'Horarios y Bloqueos', icon: Lock },
          { id: 'image', label: 'Imagen estados', icon: ImageIcon },
          { id: 'settings', label: 'Negocio y Diseño', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`shrink-0 px-3.5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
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

      {/* TAB 1: AGENDA & PAYMENT VERIFICATION */}
      {tab === 'agenda' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-stone-900 capitalize">
                {formatFullDate(selectedDate)}
              </h2>
              <select
                value={filterBarberId}
                onChange={(e) => setFilterBarberId(e.target.value)}
                className="px-3 py-1.5 text-xs font-semibold border border-stone-300 rounded-xl bg-white"
              >
                <option value="all">Todos los barberos</option>
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setManualForm((prev) => ({
                  ...prev,
                  serviceId: services[0]?.id || '',
                  barberId: barbers[0]?.id || 'any',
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
                No hay citas para este día / filtro
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {appointments.map((apt) => {
                const meta = STATUS_META[apt.status] || STATUS_META.pending;
                const reminderUrl = buildWhatsAppUrl(
                  apt.clientPhone,
                  apt.status === 'pre_confirmed'
                    ? `Hola ${apt.clientName}, recibimos tu pre-reserva (${apt.code}) en *${business.name}* para el ${formatFullDate(apt.date)} a las *${formatTime12h(apt.time)}* con ${apt.barberName}. Recuerda enviarnos el comprobante del abono de *${formatCOP(apt.depositAmount)}* para confirmar tu cupo.`
                    : `Hola ${apt.clientName}, te recordamos tu cita confirmada en *${business.name}* el ${formatFullDate(apt.date)} a las *${formatTime12h(apt.time)}* con ${apt.barberName} (${apt.serviceName}). ¡Te esperamos!`
                );
                return (
                  <div
                    key={apt.id}
                    className={`bg-white border rounded-2xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      apt.status === 'pre_confirmed'
                        ? 'border-amber-300 bg-amber-50/20'
                        : apt.status === 'cancelled'
                        ? 'border-stone-200 opacity-60'
                        : 'border-stone-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="bg-stone-900 text-amber-400 rounded-xl px-3 py-2 text-center shrink-0 min-w-[82px]">
                        <div className="text-xs font-extrabold">{formatTime12h(apt.time)}</div>
                        <div className="text-[10px] text-stone-300">{apt.duration} min</div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900 text-sm">{apt.clientName}</span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.cls}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] font-mono text-stone-400">{apt.code}</span>
                        </div>
                        <div className="text-xs text-stone-600">
                          <strong>{apt.serviceName}</strong> · Barbero:{' '}
                          <strong>{apt.barberName}</strong> · {apt.clientPhone}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="font-semibold text-stone-800">
                            Total: {formatCOP(apt.price)}
                          </span>
                          {apt.depositRequired && (
                            <span
                              className={`px-2 py-0.5 rounded-md font-semibold ${
                                apt.depositPaid
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              Abono ({apt.depositPercentage}%): {formatCOP(apt.depositAmount)}{' '}
                              {apt.paymentAccountLabel ? `· ${apt.paymentAccountLabel}` : ''}{' '}
                              {apt.depositPaid ? '✓ Verificado' : '· Sin verificar'}
                            </span>
                          )}
                          {apt.paymentReference && (
                            <span className="text-stone-500 font-mono">
                              Ref: {apt.paymentReference}
                            </span>
                          )}
                        </div>
                        {apt.notes && (
                          <div className="text-xs text-stone-600 bg-stone-100 px-2 py-1 rounded-lg inline-block">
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
                        WhatsApp
                      </a>
                      {apt.status === 'pre_confirmed' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleStatusChange(apt.id, { status: 'confirmed', depositPaid: true })
                          }
                          className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verificar abono y confirmar
                        </button>
                      )}
                      {apt.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt.id, { status: 'completed' })}
                          className="px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Atendida
                        </button>
                      )}
                      {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(apt.id, { status: 'cancelled' })}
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

      {/* TAB 2: BARBERS MANAGEMENT */}
      {tab === 'barbers' && (
        <div className="grid md:grid-cols-12 gap-5">
          <div className="md:col-span-7 space-y-3">
            <h2 className="text-base font-bold text-stone-900">
              Barberos configurados ({barbers.length})
            </h2>
            {barbers.map((b) => (
              <div
                key={b.id}
                className={`bg-white border rounded-2xl p-4 flex items-center justify-between gap-3 ${
                  b.active === false ? 'opacity-60 border-stone-200' : 'border-stone-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {b.photoUrl ? (
                    <img
                      src={b.photoUrl}
                      alt={b.name}
                      className="w-12 h-12 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div
                      style={{ backgroundColor: b.avatarColor || '#d97706' }}
                      className="w-12 h-12 rounded-full text-white font-bold flex items-center justify-center shrink-0"
                    >
                      {b.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-stone-900 text-sm flex items-center gap-2">
                      <span className="truncate">{b.name}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          b.active === false
                            ? 'bg-stone-200 text-stone-600'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {b.active === false ? 'Inactivo' : 'Activo'}
                      </span>
                    </div>
                    <div className="text-xs text-amber-700 font-medium">{b.role}</div>
                    {b.bio && <p className="text-xs text-stone-500 mt-0.5 truncate">{b.bio}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleBarberActive(b)}
                    className="px-2.5 py-1.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-semibold text-stone-700 cursor-pointer"
                  >
                    {b.active === false ? 'Activar' : 'Pausar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteBarber(b.id)}
                    className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                    title="Eliminar barbero"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddBarber}
            className="md:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-stone-900">Agregar nuevo barbero</h3>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Nombre *</label>
              <input
                type="text"
                required
                value={newBarber.name}
                onChange={(e) => setNewBarber({ ...newBarber, name: e.target.value })}
                placeholder="Ej: Diego Ramírez"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Especialidad / Rol
              </label>
              <input
                type="text"
                value={newBarber.role}
                onChange={(e) => setNewBarber({ ...newBarber, role: e.target.value })}
                placeholder="Ej: Especialista en Fade y Barba"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Descripción corta
              </label>
              <input
                type="text"
                value={newBarber.bio}
                onChange={(e) => setNewBarber({ ...newBarber, bio: e.target.value })}
                placeholder="Ej: 5 años de experiencia en tijera y navaja"
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                URL de foto (opcional)
              </label>
              <input
                type="url"
                value={newBarber.photoUrl}
                onChange={(e) => setNewBarber({ ...newBarber, photoUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                Color de avatar (si no tiene foto)
              </label>
              <div className="flex gap-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewBarber({ ...newBarber, avatarColor: c })}
                    style={{ backgroundColor: c }}
                    className={`w-7 h-7 rounded-full cursor-pointer ${
                      newBarber.avatarColor === c ? 'ring-2 ring-offset-2 ring-stone-900' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold cursor-pointer"
            >
              + Agregar barbero
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: DEPOSIT PERCENTAGE & PAYMENT ACCOUNTS */}
      {tab === 'payments' && (
        <div className="grid md:grid-cols-12 gap-5">
          {/* Deposit Rules */}
          <form
            onSubmit={handleSaveBusiness}
            className="md:col-span-5 bg-white border border-stone-200 rounded-2xl p-5 space-y-4 h-fit"
          >
            <div>
              <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-600" />
                Reglas de pre-confirmación y abono
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Define qué porcentaje debe pagar el cliente antes de confirmar su cita.
              </p>
            </div>

            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-stone-900">Exigir abono anticipado</div>
                <div className="text-[11px] text-stone-500">
                  Muestra paso de pre-confirmación con tus cuentas
                </div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(bizForm.depositEnabled)}
                onChange={(e) => setBizForm({ ...bizForm, depositEnabled: e.target.checked })}
                className="w-5 h-5 accent-stone-900"
              />
            </label>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Porcentaje de abono requerido ({bizForm.depositPercentage || 0}%)
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={bizForm.depositPercentage || 0}
                  onChange={(e) =>
                    setBizForm({ ...bizForm, depositPercentage: Number(e.target.value) })
                  }
                  className="flex-1 accent-amber-600"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={bizForm.depositPercentage || 0}
                  onChange={(e) =>
                    setBizForm({ ...bizForm, depositPercentage: Number(e.target.value) })
                  }
                  className="w-20 px-2.5 py-1.5 text-sm font-bold border border-stone-300 rounded-xl text-center"
                />
              </div>
              <p className="text-[11px] text-stone-500 mt-1">
                Ejemplo: en un corte de $25.000, el abono será de{' '}
                <strong>{formatCOP(Math.round((25000 * (bizForm.depositPercentage || 0)) / 100))}</strong>.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Plazo sugerido para enviar comprobante (minutos)
              </label>
              <input
                type="number"
                min={5}
                max={240}
                value={bizForm.depositDeadlineMinutes || 30}
                onChange={(e) =>
                  setBizForm({ ...bizForm, depositDeadlineMinutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold cursor-pointer"
              >
                Guardar regla de abono
              </button>
              {savedMsg && <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>}
            </div>
          </form>

          {/* Payment Accounts CRUD */}
          <div className="md:col-span-7 space-y-4">
            <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-stone-900">
                Cuentas parametrizadas ({paymentAccounts.length})
              </h2>
              <div className="space-y-2.5">
                {paymentAccounts.map((acc) => (
                  <div
                    key={acc.id}
                    className={`border rounded-xl p-3.5 flex items-center justify-between gap-3 ${
                      acc.active === false ? 'opacity-60 border-stone-200' : 'border-stone-200'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-stone-900 text-sm flex items-center gap-2">
                        {acc.bankName}
                        <span className="text-[11px] font-normal text-stone-500">
                          · {acc.accountType}
                        </span>
                      </div>
                      <div className="font-mono font-bold text-stone-800 text-sm mt-0.5">
                        {acc.accountNumber}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        Titular: {acc.accountHolder || 'No especificado'}
                        {acc.notes ? ` · ${acc.notes}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleAccountActive(acc)}
                        className="px-2.5 py-1 rounded-lg border border-stone-200 text-xs font-semibold text-stone-700 cursor-pointer"
                      >
                        {acc.active === false ? 'Activar' : 'Ocultar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAccount(acc.id)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAddAccount}
              className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-stone-900">Agregar cuenta de pago / transferencia</h3>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="Banco o billetera (ej. Nequi, Bancolombia, Bre-B)"
                  value={newAccount.bankName}
                  onChange={(e) => setNewAccount({ ...newAccount, bankName: e.target.value })}
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl"
                />
                <input
                  type="text"
                  placeholder="Tipo (ej. Ahorros, Llave, Celular)"
                  value={newAccount.accountType}
                  onChange={(e) => setNewAccount({ ...newAccount, accountType: e.target.value })}
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl"
                />
                <input
                  type="text"
                  required
                  placeholder="Número de cuenta / celular / llave *"
                  value={newAccount.accountNumber}
                  onChange={(e) => setNewAccount({ ...newAccount, accountNumber: e.target.value })}
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl font-mono"
                />
                <input
                  type="text"
                  placeholder="Nombre del titular"
                  value={newAccount.accountHolder}
                  onChange={(e) => setNewAccount({ ...newAccount, accountHolder: e.target.value })}
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl"
                />
              </div>
              <input
                type="text"
                placeholder="Instrucción opcional (ej. Enviar captura al WhatsApp)"
                value={newAccount.notes}
                onChange={(e) => setNewAccount({ ...newAccount, notes: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-xl"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold cursor-pointer"
              >
                + Agregar cuenta
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: BLOCKS */}
      {tab === 'blocks' && daySlots && (
        <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 capitalize">
                Bloqueos — {formatFullDate(selectedDate)}
              </h2>
              <p className="text-xs text-stone-500">
                Elige si deseas bloquear una hora para un barbero específico o para toda la barbería.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={blockBarberId}
                onChange={(e) => setBlockBarberId(e.target.value)}
                className="px-3 py-2 text-xs font-semibold border border-stone-300 rounded-xl bg-white"
              >
                <option value="all">Toda la barbería</option>
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    Solo {b.name}
                  </option>
                ))}
              </select>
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
                {daySlots.isClosedDay ? 'Reabrir día' : 'Cerrar día completo'}
              </button>
            </div>
          </div>

          {daySlots.isClosedDay ? (
            <div className="py-8 text-center bg-stone-50 rounded-xl text-sm text-stone-600">
              Este día está marcado como <strong>Cerrado</strong>.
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
                        ? slot.clientName
                          ? `Cita: ${slot.clientName}`
                          : 'Ocupado'
                        : isLunch
                        ? 'Almuerzo'
                        : isBlocked
                        ? 'Bloqueado'
                        : 'Disponible'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: IMAGE GENERATOR */}
      {tab === 'image' && (
        <AvailabilityImageGenerator
          business={business}
          barbers={barbers}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          days={days}
        />
      )}

      {/* TAB 6: BUSINESS, BACKGROUND IMAGE & SERVICES */}
      {tab === 'settings' && (
        <div className="grid md:grid-cols-2 gap-5">
          <form
            onSubmit={handleSaveBusiness}
            className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3.5"
          >
            <h2 className="text-sm font-bold text-stone-900">Datos de la barbería e imagen de fondo</h2>

            {/* Hero Background Image Config */}
            <div className="space-y-2 p-3 rounded-xl bg-stone-50 border border-stone-200">
              <label className="block text-xs font-bold text-stone-700">
                Imagen de fondo de la página inicial
              </label>
              <div className="relative h-28 rounded-xl overflow-hidden bg-stone-900">
                <img
                  src={bizForm.heroImageUrl || DEFAULT_HERO_IMAGE}
                  alt="Vista previa fondo"
                  className="w-full h-full object-cover opacity-80"
                />
              </div>
              <input
                type="text"
                value={bizForm.heroImageUrl || ''}
                onChange={(e) => setBizForm({ ...bizForm, heroImageUrl: e.target.value })}
                placeholder="Pega URL de la imagen (https://...)"
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-xl bg-white"
              />
              <div className="flex items-center gap-2 flex-wrap">
                <label className="px-3 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-stone-800">
                  <Upload className="w-3.5 h-3.5" />
                  Subir foto desde equipo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleHeroImageUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setBizForm({ ...bizForm, heroImageUrl: DEFAULT_HERO_IMAGE })}
                  className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-stone-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Por defecto
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Nombre</label>
                <input
                  type="text"
                  value={bizForm.name}
                  onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Instagram</label>
                <input
                  type="text"
                  value={bizForm.instagram || ''}
                  onChange={(e) => setBizForm({ ...bizForm, instagram: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Eslogan</label>
              <input
                type="text"
                value={bizForm.tagline || ''}
                onChange={(e) => setBizForm({ ...bizForm, tagline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Descripción</label>
              <textarea
                rows={2}
                value={bizForm.description || ''}
                onChange={(e) => setBizForm({ ...bizForm, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={bizForm.whatsapp}
                  onChange={(e) => setBizForm({ ...bizForm, whatsapp: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Dirección</label>
                <input
                  type="text"
                  value={bizForm.address}
                  onChange={(e) => setBizForm({ ...bizForm, address: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Apertura</label>
                <input
                  type="time"
                  value={bizForm.openTime}
                  onChange={(e) => setBizForm({ ...bizForm, openTime: e.target.value })}
                  className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Cierre</label>
                <input
                  type="time"
                  value={bizForm.closeTime}
                  onChange={(e) => setBizForm({ ...bizForm, closeTime: e.target.value })}
                  className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">PIN Admin</label>
                <input
                  type="text"
                  value={bizForm.adminPin || ''}
                  onChange={(e) => setBizForm({ ...bizForm, adminPin: e.target.value })}
                  placeholder="Ej: 1234"
                  className="w-full px-2.5 py-2 text-sm border border-stone-300 rounded-xl font-mono"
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
              {savedMsg && <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>}
            </div>
          </form>

          {/* Services CRUD */}
          <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4 h-fit">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-1.5">
              <Scissors className="w-4 h-4 text-amber-600" />
              Catálogo de servicios ({services.length})
            </h2>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {services.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between border border-stone-200 rounded-xl px-3 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-stone-900">
                      {s.name}{' '}
                      <span className="text-[10px] font-normal text-stone-500">
                        · {s.category || 'Cortes'}
                      </span>
                    </div>
                    <div className="text-stone-500">
                      {s.duration} min · {formatCOP(s.price)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteService(s.id)}
                    className="p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddService} className="pt-3 border-t border-stone-200 space-y-2">
              <div className="text-xs font-bold text-stone-700">Agregar servicio</div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Nombre del servicio"
                  value={newService.name}
                  onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl"
                />
                <select
                  value={newService.category}
                  onChange={(e) => setNewService({ ...newService, category: e.target.value })}
                  className="px-3 py-2 text-xs border border-stone-300 rounded-xl bg-white"
                >
                  <option value="Cortes">Cortes</option>
                  <option value="Barba">Barba</option>
                  <option value="Combos">Combos</option>
                  <option value="Otros">Otros</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Descripción breve (opcional)"
                value={newService.description}
                onChange={(e) => setNewService({ ...newService, description: e.target.value })}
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
                className="w-full py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-bold cursor-pointer"
              >
                + Agregar servicio
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MANUAL APPOINTMENT MODAL */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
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
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">{manualError}</div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">Barbero</label>
              <select
                value={manualForm.barberId}
                onChange={(e) => setManualForm({ ...manualForm, barberId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl bg-white"
              >
                <option value="any">Cualquier barbero disponible</option>
                {barbers
                  .filter((b) => b.active !== false)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            </div>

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
              <label className="block text-xs font-semibold text-stone-600 mb-1">Hora</label>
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

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={manualForm.clientName}
                onChange={(e) => setManualForm({ ...manualForm, clientName: e.target.value })}
                placeholder="Nombre cliente *"
                className="px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
              <input
                type="tel"
                required
                value={manualForm.clientPhone}
                onChange={(e) => setManualForm({ ...manualForm, clientPhone: e.target.value })}
                placeholder="WhatsApp *"
                className="px-3 py-2 text-sm border border-stone-300 rounded-xl"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-sm font-bold cursor-pointer"
            >
              Guardar cita confirmada
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
