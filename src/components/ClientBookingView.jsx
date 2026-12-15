import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Scissors,
  Clock,
  MapPin,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  MessageCircle,
  Search,
  X,
  User,
  Phone,
  Sparkles,
  AlertCircle,
  CreditCard,
  Copy,
  Check,
  ShieldCheck,
  Users,
  Instagram,
  ArrowDown,
  Wallet,
} from 'lucide-react';
import {
  api,
  formatCOP,
  formatShortDay,
  formatDayNumber,
  formatShortMonth,
  formatFullDate,
  formatTime12h,
  buildWhatsAppUrl,
} from '../utils/format';
import { DEFAULT_HERO_IMAGE } from '../utils/localStore';

function BarberAvatar({ barber, size = 'md' }) {
  const dims =
    size === 'lg'
      ? 'w-14 h-14 text-lg'
      : size === 'sm'
      ? 'w-9 h-9 text-xs'
      : 'w-12 h-12 text-sm';

  if (barber.photoUrl) {
    return (
      <img
        src={barber.photoUrl}
        alt={barber.name}
        className={`${dims} rounded-full object-cover border-2 border-amber-400/60 shrink-0`}
      />
    );
  }
  const initials = barber.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div
      style={{ backgroundColor: barber.avatarColor || '#d97706' }}
      className={`${dims} rounded-full text-white font-bold flex items-center justify-center shrink-0 shadow-xs`}
    >
      {initials}
    </div>
  );
}

