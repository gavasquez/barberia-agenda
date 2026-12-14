import React, { useState, useEffect, useCallback } from 'react';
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

export default function ClientBookingView({ config, onBookingCreated }) {
  const { business, services, today } = config;
  const activeServices = services.filter((s) => s.active !== false);

  const [step, setStep] = useState(1); // 1: service, 2: date & time, 3: details, 4: confirmed
  const [selectedService, setSelectedService] = useState(null);
  const [days, setDays] = useState([]);
  const [selectedDate, setSelectedDate] = useState(today);
  const [dayAvailability, setDayAvailability] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedApt, setConfirmedApt] = useState(null);

  // Lookup modal
  const [showLookup, setShowLookup] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResults, setLookupResults] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);

  const loadDays = useCallback(async (serviceId) => {
    try {
      const res = await api(
        `/api/availability/days?days=14&serviceId=${encodeURIComponent(serviceId || '')}`
      );
      setDays(res.days);
    } catch {
      // ignore
    }
  }, []);

  const loadDaySlots = useCallback(async (date, serviceId) => {
    setLoadingSlots(true);
    try {
      const res = await api(
        `/api/availability?date=${encodeURIComponent(date)}&serviceId=${encodeURIComponent(serviceId || '')}`
      );
      setDayAvailability(res);
    } catch {
      setDayAvailability(null);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (selectedService) {
      loadDays(selectedService.id);
      loadDaySlots(selectedDate, selectedService.id);
    }
  }, [selectedService, selectedDate, loadDays, loadDaySlots]);

  const handleSelectService = (srv) => {
    setSelectedService(srv);
    setSelectedTime(null);
    setError('');
    setStep(2);
  };

  const handleSelectDate = (date) => {
    setSelectedDate(date);
    setSelectedTime(null);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!clientName.trim() || !clientPhone.trim()) {
      setError('Ingresa tu nombre y número de WhatsApp.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api('/api/appointments', {
        method: 'POST',
        body: JSON.stringify({
          date: selectedDate,
          time: selectedTime,
          serviceId: selectedService.id,
          clientName: clientName.trim(),
          clientPhone: clientPhone.trim(),
          notes: notes.trim(),
        }),
      });
      setConfirmedApt(created);
      setStep(4);
      if (onBookingCreated) onBookingCreated();
    } catch (err) {
      setError(err.message);
      loadDaySlots(selectedDate, selectedService.id);
    } finally {
      setSubmitting(false);
    }
  };

  const resetBooking = () => {
    setStep(1);
    setSelectedService(null);
    setSelectedTime(null);
    setClientName('');
    setClientPhone('');
    setNotes('');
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
      if (selectedService) {
        loadDaySlots(selectedDate, selectedService.id);
        loadDays(selectedService.id);
      }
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

  return (
    <div className="max-w-lg mx-auto pb-16">
      {/* Shop Hero Card */}
      <div className="bg-stone-900 text-white rounded-2xl p-5 shadow-lg mb-5 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-36 h-36 bg-amber-500/15 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-medium mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Agenda en línea abierta
            </div>
            <h1 className="text-xl font-bold tracking-tight">{business.name}</h1>
            <p className="text-stone-300 text-sm mt-0.5">{business.tagline}</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center shrink-0">
            <Scissors className="w-6 h-6 text-amber-400" />
          </div>
        </div>

        <div className="mt-4 pt-3.5 border-t border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-300">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5 text-amber-400" />
              {business.barberName}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              {business.address}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowLookup(true);
              setLookupResults(null);
              setLookupQuery('');
            }}
            className="text-amber-400 hover:text-amber-300 font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            Mis citas
          </button>
        </div>
      </div>

      {/* Stepper */}
      {step < 4 && (
        <div className="flex items-center justify-between mb-5 px-1">
          {[
            { num: 1, label: 'Servicio' },
            { num: 2, label: 'Día y hora' },
            { num: 3, label: 'Tus datos' },
          ].map((item, i) => {
            const active = step === item.num;
            const done = step > item.num;
            return (
              <React.Fragment key={item.num}>
                <button
                  type="button"
                  disabled={!done}
                  onClick={() => done && setStep(item.num)}
                  className={`flex items-center gap-2 text-xs font-semibold transition ${
                    done
                      ? 'text-emerald-700 cursor-pointer'
                      : active
                      ? 'text-stone-900'
                      : 'text-stone-400'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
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
                {i < 2 && (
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
      )}

      {/* STEP 1: Select Service */}
      {step === 1 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-bold text-stone-900">
              ¿Qué servicio necesitas?
            </h2>
            <span className="text-xs text-stone-500">
              {activeServices.length} disponibles
            </span>
          </div>

          {activeServices.map((srv) => (
            <button
              key={srv.id}
              type="button"
              onClick={() => handleSelectService(srv)}
              className="w-full text-left bg-white hover:bg-amber-50/40 border border-stone-200 hover:border-amber-400 rounded-2xl p-4 shadow-xs transition flex items-center justify-between gap-3 group cursor-pointer"
            >
              <div className="min-w-0">
                <div className="font-semibold text-stone-900 group-hover:text-stone-950">
                  {srv.name}
                </div>
                {srv.description && (
                  <p className="text-xs text-stone-500 mt-0.5 line-clamp-2">
                    {srv.description}
                  </p>
                )}
                <div className="inline-flex items-center gap-1 text-xs text-stone-500 mt-2">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  {srv.duration} min
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-bold text-stone-900 text-sm bg-stone-100 group-hover:bg-amber-100 px-3 py-1.5 rounded-xl transition">
                  {formatCOP(srv.price)}
                </span>
                <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-amber-600 transition" />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* STEP 2: Date & Time */}
      {step === 2 && selectedService && (
        <div className="space-y-4">
          {/* Selected service pill */}
          <div className="bg-white border border-stone-200 rounded-xl px-4 py-2.5 flex items-center justify-between text-sm">
            <div>
              <span className="font-semibold text-stone-900">
                {selectedService.name}
              </span>
              <span className="text-stone-500 ml-2 text-xs">
                {selectedService.duration} min · {formatCOP(selectedService.price)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
            >
              Cambiar
            </button>
          </div>

          {/* Horizontal Day Strip */}
          <div>
            <h2 className="text-sm font-bold text-stone-900 mb-2 px-1">
              Elige el día
            </h2>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {days.map((d) => {
                const isSelected = d.date === selectedDate;
                const noSlots = d.isClosedDay || d.availableCount === 0;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => handleSelectDate(d.date)}
                    className={`shrink-0 w-[72px] rounded-2xl py-2.5 px-2 border text-center transition cursor-pointer ${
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
          </div>

          {/* Time Slots */}
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-stone-900 capitalize">
                  {formatFullDate(selectedDate)}
                </h3>
                <p className="text-xs text-stone-500">
                  Cupos en tiempo real — se reservan al instante
                </p>
              </div>
              <Calendar className="w-4 h-4 text-amber-600" />
            </div>

            {loadingSlots ? (
              <div className="py-8 text-center text-sm text-stone-400">
                Cargando horarios...
              </div>
            ) : dayAvailability?.isClosedDay ? (
              <div className="py-8 text-center">
                <p className="text-sm font-semibold text-stone-700">
                  Este día la barbería está cerrada
                </p>
                <p className="text-xs text-stone-500 mt-1">
                  Elige otro día arriba para ver cupos disponibles.
                </p>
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
                        <div className="grid grid-cols-3 gap-2">
                          {group.list.map((slot) => {
                            const isAvailable = slot.status === 'available';
                            const isSelected = selectedTime === slot.time;
                            return (
                              <button
                                key={slot.time}
                                type="button"
                                disabled={!isAvailable}
                                onClick={() => setSelectedTime(slot.time)}
                                className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition ${
                                  isSelected
                                    ? 'bg-stone-900 text-amber-400 border-stone-900 shadow-sm cursor-pointer'
                                    : isAvailable
                                    ? 'bg-white text-stone-800 border-stone-200 hover:border-amber-500 hover:bg-amber-50/50 cursor-pointer'
                                    : 'bg-stone-100 text-stone-400 border-stone-100 line-through cursor-not-allowed'
                                }`}
                              >
                                {slot.label}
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

          {/* Continue CTA */}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-4 py-3 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-semibold hover:bg-stone-50 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Atrás
            </button>
            <button
              type="button"
              disabled={!selectedTime}
              onClick={() => setStep(3)}
              className="flex-1 py-3 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-300 text-white text-sm font-semibold shadow-sm transition cursor-pointer disabled:cursor-not-allowed"
            >
              {selectedTime
                ? `Continuar con ${formatTime12h(selectedTime)}`
                : 'Selecciona una hora'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Client Details */}
      {step === 3 && selectedService && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
            <div className="text-xs font-semibold text-amber-800 uppercase tracking-wider mb-1">
              Resumen de tu cita
            </div>
            <div className="flex items-center justify-between">
              <div className="font-bold text-stone-900">
                {selectedService.name}
              </div>
              <div className="font-bold text-stone-900">
                {formatCOP(selectedService.price)}
              </div>
            </div>
            <div className="text-xs text-stone-600 mt-1 capitalize">
              {formatFullDate(selectedDate)} · {formatTime12h(selectedTime)} (
              {selectedService.duration} min)
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3.5 shadow-xs">
            <h2 className="text-sm font-bold text-stone-900">
              Completa tus datos para reservar
            </h2>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Tu nombre *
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
                WhatsApp *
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
              <p className="text-[11px] text-stone-400 mt-1">
                Usaremos este número solo para confirmar o recordar tu cita.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nota opcional (ej. estilo de corte)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej: Degradado bajito, pago con Nequi..."
                className="w-full px-3 py-2 text-sm border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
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
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:bg-stone-400 text-amber-400 text-sm font-bold shadow-md transition cursor-pointer"
            >
              {submitting ? 'Reservando...' : 'Confirmar cita ahora'}
            </button>
          </div>
        </form>
      )}

      {/* STEP 4: Confirmation */}
      {step === 4 && confirmedApt && (
        <div className="bg-white border border-stone-200 rounded-2xl p-6 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 text-xs font-mono font-bold mb-2">
              Código: {confirmedApt.code}
            </div>
            <h2 className="text-xl font-bold text-stone-900">
              ¡Cita agendada!
            </h2>
            <p className="text-sm text-stone-500 mt-1">
              Tu cupo quedó bloqueado automáticamente en la agenda de{' '}
              <span className="font-semibold text-stone-700">
                {business.barberName}
              </span>
              .
            </p>
          </div>

          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 text-left text-sm space-y-1.5">
            <div className="flex justify-between">
              <span className="text-stone-500">Servicio</span>
              <span className="font-semibold text-stone-900">
                {confirmedApt.serviceName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Fecha</span>
              <span className="font-semibold text-stone-900 capitalize">
                {formatFullDate(confirmedApt.date)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">Hora</span>
              <span className="font-semibold text-stone-900">
                {formatTime12h(confirmedApt.time)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-stone-200">
              <span className="text-stone-500">Valor</span>
              <span className="font-bold text-stone-900">
                {formatCOP(confirmedApt.price)}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <a
              href={buildWhatsAppUrl(
                business.whatsapp,
                `Hola ${business.barberName}, acabo de agendar mi cita (${confirmedApt.code}):\n• Servicio: ${confirmedApt.serviceName}\n• Día: ${formatFullDate(confirmedApt.date)}\n• Hora: ${formatTime12h(confirmedApt.time)}\n• Nombre: ${confirmedApt.clientName}`
              )}
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition"
            >
              <MessageCircle className="w-4 h-4" />
              Enviar comprobante por WhatsApp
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

      {/* Lookup Modal */}
      {showLookup && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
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
                className="px-4 py-2 rounded-xl bg-stone-900 text-white text-sm font-semibold cursor-pointer"
              >
                Buscar
              </button>
            </form>

            {lookupResults !== null && (
              <div className="space-y-2 max-h-64 overflow-y-auto">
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
                          <span className="font-mono text-stone-400">
                            ({apt.code})
                          </span>
                        </div>
                        <div className="text-stone-600 capitalize mt-0.5">
                          {formatFullDate(apt.date)} · {formatTime12h(apt.time)}
                        </div>
                        <div className="mt-1">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              apt.status === 'cancelled'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {apt.status === 'cancelled'
                              ? 'Cancelada'
                              : apt.status === 'completed'
                              ? 'Completada'
                              : 'Activa'}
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

      {/* Subtle footer pitch note */}
      <div className="mt-6 text-center text-[11px] text-stone-400 flex items-center justify-center gap-1">
        <Sparkles className="w-3 h-3 text-amber-500" />
        Prototipo interactivo — las reservas actualizan la agenda en vivo
      </div>
    </div>
  );
}
