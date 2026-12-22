import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'data.json');

export const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=80';

export function getBogotaDateStr(offsetDays = 0) {
  const now = new Date();
  const bogotaNow = new Date(
    now.toLocaleString('en-US', { timeZone: 'America/Bogota' })
  );
  bogotaNow.setDate(bogotaNow.getDate() + offsetDays);
  const y = bogotaNow.getFullYear();
  const m = String(bogotaNow.getMonth() + 1).padStart(2, '0');
  const d = String(bogotaNow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(t) {
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function createSeedData() {
  const today = getBogotaDateStr(0);
  const tomorrow = getBogotaDateStr(1);

  return {
    version: 3,
    business: {
      name: 'Barbería El Clásico',
      tagline: 'Cortes de precisión, degradados y ritual de barba',
      description:
        'Un espacio diseñado para el cuidado masculino moderno. Elige tu barbero, reserva en tiempo real y asegura tu turno sin filas.',
      whatsapp: '573105551234',
      phone: '+57 310 555 1234',
      email: 'citas@barberiaelclasico.co',
      city: 'Neiva, Huila · Colombia',
      address: 'Calle 10 # 5-24, Local 2, Centro',
      mapsUrl: 'https://maps.google.com/?q=Neiva+Huila+Centro',
      scheduleText: 'Lunes a Domingo · 9:00 AM – 8:00 PM',
      instagram: '@barberiaelclasico',
      facebook: 'Barbería El Clásico',
      tiktok: '@barberiaelclasico',
      footerNote: 'Calidad, puntualidad y estilo en cada corte.',
      heroImageUrl: DEFAULT_HERO_IMAGE,
      openTime: '09:00',
      closeTime: '20:00',
      lunchStart: '13:00',
      lunchEnd: '14:00',
      slotInterval: 30,
      closedWeekdays: [],
      depositEnabled: true,
      depositPercentage: 30,
      depositDeadlineMinutes: 30,
      adminPin: '1234',
    },
    barbers: [
      {
        id: 'brb-1',
        name: 'Carlos Mendoza',
        role: 'Barbero Master · Fade & Navaja',
        bio: '8 años de experiencia en degradados limpios y acabados a navaja.',
        avatarColor: '#d97706',
        photoUrl: '',
        whatsapp: '573105551234',
        active: true,
      },
      {
        id: 'brb-2',
        name: 'Sebastián Ospina',
        role: 'Barbero Senior · Barba & Clásicos',
        bio: 'Especialista en diseño de barba, toalla caliente y corte a tijera.',
        avatarColor: '#059669',
        photoUrl: '',
        whatsapp: '573105559876',
        active: true,
      },
      {
        id: 'brb-3',
        name: 'Julián Pardo',
        role: 'Estilista Urbano · Cortes Modernos',
        bio: 'Experto en estilos urbanos, taper fade y perfilado de cejas.',
        avatarColor: '#2563eb',
        photoUrl: '',
        whatsapp: '573105554321',
        active: true,
      },
    ],
    paymentAccounts: [
      {
        id: 'pay-1',
        bankName: 'Nequi',
        accountType: 'Cuenta Nequi',
        accountNumber: '310 555 1234',
        accountHolder: 'Carlos Mendoza',
        notes: 'Transferencia inmediata sin costo',
        active: true,
      },
      {
        id: 'pay-2',
        bankName: 'Bancolombia',
        accountType: 'Cuenta de Ahorros',
        accountNumber: '245-000123-45',
        accountHolder: 'Carlos Mendoza',
        notes: 'Ahorros Bancolombia o QR',
        active: true,
      },
      {
        id: 'pay-3',
        bankName: 'Daviplata',
        accountType: 'Cuenta Daviplata',
        accountNumber: '310 555 1234',
        accountHolder: 'Carlos Mendoza',
        notes: 'Enviar captura del comprobante',
        active: true,
      },
    ],
    services: [
      {
        id: 'srv-1',
        name: 'Corte clásico',
        category: 'Cortes',
        description: 'Tijera o máquina, lavado refrescante y peinado',
        duration: 30,
        price: 20000,
        active: true,
      },
      {
        id: 'srv-2',
        name: 'Degradado / Fade',
        category: 'Cortes',
        description: 'Fade de precisión con navaja y perfilado de cejas',
        duration: 30,
        price: 25000,
        active: true,
      },
      {
        id: 'srv-3',
        name: 'Corte + Ritual de Barba',
        category: 'Combos',
        description: 'Corte completo, diseño de barba, toalla caliente y bálsamo',
        duration: 60,
        price: 38000,
        active: true,
      },
      {
        id: 'srv-4',
        name: 'Barba y perfilado',
        category: 'Barba',
        description: 'Recorte, delineado con navaja y aceite hidratante',
        duration: 30,
        price: 15000,
        active: true,
      },
      {
        id: 'srv-5',
        name: 'Corte niño',
        category: 'Cortes',
        description: 'Para menores de 12 años con paciencia y estilo',
        duration: 30,
        price: 18000,
        active: true,
      },
    ],
    appointments: [
      {
        id: 'apt-101',
        code: 'BC-101',
        date: today,
        time: '10:00',
        barberId: 'brb-1',
        barberName: 'Carlos Mendoza',
        serviceId: 'srv-2',
        serviceName: 'Degradado / Fade',
        duration: 30,
        price: 25000,
        depositRequired: true,
        depositPercentage: 30,
        depositAmount: 7500,
        remainingAmount: 17500,
        depositPaid: true,
        paymentAccountLabel: 'Nequi',
        paymentReference: 'NQ-88412',
        clientName: 'Santiago Rojas',
        clientPhone: '3124567890',
        notes: 'Fade medio, sin rebajar mucho arriba',
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'apt-102',
        code: 'BC-102',
        date: today,
        time: '11:30',
        barberId: 'brb-2',
        barberName: 'Sebastián Ospina',
        serviceId: 'srv-3',
        serviceName: 'Corte + Ritual de Barba',
        duration: 60,
        price: 38000,
        depositRequired: true,
        depositPercentage: 30,
        depositAmount: 11400,
        remainingAmount: 26600,
        depositPaid: false,
        paymentAccountLabel: 'Bancolombia',
        paymentReference: 'Pendiente envío',
        clientName: 'Mateo Vargas',
        clientPhone: '3159876543',
        notes: 'Barba perfilada corta',
        status: 'pre_confirmed',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'apt-103',
        code: 'BC-103',
        date: today,
        time: '16:00',
        barberId: 'brb-1',
        barberName: 'Carlos Mendoza',
        serviceId: 'srv-1',
        serviceName: 'Corte clásico',
        duration: 30,
        price: 20000,
        depositRequired: true,
        depositPercentage: 30,
        depositAmount: 6000,
        remainingAmount: 14000,
        depositPaid: false,
        paymentAccountLabel: 'Nequi',
        paymentReference: 'Ref #4421',
        clientName: 'Andrés Felipe Gómez',
        clientPhone: '3201112233',
        notes: '',
        status: 'pre_confirmed',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'apt-104',
        code: 'BC-104',
        date: tomorrow,
        time: '09:30',
        barberId: 'brb-3',
        barberName: 'Julián Pardo',
        serviceId: 'srv-2',
        serviceName: 'Degradado / Fade',
        duration: 30,
        price: 25000,
        depositRequired: true,
        depositPercentage: 30,
        depositAmount: 7500,
        remainingAmount: 17500,
        depositPaid: true,
        paymentAccountLabel: 'Daviplata',
        paymentReference: 'DP-1093',
        clientName: 'Juan Pablo Díaz',
        clientPhone: '3183344556',
        notes: '',
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      },
    ],
    blockedSlots: {},
    closedDates: [],
  };
}

export function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    const seed = createSeedData();
    saveData(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed.version || parsed.version < 3 || !parsed.barbers || !parsed.paymentAccounts) {
      const seed = createSeedData();
      saveData(seed);
      return seed;
    }
    return parsed;
  } catch {
    const seed = createSeedData();
    saveData(seed);
    return seed;
  }
}

export function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

export function resetData() {
  const seed = createSeedData();
  saveData(seed);
  return seed;
}

function getBlockedForBarber(blockedSlots, dateStr, barberId) {
  const specific = blockedSlots[`${dateStr}__${barberId}`] || [];
  const globalBlocked = blockedSlots[`${dateStr}__all`] || [];
  return [...new Set([...specific, ...globalBlocked])];
}

export function getBogotaNowMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Bogota',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

export function computeBarberSlots(data, dateStr, barberId, durationMinutes = 30) {
  const { business, appointments, blockedSlots, closedDates } = data;
  const dateObj = new Date(`${dateStr}T12:00:00`);
  const weekday = dateObj.getDay();
  const todayStr = getBogotaDateStr(0);
  const nowMinutes = getBogotaNowMinutes();
  const isPastDay = dateStr < todayStr;
  const isToday = dateStr === todayStr;

  const isClosedDay =
    closedDates.includes(dateStr) ||
    (business.closedWeekdays || []).includes(weekday);

  const openMins = timeToMinutes(business.openTime || '09:00');
  const closeMins = timeToMinutes(business.closeTime || '20:00');
  const lunchStart = business.lunchStart ? timeToMinutes(business.lunchStart) : null;
  const lunchEnd = business.lunchEnd ? timeToMinutes(business.lunchEnd) : null;
  const interval = business.slotInterval || 30;
  const buffer = Math.max(0, Number(business.bufferMinutes ?? 10));

  const barberAppointments = appointments.filter(
    (a) =>
      a.date === dateStr &&
      a.barberId === barberId &&
      !isInactiveAppointmentStatus(a.status)
  );
  const dayBlocked = getBlockedForBarber(blockedSlots, dateStr, barberId);

  const slots = [];
  for (let mins = openMins; mins < closeMins; mins += interval) {
    const time = minutesToTime(mins);
    const endMins = mins + durationMinutes;

    if (isClosedDay) {
      slots.push({ time, label: formatTime12h(time), status: 'closed' });
      continue;
    }

    const isLunch =
      lunchStart !== null &&
      lunchEnd !== null &&
      mins < lunchEnd &&
      mins + interval > lunchStart;

    if (isLunch) {
      slots.push({ time, label: formatTime12h(time), status: 'lunch' });
      continue;
    }

    const exactAppointment = barberAppointments.find((a) => {
      const aStart = timeToMinutes(a.time);
      const aEnd = aStart + (a.duration || 30);
      return mins >= aStart && mins < aEnd;
    });

    if (exactAppointment) {
      slots.push({
        time,
        label: formatTime12h(time),
        status: 'booked',
        appointmentId: exactAppointment.id,
        clientName: exactAppointment.clientName,
        appointmentStatus: exactAppointment.status,
      });
      continue;
    }

    if (dayBlocked.includes(time)) {
      slots.push({ time, label: formatTime12h(time), status: 'blocked' });
      continue;
    }

    if (isPastDay || (isToday && mins <= nowMinutes)) {
      slots.push({ time, label: formatTime12h(time), status: 'past' });
      continue;
    }

    let fits = endMins <= closeMins;
    if (fits && lunchStart !== null && lunchEnd !== null) {
      if (mins < lunchEnd && endMins > lunchStart) fits = false;
    }
    if (fits) {
      for (const a of barberAppointments) {
        const aStart = timeToMinutes(a.time);
        const aEnd = aStart + (a.duration || 30) + buffer;
        const reqEnd = endMins + buffer;
        if (mins < aEnd && reqEnd > aStart) {
          fits = false;
          break;
        }
      }
    }
    if (fits) {
      for (const bTime of dayBlocked) {
        const bStart = timeToMinutes(bTime);
        const bEnd = bStart + interval;
        if (mins < bEnd && endMins > bStart) {
          fits = false;
          break;
        }
      }
    }

    slots.push({
      time,
      label: formatTime12h(time),
      status: fits ? 'available' : 'unavailable',
      availableBarberIds: fits ? [barberId] : [],
    });
  }

  return {
    date: dateStr,
    barberId,
    isClosedDay,
    slots,
    availableCount: slots.filter((s) => s.status === 'available').length,
    bookedCount: barberAppointments.length,
  };
}

export function computeDaySlots(data, dateStr, durationMinutes = 30, barberId = 'any') {
  const activeBarbers = (data.barbers || []).filter((b) => b.active !== false);
  if (barberId && barberId !== 'any') {
    return computeBarberSlots(data, dateStr, barberId, durationMinutes);
  }

  if (activeBarbers.length === 0) {
    return {
      date: dateStr,
      barberId: 'any',
      isClosedDay: true,
      slots: [],
      availableCount: 0,
      bookedCount: 0,
    };
  }

  const perBarber = activeBarbers.map((b) =>
    computeBarberSlots(data, dateStr, b.id, durationMinutes)
  );
  const base = perBarber[0];
  const mergedSlots = base.slots.map((slot, idx) => {
    const freeBarbers = perBarber
      .filter((pb) => pb.slots[idx]?.status === 'available')
      .map((pb) => pb.barberId);

    if (base.isClosedDay) {
      return { time: slot.time, label: slot.label, status: 'closed', availableBarberIds: [] };
    }
    if (slot.status === 'lunch') {
      return { time: slot.time, label: slot.label, status: 'lunch', availableBarberIds: [] };
    }
    if (perBarber.every((pb) => pb.slots[idx]?.status === 'past')) {
      return { time: slot.time, label: slot.label, status: 'past', availableBarberIds: [] };
    }
    if (freeBarbers.length > 0) {
      return {
        time: slot.time,
        label: slot.label,
        status: 'available',
        availableBarberIds: freeBarbers,
      };
    }
    const globalBlocked = (data.blockedSlots?.[`${dateStr}__all`] || []).includes(slot.time);
    const allBlocked =
      globalBlocked || perBarber.every((pb) => pb.slots[idx]?.status === 'blocked');
    if (allBlocked) {
      return {
        time: slot.time,
        label: slot.label,
        status: 'blocked',
        availableBarberIds: [],
      };
    }
    return {
      time: slot.time,
      label: slot.label,
      status: 'booked',
      availableBarberIds: [],
    };
  });

  const totalBooked = data.appointments.filter(
    (a) => a.date === dateStr && !isInactiveAppointmentStatus(a.status)
  ).length;

  return {
    date: dateStr,
    barberId: 'any',
    isClosedDay: base.isClosedDay,
    slots: mergedSlots,
    availableCount: mergedSlots.filter((s) => s.status === 'available').length,
    bookedCount: totalBooked,
  };
}

export const INACTIVE_APPOINTMENT_STATUSES = new Set([
  'cancelled',
  'cancelled_by_client',
  'cancelled_by_barber',
  'no_show',
  'payment_rejected',
]);

export const CANCELLED_APPOINTMENT_STATUSES = new Set([
  'cancelled',
  'cancelled_by_client',
  'cancelled_by_barber',
]);

export function isInactiveAppointmentStatus(status) {
  return INACTIVE_APPOINTMENT_STATUSES.has(status);
}

export function isCancelledAppointmentStatus(status) {
  return CANCELLED_APPOINTMENT_STATUSES.has(status);
}

export function formatProperName(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLocaleLowerCase('es-CO');
      return lower.charAt(0).toLocaleUpperCase('es-CO') + lower.slice(1);
    })
    .join(' ');
}
