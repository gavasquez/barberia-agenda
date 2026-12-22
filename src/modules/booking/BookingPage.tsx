import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Home,
  IdCard,
  Image as ImageIcon,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Scissors,
  ShieldCheck,
  Sparkles,
  Store,
  Upload,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import type {
  AppConfigSnapshot,
  Appointment,
  ClientLookupResult,
  DayAvailability,
  DaySummary,
  PaymentAccount,
  ServiceItem,
  ServiceModality,
} from '../../domain/entities/types';
import { BarberAvatar } from '../../shared/components/BarberAvatar';
import {
  formatCOP,
  formatDayNumber,
  formatFullDate,
  formatProperName,
  formatShortDay,
  formatShortMonth,
  formatTime12h,
} from '../../shared/utils/format';
import { BookingLookupModal } from './components/BookingLookupModal';
import { HeroBanner } from './components/HeroBanner';

interface Props {
  config: AppConfigSnapshot;
  onBookingCreated: () => void;
}

function compressReceiptImage(file: File, maxDim = 1000, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(120, Math.round(img.width * scale));
        const h = Math.max(120, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('No se pudo procesar la imagen'));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('El archivo no es una imagen válida'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

export function BookingPage({ config, onBookingCreated }: Props) {
  const { bookingService, paymentGateway, whatsappChannel, realtimeClient, realtimeConnected } =
    useAppServices();
  const { business, barbers, paymentAccounts, services, today } = config;

  const activeServices = services.filter((s) => s.active !== false);
  const activeBarbers = barbers.filter((b) => b.active !== false);
  const activeAccounts = paymentAccounts.filter((p) => p.active !== false);

  const depositEnabled =
    Boolean(business.depositEnabled) && Number(business.depositPercentage) > 0;
  const depositPct = depositEnabled ? Number(business.depositPercentage) : 0;

  const bookingRef = useRef<HTMLElement>(null);

  const [step, setStep] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState('Todos');
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [serviceType, setServiceType] = useState<ServiceModality>('in_shop');
  const [homeAddress, setHomeAddress] = useState('');
  const [selectedBarberId, setSelectedBarberId] = useState<string>('any');
  const [days, setDays] = useState<DaySummary[]>([]);
  const [selectedDate, setSelectedDate] = useState(today);
  const [dayAvailability, setDayAvailability] = useState<DayAvailability | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [clientDocumentType, setClientDocumentType] = useState('CC');
  const [clientDocument, setClientDocument] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [lookupInfo, setLookupInfo] = useState<ClientLookupResult | null>(null);
  const [lookingUpDoc, setLookingUpDoc] = useState(false);

  const [selectedAccountId, setSelectedAccountId] = useState(activeAccounts[0]?.id || '');
  const [paymentMode, setPaymentMode] = useState<'deposit' | 'full'>('deposit');
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedApt, setConfirmedApt] = useState<Appointment | null>(null);
  const [showLookup, setShowLookup] = useState(false);

  useEffect(() => {
    if (activeAccounts.length > 0 && !activeAccounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(activeAccounts[0].id);
    }
  }, [activeAccounts, selectedAccountId]);

  const loadAvailability = useCallback(
    async (
      date: string,
      serviceId: string,
      barberId: string,
      modality: ServiceModality = 'in_shop'
    ) => {
      setLoadingSlots(true);
      try {
        const [daysList, dayInfo] = await Promise.all([
          bookingService.getDaysSummary(14, serviceId, barberId, modality),
          bookingService.getDayAvailability(date, serviceId, barberId, modality),
        ]);
        setDays(daysList);
        setDayAvailability(dayInfo);
      } catch {
        setDayAvailability(null);
      } finally {
        setLoadingSlots(false);
      }
    },
    [bookingService]
  );

  useEffect(() => {
    if (selectedService && step >= 3 && step < 6) {
      loadAvailability(selectedDate, selectedService.id, selectedBarberId, serviceType);
    }
  }, [selectedService, selectedBarberId, selectedDate, serviceType, step, loadAvailability]);

  // Real-time Socket.IO subscription: refresh availability immediately when another client books/cancels/holds
  useEffect(() => {
    if (!selectedService || step < 3 || step >= 6) return;
    return realtimeClient.onAvailabilityUpdate(() => {
      loadAvailability(selectedDate, selectedService.id, selectedBarberId, serviceType);
    });
  }, [
    realtimeClient,
    selectedService,
    selectedDate,
    selectedBarberId,
    serviceType,
    step,
    loadAvailability,
  ]);

  // Temporary slot hold while client completes Steps 4-5 (details / pre-confirmation)
  useEffect(() => {
    if ((step === 4 || step === 5) && selectedTime) {
      realtimeClient.holdSlot(selectedDate, selectedBarberId, selectedTime);
    } else {
      realtimeClient.releaseSlot();
    }
  }, [step, selectedDate, selectedBarberId, selectedTime, realtimeClient]);

  useEffect(() => {
    return () => realtimeClient.releaseSlot();
  }, [realtimeClient]);

  const scrollToBooking = () => {
    bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (step > 1) {
      bookingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [step]);

  const inactiveCategoryNames = new Set(
    (config.serviceCategories || []).filter((c) => c.active === false).map((c) => c.name)
  );
  const categories = [
    'Todos',
    ...new Set(
      activeServices
        .map((s) => s.category || 'Cortes')
        .filter((cat) => !inactiveCategoryNames.has(cat))
    ),
  ];
  const filteredServices =
    categoryFilter === 'Todos'
      ? activeServices
      : activeServices.filter((s) => (s.category || 'Cortes') === categoryFilter);

  const homeBarbers = activeBarbers.filter((b) => b.offersHomeService !== false);
  const homeServiceEnabled = business.homeServiceEnabled !== false && homeBarbers.length > 0;
  const homeServiceFee = Math.max(0, Number(business.homeServiceFee ?? 15000));
  const homeServiceExtraMinutes = Math.max(0, Number(business.homeServiceExtraMinutes ?? 30));
  const isHomeService = serviceType === 'home' && homeServiceEnabled;
  const eligibleBarbers = isHomeService ? homeBarbers : activeBarbers;

  const selectedBarberObj =
    selectedBarberId === 'any' ? null : eligibleBarbers.find((b) => b.id === selectedBarberId);

  const appliedHomeFee = isHomeService ? homeServiceFee : 0;
  const effectivePrice = selectedService ? selectedService.price + appliedHomeFee : 0;
  const depositCalc = selectedService
    ? paymentGateway.calculateDeposit(effectivePrice, business)
    : null;

  const handleSelectModality = (next: ServiceModality) => {
    setServiceType(next);
    setSelectedTime(null);
    setError('');
    if (
      next === 'home' &&
      selectedBarberId !== 'any' &&
      !homeBarbers.some((b) => b.id === selectedBarberId)
    ) {
      setSelectedBarberId('any');
    }
  };

  const handleSelectService = (srv: ServiceItem) => {
    setSelectedService(srv);
    setSelectedTime(null);
    setError('');
    setStep(2);
  };

  const handleSelectBarber = (barberId: string) => {
    setSelectedBarberId(barberId);
    setSelectedTime(null);
    setError('');
    setStep(3);
  };

  const handleQuickPickBarber = (barberId: string) => {
    setSelectedBarberId(barberId);
    scrollToBooking();
  };

  // Automatic debounced lookup while typing document number (no search button needed)
  useEffect(() => {
    const clean = clientDocument.trim().replace(/\s+/g, '');
    if (clean.length < 4) {
      setLookupInfo(null);
      setLookingUpDoc(false);
      return;
    }

    let cancelled = false;
    setLookingUpDoc(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await bookingService.lookupClientByDocument(clean, clientDocumentType);
        if (cancelled) return;
        setLookupInfo(res);
        if (res.found) {
          if (res.name) setClientName(res.name);
          if (res.phone) setClientPhone(res.phone);
          if (res.email) setClientEmail(res.email);
          if (res.address) {
            setHomeAddress((prev) => (prev.trim() ? prev : res.address || ''));
          }
          if (res.preferredStyle) {
            setNotes((prev) => (prev.trim() ? prev : res.preferredStyle || ''));
          }
        }
      } finally {
        if (!cancelled) setLookingUpDoc(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [clientDocument, clientDocumentType, bookingService]);

  const handleProceedDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!clientDocument.trim()) {
      setError('Ingresa tu número de documento.');
      return;
    }
    if (!clientName.trim() || !clientPhone.trim()) {
      setError('Ingresa tu nombre y número de WhatsApp.');
      return;
    }
    if (isHomeService && !homeAddress.trim()) {
      setError('Ingresa la dirección completa y barrio/referencia para el domicilio.');
      return;
    }
    if (depositEnabled) {
      setStep(5);
    } else {
      handleFinalSubmit();
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError('El comprobante debe pesar menos de 8 MB.');
      e.target.value = '';
      return;
    }
    setError('');
    setUploadingReceipt(true);
    try {
      const dataUrl = await compressReceiptImage(file);
      setPaymentReceiptUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar el comprobante.');
    } finally {
      setUploadingReceipt(false);
      e.target.value = '';
    }
  };

  const handleFinalSubmit = async () => {
    if (!selectedService || !selectedTime) return;
    if (depositEnabled && business.depositReceiptRequired && !paymentReceiptUrl) {
      setError('Por favor adjunta la imagen del comprobante de pago para continuar.');
      return;
    }
    setError('');
    setSubmitting(true);
    const chosenAcc = activeAccounts.find((a) => a.id === selectedAccountId);
    try {
      const created = await bookingService.createBooking(
        {
          date: selectedDate,
          time: selectedTime,
          serviceId: selectedService.id,
          barberId: selectedBarberId,
          clientDocumentType,
          clientDocument: clientDocument.trim().replace(/\s+/g, ''),
          clientName: formatProperName(clientName),
          clientPhone: clientPhone.trim(),
          clientEmail: clientEmail.trim(),
          notes: notes.trim(),
          paymentAccountLabel: chosenAcc ? chosenAcc.bankName : '',
          paymentReceiptUrl,
          paymentMode: depositEnabled ? paymentMode : undefined,
          serviceType: isHomeService ? 'home' : 'in_shop',
          homeAddress: isHomeService ? homeAddress.trim() : '',
        },
        business
      );
      setConfirmedApt(created);
      setPaymentReceiptUrl('');
      setPaymentMode('deposit');
      setStep(6);
      onBookingCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la reserva.');
      loadAvailability(selectedDate, selectedService.id, selectedBarberId, serviceType);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyAccount = async (acc: PaymentAccount) => {
    await navigator.clipboard.writeText(acc.accountNumber);
    setCopiedId(acc.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const resetBooking = () => {
    setStep(1);
    setSelectedService(null);
    setServiceType('in_shop');
    setHomeAddress('');
    setSelectedBarberId('any');
    setSelectedTime(null);
    setClientDocumentType('CC');
    setClientDocument('');
    setClientName('');
    setClientPhone('');
    setClientEmail('');
    setLookupInfo(null);
    setNotes('');
    setPaymentMode('deposit');
    setPaymentReceiptUrl('');
    setError('');
    setConfirmedApt(null);
  };

  const morningSlots = (dayAvailability?.slots || []).filter(
    (s) => Number(s.time.split(':')[0]) < 12
  );
  const afternoonSlots = (dayAvailability?.slots || []).filter(
    (s) => Number(s.time.split(':')[0]) >= 12
  );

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

  const currentStepMeta = stepsMeta.find((s) => s.num === step);
  const progressPct = Math.round((Math.min(step, stepsMeta.length) / stepsMeta.length) * 100);

  return (
    <div className={`w-full ${selectedService && step < 6 ? 'pb-24 lg:pb-0' : ''}`}>
      {/* FULL-WIDTH HERO */}
      <HeroBanner
        business={business}
        activeBarbersCount={activeBarbers.length}
        onStartBooking={scrollToBooking}
        onOpenLookup={() => setShowLookup(true)}
      />

      <div
        className={`max-w-7xl mx-auto px-3 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-12 ${
          selectedService && step < 6 ? 'pb-28 lg:pb-12' : ''
        }`}
      >
        {/* TEAM SHOWCASE */}
        {activeBarbers.length > 0 && step === 1 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Equipo profesional
                </div>
                <h2 className="text-2xl font-extrabold text-zinc-900 dark:text-white mt-0.5">
                  Elige a tu barbero
                </h2>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Haz clic en un barbero para priorizar su agenda
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeBarbers.map((barber) => (
                <button
                  key={barber.id}
                  type="button"
                  onClick={() => handleQuickPickBarber(barber.id)}
                  className={`text-left rounded-2xl p-4 border transition flex items-start gap-3.5 cursor-pointer bg-white dark:bg-zinc-900/90 ${
                    selectedBarberId === barber.id
                      ? 'border-amber-500 ring-2 ring-amber-500/25'
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-amber-500/70'
                  }`}
                >
                  <BarberAvatar barber={barber} size="lg" />
                  <div className="min-w-0">
                    <div className="font-bold text-zinc-900 dark:text-zinc-100 text-sm truncate">
                      {barber.name}
                    </div>
                    <div className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                      {barber.role}
                    </div>
                    {barber.bio && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                        {barber.bio}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* DYNAMIC BOOKING WIZARD */}
        <section ref={bookingRef} className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5 min-w-0 w-full">
            {step < 6 && (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5">
                {/* Compact mobile progress header */}
                <div className="sm:hidden space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-zinc-900 dark:text-white">
                      Paso {step} de {stepsMeta.length} · {currentStepMeta?.label}
                    </span>
                    <span className="text-amber-600 dark:text-amber-400">{progressPct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                    <div
                      style={{ width: `${progressPct}%` }}
                      className="h-full bg-amber-500 rounded-full transition-all duration-300"
                    />
                  </div>
                </div>

                {/* Desktop horizontal stepper */}
                <div className="hidden sm:flex items-center justify-between">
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
                              ? 'text-emerald-600 dark:text-emerald-400 cursor-pointer'
                              : active
                              ? 'text-zinc-900 dark:text-white'
                              : 'text-zinc-400 dark:text-zinc-600'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                              done
                                ? 'bg-emerald-600 text-white'
                                : active
                                ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950'
                                : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                            }`}
                          >
                            {done ? '✓' : item.num}
                          </span>
                          <span>{item.label}</span>
                        </button>
                        {idx < stepsMeta.length - 1 && (
                          <div
                            className={`flex-1 h-0.5 mx-2 rounded ${
                              step > item.num
                                ? 'bg-emerald-500'
                                : 'bg-zinc-200 dark:bg-zinc-800'
                            }`}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 1: MODALITY & SERVICE */}
            {step === 1 && (
              <div className="space-y-4">
                {homeServiceEnabled && (
                  <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2.5">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      ¿Dónde deseas recibir el servicio?
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSelectModality('in_shop')}
                        className={`text-left rounded-2xl p-3.5 border transition flex items-center gap-3 cursor-pointer ${
                          !isHomeService
                            ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/20'
                            : 'bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200 dark:border-zinc-800 hover:border-amber-500/60'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            !isHomeService
                              ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950'
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          <Store className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm text-zinc-900 dark:text-white">
                            En barbería
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Atención en el local · Sin recargo
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectModality('home')}
                        className={`text-left rounded-2xl p-3.5 border transition flex items-center gap-3 cursor-pointer ${
                          isHomeService
                            ? 'bg-sky-500/10 border-sky-500 ring-2 ring-sky-500/20'
                            : 'bg-zinc-50 dark:bg-zinc-950/60 border-zinc-200 dark:border-zinc-800 hover:border-sky-500/60'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isHomeService
                              ? 'bg-sky-600 text-white'
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                          }`}
                        >
                          <Home className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-extrabold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                            A domicilio
                            {homeServiceFee > 0 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
                                +{formatCOP(homeServiceFee)}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Vamos hasta tu dirección
                            {homeServiceExtraMinutes > 0
                              ? ` · +${homeServiceExtraMinutes} min traslado`
                              : ''}
                          </div>
                        </div>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white">
                    1. Selecciona tu servicio
                  </h2>
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                          categoryFilter === cat
                            ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950'
                            : 'bg-zinc-200 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-transparent dark:border-zinc-800 hover:border-amber-500/50'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  {filteredServices.map((srv) => {
                    const cardPrice = srv.price + appliedHomeFee;
                    const calc = paymentGateway.calculateDeposit(cardPrice, business);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => handleSelectService(srv)}
                        className={`w-full text-left bg-white dark:bg-zinc-900/90 border rounded-2xl p-4 transition flex items-center justify-between gap-3 group cursor-pointer ${
                          isHomeService
                            ? 'border-zinc-200 dark:border-zinc-800 hover:border-sky-500 hover:bg-sky-50/40 dark:hover:bg-zinc-800/90'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-amber-500 hover:bg-amber-50/40 dark:hover:bg-zinc-800/90'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-zinc-900 dark:text-zinc-100">
                              {srv.name}
                            </span>
                            {srv.category && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                                {srv.category}
                              </span>
                            )}
                            {isHomeService && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
                                <Home className="w-2.5 h-2.5" />
                                A domicilio
                              </span>
                            )}
                          </div>
                          {srv.description && (
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                              {srv.description}
                            </p>
                          )}
                          <div className="flex items-center gap-3 flex-wrap mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-amber-500" />
                              {srv.duration} min
                            </span>
                            {calc.required && (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                Abono ({calc.percentage}%): {formatCOP(calc.depositAmount)}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            <span
                              className={`block font-extrabold text-sm bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-1.5 rounded-xl ${
                                isHomeService
                                  ? 'text-sky-700 dark:text-sky-400'
                                  : 'text-zinc-900 dark:text-amber-400'
                              }`}
                            >
                              {formatCOP(cardPrice)}
                            </span>
                            {isHomeService && appliedHomeFee > 0 && (
                              <span className="block text-[10px] text-sky-600 dark:text-sky-400 mt-0.5">
                                incl. domicilio
                              </span>
                            )}
                          </div>
                          <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-amber-500" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 2: BARBER */}
            {step === 2 && selectedService && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white">
                    2. Elige tu barbero
                  </h2>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Cambiar servicio
                  </button>
                </div>

                {isHomeService && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-700 dark:text-sky-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Home className="w-3.5 h-3.5 shrink-0" />
                      Servicio a domicilio · Mostrando barberos disponibles para desplazamiento
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectModality('in_shop')}
                      className="underline font-bold shrink-0 cursor-pointer"
                    >
                      Cambiar a local
                    </button>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleSelectBarber('any')}
                    className={`text-left bg-white dark:bg-zinc-900 border rounded-2xl p-4 transition flex items-center gap-3 cursor-pointer ${
                      selectedBarberId === 'any'
                        ? 'border-amber-500 ring-2 ring-amber-500/20'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-amber-500/70'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-full bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 flex items-center justify-center shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-bold text-zinc-900 dark:text-zinc-100 text-sm">
                        Cualquier barbero disponible
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                        {isHomeService
                          ? 'Asignamos el primer barbero disponible a domicilio.'
                          : 'Más horarios libres — asignamos el primero disponible.'}
                      </p>
                    </div>
                  </button>

                  {eligibleBarbers.map((barber) => (
                    <button
                      key={barber.id}
                      type="button"
                      onClick={() => handleSelectBarber(barber.id)}
                      className={`text-left bg-white dark:bg-zinc-900 border rounded-2xl p-4 transition flex items-center gap-3 cursor-pointer ${
                        selectedBarberId === barber.id
                          ? 'border-amber-500 ring-2 ring-amber-500/20'
                          : 'border-zinc-200 dark:border-zinc-800 hover:border-amber-500/70'
                      }`}
                    >
                      <BarberAvatar barber={barber} size="md" />
                      <div className="min-w-0">
                        <div className="font-bold text-zinc-900 dark:text-zinc-100 text-sm truncate">
                          {barber.name}
                        </div>
                        <div className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                          {barber.role}
                        </div>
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
                  <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white">
                    3. Día y hora
                  </h2>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-xs font-semibold text-zinc-500 hover:text-zinc-900 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Cambiar barbero
                  </button>
                </div>

                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 max-w-full">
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
                        className={`shrink-0 w-[76px] rounded-2xl py-2.5 px-2 border text-center transition cursor-pointer ${
                          isSelected
                            ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-zinc-950 border-zinc-900 dark:border-amber-500 shadow-md'
                            : noSlots
                            ? 'bg-zinc-100 dark:bg-zinc-900/40 text-zinc-400 dark:text-zinc-600 border-zinc-200 dark:border-zinc-800'
                            : 'bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 hover:border-amber-500'
                        }`}
                      >
                        <div
                          className={`text-[11px] font-semibold ${
                            isSelected
                              ? 'text-amber-400 dark:text-zinc-900'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {formatShortDay(d.date, today)}
                        </div>
                        <div className="text-lg font-extrabold leading-tight mt-0.5">
                          {formatDayNumber(d.date)}
                        </div>
                        <div
                          className={`text-[10px] ${
                            isSelected ? 'opacity-80' : 'text-zinc-400 dark:text-zinc-500'
                          }`}
                        >
                          {formatShortMonth(d.date)}
                        </div>
                        <div
                          className={`mt-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full inline-block ${
                            d.isClosedDay
                              ? 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                              : d.availableCount === 0
                              ? 'bg-rose-500/15 text-rose-500'
                              : isSelected
                              ? 'bg-white/15 dark:bg-zinc-950/20'
                              : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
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

                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900 dark:text-white capitalize">
                        {formatFullDate(selectedDate)}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Agenda de{' '}
                        <strong>
                          {selectedBarberObj ? selectedBarberObj.name : 'todos los barberos'}
                        </strong>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {realtimeConnected && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          En vivo
                        </span>
                      )}
                      <Calendar className="w-4 h-4 text-amber-500 hidden sm:block" />
                    </div>
                  </div>

                  {loadingSlots ? (
                    <div className="py-8 text-center text-sm text-zinc-400">
                      Consultando horarios...
                    </div>
                  ) : dayAvailability?.isClosedDay ? (
                    <div className="py-8 text-center text-sm text-zinc-500">
                      La barbería está cerrada este día.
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
                              <div className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-2">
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
                                          ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 border-zinc-900 dark:border-amber-500 cursor-pointer'
                                          : isAvailable
                                          ? 'bg-zinc-50 dark:bg-zinc-950 text-zinc-800 dark:text-zinc-100 border-zinc-200 dark:border-zinc-800 hover:border-amber-500 cursor-pointer'
                                          : 'bg-zinc-100 dark:bg-zinc-950/40 text-zinc-400 dark:text-zinc-700 border-transparent line-through cursor-not-allowed'
                                      }`}
                                    >
                                      <div>{slot.label}</div>
                                      {selectedBarberId === 'any' &&
                                        isAvailable &&
                                        (slot.availableBarberIds?.length || 0) > 1 && (
                                          <div
                                            className={`text-[10px] font-semibold mt-0.5 ${
                                              isSelected
                                                ? 'opacity-80'
                                                : 'text-emerald-600 dark:text-emerald-400'
                                            }`}
                                          >
                                            {slot.availableBarberIds?.length} libres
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
                    className="px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Atrás
                  </button>
                  <button
                    type="button"
                    disabled={!selectedTime}
                    onClick={() => setStep(4)}
                    className="flex-1 py-3 px-4 rounded-xl bg-zinc-900 dark:bg-amber-500 hover:bg-zinc-800 dark:hover:bg-amber-400 disabled:opacity-40 text-amber-400 dark:text-zinc-950 text-sm font-extrabold transition cursor-pointer disabled:cursor-not-allowed"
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
              <form onSubmit={handleProceedDetails} className="space-y-4">
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
                  <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white">
                    4. Tus datos
                  </h2>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {error}
                    </div>
                  )}

                  {/* DOCUMENT TYPE + NUMBER WITH LIVE AUTO-LOOKUP */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                        Tipo de documento *
                      </label>
                      <select
                        value={clientDocumentType}
                        onChange={(e) => setClientDocumentType(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                      >
                        <option value="CC">C.C. (Cédula)</option>
                        <option value="TI">T.I. (Tarjeta Id.)</option>
                        <option value="CE">C.E. (Extranjería)</option>
                        <option value="PAS">Pasaporte</option>
                        <option value="NIT">NIT</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                        Número de documento *
                      </label>
                      <div className="relative">
                        <IdCard className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          required
                          autoFocus
                          value={clientDocument}
                          onChange={(e) => setClientDocument(e.target.value)}
                          placeholder="Ej: 1075123456"
                          className="w-full pl-9 pr-9 py-2.5 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        {lookingUpDoc && (
                          <Loader2 className="w-4 h-4 text-amber-500 animate-spin absolute right-3 top-3" />
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-1">
                        Al digitar tu documento cargamos tus datos automáticamente si ya has agendado.
                      </p>
                    </div>
                  </div>

                  {lookupInfo?.found && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between gap-2">
                      <div>
                        <strong>¡Bienvenido de nuevo, {lookupInfo.name}!</strong> Tus datos se
                        cargaron automáticamente.
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 font-extrabold shrink-0">
                        {lookupInfo.confirmedVisits || lookupInfo.totalVisits || 0}{' '}
                        {(lookupInfo.confirmedVisits || 0) === 1 ? 'cita' : 'citas'}
                      </span>
                    </div>
                  )}

                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                        Nombre completo *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                        <input
                          type="text"
                          required
                          autoCapitalize="words"
                          value={clientName}
                          onChange={(e) => setClientName(formatProperName(e.target.value, true))}
                          onBlur={(e) => setClientName(formatProperName(e.target.value))}
                          placeholder="Ej: Andrés Vásquez"
                          className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                        WhatsApp *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                        <input
                          type="tel"
                          required
                          value={clientPhone}
                          onChange={(e) => setClientPhone(e.target.value)}
                          placeholder="Ej: 310 555 1234"
                          className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>
                    </div>
                  </div>

                  {isHomeService && (
                    <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-2">
                      <label className="block text-xs font-bold text-sky-700 dark:text-sky-300">
                        Dirección completa y barrio / referencia (domicilio) *
                      </label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-sky-500 absolute left-3 top-3" />
                        <input
                          type="text"
                          required
                          value={homeAddress}
                          onChange={(e) => setHomeAddress(e.target.value)}
                          placeholder="Ej: Cra 15 # 42-18 Apto 302, Barrio Quirinal"
                          className="w-full pl-9 pr-3 py-2.5 text-sm border border-sky-300 dark:border-sky-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                      </div>
                      <p className="text-[11px] text-sky-700/80 dark:text-sky-300/80">
                        Incluye casa/apartamento y punto de referencia para que el barbero llegue sin
                        demoras.
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      Correo electrónico (opcional)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        value={clientEmail}
                        onChange={(e) => setClientEmail(e.target.value)}
                        placeholder="cliente@correo.com"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      Preferencias del corte (opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ej: Degradado medio con navaja, perfilar barba..."
                      className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Atrás
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3 px-4 rounded-xl bg-zinc-900 dark:bg-amber-500 hover:bg-zinc-800 dark:hover:bg-amber-400 text-amber-400 dark:text-zinc-950 text-sm font-extrabold transition cursor-pointer"
                  >
                    {depositEnabled && depositCalc
                      ? `Ir a Pre-confirmación (Abono ${formatCOP(depositCalc.depositAmount)})`
                      : submitting
                      ? 'Reservando...'
                      : 'Confirmar cita'}
                  </button>
                </div>
              </form>
            )}

            {/* STEP 5: PRE-CONFIRMATION & PAYMENT */}
            {step === 5 && selectedService && depositCalc && depositEnabled && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-5">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-bold mb-1.5">
                      <Wallet className="w-3.5 h-3.5" />
                      Pre-confirmación · Pago de reserva
                    </div>
                    <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white">
                      {paymentMode === 'full'
                        ? 'Paga el 100% del servicio por adelantado'
                        : `Transfiere el ${depositCalc.percentage}% para asegurar tu cupo`}
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                      {paymentGateway.getInstructions(
                        activeAccounts,
                        paymentMode === 'full' ? depositCalc.totalAmount : depositCalc.depositAmount
                      )}
                    </p>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {error}
                    </div>
                  )}

                  {depositCalc.percentage < 100 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentMode('deposit')}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          paymentMode === 'deposit'
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 hover:border-zinc-400'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-zinc-900 dark:text-white">
                          Solo abono ({depositCalc.percentage}%)
                        </div>
                        <div className="text-sm font-black text-amber-600 dark:text-amber-400 mt-0.5">
                          {formatCOP(depositCalc.depositAmount)}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          Saldo en barbería: {formatCOP(depositCalc.remainingAmount)}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentMode('full')}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          paymentMode === 'full'
                            ? 'border-emerald-500 bg-emerald-500/10'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 hover:border-zinc-400'
                        }`}
                      >
                        <div className="text-xs font-extrabold text-zinc-900 dark:text-white">
                          Pago total (100%)
                        </div>
                        <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {formatCOP(depositCalc.totalAmount)}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          Sin saldo pendiente ($0)
                        </div>
                      </button>
                    </div>
                  )}

                  <div className="bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 grid sm:grid-cols-3 gap-3 text-center sm:text-left">
                    <div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Valor servicio
                      </div>
                      <div className="text-base font-bold mt-0.5">
                        {formatCOP(depositCalc.totalAmount)}
                      </div>
                    </div>
                    <div className="sm:border-x sm:border-zinc-200 dark:sm:border-zinc-800 sm:px-4">
                      <div className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                        {paymentMode === 'full'
                          ? 'Pago total ahora (100%)'
                          : `Abono ahora (${depositCalc.percentage}%)`}
                      </div>
                      <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5">
                        {formatCOP(
                          paymentMode === 'full'
                            ? depositCalc.totalAmount
                            : depositCalc.depositAmount
                        )}
                      </div>
                    </div>
                    <div className="sm:pl-2">
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Saldo en barbería
                      </div>
                      <div className="text-base font-bold text-zinc-700 dark:text-zinc-200 mt-0.5">
                        {formatCOP(paymentMode === 'full' ? 0 : depositCalc.remainingAmount)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-amber-500" />
                      Cuentas autorizadas para transferencia
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      {activeAccounts.map((acc) => {
                        const isPicked = selectedAccountId === acc.id;
                        return (
                          <div
                            key={acc.id}
                            onClick={() => setSelectedAccountId(acc.id)}
                            className={`rounded-2xl p-3.5 border transition cursor-pointer ${
                              isPicked
                                ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/20'
                                : 'bg-zinc-50 dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 hover:border-amber-500/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="font-extrabold text-zinc-900 dark:text-white text-sm">
                                  {acc.bankName}
                                </div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {acc.accountType}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyAccount(acc);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === acc.id ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-500" />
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
                            <div className="mt-2 font-mono font-bold text-base text-zinc-900 dark:text-amber-400 tracking-wide">
                              {acc.accountNumber}
                            </div>
                            {acc.accountHolder && (
                              <div className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                                Titular: <strong>{acc.accountHolder}</strong>
                              </div>
                            )}
                            {acc.notes && (
                              <div className="text-[11px] text-zinc-500 mt-1">{acc.notes}</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                        Comprobante de pago (imagen){' '}
                        {business.depositReceiptRequired ? (
                          <span className="text-rose-500">* Obligatorio</span>
                        ) : (
                          <span className="text-zinc-400 font-normal">(opcional, recomendado)</span>
                        )}
                      </label>

                      {paymentReceiptUrl ? (
                        <div className="relative rounded-xl border border-amber-500/50 bg-zinc-50 dark:bg-zinc-950 p-2.5 flex items-center gap-3">
                          <img
                            src={paymentReceiptUrl}
                            alt="Comprobante de pago"
                            className="w-20 h-20 rounded-lg object-cover border border-zinc-200 dark:border-zinc-800 shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              Comprobante cargado
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-0.5">
                              Listo para que la barbería verifique tu abono más rápido.
                            </p>
                            <div className="flex items-center gap-2 mt-2">
                              <label className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer">
                                Cambiar imagen
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleReceiptUpload}
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => setPaymentReceiptUrl('')}
                                className="text-[11px] font-semibold text-rose-500 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                                Quitar
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center gap-1.5 w-full p-4 rounded-xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-amber-500 dark:hover:border-amber-500/70 bg-zinc-50 dark:bg-zinc-950/60 transition cursor-pointer text-center">
                          {uploadingReceipt ? (
                            <Loader2 className="w-5 h-5 text-amber-500 animate-spin" />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                              <Upload className="w-4 h-4" />
                            </div>
                          )}
                          <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                            {uploadingReceipt
                              ? 'Optimizando imagen...'
                              : 'Subir captura o foto del comprobante'}
                          </div>
                          <div className="text-[11px] text-zinc-500 flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />
                            Nequi, Daviplata o transferencia (JPG/PNG)
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleReceiptUpload}
                            disabled={uploadingReceipt}
                            className="hidden"
                          />
                        </label>
                      )}
                      <p className="text-[11px] text-zinc-500 mt-1.5">
                        Plazo sugerido para validar tu comprobante:{' '}
                        {business.depositDeadlineMinutes || 30} minutos.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="px-4 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-sm font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Atrás
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleFinalSubmit}
                    className="flex-1 py-3.5 px-4 rounded-xl bg-zinc-900 dark:bg-amber-500 hover:bg-zinc-800 dark:hover:bg-amber-400 text-amber-400 dark:text-zinc-950 text-sm font-extrabold transition cursor-pointer"
                  >
                    {submitting
                      ? 'Registrando pre-reserva...'
                      : paymentMode === 'full'
                      ? `Pre-confirmar cita (Pago total ${formatCOP(depositCalc.totalAmount)})`
                      : `Pre-confirmar cita (Abono ${formatCOP(depositCalc.depositAmount)})`}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 6: DONE */}
            {step === 6 && confirmedApt && (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 text-center space-y-4">
                <div
                  className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto ${
                    confirmedApt.status === 'pre_confirmed'
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'bg-emerald-500/15 text-emerald-500'
                  }`}
                >
                  {confirmedApt.status === 'pre_confirmed' ? (
                    <ShieldCheck className="w-8 h-8" />
                  ) : (
                    <CheckCircle2 className="w-8 h-8" />
                  )}
                </div>
                <div>
                  <div className="inline-flex px-3 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-mono font-bold mb-2">
                    Código: {confirmedApt.code}
                  </div>
                  <h2 className="text-xl font-extrabold text-zinc-900 dark:text-white">
                    {confirmedApt.status === 'pre_confirmed'
                      ? '¡Cita pre-confirmada!'
                      : '¡Cita confirmada!'}
                  </h2>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-md mx-auto">
                    {confirmedApt.status === 'pre_confirmed'
                      ? `Envía el comprobante del abono (${formatCOP(confirmedApt.depositAmount)}) por WhatsApp para dejar tu cita 100% confirmada.`
                      : `Tu turno quedó confirmado en la agenda de ${confirmedApt.barberName}.`}
                  </p>
                </div>

                <div className="bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 text-left text-sm space-y-2 max-w-md mx-auto">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Servicio</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {confirmedApt.serviceName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Modalidad</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {confirmedApt.serviceType === 'home' ? 'A domicilio' : 'En barbería'}
                    </span>
                  </div>
                  {confirmedApt.serviceType === 'home' && confirmedApt.homeAddress && (
                    <div className="flex justify-between gap-3">
                      <span className="text-zinc-500 shrink-0">Dirección</span>
                      <span className="font-semibold text-sky-700 dark:text-sky-300 text-right break-words">
                        {confirmedApt.homeAddress}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Barbero</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {confirmedApt.barberName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Fecha</span>
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100 capitalize">
                      {formatFullDate(confirmedApt.date)} · {formatTime12h(confirmedApt.time)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-zinc-200 dark:border-zinc-800">
                    <span className="text-zinc-500">Total</span>
                    <span className="font-bold text-zinc-900 dark:text-white">
                      {formatCOP(confirmedApt.price)}
                    </span>
                  </div>
                  {confirmedApt.depositRequired && (
                    <div className="flex justify-between text-amber-600 dark:text-amber-400 font-bold">
                      <span>Abono ({confirmedApt.depositPercentage}%)</span>
                      <span>{formatCOP(confirmedApt.depositAmount)}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 max-w-md mx-auto pt-1">
                  <a
                    href={whatsappChannel.buildActionUrl({
                      type: 'BOOKING_CREATED',
                      appointment: confirmedApt,
                      business,
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {confirmedApt.depositRequired
                      ? 'Enviar comprobante por WhatsApp'
                      : 'Enviar confirmación por WhatsApp'}
                  </a>
                  <button
                    type="button"
                    onClick={resetBooking}
                    className="w-full py-2.5 px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 text-sm font-semibold cursor-pointer"
                  >
                    Agendar otra cita
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* LIVE SUMMARY SIDEBAR (Desktop; on mobile replaced by sticky bottom bar during steps 1-5) */}
          <aside
            className={`lg:col-span-4 lg:sticky lg:top-24 space-y-4 min-w-0 w-full ${
              selectedService && step < 6 ? 'hidden lg:block' : ''
            }`}
          >
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                <div className="font-extrabold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
                  <Scissors className="w-4 h-4 text-amber-500" />
                  Resumen en vivo
                </div>
                {selectedService && step < 6 && (
                  <button
                    type="button"
                    onClick={resetBooking}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-rose-500 cursor-pointer"
                  >
                    Reiniciar
                  </button>
                )}
              </div>

              {!selectedService ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Selecciona un servicio para ver los barberos disponibles, horarios en tiempo real
                  y el cálculo automático de tu abono.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400">Servicio</span>
                    <span className="font-bold text-zinc-900 dark:text-zinc-100 text-right">
                      {selectedService.name} ({selectedService.duration} min)
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400">Modalidad</span>
                    <span
                      className={`font-bold text-right ${
                        isHomeService
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {isHomeService ? 'A domicilio' : 'En barbería'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400">Barbero</span>
                    <span className="font-bold text-zinc-900 dark:text-zinc-100 text-right">
                      {selectedBarberObj ? selectedBarberObj.name : 'Cualquiera disponible'}
                    </span>
                  </div>
                  {selectedTime && (
                    <div className="flex justify-between gap-2">
                      <span className="text-zinc-500 dark:text-zinc-400">Fecha y hora</span>
                      <span className="font-bold text-zinc-900 dark:text-zinc-100 text-right capitalize">
                        {formatFullDate(selectedDate)} · {formatTime12h(selectedTime)}
                      </span>
                    </div>
                  )}

                  {depositCalc && (
                    <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                      {isHomeService && appliedHomeFee > 0 && (
                        <div className="flex justify-between text-[11px] text-sky-600 dark:text-sky-400">
                          <span>Recargo a domicilio</span>
                          <span className="font-bold">+{formatCOP(appliedHomeFee)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-600 dark:text-zinc-400 font-medium">Total</span>
                        <span className="font-extrabold text-zinc-900 dark:text-white">
                          {formatCOP(depositCalc.totalAmount)}
                        </span>
                      </div>
                      {depositCalc.required && (
                        <>
                          <div className="flex justify-between text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1.5 rounded-lg">
                            <span className="font-semibold">Abono ({depositCalc.percentage}%)</span>
                            <span className="font-extrabold">
                              {formatCOP(depositCalc.depositAmount)}
                            </span>
                          </div>
                          <div className="flex justify-between text-[11px] text-zinc-500 px-1">
                            <span>{isHomeService ? 'Saldo restante' : 'Pagas en barbería'}</span>
                            <span>{formatCOP(depositCalc.remainingAmount)}</span>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {depositEnabled && activeAccounts.length > 0 && (
              <div className="bg-zinc-900 dark:bg-zinc-900/70 border border-zinc-800 text-zinc-200 rounded-2xl p-4 text-xs space-y-2">
                <div className="font-bold text-amber-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Política de pre-confirmación
                </div>
                <p className="text-zinc-400 leading-relaxed">
                  Se requiere un abono del <strong className="text-white">{depositPct}%</strong> vía{' '}
                  {activeAccounts.map((a) => a.bankName).join(', ')} para confirmar tu turno.
                </p>
              </div>
            )}
          </aside>
        </section>
      </div>

      {/* STICKY MOBILE BOTTOM SUMMARY BAR */}
      {selectedService && depositCalc && step < 6 && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-2xl">
          <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-zinc-900 dark:text-white truncate">
                {selectedService.name}
                {isHomeService ? ' · Domicilio' : ''}
                {selectedTime ? ` · ${formatTime12h(selectedTime)}` : ''}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {selectedBarberObj ? selectedBarberObj.name : 'Cualquier barbero'} · Total{' '}
                <strong className="text-zinc-900 dark:text-zinc-100">
                  {formatCOP(depositCalc.totalAmount)}
                </strong>
              </div>
            </div>
            <div className="text-right shrink-0">
              {depositCalc.required ? (
                <>
                  <div
                    className={`text-[10px] font-semibold ${
                      paymentMode === 'full'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {paymentMode === 'full'
                      ? 'Pago total (100%)'
                      : `Abono (${depositCalc.percentage}%)`}
                  </div>
                  <div
                    className={`text-sm font-black ${
                      paymentMode === 'full'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {formatCOP(
                      paymentMode === 'full'
                        ? depositCalc.totalAmount
                        : depositCalc.depositAmount
                    )}
                  </div>
                </>
              ) : (
                <div className="text-sm font-black text-zinc-900 dark:text-amber-400">
                  {formatCOP(depositCalc.totalAmount)}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {showLookup && (
        <BookingLookupModal
          business={business}
          onClose={() => setShowLookup(false)}
          onCancelled={onBookingCreated}
        />
      )}
    </div>
  );
}
