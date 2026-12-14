const STORAGE_KEY = 'barberia_agenda_demo_v1';

function getBogotaDateStr(offsetDays = 0) {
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

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatTime12h(t) {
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

function loadLocalData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw);
  } catch {
    return createSeedData();
  }
}

function saveLocalData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

function computeDaySlots(data, dateStr, durationMinutes = 30) {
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
      slots.push({ time, label: formatTime12h(time), status: 'blocked' });
      continue;
    }

    let fits = endMins <= closeMins;
    if (fits && lunchStart !== null && lunchEnd !== null) {
      if (mins < lunchEnd && endMins > lunchStart) fits = false;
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

    slots.push({
      time,
      label: formatTime12h(time),
      status: fits ? 'available' : 'unavailable',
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

export async function localApi(path, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const url = new URL(path, 'http://local');
  const pathname = url.pathname;
  const params = url.searchParams;
  const data = loadLocalData();

  if (pathname === '/api/config' && method === 'GET') {
    return {
      business: data.business,
      services: data.services,
      today: getBogotaDateStr(0),
    };
  }

  if (pathname === '/api/config' && method === 'PUT') {
    data.business = { ...data.business, ...body };
    saveLocalData(data);
    return { business: data.business };
  }

  if (pathname === '/api/services' && method === 'POST') {
    if (!body.name?.trim()) throw new Error('El nombre del servicio es obligatorio.');
    const srv = {
      id: `srv-${Date.now()}`,
      name: body.name.trim(),
      description: (body.description || '').trim(),
      duration: Number(body.duration) || 30,
      price: Number(body.price) || 0,
      active: true,
    };
    data.services.push(srv);
    saveLocalData(data);
    return srv;
  }

  if (pathname.startsWith('/api/services/') && method === 'DELETE') {
    const id = pathname.split('/').pop();
    data.services = data.services.filter((s) => s.id !== id);
    saveLocalData(data);
    return { ok: true };
  }

  if (pathname === '/api/availability' && method === 'GET') {
    const date = params.get('date') || getBogotaDateStr(0);
    const serviceId = params.get('serviceId');
    const service = data.services.find((s) => s.id === serviceId);
    return computeDaySlots(data, date, service ? service.duration : 30);
  }

  if (pathname === '/api/availability/days' && method === 'GET') {
    const daysCount = Math.min(Number(params.get('days')) || 14, 30);
    const serviceId = params.get('serviceId');
    const service = data.services.find((s) => s.id === serviceId);
    const duration = service ? service.duration : 30;
    const days = [];
    for (let i = 0; i < daysCount; i++) {
      const dateStr = getBogotaDateStr(i);
      const info = computeDaySlots(data, dateStr, duration);
      days.push({
        date: dateStr,
        isClosedDay: info.isClosedDay,
        availableCount: info.availableCount,
        bookedCount: info.bookedCount,
      });
    }
    return { days };
  }

  if (pathname === '/api/appointments' && method === 'GET') {
    let list = [...data.appointments];
    const date = params.get('date');
    const query = params.get('query');
    if (date) list = list.filter((a) => a.date === date);
    if (query) {
      const q = query.toLowerCase().replace(/\s+/g, '');
      list = list.filter(
        (a) =>
          a.code.toLowerCase().includes(q) ||
          a.clientPhone.replace(/\D/g, '').includes(q)
      );
    }
    list.sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)
    );
    return { appointments: list };
  }

  if (pathname === '/api/appointments' && method === 'POST') {
    const { date, time, serviceId, clientName, clientPhone, notes = '', status } = body;
    if (!date || !time || !serviceId || !clientName?.trim() || !clientPhone?.trim()) {
      throw new Error('Faltan datos obligatorios para agendar.');
    }
    const service = data.services.find((s) => s.id === serviceId);
    if (!service) throw new Error('Servicio no encontrado.');
    const dayInfo = computeDaySlots(data, date, service.duration);
    const slot = dayInfo.slots.find((s) => s.time === time);
    if (!slot || slot.status !== 'available') {
      throw new Error('Ese horario ya no está disponible. Por favor elige otro.');
    }
    const apt = {
      id: `apt-${Date.now()}`,
      code: `BC-${Math.floor(100 + Math.random() * 900)}`,
      date,
      time,
      serviceId: service.id,
      serviceName: service.name,
      duration: service.duration,
      price: service.price,
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      notes: notes.trim(),
      status: status || 'confirmed',
      createdAt: new Date().toISOString(),
    };
    data.appointments.push(apt);
    saveLocalData(data);
    return apt;
  }

  if (pathname.startsWith('/api/appointments/') && method === 'PATCH') {
    const id = pathname.split('/').pop();
    const idx = data.appointments.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Cita no encontrada.');
    if (body.status !== undefined) data.appointments[idx].status = body.status;
    if (body.notes !== undefined) data.appointments[idx].notes = body.notes;
    saveLocalData(data);
    return data.appointments[idx];
  }

  if (pathname === '/api/blocks/toggle' && method === 'POST') {
    const { date, time } = body;
    if (!data.blockedSlots[date]) data.blockedSlots[date] = [];
    const idx = data.blockedSlots[date].indexOf(time);
    if (idx === -1) data.blockedSlots[date].push(time);
    else data.blockedSlots[date].splice(idx, 1);
    saveLocalData(data);
    return { blockedSlots: data.blockedSlots[date] };
  }

  if (pathname === '/api/blocks/day' && method === 'POST') {
    const { date } = body;
    const idx = data.closedDates.indexOf(date);
    if (idx === -1) data.closedDates.push(date);
    else data.closedDates.splice(idx, 1);
    saveLocalData(data);
    return { isClosedDay: idx === -1 };
  }

  if (pathname === '/api/reset-demo' && method === 'POST') {
    const fresh = createSeedData();
    saveLocalData(fresh);
    return { ok: true, business: fresh.business };
  }

  throw new Error(`Ruta no soportada: ${method} ${pathname}`);
}
