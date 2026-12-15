const STORAGE_KEY = 'barberia_agenda_sys_v2';

export const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=80';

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
    version: 2,
    business: {
      name: 'Barbería El Clásico',
      tagline: 'Cortes de precisión, degradados y ritual de barba',
      description:
        'Reserva tu turno en segundos, elige a tu barbero favorito y asegura tu cupo con abono anticipado sin filas ni esperas.',
      whatsapp: '573105551234',
      address: 'Calle 10 # 5-24, Centro',
      instagram: '@barberiaelclasico',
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

function loadLocalData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!parsed.version || parsed.version < 2 || !parsed.barbers || !parsed.paymentAccounts) {
      const seed = createSeedData();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createSeedData();
  }
}

function saveLocalData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function getBlockedForBarber(blockedSlots, dateStr, barberId) {
  const specific = blockedSlots[`${dateStr}__${barberId}`] || [];
  const globalBlocked = blockedSlots[`${dateStr}__all`] || [];
  return [...new Set([...specific, ...globalBlocked])];
}

function computeBarberSlots(data, dateStr, barberId, durationMinutes = 30) {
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

  const barberAppointments = appointments.filter(
    (a) => a.date === dateStr && a.barberId === barberId && a.status !== 'cancelled'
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

    let fits = endMins <= closeMins;
    if (fits && lunchStart !== null && lunchEnd !== null) {
      if (mins < lunchEnd && endMins > lunchStart) fits = false;
    }
    if (fits) {
      for (const a of barberAppointments) {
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

function computeDaySlots(data, dateStr, durationMinutes = 30, barberId = 'any') {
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
    if (freeBarbers.length > 0) {
      return {
        time: slot.time,
        label: slot.label,
        status: 'available',
        availableBarberIds: freeBarbers,
      };
    }
    return { time: slot.time, label: slot.label, status: 'booked', availableBarberIds: [] };
  });

  const totalBooked = data.appointments.filter(
    (a) => a.date === dateStr && a.status !== 'cancelled'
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
      barbers: data.barbers,
      paymentAccounts: data.paymentAccounts,
      services: data.services,
      today: getBogotaDateStr(0),
    };
  }

  if (pathname === '/api/config' && method === 'PUT') {
    data.business = { ...data.business, ...body };
    saveLocalData(data);
    return { business: data.business };
  }

  // Barbers
  if (pathname === '/api/barbers' && method === 'POST') {
    if (!body.name?.trim()) throw new Error('El nombre del barbero es obligatorio.');
    const barber = {
      id: `brb-${Date.now()}`,
      name: body.name.trim(),
      role: (body.role || 'Barbero').trim(),
      bio: (body.bio || '').trim(),
      avatarColor: body.avatarColor || '#d97706',
      photoUrl: (body.photoUrl || '').trim(),
      whatsapp: (body.whatsapp || '').trim(),
      active: true,
    };
    data.barbers.push(barber);
    saveLocalData(data);
    return barber;
  }

  if (pathname.startsWith('/api/barbers/') && method === 'PUT') {
    const id = pathname.split('/').pop();
    const idx = data.barbers.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Barbero no encontrado.');
    data.barbers[idx] = { ...data.barbers[idx], ...body };
    saveLocalData(data);
    return data.barbers[idx];
  }

  if (pathname.startsWith('/api/barbers/') && method === 'DELETE') {
    const id = pathname.split('/').pop();
    data.barbers = data.barbers.filter((b) => b.id !== id);
    saveLocalData(data);
    return { ok: true };
  }

  // Payment accounts
  if (pathname === '/api/payment-accounts' && method === 'POST') {
    if (!body.bankName?.trim() || !body.accountNumber?.trim()) {
      throw new Error('Banco/método y número de cuenta son obligatorios.');
    }
    const acc = {
      id: `pay-${Date.now()}`,
      bankName: body.bankName.trim(),
      accountType: (body.accountType || 'Cuenta').trim(),
      accountNumber: body.accountNumber.trim(),
      accountHolder: (body.accountHolder || '').trim(),
      notes: (body.notes || '').trim(),
      active: true,
    };
    data.paymentAccounts.push(acc);
    saveLocalData(data);
    return acc;
  }

  if (pathname.startsWith('/api/payment-accounts/') && method === 'PUT') {
    const id = pathname.split('/').pop();
    const idx = data.paymentAccounts.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Cuenta no encontrada.');
    data.paymentAccounts[idx] = { ...data.paymentAccounts[idx], ...body };
    saveLocalData(data);
    return data.paymentAccounts[idx];
  }

  if (pathname.startsWith('/api/payment-accounts/') && method === 'DELETE') {
    const id = pathname.split('/').pop();
    data.paymentAccounts = data.paymentAccounts.filter((p) => p.id !== id);
    saveLocalData(data);
    return { ok: true };
  }

  // Services
  if (pathname === '/api/services' && method === 'POST') {
    if (!body.name?.trim()) throw new Error('El nombre del servicio es obligatorio.');
    const srv = {
      id: `srv-${Date.now()}`,
      name: body.name.trim(),
      category: (body.category || 'Cortes').trim(),
      description: (body.description || '').trim(),
      duration: Number(body.duration) || 30,
      price: Number(body.price) || 0,
      active: true,
    };
    data.services.push(srv);
    saveLocalData(data);
    return srv;
  }

  if (pathname.startsWith('/api/services/') && method === 'PUT') {
    const id = pathname.split('/').pop();
    const idx = data.services.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Servicio no encontrado.');
    data.services[idx] = { ...data.services[idx], ...body };
    saveLocalData(data);
    return data.services[idx];
  }

  if (pathname.startsWith('/api/services/') && method === 'DELETE') {
    const id = pathname.split('/').pop();
    data.services = data.services.filter((s) => s.id !== id);
    saveLocalData(data);
    return { ok: true };
  }

  // Availability
  if (pathname === '/api/availability' && method === 'GET') {
    const date = params.get('date') || getBogotaDateStr(0);
    const serviceId = params.get('serviceId');
    const barberId = params.get('barberId') || 'any';
    const service = data.services.find((s) => s.id === serviceId);
    return computeDaySlots(data, date, service ? service.duration : 30, barberId);
  }

  if (pathname === '/api/availability/days' && method === 'GET') {
    const daysCount = Math.min(Number(params.get('days')) || 14, 30);
    const serviceId = params.get('serviceId');
    const barberId = params.get('barberId') || 'any';
    const service = data.services.find((s) => s.id === serviceId);
    const duration = service ? service.duration : 30;
    const days = [];
    for (let i = 0; i < daysCount; i++) {
      const dateStr = getBogotaDateStr(i);
      const info = computeDaySlots(data, dateStr, duration, barberId);
      days.push({
        date: dateStr,
        isClosedDay: info.isClosedDay,
        availableCount: info.availableCount,
        bookedCount: info.bookedCount,
      });
    }
    return { days };
  }

  // Appointments
  if (pathname === '/api/appointments' && method === 'GET') {
    let list = [...data.appointments];
    const date = params.get('date');
    const barberId = params.get('barberId');
    const query = params.get('query');
    if (date) list = list.filter((a) => a.date === date);
    if (barberId && barberId !== 'all') list = list.filter((a) => a.barberId === barberId);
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
    const {
      date,
      time,
      serviceId,
      barberId = 'any',
      clientName,
      clientPhone,
      notes = '',
      paymentAccountLabel = '',
      paymentReference = '',
      status,
      depositPaid,
    } = body;
    if (!date || !time || !serviceId || !clientName?.trim() || !clientPhone?.trim()) {
      throw new Error('Faltan datos obligatorios para agendar.');
    }
    const service = data.services.find((s) => s.id === serviceId);
    if (!service) throw new Error('Servicio no encontrado.');
    const dayInfo = computeDaySlots(data, date, service.duration, barberId);
    const slot = dayInfo.slots.find((s) => s.time === time);
    if (!slot || slot.status !== 'available') {
      throw new Error('Ese horario ya no está disponible. Por favor elige otro.');
    }

    const assignedBarberId =
      barberId === 'any'
        ? slot.availableBarberIds?.[0] || data.barbers.find((b) => b.active !== false)?.id
        : barberId;
    const barber = data.barbers.find((b) => b.id === assignedBarberId);

    const depositEnabled =
      Boolean(data.business.depositEnabled) && Number(data.business.depositPercentage) > 0;
    const depositPct = depositEnabled ? Number(data.business.depositPercentage) : 0;
    const depositAmount = depositEnabled ? Math.round((service.price * depositPct) / 100) : 0;
    const remainingAmount = service.price - depositAmount;
    const finalStatus = status || (depositEnabled ? 'pre_confirmed' : 'confirmed');

    const apt = {
      id: `apt-${Date.now()}`,
      code: `BC-${Math.floor(100 + Math.random() * 900)}`,
      date,
      time,
      barberId: barber?.id || assignedBarberId || '',
      barberName: barber?.name || 'Barbero asignado',
      serviceId: service.id,
      serviceName: service.name,
      duration: service.duration,
      price: service.price,
      depositRequired: depositEnabled,
      depositPercentage: depositPct,
      depositAmount,
      remainingAmount,
      depositPaid: Boolean(depositPaid),
      paymentAccountLabel: paymentAccountLabel.trim(),
      paymentReference: paymentReference.trim(),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      notes: notes.trim(),
      status: finalStatus,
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
    if (body.depositPaid !== undefined) data.appointments[idx].depositPaid = body.depositPaid;
    if (body.paymentReference !== undefined) {
      data.appointments[idx].paymentReference = body.paymentReference;
    }
    saveLocalData(data);
    return data.appointments[idx];
  }

  if (pathname === '/api/blocks/toggle' && method === 'POST') {
    const { date, time, barberId = 'all' } = body;
    const key = `${date}__${barberId}`;
    if (!data.blockedSlots[key]) data.blockedSlots[key] = [];
    const idx = data.blockedSlots[key].indexOf(time);
    if (idx === -1) data.blockedSlots[key].push(time);
    else data.blockedSlots[key].splice(idx, 1);
    saveLocalData(data);
    return { blockedSlots: data.blockedSlots[key] };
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
