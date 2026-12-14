import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'data.json');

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

export function getBogotaNowMinutes() {
  const now = new Date();
  const bogotaNow = new Date(
    now.toLocaleString('en-US', { timeZone: 'America/Bogota' })
  );
  return bogotaNow.getHours() * 60 + bogotaNow.getMinutes();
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

function createSeedData() {
  const today = getBogotaDateStr(0);
  const tomorrow = getBogotaDateStr(1);

  return {
    business: {
      name: 'Barbería El Clásico',
      barberName: 'Carlos Mendoza',
      whatsapp: '573105551234',
      address: 'Calle 10 # 5-24, Centro',
      tagline: 'Cortes clásicos, degradados y barba',
      openTime: '09:00',
      closeTime: '20:00',
      lunchStart: '13:00',
      lunchEnd: '14:00',
      slotInterval: 30,
      closedWeekdays: [],
    },
    services: [
      {
        id: 'srv-1',
        name: 'Corte clásico',
        description: 'Tijera o máquina, lavado y peinado',
        duration: 30,
        price: 20000,
        active: true,
      },
      {
        id: 'srv-2',
        name: 'Degradado / Fade',
        description: 'Fade limpio con navaja y perfilado de cejas',
        duration: 30,
        price: 25000,
        active: true,
      },
      {
        id: 'srv-3',
        name: 'Corte + Barba',
        description: 'Corte completo, diseño de barba y toalla caliente',
        duration: 60,
        price: 35000,
        active: true,
      },
      {
        id: 'srv-4',
        name: 'Barba y perfilado',
        description: 'Recorte, delineado con navaja y bálsamo',
        duration: 30,
        price: 15000,
        active: true,
      },
      {
        id: 'srv-5',
        name: 'Corte niño',
        description: 'Para menores de 12 años',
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
        serviceId: 'srv-2',
        serviceName: 'Degradado / Fade',
        duration: 30,
        price: 25000,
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
        serviceId: 'srv-3',
        serviceName: 'Corte + Barba',
        duration: 60,
        price: 35000,
        clientName: 'Mateo Vargas',
        clientPhone: '3159876543',
        notes: '',
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'apt-103',
        code: 'BC-103',
        date: today,
        time: '16:00',
        serviceId: 'srv-1',
        serviceName: 'Corte clásico',
        duration: 30,
        price: 20000,
        clientName: 'Andrés Felipe Gómez',
        clientPhone: '3201112233',
        notes: 'Pago por Nequi',
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'apt-104',
        code: 'BC-104',
        date: tomorrow,
        time: '09:30',
        serviceId: 'srv-2',
        serviceName: 'Degradado / Fade',
        duration: 30,
        price: 25000,
        clientName: 'Juan Pablo Díaz',
        clientPhone: '3183344556',
        notes: '',
        status: 'confirmed',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'apt-105',
        code: 'BC-105',
        date: tomorrow,
        time: '15:00',
        serviceId: 'srv-3',
        serviceName: 'Corte + Barba',
        duration: 60,
        price: 35000,
        clientName: 'Camilo Torres',
        clientPhone: '3107788990',
        notes: '',
        status: 'pending',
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
    return JSON.parse(raw);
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

export function computeDaySlots(data, dateStr, durationMinutes = 30, includePastCheck = false) {
  const { business, appointments, blockedSlots, closedDates } = data;
  const dateObj = new Date(`${dateStr}T12:00:00`);
  const weekday = dateObj.getDay();

  const isClosedDay =
    closedDates.includes(dateStr) ||
    (business.closedWeekdays || []).includes(weekday);

  const openMins = timeToMinutes(business.openTime || '09:00');
  const closeMins = timeToMinutes(business.closeTime || '20:00');
  const lunchStart = business.lunchStart ? timeToMinutes(business.lunchStart) : null;
  const lunchEnd = business.lunchEnd ? timeToMinutes(business.lunchEnd) : null;
  const interval = business.slotInterval || 30;

  const dayAppointments = appointments.filter(
    (a) => a.date === dateStr && a.status !== 'cancelled'
  );
  const dayBlocked = blockedSlots[dateStr] || [];

  const todayStr = getBogotaDateStr(0);
  const nowMins = getBogotaNowMinutes();

  const slots = [];

  for (let mins = openMins; mins < closeMins; mins += interval) {
    const time = minutesToTime(mins);
    const endMins = mins + durationMinutes;

    if (isClosedDay) {
      slots.push({
        time,
        label: formatTime12h(time),
        status: 'closed',
      });
      continue;
    }

    const isLunch =
      lunchStart !== null &&
      lunchEnd !== null &&
      mins < lunchEnd &&
      mins + interval > lunchStart;

    if (isLunch) {
      slots.push({
        time,
        label: formatTime12h(time),
        status: 'lunch',
      });
      continue;
    }

    const exactAppointment = dayAppointments.find((a) => {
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
      });
      continue;
    }

    if (dayBlocked.includes(time)) {
      slots.push({
        time,
        label: formatTime12h(time),
        status: 'blocked',
      });
      continue;
    }

    // Check if a service of `durationMinutes` starting at `mins` fits cleanly
    let fits = endMins <= closeMins;

    if (fits && lunchStart !== null && lunchEnd !== null) {
      if (mins < lunchEnd && endMins > lunchStart) {
        fits = false;
      }
    }

    if (fits) {
      for (const a of dayAppointments) {
        const aStart = timeToMinutes(a.time);
        const aEnd = aStart + (a.duration || 30);
        if (mins < aEnd && endMins > aStart) {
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

    const isPast = includePastCheck && dateStr === todayStr && mins <= nowMins;

    slots.push({
      time,
      label: formatTime12h(time),
      status: isPast ? 'past' : fits ? 'available' : 'unavailable',
    });
  }

  return {
    date: dateStr,
    isClosedDay,
    slots,
    availableCount: slots.filter((s) => s.status === 'available').length,
    bookedCount: dayAppointments.length,
  };
}
