import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Ban,
  BarChart3,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  Home,
  Image as ImageIcon,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Scissors,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Unlock,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import { useAuth } from '../../context/AuthContext';
import {
  APPOINTMENT_STATUS_META,
  isCancelledAppointmentStatus,
  isInactiveAppointmentStatus,
  type AppConfigSnapshot,
  type Appointment,
  type AppointmentStatus,
  type DayAvailability,
} from '../../domain/entities/types';
import {
  formatCOP,
  formatFullDate,
  formatProperName,
  formatTime12h,
} from '../../shared/utils/format';
import { AccountingModule } from '../accounting/AccountingModule';
import { BarbersModule } from '../barbers/BarbersModule';
import { ClientsModule } from '../clients/ClientsModule';
import { PaymentsModule } from '../payments/PaymentsModule';
import { ReportsModule } from '../reports/ReportsModule';
import { SettingsModule } from '../settings/SettingsModule';
import { UsersModule } from '../users/UsersModule';
import { AvailabilityImageModule } from './components/AvailabilityImageModule';
import {
  BarberNotificationBell,
  BarberUpcomingBanner,
  useBarberNotifications,
} from './components/BarberNotifications';

type AdminTab =
  | 'agenda'
  | 'reports'
  | 'accounting'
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

const TAB_STORAGE_KEY = 'barberia_admin_tab_v1';

