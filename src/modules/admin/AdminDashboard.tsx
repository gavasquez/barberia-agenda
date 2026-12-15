import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Calendar,
  CheckCircle2,
  CreditCard,
  Image as ImageIcon,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  Shield,
  ShieldCheck,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import { useAuth } from '../../context/AuthContext';
import type {
  AppConfigSnapshot,
  Appointment,
  DayAvailability,
} from '../../domain/entities/types';
import { formatCOP, formatFullDate, formatTime12h } from '../../shared/utils/format';
import { BarbersModule } from '../barbers/BarbersModule';
import { ClientsModule } from '../clients/ClientsModule';
import { PaymentsModule } from '../payments/PaymentsModule';
import { SettingsModule } from '../settings/SettingsModule';
import { UsersModule } from '../users/UsersModule';
import { AvailabilityImageModule } from './components/AvailabilityImageModule';

type AdminTab =
  | 'agenda'
  | 'clients'
  | 'barbers'
  | 'payments'
  | 'schedule'
  | 'image'
  | 'settings'
  | 'users';

interface Props {
  config: AppConfigSnapshot;
  onConfigChanged: () => Promise<void>;
  onLogout: () => void;
}

export function AdminDashboard({ config, onConfigChanged, onLogout }: Props) {
  const { bookingService, configService, whatsappChannel, realtimeClient, realtimeConnected } =
    useAppServices();
  const { user } = useAuth();
  const { business, barbers, paymentAccounts, services, today } = config;

  const [tab, setTab] = useState<AdminTab>('agenda');
  const [selectedDate, setSelectedDate] = useState(today);
  const [filterBarberId, setFilterBarberId] = useState<string>('all');
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [dayAvailability, setDayAvailability] = useState<DayAvailability | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    clientName: '',
    clientPhone: '',
    serviceId: services[0]?.id || '',
    barberId: barbers[0]?.id || 'any',
    time: '',
    notes: '',
    markPaid: true,
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2600);
  };

  const loadDayData = useCallback(async () => {
    setLoading(true);
    try {
      const availBarber = filterBarberId === 'all' ? 'any' : filterBarberId;
      const [apts, avail] = await Promise.all([
        bookingService.listAppointments({
          date: selectedDate,
          barberId: filterBarberId === 'all' ? undefined : filterBarberId,
        }),
        bookingService.getDayAvailability(selectedDate, services[0]?.id, availBarber),
      ]);
      setAppointments(apts);
      setDayAvailability(avail);
    } finally {
      setLoading(false);
    }
  }, [bookingService, selectedDate, filterBarberId, services]);

  useEffect(() => {
    loadDayData();
  }, [loadDayData]);

  useEffect(() => {
    return realtimeClient.onAvailabilityUpdate(() => {
      loadDayData();
    });
  }, [realtimeClient, loadDayData]);

  const activeApts = appointments.filter((a) => a.status !== 'cancelled');
  const preConfirmedApts = activeApts.filter((a) => a.status === 'pre_confirmed');
  const totalRevenue = activeApts.reduce((sum, a) => sum + Number(a.price || 0), 0);
  const verifiedDeposits = activeApts
    .filter((a) => a.depositPaid)
    .reduce((sum, a) => sum + Number(a.depositAmount || 0), 0);

  const handleVerifyDeposit = async (apt: Appointment) => {
    await bookingService.verifyDepositAndConfirm(apt.id, business);
    showToast(`Abono verificado · ${apt.code} confirmada`);
    loadDayData();
  };

  const handleComplete = async (apt: Appointment) => {
    await bookingService.markCompleted(apt.id);
    showToast('Cita marcada como atendida');
    loadDayData();
  };

  const handleCancel = async (apt: Appointment) => {
    await bookingService.cancelBooking(apt.id, business);
    showToast('Cita cancelada y cupo liberado');
    loadDayData();
  };

  const handleToggleSlotBlock = async (time: string) => {
    const targetBarber = filterBarberId === 'all' ? 'all' : filterBarberId;
    try {
      const updated = await configService.toggleSlotBlock(selectedDate, time, targetBarber);
      const isNowBlocked = updated.includes(time);
      showToast(
        isNowBlocked
          ? `Hora ${formatTime12h(time)} bloqueada (${selectedBarberName})`
          : `Hora ${formatTime12h(time)} liberada (${selectedBarberName})`
      );
      await loadDayData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar el bloqueo');
    }
  };

  const handleToggleClosedDay = async () => {
    const isClosed = await configService.toggleClosedDay(selectedDate);
    showToast(isClosed ? 'Día marcado como cerrado' : 'Día reabierto');
    loadDayData();
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualForm.clientName || !manualForm.time) return;
    try {
      await bookingService.createBooking(
        {
          date: selectedDate,
          time: manualForm.time,
          serviceId: manualForm.serviceId || services[0]?.id,
          barberId: manualForm.barberId,
          clientName: manualForm.clientName,
          clientPhone: manualForm.clientPhone || 'Presencial',
          notes: manualForm.notes || 'Cita manual',
          depositPaid: manualForm.markPaid,
        },
        business
      );
      setShowManualModal(false);
      setManualForm({ ...manualForm, clientName: '', clientPhone: '', time: '', notes: '' });
      showToast('Cita manual agendada');
      loadDayData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al agendar');
    }
  };

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'agenda', label: 'Agenda', icon: Calendar },
    { id: 'clients', label: 'Clientes', icon: Users },
    { id: 'barbers', label: 'Barberos', icon: Scissors },
    { id: 'payments', label: 'Abono y Cuentas', icon: CreditCard },
    { id: 'schedule', label: 'Bloqueos', icon: Lock },
    { id: 'image', label: 'Imagen Estados', icon: ImageIcon },
    { id: 'settings', label: 'Negocio y Footer', icon: Settings },
    { id: 'users', label: 'Usuarios y Clave', icon: Shield },
  ];

  const selectedBarberName =
    filterBarberId === 'all'
      ? 'Todos'
      : barbers.find((b) => b.id === filterBarberId)?.name || '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl border border-zinc-800 dark:border-amber-400">
          {toast}
        </div>
      )}

      {/* HEADER */}
      <div className="bg-zinc-900 dark:bg-zinc-900 border border-zinc-800 text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Panel Administrador
            </span>
            {realtimeConnected && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                En vivo
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold mt-0.5">{business.name}</h1>
          {user && (
            <div className="text-[11px] text-zinc-400 mt-0.5">
              Sesión: <strong className="text-zinc-200">{user.name}</strong> ({user.role})
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={filterBarberId}
            onChange={(e) => setFilterBarberId(e.target.value)}
            className="flex-1 sm:flex-none bg-zinc-950 border border-zinc-700 text-white text-xs font-semibold rounded-xl px-3 py-2.5 min-h-[40px]"
          >
            <option value="all">Todos los barberos</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="flex-1 sm:flex-none bg-zinc-950 border border-zinc-700 text-white text-xs font-semibold rounded-xl px-3 py-2.5 min-h-[40px]"
          />
          <button
            type="button"
            onClick={loadDayData}
            className="p-2.5 min-h-[40px] rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
            title="Refrescar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-2.5 min-h-[40px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            title="Cerrar sesión"
          >
            <LogOut className="w-3.5 h-3.5" />
            Salir
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
          <div className="text-xs text-zinc-500">Citas del día</div>
          <div className="text-2xl font-extrabold text-zinc-900 dark:text-white mt-0.5">
            {activeApts.length}
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
          <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
            Por verificar abono
          </div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
            {preConfirmedApts.length}
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
          <div className="text-xs text-zinc-500">Abonos verificados</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatCOP(verifiedDeposits)}
          </div>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
          <div className="text-xs text-zinc-500">Total proyectado</div>
          <div className="text-2xl font-extrabold text-zinc-900 dark:text-white mt-0.5">
            {formatCOP(totalRevenue)}
          </div>
        </div>
      </div>

      {/* MODULE TABS */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                tab === item.id
                  ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:border-amber-500/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* AGENDA TAB */}
      {tab === 'agenda' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-zinc-700 dark:text-zinc-300 capitalize">
              {formatFullDate(selectedDate)} · {selectedBarberName}
            </h2>
            <button
              type="button"
              onClick={() => setShowManualModal(true)}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Cita manual
            </button>
          </div>

          {appointments.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center text-sm text-zinc-500">
              No hay citas registradas para este filtro.
            </div>
          ) : (
            <div className="space-y-2.5">
              {appointments.map((apt) => (
                <div
                  key={apt.id}
                  className={`bg-white dark:bg-zinc-900 border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 ${
                    apt.status === 'cancelled'
                      ? 'opacity-50 border-zinc-200 dark:border-zinc-800'
                      : apt.status === 'pre_confirmed'
                      ? 'border-amber-500/70'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="bg-zinc-950 text-amber-400 border border-zinc-800 rounded-xl px-3 py-2 text-center min-w-[82px]">
                      <div className="text-xs font-extrabold">{formatTime12h(apt.time)}</div>
                      <div className="text-[10px] text-zinc-400">{apt.duration} min</div>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-zinc-900 dark:text-white text-sm">
                          {apt.clientName}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400">{apt.code}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            apt.status === 'cancelled'
                              ? 'bg-rose-500/15 text-rose-500'
                              : apt.status === 'completed'
                              ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                              : apt.status === 'pre_confirmed'
                              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {apt.status === 'pre_confirmed'
                            ? 'Pre-confirmada · Pend. abono'
                            : apt.status === 'confirmed'
                            ? 'Confirmada'
                            : apt.status === 'completed'
                            ? 'Atendida'
                            : 'Cancelada'}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        {apt.serviceName} · <strong>{formatCOP(apt.price)}</strong> ·{' '}
                        {apt.barberName} · {apt.clientPhone}
                      </div>
                      {apt.depositRequired && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                          Abono ({apt.depositPercentage}%): {formatCOP(apt.depositAmount)}
                          {apt.paymentAccountLabel ? ` · ${apt.paymentAccountLabel}` : ''}
                          {apt.paymentReference ? ` · Ref: ${apt.paymentReference}` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {apt.status !== 'cancelled' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {apt.status === 'pre_confirmed' && (
                        <button
                          type="button"
                          onClick={() => handleVerifyDeposit(apt)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verificar abono
                        </button>
                      )}
                      {apt.clientPhone && apt.clientPhone !== 'Presencial' && (
                        <a
                          href={whatsappChannel.buildActionUrl({
                            type:
                              apt.status === 'pre_confirmed'
                                ? 'BOOKING_REMINDER'
                                : 'DEPOSIT_VERIFIED',
                            appointment: apt,
                            business,
                          })}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp
                        </a>
                      )}
                      {apt.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleComplete(apt)}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Atendida
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCancel(apt)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-500 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'clients' && <ClientsModule business={business} onNotify={showToast} />}

      {tab === 'barbers' && (
        <BarbersModule
          barbers={barbers}
          onChanged={onConfigChanged}
          onNotify={showToast}
        />
      )}

      {tab === 'payments' && (
        <PaymentsModule
          business={business}
          paymentAccounts={paymentAccounts}
          onChanged={onConfigChanged}
          onNotify={showToast}
        />
      )}

      {tab === 'schedule' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-zinc-900 dark:text-white text-sm">
                Bloqueo rápido de horarios ({selectedBarberName})
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Haz clic en una hora para bloquearla o liberarla.
              </p>
            </div>
            <button
              type="button"
              onClick={handleToggleClosedDay}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                dayAvailability?.isClosedDay
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-500/15 text-rose-500'
              }`}
            >
              <Ban className="w-3.5 h-3.5" />
              {dayAvailability?.isClosedDay ? 'Reabrir día' : 'Cerrar día completo'}
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
            {(dayAvailability?.slots || []).map((slot) => {
              const isBooked = slot.status === 'booked';
              const isBlocked = slot.status === 'blocked';
              const isLunch = slot.status === 'lunch';
              return (
                <button
                  key={slot.time}
                  type="button"
                  disabled={isBooked || isLunch || dayAvailability?.isClosedDay}
                  onClick={() => handleToggleSlotBlock(slot.time)}
                  className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-0.5 ${
                    isBooked
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 cursor-not-allowed'
                      : isBlocked
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-500 cursor-pointer'
                      : isLunch
                      ? 'bg-zinc-100 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-400 cursor-not-allowed'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 cursor-pointer'
                  }`}
                >
                  <span>{slot.label}</span>
                  <span className="text-[10px] font-medium inline-flex items-center gap-0.5">
                    {isBooked ? (
                      'Reservado'
                    ) : isBlocked ? (
                      <>
                        <Lock className="w-2.5 h-2.5" /> Bloq.
                      </>
                    ) : isLunch ? (
                      'Almuerzo'
                    ) : (
                      <>
                        <Unlock className="w-2.5 h-2.5" /> Libre
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'image' && (
        <AvailabilityImageModule
          business={business}
          date={selectedDate}
          barberLabel={selectedBarberName}
          dayAvailability={dayAvailability}
        />
      )}

      {tab === 'settings' && (
        <SettingsModule
          business={business}
          services={services}
          onChanged={onConfigChanged}
          onNotify={showToast}
        />
      )}

      {tab === 'users' && <UsersModule onNotify={showToast} />}

      {/* MANUAL APPOINTMENT MODAL */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManual}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full p-5 space-y-3 shadow-2xl"
          >
            <h3 className="font-bold text-zinc-900 dark:text-white">
              Agendar cita manual ({formatFullDate(selectedDate)})
            </h3>
            <input
              type="text"
              required
              value={manualForm.clientName}
              onChange={(e) => setManualForm({ ...manualForm, clientName: e.target.value })}
              placeholder="Nombre del cliente"
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <input
              type="tel"
              value={manualForm.clientPhone}
              onChange={(e) => setManualForm({ ...manualForm, clientPhone: e.target.value })}
              placeholder="Teléfono (opcional)"
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={manualForm.barberId}
                onChange={(e) => setManualForm({ ...manualForm, barberId: e.target.value })}
                className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              >
                {barbers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select
                value={manualForm.serviceId}
                onChange={(e) => setManualForm({ ...manualForm, serviceId: e.target.value })}
                className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <select
              required
              value={manualForm.time}
              onChange={(e) => setManualForm({ ...manualForm, time: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            >
              <option value="">Selecciona hora disponible</option>
              {(dayAvailability?.slots || [])
                .filter((s) => s.status === 'available')
                .map((s) => (
                  <option key={s.time} value={s.time}>
                    {s.label}
                  </option>
                ))}
            </select>
            <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={manualForm.markPaid}
                onChange={(e) => setManualForm({ ...manualForm, markPaid: e.target.checked })}
                className="accent-amber-500"
              />
              Marcar abono recibido / confirmada
            </label>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowManualModal(false)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-xs font-extrabold cursor-pointer"
              >
                Guardar cita
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