export default function ClientBookingView({ config, onBookingCreated }) {
  const { business, barbers = [], paymentAccounts = [], services = [], today } = config;
  const activeServices = services.filter((s) => s.active !== false);
  const activeBarbers = barbers.filter((b) => b.active !== false);
  const activeAccounts = paymentAccounts.filter((p) => p.active !== false);

  const depositEnabled =
    Boolean(business.depositEnabled) && Number(business.depositPercentage) > 0;
  const depositPct = depositEnabled ? Number(business.depositPercentage) : 0;

  const bookingRef = useRef(null);

  // Steps: 1: Service, 2: Barber, 3: Date & Time, 4: Client Details, 5: Pre-confirmation & Payment, 6: Done
  const [step, setStep] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState('Todos');
  const [selectedService, setSelectedService] = useState(null);
  const [selectedBarberId, setSelectedBarberId] = useState('any');
  const [days, setDays] = useState([]);
  const [selectedDate, setSelectedDate] = useState(today);
  const [dayAvailability, setDayAvailability] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');

  // Pre-confirmation / Payment state
  const [selectedAccountId, setSelectedAccountId] = useState(activeAccounts[0]?.id || '');
  const [paymentReference, setPaymentReference] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedApt, setConfirmedApt] = useState(null);

  // Lookup modal
  const [showLookup, setShowLookup] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  useEffect(() => {
    if (activeAccounts.length > 0 && !activeAccounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(activeAccounts[0].id);
    }
  }, [activeAccounts, selectedAccountId]);

  const loadDays = useCallback(async (serviceId, barberId) => {
    try {
      const res = await api(
        `/api/availability/days?days=14&serviceId=${encodeURIComponent(
          serviceId || ''
        )}&barberId=${encodeURIComponent(barberId || 'any')}`
      );
      setDays(res.days);
    } catch {
      // ignore
    }
  }, []);

  const loadDaySlots = useCallback(async (date, serviceId, barberId) => {
    setLoadingSlots(true);
    try {
      const res = await api(
        `/api/availability?date=${encodeURIComponent(date)}&serviceId=${encodeURIComponent(
          serviceId || ''
        )}&barberId=${encodeURIComponent(barberId || 'any')}`
      );
      setDayAvailability(res);
    } catch {
      setDayAvailability(null);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (selectedService && step >= 3 && step < 6) {
      loadDays(selectedService.id, selectedBarberId);
      loadDaySlots(selectedDate, selectedService.id, selectedBarberId);
    }
  }, [selectedService, selectedBarberId, selectedDate, step, loadDays, loadDaySlots]);

  const scrollToBooking = () => {
    bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const categories = ['Todos', ...new Set(activeServices.map((s) => s.category || 'Cortes'))];
  const filteredServices =
    categoryFilter === 'Todos'
      ? activeServices
      : activeServices.filter((s) => (s.category || 'Cortes') === categoryFilter);

  const selectedBarberObj =
    selectedBarberId === 'any'
      ? null
      : activeBarbers.find((b) => b.id === selectedBarberId);

  const depositAmount =
    selectedService && depositEnabled
      ? Math.round((selectedService.price * depositPct) / 100)
      : 0;
  const remainingAmount = selectedService ? selectedService.price - depositAmount : 0;

  const handleSelectService = (srv) => {
    setSelectedService(srv);
    setSelectedTime(null);
    setError('');
    setStep(2);
  };

  const handleSelectBarber = (barberId) => {
    setSelectedBarberId(barberId);
    setSelectedTime(null);
    setError('');
    setStep(3);
  };

  const handleQuickPickBarberFromHome = (barberId) => {
    setSelectedBarberId(barberId);
    scrollToBooking();
  };

  const handleProceedToPreConfirm = (e) => {
    e.preventDefault();
    setError('');
    if (!clientName.trim() || !clientPhone.trim()) {
      setError('Ingresa tu nombre y número de WhatsApp.');
      return;
    }
    if (depositEnabled) {
      setStep(5);
    } else {
      handleFinalSubmit();
    }
  };

  const handleFinalSubmit = async () => {
    setError('');
    setSubmitting(true);
    const chosenAcc = activeAccounts.find((a) => a.id === selectedAccountId);
    try {
      const created = await api('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          date: selectedDate,
          time: selectedTime,
          serviceId: selectedService.id,
          barberId: selectedBarberId,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim(),
          notes: notes.trim(),
          paymentAccountLabel: chosenAcc ? chosenAcc.bankName : '',
          paymentReference: paymentReference.trim(),
        }),
      });
      setConfirmedApt(created);
      setStep(6);
      if (onBookingCreated) onBookingCreated();
    } catch (err) {
      setError(err.message);
      loadDaySlots(selectedDate, selectedService.id, selectedBarberId);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyAccount = async (acc) => {
    await navigator.clipboard.writeText(acc.accountNumber);
    setCopiedId(acc.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const resetBooking = () => {
    setStep(1);
    setSelectedService(null);
    setSelectedBarberId('any');
    setSelectedTime(null);
    setClientName('');
    setClientPhone('');
    setNotes('');
    setPaymentReference('');
    setError('');
    setConfirmedApt(null);
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!lookupQuery.trim()) return;
    setLookupLoading(true);
    try {
      const res = await api(
        `/api/appointments?query=${encodeURIComponent(lookupQuery.trim())}`
      );
      setLookupResults(res.appointments);
    } catch {
      setLookupResults([]);
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCancelLookupApt = async (id) => {
    try {
      await api(`/api/appointments/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      setLookupResults((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a))
      );
      if (onBookingCreated) onBookingCreated();
    } catch {
      // ignore
    }
  };

  const morningSlots = (dayAvailability?.slots || []).filter(
    (s) => Number(s.time.split(':')[0]) < 12
  );
  const afternoonSlots = (dayAvailability?.slots || []).filter(
    (s) => Number(s.time.split(':')[0]) >= 12
  );

  const heroBg = business.heroImageUrl || DEFAULT_HERO_IMAGE;

  const stepsMeta = depositEnabled
    ? [
        { num: 1, label: 'Servicio' },
        { num: 2, label: 'Barbero' },
        { num: 3, label: 'Fecha y hora' },
        { num: 4, label: 'Datos' },
        { num: 5, label: 'Pre-confirmación' },
      ]
    : [
        { num: 1, label: 'Servicio' },
        { num: 2, label: 'Barbero' },
        { num: 3, label: 'Fecha y hora' },
        { num: 4, label: 'Datos' },
      ];

  return (
    <div className="max-w-5xl mx-auto pb-20 space-y-8">
      {/* FULL-DESIGN HERO WITH CONFIGURABLE BACKGROUND IMAGE */}
      <section className="relative rounded-3xl overflow-hidden shadow-xl bg-stone-950 text-white min-h-[340px] sm:min-h-[390px] flex flex-col justify-end">
        <img
          src={heroBg}
          alt={business.name}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/70 to-stone-950/25" />

        <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold backdrop-blur-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Abierto hoy · {formatTime12h(business.openTime)} – {formatTime12h(business.closeTime)}
            </span>
            {depositEnabled && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold backdrop-blur-xs">
                <ShieldCheck className="w-3.5 h-3.5" />
                Reserva con {depositPct}% de abono
              </span>
            )}
          </div>

          <div>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {business.name}
            </h1>
            <p className="text-amber-300 font-medium text-sm sm:text-base mt-1">
              {business.tagline}
            </p>
            {business.description && (
              <p className="text-stone-300 text-xs sm:text-sm mt-2 max-w-xl leading-relaxed">
                {business.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={scrollToBooking}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-sm inline-flex items-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer"
            >
              <Calendar className="w-4 h-4" />
              Agendar cita ahora
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLookup(true);
                setLookupResults(null);
                setLookupQuery('');
              }}
              className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm inline-flex items-center gap-1.5 backdrop-blur-xs transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Mis citas
            </button>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-stone-300">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              {business.address}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-amber-400" />
              {activeBarbers.length} barberos disponibles
            </span>
            {business.instagram && (
              <span className="inline-flex items-center gap-1.5">
                <Instagram className="w-3.5 h-3.5 text-amber-400" />
                {business.instagram}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* TEAM SHOWCASE STRIP */}
      {activeBarbers.length > 0 && step === 1 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-base font-bold text-stone-900">Nuestro equipo de barberos</h2>
              <p className="text-xs text-stone-500">
                Elige a tu barbero favorito o agenda con el primero disponible
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            {activeBarbers.map((barber) => (
              <button
                key={barber.id}
                type="button"
                onClick={() => handleQuickPickBarberFromHome(barber.id)}
                className={`text-left bg-white border rounded-2xl p-4 shadow-xs hover:shadow-md transition flex items-start gap-3 cursor-pointer ${
                  selectedBarberId === barber.id
                    ? 'border-amber-500 ring-2 ring-amber-500/20'
                    : 'border-stone-200 hover:border-amber-400'
                }`}
              >
                <BarberAvatar barber={barber} size="md" />
                <div className="min-w-0">
                  <div className="font-bold text-stone-900 text-sm truncate">{barber.name}</div>
                  <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
                    {barber.role}
                  </div>
                  {barber.bio && (
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2">{barber.bio}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* DYNAMIC BOOKING SECTION */}
      <section ref={bookingRef} className="scroll-mt-20 grid lg:grid-cols-12 gap-6 items-start">
        {/* Main Wizard Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* Dynamic Progress Stepper */}
          {step < 6 && (
            <div className="bg-white border border-stone-200 rounded-2xl p-3.5 shadow-xs overflow-x-auto no-scrollbar">
              <div className="flex items-center justify-between min-w-[380px]">
                {stepsMeta.map((item, idx) => {
                  const active = step === item.num;
                  const done = step > item.num;
                  return (
                    <React.Fragment key={item.num}>
                      <button
                        type="button"
                        disabled={!done}
                        onClick={() => done && setStep(item.num)}
                        className={`flex items-center gap-1.5 text-xs font-semibold transition whitespace-nowrap ${
                          done
                            ? 'text-emerald-700 cursor-pointer'
                            : active
                            ? 'text-stone-900'
                            : 'text-stone-400'
                        }`}
                      >
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                            done
                              ? 'bg-emerald-600 text-white'
                              : active
                              ? 'bg-stone-900 text-amber-400'
                              : 'bg-stone-200 text-stone-500'
                          }`}
                        >
                          {done ? '✓' : item.num}
                        </span>
                        <span>{item.label}</span>
                      </button>
                      {idx < stepsMeta.length - 1 && (
                        <div
                          className={`flex-1 h-0.5 mx-2 rounded ${
                            step > item.num ? 'bg-emerald-500' : 'bg-stone-200'
                          }`}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 1: SERVICE */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-stone-900">1. Elige tu servicio</h2>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-stone-900 text-amber-400'
                          : 'bg-stone-200/80 text-stone-700 hover:bg-stone-300'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {filteredServices.map((srv) => {
                  const srvDeposit = depositEnabled
                    ? Math.round((srv.price * depositPct) / 100)
                    : 0;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleSelectService(srv)}
                      className="w-full text-left bg-white hover:bg-amber-50/40 border border-stone-200 hover:border-amber-400 rounded-2xl p-4 shadow-xs transition flex items-center justify-between gap-3 group cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900">{srv.name}</span>
                          {srv.category && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                              {srv.category}
                            </span>
                          )}
                        </div>
                        {srv.description && (
                          <p className="text-xs text-stone-500 mt-0.5">{srv.description}</p>
                        )}
                        <div className="flex items-center gap-3 mt-2 text-xs text-stone-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            {srv.duration} min
                          </span>
                          {depositEnabled && (
                            <span className="text-amber-700 font-medium">
                              Abono {depositPct}%: {formatCOP(srvDeposit)}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-extrabold text-stone-900 text-sm bg-stone-100 group-hover:bg-amber-100 px-3 py-1.5 rounded-xl transition">
                          {formatCOP(srv.price)}
                        </span>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-amber-600" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: BARBER SELECTION */}
          {step === 2 && selectedService && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-stone-900">2. Elige tu barbero</h2>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-semibold text-stone-500 hover:text-stone-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Cambiar servicio
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {/* Any barber option */}
                <button
                  type="button"
                  onClick={() => handleSelectBarber('any')}
                  className={`text-left bg-white border rounded-2xl p-4 shadow-xs transition flex items-center gap-3 cursor-pointer ${
                    selectedBarberId === 'any'
                      ? 'border-stone-900 ring-2 ring-stone-900/10'
                      : 'border-stone-200 hover:border-amber-400'
                  }`}
                >
                  <div className="w-12 h-12 rounded-full bg-stone-900 text-amber-400 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-stone-900 text-sm">
                      Cualquier barbero disponible
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Más horarios libres — asignamos el primero disponible.
                    </p>
                  </div>
                </button>

                {activeBarbers.map((barber) => (
                  <button
                    key={barber.id}
                    type="button"
                    onClick={() => handleSelectBarber(barber.id)}
                    className={`text-left bg-white border rounded-2xl p-4 shadow-xs transition flex items-center gap-3 cursor-pointer ${
                      selectedBarberId === barber.id
                        ? 'border-stone-900 ring-2 ring-stone-900/10'
                        : 'border-stone-200 hover:border-amber-400'
                    }`}
                  >
                    <BarberAvatar barber={barber} size="md" />
                    <div className="min-w-0">
                      <div className="font-bold text-stone-900 text-sm truncate">
                        {barber.name}
                      </div>
                      <div className="text-[11px] font-semibold text-amber-700">
                        {barber.role}
                      </div>
                      {barber.bio && (
                        <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">{barber.bio}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: DATE & TIME */}
          {step === 3 && selectedService && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-stone-900">3. Día y hora</h2>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs font-semibold text-stone-500 hover:text-stone-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Cambiar barbero
                </button>
              </div>

              {/* Day Strip */}
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {days.map((d) => {
                  const isSelected = d.date === selectedDate;
                  const noSlots = d.isClosedDay || d.availableCount === 0;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.date);
                        setSelectedTime(null);
                      }}
                      className={`shrink-0 w-[74px] rounded-2xl py-2.5 px-2 border text-center transition cursor-pointer ${
                        isSelected
                          ? 'bg-stone-900 text-white border-stone-900 shadow-md'
                          : noSlots
                          ? 'bg-stone-100 text-stone-400 border-stone-200'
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
                      <div className="text-lg font-bold leading-tight mt-0.5">
                        {formatDayNumber(d.date)}
                      </div>
                      <div
                        className={`text-[10px] ${
                          isSelected ? 'text-stone-300' : 'text-stone-400'
                        }`}
                      >
                        {formatShortMonth(d.date)}
                      </div>
                      <div
                        className={`mt-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full inline-block ${
                          d.isClosedDay
                            ? 'bg-stone-200 text-stone-500'
                            : d.availableCount === 0
                            ? 'bg-rose-100 text-rose-600'
                            : isSelected
                            ? 'bg-amber-500/25 text-amber-300'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {d.isClosedDay
                          ? 'Cerrado'
                          : d.availableCount === 0
                          ? 'Lleno'
                          : `${d.availableCount} cupos`}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Slots Grid */}
              <div className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-stone-900 capitalize">
                      {formatFullDate(selectedDate)}
                    </h3>
                    <p className="text-xs text-stone-500">
                      Disponibilidad de{' '}
                      <strong>
                        {selectedBarberObj ? selectedBarberObj.name : 'todos los barberos'}
                      </strong>
                    </p>
                  </div>
                  <Calendar className="w-4 h-4 text-amber-600" />
                </div>

                {loadingSlots ? (
                  <div className="py-8 text-center text-sm text-stone-400">
                    Consultando agenda en vivo...
                  </div>
                ) : dayAvailability?.isClosedDay ? (
                  <div className="py-8 text-center text-sm text-stone-600">
                    La barbería está cerrada este día. Selecciona otra fecha.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {[
                      { title: 'Mañana', list: morningSlots },
                      { title: 'Tarde / Noche', list: afternoonSlots },
                    ].map(
                      (group) =>
                        group.list.length > 0 && (
                          <div key={group.title}>
                            <div className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">
                              {group.title}
                            </div>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                              {group.list.map((slot) => {
                                const isAvailable = slot.status === 'available';
                                const isSelected = selectedTime === slot.time;
                                return (
                                  <button
                                    key={slot.time}
                                    type="button"
                                    disabled={!isAvailable}
                                    onClick={() => setSelectedTime(slot.time)}
                                    className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition ${
                                      isSelected
                                        ? 'bg-stone-900 text-amber-400 border-stone-900 shadow-sm cursor-pointer'
                                        : isAvailable
                                        ? 'bg-white text-stone-800 border-stone-200 hover:border-amber-500 hover:bg-amber-50/50 cursor-pointer'
                                        : 'bg-stone-100 text-stone-400 border-stone-100 line-through cursor-not-allowed'
                                    }`}
                                  >
                                    <div>{slot.label}</div>
                                    {selectedBarberId === 'any' &&
                                      isAvailable &&
                                      slot.availableBarberIds?.length > 1 && (
                                        <div
                                          className={`text-[10px] font-medium mt-0.5 ${
                                            isSelected ? 'text-stone-300' : 'text-emerald-600'
                                          }`}
                                        >
                                          {slot.availableBarberIds.length} libres
                                        </div>
                                      )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-3 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-semibold hover:bg-stone-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Atrás
                </button>
                <button
                  type="button"
                  disabled={!selectedTime}
                  onClick={() => setStep(4)}
                  className="flex-1 py-3 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 text-amber-400 disabled:text-white text-sm font-bold shadow-sm transition cursor-pointer disabled:cursor-not-allowed"
                >
                  {selectedTime
                    ? `Continuar con ${formatTime12h(selectedTime)}`
                    : 'Selecciona una hora disponible'}
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: CLIENT DETAILS */}
          {step === 4 && selectedService && (
            <form onSubmit={handleProceedToPreConfirm} className="space-y-4">
              <div className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <h2 className="text-lg font-extrabold text-stone-900">4. Tus datos</h2>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Nombre completo *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Ej: Andrés Vásquez"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Número de WhatsApp *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        required
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="Ej: 310 555 1234"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Notas o preferencias del corte (opcional)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej: Degradado medio con navaja, perfilar barba..."
                    className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-4 py-3 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-semibold hover:bg-stone-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Atrás
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-sm font-bold shadow-md transition cursor-pointer"
                >
                  {depositEnabled
                    ? `Continuar a Pre-confirmación (Abono ${formatCOP(depositAmount)})`
                    : submitting
                    ? 'Reservando...'
                    : 'Confirmar cita'}
                </button>
              </div>
            </form>
          )}

          {/* STEP 5: PRE-CONFIRMATION & DEPOSIT PAYMENT */}
          {step === 5 && selectedService && depositEnabled && (
            <div className="space-y-4">
              <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold mb-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      Paso final · Pre-confirmación de reserva
                    </div>
                    <h2 className="text-lg font-extrabold text-stone-900">
                      Realiza el abono del {depositPct}% para asegurar tu cupo
                    </h2>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Transfiere el valor del abono a cualquiera de las cuentas autorizadas y
                      confirma tu pre-reserva para enviar el comprobante por WhatsApp.
                    </p>
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                  </div>
                )}

                {/* Amount Breakdown */}
                <div className="bg-stone-900 text-white rounded-2xl p-4 grid sm:grid-cols-3 gap-3 text-center sm:text-left">
                  <div>
                    <div className="text-[11px] text-stone-400">Total del servicio</div>
                    <div className="text-base font-bold mt-0.5">
                      {formatCOP(selectedService.price)}
                    </div>
                  </div>
                  <div className="sm:border-x sm:border-stone-700 sm:px-4">
                    <div className="text-[11px] text-amber-400 font-semibold">
                      Abono a pagar ahora ({depositPct}%)
                    </div>
                    <div className="text-2xl font-extrabold text-amber-400 mt-0.5">
                      {formatCOP(depositAmount)}
                    </div>
                  </div>
                  <div className="sm:pl-2">
                    <div className="text-[11px] text-stone-400">Saldo en la barbería</div>
                    <div className="text-base font-bold text-stone-200 mt-0.5">
                      {formatCOP(remainingAmount)}
                    </div>
                  </div>
                </div>

                {/* Configurable Payment Accounts */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-amber-600" />
                    Cuentas habilitadas para pago o transferencia
                  </div>

                  {activeAccounts.length === 0 ? (
                    <div className="p-4 rounded-xl bg-stone-50 text-xs text-stone-500">
                      El administrador aún no ha configurado cuentas de pago. Coordina directamente
                      por WhatsApp.
                    </div>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {activeAccounts.map((acc) => {
                        const isPicked = selectedAccountId === acc.id;
                        return (
                          <div
                            key={acc.id}
                            onClick={() => setSelectedAccountId(acc.id)}
                            className={`rounded-2xl p-3.5 border transition cursor-pointer ${
                              isPicked
                                ? 'bg-amber-50/70 border-amber-500 ring-2 ring-amber-500/20'
                                : 'bg-stone-50 border-stone-200 hover:border-stone-400'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="font-extrabold text-stone-900 text-sm">
                                  {acc.bankName}
                                </div>
                                <div className="text-[11px] text-stone-500">{acc.accountType}</div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyAccount(acc);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-stone-700 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === acc.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    Copiado
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    Copiar
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="mt-2 font-mono font-bold text-base text-stone-900 tracking-wide">
                              {acc.accountNumber}
                            </div>
                            {acc.accountHolder && (
                              <div className="text-[11px] text-stone-600 mt-0.5">
                                Titular: <strong>{acc.accountHolder}</strong>
                              </div>
                            )}
                            {acc.notes && (
                              <div className="text-[11px] text-stone-500 mt-1">{acc.notes}</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Optional payment reference */}
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Número de comprobante / referencia (opcional si ya transferiste)
                  </label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Ej: NQ-984512 o últimos 4 dígitos"
                    className="w-full px-3 py-2.5 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <p className="text-[11px] text-stone-500 mt-1">
                    Tu cupo quedará <strong>pre-confirmado</strong> mientras validamos tu pago
                    (plazo sugerido: {business.depositDeadlineMinutes || 30} minutos).
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-4 py-3 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-semibold hover:bg-stone-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Atrás
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleFinalSubmit}
                  className="flex-1 py-3.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-400 text-amber-400 text-sm font-extrabold shadow-md transition cursor-pointer"
                >
                  {submitting
                    ? 'Registrando pre-reserva...'
                    : `Pre-confirmar cita (Abono ${formatCOP(depositAmount)})`}
                </button>
              </div>
            </div>
          )}

          {/* STEP 6: FINAL CONFIRMATION / PRE-CONFIRMATION RECEIPT */}
          {step === 6 && confirmedApt && (
            <div className="bg-white border border-stone-200 rounded-2xl p-6 text-center shadow-sm space-y-4">
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto ${
                  confirmedApt.status === 'pre_confirmed'
                    ? 'bg-amber-100 text-amber-600'
                    : 'bg-emerald-100 text-emerald-600'
                }`}
              >
                {confirmedApt.status === 'pre_confirmed' ? (
                  <ShieldCheck className="w-8 h-8" />
                ) : (
                  <CheckCircle2 className="w-8 h-8" />
                )}
              </div>

              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-stone-100 text-stone-700 text-xs font-mono font-bold mb-2">
                  Código: {confirmedApt.code}
                </div>
                <h2 className="text-xl font-extrabold text-stone-900">
                  {confirmedApt.status === 'pre_confirmed'
                    ? '¡Cita pre-confirmada!'
                    : '¡Cita confirmada!'}
                </h2>
                <p className="text-sm text-stone-500 mt-1 max-w-md mx-auto">
                  {confirmedApt.status === 'pre_confirmed'
                    ? `Tu cupo quedó reservado temporalmente. Envía el comprobante del abono (${formatCOP(
                        confirmedApt.depositAmount
                      )}) por WhatsApp para dejarla 100% confirmada.`
                    : `Tu cupo quedó confirmado automáticamente en la agenda de ${confirmedApt.barberName}.`}
                </p>
              </div>

              <div className="bg-stone-50 border border-stone-200 rounded-2xl p-4 text-left text-sm space-y-2 max-w-md mx-auto">
                <div className="flex justify-between">
                  <span className="text-stone-500">Servicio</span>
                  <span className="font-semibold text-stone-900">{confirmedApt.serviceName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Barbero</span>
                  <span className="font-semibold text-stone-900">{confirmedApt.barberName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Fecha y hora</span>
                  <span className="font-semibold text-stone-900 capitalize">
                    {formatFullDate(confirmedApt.date)} · {formatTime12h(confirmedApt.time)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-stone-200">
                  <span className="text-stone-500">Valor total</span>
                  <span className="font-bold text-stone-900">{formatCOP(confirmedApt.price)}</span>
                </div>
                {confirmedApt.depositRequired && (
                  <>
                    <div className="flex justify-between text-amber-800">
                      <span className="font-medium">
                        Abono ({confirmedApt.depositPercentage}%)
                        {confirmedApt.paymentAccountLabel
                          ? ` vía ${confirmedApt.paymentAccountLabel}`
                          : ''}
                      </span>
                      <span className="font-extrabold">
                        {formatCOP(confirmedApt.depositAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-stone-500">
                      <span>Saldo restante en barbería</span>
                      <span>{formatCOP(confirmedApt.remainingAmount)}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="space-y-2 max-w-md mx-auto pt-1">
                <a
                  href={buildWhatsAppUrl(
                    business.whatsapp,
                    confirmedApt.depositRequired
                      ? `Hola *${business.name}*, acabo de pre-confirmar mi cita (${confirmedApt.code}):\n• Cliente: ${confirmedApt.clientName}\n• Servicio: ${confirmedApt.serviceName}\n• Barbero: ${confirmedApt.barberName}\n• Fecha: ${formatFullDate(confirmedApt.date)} - ${formatTime12h(confirmedApt.time)}\n• Abono (${confirmedApt.depositPercentage}%): ${formatCOP(confirmedApt.depositAmount)}${confirmedApt.paymentAccountLabel ? ` por ${confirmedApt.paymentAccountLabel}` : ''}${confirmedApt.paymentReference ? `\n• Referencia: ${confirmedApt.paymentReference}` : ''}\nAdjunto el comprobante de pago.`
                      : `Hola *${business.name}*, acabo de agendar mi cita (${confirmedApt.code}):\n• Cliente: ${confirmedApt.clientName}\n• Servicio: ${confirmedApt.serviceName}\n• Barbero: ${confirmedApt.barberName}\n• Fecha: ${formatFullDate(confirmedApt.date)} - ${formatTime12h(confirmedApt.time)}`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  {confirmedApt.depositRequired
                    ? 'Enviar comprobante de abono por WhatsApp'
                    : 'Enviar confirmación por WhatsApp'}
                </a>
                <button
                  type="button"
                  onClick={resetBooking}
                  className="w-full py-2.5 px-4 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-700 text-sm font-semibold cursor-pointer"
                >
                  Agendar otra cita
                </button>
              </div>
            </div>
          )}
        </div>

        {/* LIVE SUMMARY SIDEBAR (Desktop + Compact Card) */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="font-extrabold text-stone-900 text-sm flex items-center gap-1.5">
                <Scissors className="w-4 h-4 text-amber-600" />
                Resumen de tu reserva
              </div>
              {selectedService && step < 6 && (
                <button
                  type="button"
                  onClick={resetBooking}
                  className="text-[11px] font-semibold text-stone-400 hover:text-rose-600 cursor-pointer"
                >
                  Reiniciar
                </button>
              )}
            </div>

            {!selectedService ? (
              <p className="text-xs text-stone-500 leading-relaxed">
                Selecciona un servicio a la izquierda para ver los barberos disponibles, horarios
                en vivo y el cálculo de tu abono.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Servicio</span>
                  <span className="font-bold text-stone-900 text-right">
                    {selectedService.name} ({selectedService.duration} min)
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-stone-500">Barbero</span>
                  <span className="font-bold text-stone-900 text-right">
                    {selectedBarberObj ? selectedBarberObj.name : 'Cualquiera disponible'}
                  </span>
                </div>
                {selectedTime && (
                  <div className="flex justify-between gap-2">
                    <span className="text-stone-500">Fecha y hora</span>
                    <span className="font-bold text-stone-900 text-right capitalize">
                      {formatFullDate(selectedDate)} · {formatTime12h(selectedTime)}
                    </span>
                  </div>
                )}

                <div className="pt-3 border-t border-stone-200 space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-stone-600 font-medium">Total</span>
                    <span className="font-extrabold text-stone-900">
                      {formatCOP(selectedService.price)}
                    </span>
                  </div>
                  {depositEnabled && (
                    <>
                      <div className="flex justify-between text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg">
                        <span className="font-semibold">Abono ({depositPct}%)</span>
                        <span className="font-extrabold">{formatCOP(depositAmount)}</span>
                      </div>
                      <div className="flex justify-between text-[11px] text-stone-500 px-1">
                        <span>Pagas en barbería</span>
                        <span>{formatCOP(remainingAmount)}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {depositEnabled && activeAccounts.length > 0 && (
            <div className="bg-stone-900 text-stone-200 rounded-2xl p-4 text-xs space-y-2">
              <div className="font-bold text-amber-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Política de reserva
              </div>
              <p className="text-stone-300 leading-relaxed">
                Para confirmar tu turno solicitamos un abono del{' '}
                <strong className="text-white">{depositPct}%</strong> vía{' '}
                {activeAccounts.map((a) => a.bankName).join(', ')}. El saldo restante se cancela al
                terminar tu servicio.
              </p>
            </div>
          )}
        </aside>
      </section>

      {/* LOOKUP MODAL */}
      {showLookup && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900">Consultar o cancelar cita</h3>
              <button
                type="button"
                onClick={() => setShowLookup(false)}
                className="p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleLookup} className="flex gap-2">
              <input
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Código (ej. BC-101) o WhatsApp"
                className="flex-1 px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="px-4 py-2 rounded-xl bg-stone-900 text-amber-400 text-sm font-bold cursor-pointer"
              >
                Buscar
              </button>
            </form>

            {lookupResults !== null && (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {lookupResults.length === 0 ? (
                  <p className="text-xs text-stone-500 text-center py-4">
                    No encontramos citas con ese dato.
                  </p>
                ) : (
                  lookupResults.map((apt) => (
                    <div
                      key={apt.id}
                      className="border border-stone-200 rounded-xl p-3 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-bold text-stone-900">
                          {apt.serviceName}{' '}
                          <span className="font-mono text-stone-400">({apt.code})</span>
                        </div>
                        <div className="text-stone-600 capitalize mt-0.5">
                          {formatFullDate(apt.date)} · {formatTime12h(apt.time)} · {apt.barberName}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              apt.status === 'cancelled'
                                ? 'bg-rose-100 text-rose-700'
                                : apt.status === 'pre_confirmed'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {apt.status === 'cancelled'
                              ? 'Cancelada'
                              : apt.status === 'pre_confirmed'
                              ? 'Pre-confirmada (Pend. abono)'
                              : apt.status === 'completed'
                              ? 'Completada'
                              : 'Confirmada'}
                          </span>
                        </div>
                      </div>
                      {apt.status !== 'cancelled' && apt.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleCancelLookupApt(apt.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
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
      )}
    </div>
  );
}