export function AdminDashboard({ config, onConfigChanged, onLogout }: Props) {
  const { bookingService, configService, whatsappChannel, realtimeClient, realtimeConnected } =
    useAppServices();
  const { user } = useAuth();
  const { business, barbers, paymentAccounts, services, today } = config;

  const isAdminRole = user?.role === 'admin';
  const isBarberRole = user?.role === 'barber';
  const canViewClients = user?.role === 'admin' || user?.role === 'receptionist';
  const lockedBarberId = isBarberRole ? user?.barberId || barbers[0]?.id || null : null;

  const roleDisplayName =
    user?.role === 'admin'
      ? 'Administrador'
      : user?.role === 'receptionist'
      ? 'Recepcionista'
      : user?.role === 'barber'
      ? 'Barbero'
      : 'Usuario';

  const [tab, setTabState] = useState<AdminTab>(() => {
    try {
      const saved = localStorage.getItem(TAB_STORAGE_KEY) as AdminTab | null;
      return saved || 'agenda';
    } catch {
      return 'agenda';
    }
  });

  const setTab = useCallback((next: AdminTab) => {
    setTabState(next);
    try {
      localStorage.setItem(TAB_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);
  const tabsScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [selectedDate, setSelectedDate] = useState(today);
  const [filterBarberId, setFilterBarberId] = useState<string>(lockedBarberId || 'all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [agendaSearch, setAgendaSearch] = useState<string>('');
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  useEffect(() => {
    if (lockedBarberId) {
      setFilterBarberId(lockedBarberId);
    }
  }, [lockedBarberId]);
  const [dayAvailability, setDayAvailability] = useState<DayAvailability | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  const [showManualModal, setShowManualModal] = useState(false);
  const [receiptModalApt, setReceiptModalApt] = useState<Appointment | null>(null);
  const [cancelModalApt, setCancelModalApt] = useState<Appointment | null>(null);
  const [rescheduleModalApt, setRescheduleModalApt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(today);
  const [rescheduleBarberId, setRescheduleBarberId] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleAvail, setRescheduleAvail] = useState<DayAvailability | null>(null);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [rescheduleSaving, setRescheduleSaving] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');

  const notificationScope = isBarberRole ? lockedBarberId : 'all';
  const barberAlerts = useBarberNotifications(
    notificationScope,
    bookingService,
    realtimeClient
  );
  const [manualForm, setManualForm] = useState({
    clientDocument: '',
    clientName: '',
    clientPhone: '',
    serviceId: services[0]?.id || '',
    barberId: lockedBarberId || barbers[0]?.id || 'any',
    time: '',
    notes: '',
    serviceType: 'in_shop' as 'in_shop' | 'home',
    homeAddress: '',
    markPaid: true,
  });

  useEffect(() => {
    if (lockedBarberId) {
      setManualForm((prev) => ({ ...prev, barberId: lockedBarberId }));
    }
  }, [lockedBarberId]);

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

  const activeApts = appointments.filter((a) => !isInactiveAppointmentStatus(a.status));
  const preConfirmedApts = activeApts.filter((a) => a.status === 'pre_confirmed');
  const totalRevenue = activeApts.reduce((sum, a) => sum + Number(a.price || 0), 0);
  const verifiedDeposits = activeApts
    .filter((a) => a.depositPaid)
    .reduce((sum, a) => sum + Number(a.depositAmount || 0), 0);

  const handleVerifyDeposit = async (apt: Appointment, markFullPayment = false) => {
    await bookingService.verifyDepositAndConfirm(apt.id, business, {
      markFullPayment,
      totalPrice: apt.price,
    });
    showToast(
      markFullPayment || apt.remainingAmount === 0
        ? `Pago total verificado · ${apt.code} confirmada ($0 pendiente)`
        : `Abono verificado · ${apt.code} confirmada`
    );
    loadDayData();
  };

  const handleUpdateStatus = async (apt: Appointment, nextStatus: AppointmentStatus) => {
    await bookingService.updateStatus(apt.id, nextStatus, business);
    const label = APPOINTMENT_STATUS_META[nextStatus]?.label || nextStatus;
    showToast(`Cita ${apt.code} marcada como: ${label}`);
    loadDayData();
  };

  const handleComplete = async (apt: Appointment) => {
    await handleUpdateStatus(apt, 'completed');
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

  useEffect(() => {
    if (!rescheduleModalApt) return;
    let cancelled = false;
    setRescheduleLoading(true);
    setRescheduleError('');
    bookingService
      .getDayAvailability(
        rescheduleDate,
        rescheduleModalApt.serviceId,
        rescheduleBarberId,
        rescheduleModalApt.serviceType === 'home' ? 'home' : 'in_shop'
      )
      .then((avail) => {
        if (!cancelled) setRescheduleAvail(avail);
      })
      .catch(() => {
        if (!cancelled) setRescheduleAvail(null);
      })
      .finally(() => {
        if (!cancelled) setRescheduleLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rescheduleModalApt, rescheduleDate, rescheduleBarberId, bookingService]);

  const openRescheduleModal = (apt: Appointment) => {
    setRescheduleModalApt(apt);
    setRescheduleDate(apt.date >= today ? apt.date : today);
    setRescheduleBarberId(lockedBarberId || apt.barberId);
    setRescheduleTime('');
    setRescheduleAvail(null);
    setRescheduleError('');
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleModalApt || !rescheduleDate || !rescheduleTime) return;
    setRescheduleSaving(true);
    setRescheduleError('');
    try {
      await bookingService.rescheduleBooking(rescheduleModalApt.id, {
        date: rescheduleDate,
        time: rescheduleTime,
        barberId: rescheduleBarberId || rescheduleModalApt.barberId,
      });
      const movedCode = rescheduleModalApt.code;
      const movedDate = rescheduleDate;
      const movedTime = rescheduleTime;
      setRescheduleModalApt(null);
      if (movedDate !== selectedDate) {
        setSelectedDate(movedDate);
      } else {
        await loadDayData();
      }
      showToast(
        `Cita ${movedCode} reprogramada para ${formatFullDate(movedDate)} a las ${formatTime12h(
          movedTime
        )} (pago y comprobante conservados)`
      );
    } catch (e: unknown) {
      setRescheduleError((e as Error).message || 'No se pudo reprogramar la cita.');
    } finally {
      setRescheduleSaving(false);
    }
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
          barberId: lockedBarberId || manualForm.barberId,
          clientDocument: manualForm.clientDocument.trim() || undefined,
          clientName: formatProperName(manualForm.clientName),
          clientPhone: manualForm.clientPhone || 'Presencial',
          notes: manualForm.notes || 'Cita manual',
          serviceType: manualForm.serviceType,
          homeAddress:
            manualForm.serviceType === 'home' ? manualForm.homeAddress.trim() : '',
          depositPaid: manualForm.markPaid,
        },
        business
      );
      setShowManualModal(false);
      setManualForm({
        ...manualForm,
        clientDocument: '',
        clientName: '',
        clientPhone: '',
        time: '',
        notes: '',
        serviceType: 'in_shop',
        homeAddress: '',
      });
      showToast('Cita manual agendada');
      loadDayData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error al agendar');
    }
  };

  const allNavItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: Array<'admin' | 'barber' | 'receptionist' | 'client'>;
  }[] = [
    { id: 'agenda', label: isBarberRole ? 'Mi Agenda' : 'Agenda', icon: Calendar, roles: ['admin', 'barber', 'receptionist'] },
    { id: 'reports', label: 'Reportes', icon: FileSpreadsheet, roles: ['admin'] },
    { id: 'accounting', label: isBarberRole ? 'Mis Ingresos' : 'Contabilidad', icon: BarChart3, roles: ['admin', 'barber', 'receptionist'] },
    { id: 'clients', label: 'Clientes', icon: Users, roles: ['admin', 'receptionist'] },
    { id: 'barbers', label: 'Barberos', icon: Scissors, roles: ['admin'] },
    { id: 'payments', label: 'Abono y Cuentas', icon: CreditCard, roles: ['admin'] },
    { id: 'schedule', label: isBarberRole ? 'Mis Bloqueos' : 'Bloqueos', icon: Lock, roles: ['admin', 'barber', 'receptionist'] },
    { id: 'image', label: 'Imagen Estados', icon: ImageIcon, roles: ['admin', 'barber', 'receptionist'] },
    { id: 'settings', label: 'Negocio y Footer', icon: Settings, roles: ['admin'] },
    { id: 'users', label: isAdminRole ? 'Usuarios y Clave' : 'Mi Clave', icon: Shield, roles: ['admin', 'barber', 'receptionist'] },
  ];

  const navItems = allNavItems.filter((item) =>
    user?.role ? item.roles.includes(user.role) : true
  );

  useEffect(() => {
    if (navItems.length > 0 && !navItems.some((item) => item.id === tab)) {
      setTab(navItems[0].id);
    }
  }, [navItems, tab]);

  const updateTabsScrollState = useCallback(() => {
    const el = tabsScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateTabsScrollState();
    window.addEventListener('resize', updateTabsScrollState);
    return () => window.removeEventListener('resize', updateTabsScrollState);
  }, [updateTabsScrollState, navItems.length]);

  const scrollTabsBy = (delta: number) => {
    tabsScrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const filteredAppointments = appointments.filter((a) => {
    if (statusFilter === 'cancelled') {
      if (!isCancelledAppointmentStatus(a.status)) return false;
    } else if (statusFilter !== 'all' && a.status !== statusFilter) {
      return false;
    }
    if (agendaSearch.trim()) {
      const q = agendaSearch.toLowerCase();
      return (
        a.clientName.toLowerCase().includes(q) ||
        a.clientPhone.toLowerCase().includes(q) ||
        (a.clientDocument || '').toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const selectedBarberName =
    filterBarberId === 'all'
      ? 'Todos'
      : barbers.find((b) => b.id === filterBarberId)?.name || '';

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-4 sm:space-y-5">
      {toast && (
        <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-5 sm:max-w-sm z-50 bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 px-4 py-2.5 rounded-xl text-xs font-bold shadow-xl border border-zinc-800 dark:border-amber-400 text-center sm:text-left">
          {toast}
        </div>
      )}

      {/* HEADER */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs dark:shadow-none">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Panel {roleDisplayName}
            </span>
            {realtimeConnected && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
                En vivo
              </span>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold mt-0.5">{business.name}</h1>
          {user && (
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              Sesión:{' '}
              <strong className="text-zinc-800 dark:text-zinc-200">{user.name}</strong> ·{' '}
              {roleDisplayName}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {!isBarberRole ? (
            <select
              value={filterBarberId}
              onChange={(e) => setFilterBarberId(e.target.value)}
              className="flex-1 sm:flex-none bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold rounded-xl px-3 py-2.5 min-h-[40px]"
            >
              <option value="all">Todos los barberos</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold">
              Agenda de: {selectedBarberName}
            </span>
          )}
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="flex-1 sm:flex-none bg-zinc-50 dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold rounded-xl px-3 py-2.5 min-h-[40px]"
          />
          <BarberNotificationBell
            items={barberAlerts.items}
            unreadCount={barberAlerts.unreadCount}
            soundEnabled={barberAlerts.soundEnabled}
            onToggleSound={() => barberAlerts.setSoundEnabled((v) => !v)}
            browserPermission={barberAlerts.browserPermission}
            onRequestBrowserPermission={barberAlerts.requestBrowserPermission}
            onMarkAllRead={barberAlerts.markAllRead}
          />
          <button
            type="button"
            onClick={loadDayData}
            className="p-2.5 min-h-[40px] rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-transparent cursor-pointer"
            title="Refrescar"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-2.5 min-h-[40px] rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            title="Cerrar sesión"
          >
            <LogOut className="w-3.5 h-3.5" />
            Salir
          </button>
        </div>
      </div>

      {barberAlerts.activeBanner && (
        <BarberUpcomingBanner
          alert={barberAlerts.activeBanner}
          onDismiss={barberAlerts.dismissBanner}
        />
      )}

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

      {/* MODULE TABS SLIDER */}
      <div className="relative flex items-center">
        {canScrollLeft && (
          <div className="absolute left-0 top-0 bottom-1 z-10 flex items-center pr-6 bg-gradient-to-r from-zinc-50 via-zinc-50/90 to-transparent dark:from-zinc-950 dark:via-zinc-950/90">
            <button
              type="button"
              onClick={() => scrollTabsBy(-240)}
              aria-label="Desplazar menú a la izquierda"
              className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-amber-500 hover:text-amber-500 shadow-md flex items-center justify-center transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        <div
          ref={tabsScrollRef}
          onScroll={updateTabsScrollState}
          onWheel={(e) => {
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && tabsScrollRef.current) {
              tabsScrollRef.current.scrollLeft += e.deltaY;
            }
          }}
          className="flex gap-1.5 overflow-x-auto no-scrollbar scroll-smooth snap-x pb-1 w-full px-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  setTab(item.id);
                  e.currentTarget.scrollIntoView({
                    behavior: 'smooth',
                    inline: 'center',
                    block: 'nearest',
                  });
                }}
                className={`snap-start shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 shadow-xs'
                    : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 hover:border-amber-500/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {canScrollRight && (
          <div className="absolute right-0 top-0 bottom-1 z-10 flex items-center pl-6 bg-gradient-to-l from-zinc-50 via-zinc-50/90 to-transparent dark:from-zinc-950 dark:via-zinc-950/90">
            <button
              type="button"
              onClick={() => scrollTabsBy(240)}
              aria-label="Desplazar menú a la derecha"
              className="w-8 h-8 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-amber-500 hover:text-amber-500 shadow-md flex items-center justify-center transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* AGENDA TAB */}
      {tab === 'agenda' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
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

          {/* AGENDA FILTERS */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={agendaSearch}
                onChange={(e) => setAgendaSearch(e.target.value)}
                placeholder="Filtrar por cliente, documento, código o servicio..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
              />
            </div>
            <div className="flex sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar w-full sm:w-auto pb-0.5 sm:pb-0">
              {(
                [
                  ['all', 'Todas'],
                  ['pre_confirmed', 'Pre-confirmadas'],
                  ['confirmed', 'Confirmadas'],
                  ['in_progress', 'En atención'],
                  ['completed', 'Completadas'],
                  ['no_show', 'No se presentó'],
                  ['payment_rejected', 'Pago rechazado'],
                  ['cancelled', 'Canceladas'],
                ] as const
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 min-h-[34px] rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
                    statusFilter === st
                      ? 'bg-amber-500 text-zinc-950'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredAppointments.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-10 text-center text-sm text-zinc-500">
              No hay citas registradas para este filtro.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredAppointments.map((apt) => {
                const statusMeta = APPOINTMENT_STATUS_META[apt.status] || {
                  label: apt.status,
                  shortLabel: apt.status,
                  badgeClass: 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500',
                };
                const isInactive = isInactiveAppointmentStatus(apt.status);
                return (
                <div
                  key={apt.id}
                  className={`bg-white dark:bg-zinc-900 border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 ${
                    isInactive
                      ? 'opacity-55 border-zinc-200 dark:border-zinc-800'
                      : apt.status === 'pre_confirmed'
                      ? 'border-amber-500/70'
                      : apt.status === 'in_progress'
                      ? 'border-sky-500/70'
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
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusMeta.badgeClass}`}
                        >
                          {apt.status === 'pre_confirmed'
                            ? 'Pre-confirmada · Pend. pago'
                            : statusMeta.label}
                        </span>
                        {apt.serviceType === 'home' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
                            <Home className="w-2.5 h-2.5" />
                            A domicilio
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        {apt.serviceName} · <strong>{formatCOP(apt.price)}</strong>
                        {apt.serviceType === 'home' && Number(apt.homeFee || 0) > 0
                          ? ` (incl. ${formatCOP(Number(apt.homeFee))} dom.)`
                          : ''}{' '}
                        · {apt.barberName} · {apt.clientPhone}
                      </div>
                      {apt.serviceType === 'home' && apt.homeAddress && (
                        <div className="text-[11px] text-sky-700 dark:text-sky-300 mt-1 flex flex-wrap items-center gap-1.5">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="break-words">{apt.homeAddress}</span>
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(apt.homeAddress)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-0.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 font-bold text-sky-700 dark:text-sky-300"
                          >
                            Google Maps
                          </a>
                        </div>
                      )}
                      {apt.depositRequired && (
                        <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                          {apt.remainingAmount === 0 ? (
                            <span className="font-bold text-emerald-600 dark:text-emerald-400">
                              Pago total (100%): {formatCOP(apt.depositAmount)} · Sin saldo pendiente
                            </span>
                          ) : (
                            <span>
                              Abono ({apt.depositPercentage}%): {formatCOP(apt.depositAmount)} ·
                              Saldo: {formatCOP(apt.remainingAmount)}
                            </span>
                          )}
                          {apt.paymentAccountLabel ? ` · ${apt.paymentAccountLabel}` : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {!isInactive && (
                    <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-100 dark:border-zinc-800/80">
                      {apt.paymentReceiptUrl && (
                        <button
                          type="button"
                          onClick={() => setReceiptModalApt(apt)}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          Ver comprobante
                        </button>
                      )}
                      {apt.status === 'pre_confirmed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyDeposit(apt, apt.remainingAmount === 0)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {apt.remainingAmount === 0 ? 'Confirmar pago total' : 'Verificar abono'}
                          </button>
                          {apt.remainingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => handleVerifyDeposit(apt, true)}
                              title="Confirmar si el comprobante corresponde al 100% del servicio"
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-emerald-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              Pago total
                            </button>
                          )}
                        </>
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
                      {apt.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(apt, 'in_progress')}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          En atención
                        </button>
                      )}
                      {apt.status !== 'completed' && apt.status !== 'in_progress' && (
                        <button
                          type="button"
                          onClick={() => openRescheduleModal(apt)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-600 dark:text-indigo-400 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Reprogramar
                        </button>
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
                      {apt.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => setCancelModalApt(apt)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancelar / No asistió
                        </button>
                      )}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'reports' && isAdminRole && (
        <ReportsModule business={business} today={today} barbers={barbers} />
      )}

      {tab === 'accounting' && (
        <AccountingModule
          today={today}
          barbers={barbers}
          lockedBarberId={lockedBarberId}
        />
      )}

      {tab === 'clients' && canViewClients && (
        <ClientsModule business={business} onNotify={showToast} />
      )}

      {tab === 'barbers' && isAdminRole && (
        <BarbersModule
          barbers={barbers}
          onChanged={onConfigChanged}
          onNotify={showToast}
        />
      )}

      {tab === 'payments' && isAdminRole && (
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
            {isAdminRole && (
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
            )}
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
            {(dayAvailability?.slots || []).map((slot) => {
              const isBooked = slot.status === 'booked';
              const isBlocked = slot.status === 'blocked';
              const isLunch = slot.status === 'lunch';
              const isPast = slot.status === 'past';
              return (
                <button
                  key={slot.time}
                  type="button"
                  disabled={isBooked || isLunch || isPast || dayAvailability?.isClosedDay}
                  onClick={() => handleToggleSlotBlock(slot.time)}
                  className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-0.5 ${
                    isBooked
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 cursor-not-allowed'
                      : isBlocked
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-500 cursor-pointer'
                      : isLunch || isPast
                      ? 'bg-zinc-100 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-400 cursor-not-allowed opacity-60'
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
                    ) : isPast ? (
                      'Pasada'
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

      {tab === 'settings' && isAdminRole && (
        <SettingsModule
          business={business}
          services={services}
          serviceCategories={config.serviceCategories || []}
          onChanged={onConfigChanged}
          onNotify={showToast}
        />
      )}

      {tab === 'users' && <UsersModule barbers={barbers} onNotify={showToast} />}

      {/* RECEIPT VIEWER MODAL */}
      {cancelModalApt && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setCancelModalApt(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-sm w-full max-h-[90dvh] overflow-y-auto p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-bold text-zinc-900 dark:text-white text-sm">
                Cambiar estado · {cancelModalApt.code}
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                {cancelModalApt.clientName} · {cancelModalApt.serviceName} ({formatTime12h(cancelModalApt.time)})
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={async () => {
                  const target = cancelModalApt;
                  setCancelModalApt(null);
                  await handleUpdateStatus(target, 'no_show');
                }}
                className="w-full p-3 rounded-xl border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 text-left transition cursor-pointer"
              >
                <div className="text-xs font-extrabold text-orange-600 dark:text-orange-400">
                  No se presentó (No-show)
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  El cliente no llegó a la cita · libera el cupo y queda registrado.
                </div>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = cancelModalApt;
                  setCancelModalApt(null);
                  await handleUpdateStatus(target, 'payment_rejected');
                }}
                className="w-full p-3 rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-left transition cursor-pointer"
              >
                <div className="text-xs font-extrabold text-red-600 dark:text-red-400">
                  Pago rechazado (comprobante no válido)
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  No se reflejó la transferencia o comprobante falso · libera el cupo y no suma a caja.
                </div>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = cancelModalApt;
                  setCancelModalApt(null);
                  await handleUpdateStatus(target, 'cancelled_by_client');
                }}
                className="w-full p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-left transition cursor-pointer"
              >
                <div className="text-xs font-extrabold text-rose-600 dark:text-rose-400">
                  Cancelada por el cliente
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  El cliente avisó que no podrá asistir · libera el cupo.
                </div>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = cancelModalApt;
                  setCancelModalApt(null);
                  await handleUpdateStatus(target, 'cancelled_by_barber');
                }}
                className="w-full p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950 hover:border-rose-500/50 text-left transition cursor-pointer"
              >
                <div className="text-xs font-extrabold text-zinc-800 dark:text-zinc-200">
                  Cancelada por la barbería
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5">
                  Imprevisto del barbero o del local · libera el cupo.
                </div>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCancelModalApt(null)}
              className="w-full py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
            >
              Volver
            </button>
          </div>
        </div>
      )}

      {receiptModalApt && receiptModalApt.paymentReceiptUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setReceiptModalApt(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-amber-500" />
                  Comprobante · {receiptModalApt.clientName}
                </h3>
                <p className="text-[11px] text-zinc-500">
                  {receiptModalApt.serviceName} · Abono {formatCOP(receiptModalApt.depositAmount)}
                  {receiptModalApt.paymentAccountLabel
                    ? ` · ${receiptModalApt.paymentAccountLabel}`
                    : ''}
                  {receiptModalApt.paymentReference
                    ? ` · Ref: ${receiptModalApt.paymentReference}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModalApt(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-950 flex items-center justify-center max-h-[65vh]">
              <img
                src={receiptModalApt.paymentReceiptUrl}
                alt={`Comprobante de ${receiptModalApt.clientName}`}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setReceiptModalApt(null)}
                className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer"
              >
                Cerrar
              </button>
              {receiptModalApt.status === 'pre_confirmed' && (
                <>
                  {receiptModalApt.remainingAmount > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        const target = receiptModalApt;
                        setReceiptModalApt(null);
                        await handleVerifyDeposit(target, false);
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Confirmar abono ({formatCOP(receiptModalApt.depositAmount)})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      const target = receiptModalApt;
                      setReceiptModalApt(null);
                      await handleVerifyDeposit(target, true);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Confirmar pago total ({formatCOP(receiptModalApt.price)})
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const target = receiptModalApt;
                      setReceiptModalApt(null);
                      await handleUpdateStatus(target, 'payment_rejected');
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-500 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Rechazar comprobante (libera cupo)
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {rescheduleModalApt && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-extrabold text-zinc-900 dark:text-white inline-flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-indigo-500 shrink-0" />
                  Reprogramar cita
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {rescheduleModalApt.code} · {rescheduleModalApt.clientName} ·{' '}
                  {rescheduleModalApt.serviceName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRescheduleModalApt(null)}
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 space-y-0.5">
              <p className="font-bold">Se conserva el pago y el comprobante de la cita</p>
              <p className="text-[11px] opacity-90">
                {rescheduleModalApt.depositAmount > 0
                  ? rescheduleModalApt.remainingAmount === 0
                    ? `Pago total (100%): ${formatCOP(rescheduleModalApt.depositAmount)} (${
                        rescheduleModalApt.depositPaid ? 'verificado' : 'pendiente de verificar'
                      })`
                    : `Abono: ${formatCOP(rescheduleModalApt.depositAmount)} (${
                        rescheduleModalApt.depositPaid ? 'verificado' : 'pendiente de verificar'
                      }) · Saldo: ${formatCOP(rescheduleModalApt.remainingAmount)}`
                  : `Total del servicio: ${formatCOP(rescheduleModalApt.price)}`}
                {rescheduleModalApt.paymentReceiptUrl ? ' · Comprobante adjunto intacto.' : ''}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
                  Nueva fecha
                </label>
                <input
                  type="date"
                  min={today}
                  value={rescheduleDate}
                  onChange={(e) => {
                    setRescheduleDate(e.target.value);
                    setRescheduleTime('');
                  }}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
                  Barbero
                </label>
                <select
                  value={rescheduleBarberId}
                  disabled={isBarberRole}
                  onChange={(e) => {
                    setRescheduleBarberId(e.target.value);
                    setRescheduleTime('');
                  }}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl disabled:opacity-60"
                >
                  {barbers
                    .filter((b) => b.active !== false || b.id === rescheduleModalApt.barberId)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Horarios disponibles ({formatFullDate(rescheduleDate)})
              </label>
              {rescheduleLoading ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  Consultando cupos disponibles...
                </p>
              ) : rescheduleAvail?.isClosedDay ? (
                <p className="text-xs text-rose-500 py-3 text-center">
                  La barbería está cerrada en esa fecha.
                </p>
              ) : (rescheduleAvail?.slots || []).filter((s) => s.status === 'available').length ===
                0 ? (
                <p className="text-xs text-zinc-500 py-3 text-center">
                  No hay horarios disponibles ese día con este barbero.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-0.5">
                  {(rescheduleAvail?.slots || [])
                    .filter((s) => s.status === 'available')
                    .map((slot) => {
                      const active = rescheduleTime === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          onClick={() => setRescheduleTime(slot.time)}
                          className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600 shadow'
                              : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:border-indigo-500'
                          }`}
                        >
                          {slot.label}
                        </button>
                      );
                    })}
                </div>
              )}
            </div>

            {rescheduleError && (
              <p className="text-xs text-rose-500 font-semibold">{rescheduleError}</p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRescheduleModalApt(null)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={!rescheduleTime || rescheduleSaving}
                onClick={handleConfirmReschedule}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
              >
                {rescheduleSaving ? 'Guardando...' : 'Confirmar reprogramación'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANUAL APPOINTMENT MODAL */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateManual}
            className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 space-y-3 shadow-2xl"
          >
            <h3 className="font-bold text-zinc-900 dark:text-white">
              Agendar cita manual ({formatFullDate(selectedDate)})
            </h3>
            <input
              type="text"
              value={manualForm.clientDocument}
              onChange={(e) => setManualForm({ ...manualForm, clientDocument: e.target.value })}
              placeholder="Documento / Cédula (opcional)"
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <input
              type="text"
              required
              autoCapitalize="words"
              value={manualForm.clientName}
              onChange={(e) =>
                setManualForm({ ...manualForm, clientName: formatProperName(e.target.value, true) })
              }
              onBlur={(e) =>
                setManualForm({ ...manualForm, clientName: formatProperName(e.target.value) })
              }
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
              {isBarberRole ? (
                <div className="px-3 py-2 text-sm border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300 rounded-xl font-semibold truncate">
                  {selectedBarberName}
                </div>
              ) : (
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
              )}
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
            {business.homeServiceEnabled !== false && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setManualForm({ ...manualForm, serviceType: 'in_shop', homeAddress: '' })
                    }
                    className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                      manualForm.serviceType === 'in_shop'
                        ? 'bg-amber-500/15 border-amber-500 text-amber-700 dark:text-amber-300'
                        : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    En barbería
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualForm({ ...manualForm, serviceType: 'home' })}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border cursor-pointer ${
                      manualForm.serviceType === 'home'
                        ? 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300'
                        : 'border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    A domicilio (+{formatCOP(Number(business.homeServiceFee ?? 15000))})
                  </button>
                </div>
                {manualForm.serviceType === 'home' && (
                  <input
                    type="text"
                    required
                    value={manualForm.homeAddress}
                    onChange={(e) => setManualForm({ ...manualForm, homeAddress: e.target.value })}
                    placeholder="Dirección completa y barrio / referencia *"
                    className="w-full px-3 py-2 text-sm border border-sky-300 dark:border-sky-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
                  />
                )}
              </div>
            )}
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
