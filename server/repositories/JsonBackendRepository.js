import {
  loadData,
  saveData,
  resetData,
  computeDaySlots,
  formatProperName,
  getBogotaDateStr,
  isInactiveAppointmentStatus,
} from '../store.js';
import { hashPassword } from '../auth/jwt.js';

export class JsonBackendRepository {
  get mode() {
    return 'json';
  }

  async init() {
    const data = loadData();
    if (!data.users || data.users.length === 0) {
      const email = (process.env.DEFAULT_ADMIN_EMAIL || 'admin@barberiaelclasico.co').toLowerCase();
      const pass = process.env.DEFAULT_ADMIN_PASSWORD || 'Admin123*';
      data.users = [
        {
          id: 'usr-admin-1',
          email,
          name: 'Administrador Principal',
          passwordHash: await hashPassword(pass),
          role: 'admin',
          active: true,
          createdAt: new Date().toISOString(),
        },
      ];
      saveData(data);
    }
  }

  async getConfigSnapshot() {
    const data = loadData();
    if (!data.serviceCategories || data.serviceCategories.length === 0) {
      const names = Array.from(
        new Set([
          ...(data.services || []).map((s) => (s.category || '').trim()).filter(Boolean),
          'Cortes',
          'Barba',
          'Combos',
          'Tratamientos',
        ])
      );
      data.serviceCategories = names.map((name, i) => ({
        id: `cat-${i + 1}`,
        name,
        active: true,
      }));
      saveData(data);
    }
    const { adminPin: _hidden, ...publicBusiness } = data.business || {};
    return {
      business: publicBusiness,
      barbers: data.barbers,
      paymentAccounts: data.paymentAccounts,
      services: data.services,
      serviceCategories: data.serviceCategories,
      today: getBogotaDateStr(0),
      storageMode: this.mode,
    };
  }

  async updateBusiness(patch) {
    const data = loadData();
    data.business = { ...data.business, ...patch };
    saveData(data);
    return data.business;
  }

  async createBarber(input) {
    const data = loadData();
    const barber = {
      id: `brb-${Date.now()}`,
      name: input.name.trim(),
      role: (input.role || 'Barbero').trim(),
      bio: (input.bio || '').trim(),
      avatarColor: input.avatarColor || '#d97706',
      photoUrl: (input.photoUrl || '').trim(),
      whatsapp: (input.whatsapp || '').trim(),
      offersHomeService: input.offersHomeService !== false,
      active: true,
    };
    data.barbers.push(barber);
    saveData(data);
    return barber;
  }

  async updateBarber(id, patch) {
    const data = loadData();
    const idx = data.barbers.findIndex((b) => b.id === id);
    if (idx === -1) return null;
    data.barbers[idx] = { ...data.barbers[idx], ...patch };
    saveData(data);
    return data.barbers[idx];
  }

  async deleteBarber(id) {
    const data = loadData();
    data.barbers = data.barbers.filter((b) => b.id !== id);
    saveData(data);
  }

  async createPaymentAccount(input) {
    const data = loadData();
    const account = {
      id: `pay-${Date.now()}`,
      bankName: input.bankName.trim(),
      accountType: (input.accountType || 'Cuenta').trim(),
      accountNumber: input.accountNumber.trim(),
      accountHolder: (input.accountHolder || '').trim(),
      notes: (input.notes || '').trim(),
      active: true,
    };
    data.paymentAccounts.push(account);
    saveData(data);
    return account;
  }

  async updatePaymentAccount(id, patch) {
    const data = loadData();
    const idx = data.paymentAccounts.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    data.paymentAccounts[idx] = { ...data.paymentAccounts[idx], ...patch };
    saveData(data);
    return data.paymentAccounts[idx];
  }

  async deletePaymentAccount(id) {
    const data = loadData();
    data.paymentAccounts = data.paymentAccounts.filter((p) => p.id !== id);
    saveData(data);
  }

  async createService(input) {
    const data = loadData();
    const srv = {
      id: `srv-${Date.now()}`,
      name: input.name.trim(),
      category: (input.category || 'Cortes').trim(),
      description: (input.description || '').trim(),
      duration: Number(input.duration) || 30,
      price: Number(input.price) || 0,
      active: true,
    };
    data.services.push(srv);
    saveData(data);
    return srv;
  }

  async updateService(id, patch) {
    const data = loadData();
    const idx = data.services.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    data.services[idx] = { ...data.services[idx], ...patch };
    saveData(data);
    return data.services[idx];
  }

  async createServiceCategory(input) {
    const data = loadData();
    if (!data.serviceCategories) data.serviceCategories = [];
    const name = input.name.trim();
    if (data.serviceCategories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      const err = new Error('Ya existe una categoría con ese nombre.');
      err.statusCode = 409;
      throw err;
    }
    const cat = { id: `cat-${Date.now()}`, name, active: true };
    data.serviceCategories.push(cat);
    saveData(data);
    return cat;
  }

  async updateServiceCategory(id, patch) {
    const data = loadData();
    if (!data.serviceCategories) data.serviceCategories = [];
    const idx = data.serviceCategories.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const prevName = data.serviceCategories[idx].name;
    const nextName = typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : prevName;
    if (
      nextName.toLowerCase() !== prevName.toLowerCase() &&
      data.serviceCategories.some((c) => c.id !== id && c.name.toLowerCase() === nextName.toLowerCase())
    ) {
      const err = new Error('Ya existe otra categoría con ese nombre.');
      err.statusCode = 409;
      throw err;
    }
    data.serviceCategories[idx] = {
      ...data.serviceCategories[idx],
      name: nextName,
      active: typeof patch.active === 'boolean' ? patch.active : data.serviceCategories[idx].active,
    };
    if (nextName !== prevName) {
      data.services = (data.services || []).map((s) =>
        s.category === prevName ? { ...s, category: nextName } : s
      );
    }
    saveData(data);
    return data.serviceCategories[idx];
  }

  async deleteServiceCategory(id) {
    const data = loadData();
    data.serviceCategories = (data.serviceCategories || []).filter((c) => c.id !== id);
    saveData(data);
  }

  async deleteService(id) {
    const data = loadData();
    data.services = data.services.filter((s) => s.id !== id);
    saveData(data);
  }

  async getAvailabilitySnapshot(extraBlockedSlots = {}) {
    const data = loadData();
    if (!extraBlockedSlots || Object.keys(extraBlockedSlots).length === 0) return data;
    const merged = { ...data.blockedSlots };
    for (const [k, times] of Object.entries(extraBlockedSlots)) {
      const existing = merged[k] ? [...merged[k]] : [];
      for (const t of times) {
        if (!existing.includes(t)) existing.push(t);
      }
      merged[k] = existing;
    }
    return { ...data, blockedSlots: merged };
  }

  async getDayAvailability(
    date,
    serviceId,
    barberId = 'any',
    extraBlockedSlots = {},
    serviceType = 'in_shop'
  ) {
    const data = await this.getAvailabilitySnapshot(extraBlockedSlots);
    const service = data.services.find((s) => s.id === serviceId);
    const isHome = serviceType === 'home';
    const extraMins = isHome
      ? Math.max(0, Number(data.business?.homeServiceExtraMinutes ?? 30))
      : 0;
    const duration = (service ? service.duration : 30) + extraMins;
    const scoped = isHome
      ? { ...data, barbers: data.barbers.filter((b) => b.offersHomeService !== false) }
      : data;
    return computeDaySlots(scoped, date, duration, barberId);
  }

  async getDaysSummary(
    daysCount,
    serviceId,
    barberId = 'any',
    extraBlockedSlots = {},
    serviceType = 'in_shop'
  ) {
    const data = await this.getAvailabilitySnapshot(extraBlockedSlots);
    const service = data.services.find((s) => s.id === serviceId);
    const isHome = serviceType === 'home';
    const extraMins = isHome
      ? Math.max(0, Number(data.business?.homeServiceExtraMinutes ?? 30))
      : 0;
    const duration = (service ? service.duration : 30) + extraMins;
    const scoped = isHome
      ? { ...data, barbers: data.barbers.filter((b) => b.offersHomeService !== false) }
      : data;
    const days = [];
    for (let i = 0; i < daysCount; i++) {
      const dateStr = getBogotaDateStr(i);
      const info = computeDaySlots(scoped, dateStr, duration, barberId);
      days.push({
        date: dateStr,
        isClosedDay: info.isClosedDay,
        availableCount: info.availableCount,
        bookedCount: info.bookedCount,
      });
    }
    return days;
  }

  async listAppointments({ date, barberId, query } = {}) {
    const data = loadData();
    let list = [...data.appointments];
    if (date) list = list.filter((a) => a.date === date);
    if (barberId && barberId !== 'all') list = list.filter((a) => a.barberId === barberId);
    if (query) {
      const q = query.toLowerCase().replace(/\s+/g, '');
      list = list.filter(
        (a) =>
          a.code.toLowerCase().includes(q) ||
          a.clientPhone.replace(/\D/g, '').includes(q) ||
          (a.clientDocument || '').toLowerCase().replace(/\s+/g, '').includes(q)
      );
    }
    list.sort((a, b) => (a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)));
    return list;
  }

  async createAppointment(input) {
    const data = loadData();
    const service = data.services.find((s) => s.id === input.serviceId);
    if (!service) {
      const err = new Error('Servicio no encontrado.');
      err.statusCode = 404;
      throw err;
    }

    const isHome = input.serviceType === 'home';
    const cleanHomeAddress = isHome ? (input.homeAddress || '').trim() : '';
    if (isHome && !cleanHomeAddress) {
      const err = new Error('La dirección es obligatoria para el servicio a domicilio.');
      err.statusCode = 400;
      throw err;
    }
    const homeFee = isHome
      ? Math.max(0, Number(data.business?.homeServiceFee ?? 15000))
      : 0;
    const extraMins = isHome
      ? Math.max(0, Number(data.business?.homeServiceExtraMinutes ?? 30))
      : 0;
    const effectiveDuration = service.duration + extraMins;
    const totalPrice = service.price + homeFee;
    const scopedData = isHome
      ? { ...data, barbers: data.barbers.filter((b) => b.offersHomeService !== false) }
      : data;

    const barberId = input.barberId || 'any';
    const dayInfo = computeDaySlots(scopedData, input.date, effectiveDuration, barberId);
    const slot = dayInfo.slots.find((s) => s.time === input.time);
    if (!slot || slot.status !== 'available') {
      const err = new Error('Ese horario ya no está disponible. Por favor elige otro.');
      err.statusCode = 409;
      throw err;
    }

    const assignedBarberId =
      barberId === 'any'
        ? slot.availableBarberIds?.[0] ||
          scopedData.barbers.find((b) => b.active !== false)?.id
        : barberId;
    const barber = scopedData.barbers.find((b) => b.id === assignedBarberId);

    const depositEnabled =
      Boolean(data.business.depositEnabled) && Number(data.business.depositPercentage) > 0;
    const isFullPayment = depositEnabled && input.paymentMode === 'full';
    const depositPct = depositEnabled
      ? isFullPayment
        ? 100
        : Number(data.business.depositPercentage)
      : 0;
    const depositAmount = depositEnabled
      ? isFullPayment
        ? totalPrice
        : Math.round((totalPrice * depositPct) / 100)
      : 0;
    const remainingAmount = totalPrice - depositAmount;
    const finalStatus = input.status || (depositEnabled ? 'pre_confirmed' : 'confirmed');

    const appointment = {
      id: `apt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      code: `BC-${Math.floor(100 + Math.random() * 900)}`,
      date: input.date,
      time: input.time,
      barberId: barber?.id || assignedBarberId || '',
      barberName: barber?.name || 'Barbero asignado',
      serviceId: service.id,
      serviceName: service.name,
      duration: effectiveDuration,
      price: totalPrice,
      serviceType: isHome ? 'home' : 'in_shop',
      homeAddress: cleanHomeAddress,
      homeFee,
      depositRequired: depositEnabled,
      depositPercentage: depositPct,
      depositAmount,
      remainingAmount,
      depositPaid: Boolean(input.depositPaid),
      paymentAccountLabel: (input.paymentAccountLabel || '').trim(),
      paymentReference: (input.paymentReference || '').trim(),
      paymentReceiptUrl: (input.paymentReceiptUrl || '').trim(),
      barberReminderSentAt: null,
      clientDocumentType: (input.clientDocumentType || 'CC').trim().toUpperCase(),
      clientDocument: (input.clientDocument || '').trim().replace(/\s+/g, ''),
      clientName: formatProperName(input.clientName),
      clientPhone: input.clientPhone.trim(),
      notes: (input.notes || '').trim(),
      status: finalStatus,
      createdAt: new Date().toISOString(),
    };

    data.appointments.push(appointment);
    if (!data.clients) data.clients = [];
    const cleanPhone = appointment.clientPhone.replace(/\D/g, '') || appointment.clientPhone;
    const cleanDoc = appointment.clientDocument;
    const existingClient = data.clients.find(
      (c) => (cleanDoc && c.documentNumber === cleanDoc) || c.phone === cleanPhone
    );
    if (existingClient) {
      existingClient.name = appointment.clientName;
      existingClient.phone = cleanPhone;
      if (cleanDoc) {
        existingClient.documentType = appointment.clientDocumentType;
        existingClient.documentNumber = cleanDoc;
      }
      if (input.clientEmail) existingClient.email = String(input.clientEmail).trim();
    } else {
      data.clients.push({
        id: `cli-${Date.now()}`,
        documentType: appointment.clientDocumentType,
        documentNumber: cleanDoc,
        name: appointment.clientName,
        phone: cleanPhone,
        email: String(input.clientEmail || '').trim(),
        birthDate: '',
        address: '',
        preferredStyle: '',
        notes: '',
      });
    }
    saveData(data);
    return appointment;
  }

  async updateAppointment(id, patch) {
    const data = loadData();
    const idx = data.appointments.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const existing = data.appointments[idx];

    const isRescheduling =
      (patch.date !== undefined && patch.date !== existing.date) ||
      (patch.time !== undefined && patch.time !== existing.time) ||
      (patch.barberId !== undefined && patch.barberId !== existing.barberId);

    if (isRescheduling) {
      const targetDate = patch.date || existing.date;
      const targetTime = patch.time || existing.time;
      const targetBarberId = patch.barberId || existing.barberId;
      const barber = data.barbers.find((b) => b.id === targetBarberId && b.active !== false);
      if (!barber) {
        const err = new Error('El barbero seleccionado no está disponible.');
        err.statusCode = 400;
        throw err;
      }
      const snapshot = {
        ...data,
        appointments: data.appointments.filter((a) => a.id !== id),
      };
      const dayAvail = computeDaySlots(
        snapshot,
        targetDate,
        existing.duration || 30,
        targetBarberId
      );
      if (dayAvail.isClosedDay) {
        const err = new Error('La barbería está cerrada en la fecha seleccionada.');
        err.statusCode = 409;
        throw err;
      }
      const slot = dayAvail.slots.find((s) => s.time === targetTime);
      if (!slot || slot.status !== 'available') {
        const err = new Error(
          'El nuevo horario seleccionado no está disponible. Elige otra hora.'
        );
        err.statusCode = 409;
        throw err;
      }
      data.appointments[idx].date = targetDate;
      data.appointments[idx].time = targetTime;
      data.appointments[idx].barberId = barber.id;
      data.appointments[idx].barberName = barber.name;
      data.appointments[idx].barberReminderSentAt = null;
    }

    const allowed = [
      'status',
      'notes',
      'depositPaid',
      'depositPercentage',
      'depositAmount',
      'remainingAmount',
      'paymentReference',
      'paymentReceiptUrl',
    ];
    for (const key of allowed) {
      if (patch[key] !== undefined) data.appointments[idx][key] = patch[key];
    }
    saveData(data);
    return data.appointments[idx];
  }

  async getPendingReminders(date) {
    const data = loadData();
    return (data.appointments || []).filter(
      (a) =>
        a.date === date &&
        !isInactiveAppointmentStatus(a.status) &&
        a.status !== 'completed' &&
        a.status !== 'in_progress' &&
        !a.barberReminderSentAt
    );
  }

  async markBarberReminderSent(id) {
    const data = loadData();
    const idx = (data.appointments || []).findIndex((a) => a.id === id);
    if (idx !== -1) {
      data.appointments[idx].barberReminderSentAt = new Date().toISOString();
      saveData(data);
    }
  }

  async toggleSlotBlock(date, time, barberId = 'all') {
    const data = loadData();
    const key = `${date}__${barberId}`;
    if (!data.blockedSlots[key]) data.blockedSlots[key] = [];
    const idx = data.blockedSlots[key].indexOf(time);
    if (idx === -1) data.blockedSlots[key].push(time);
    else data.blockedSlots[key].splice(idx, 1);
    saveData(data);
    return data.blockedSlots[key];
  }

  async toggleClosedDay(date) {
    const data = loadData();
    const idx = data.closedDates.indexOf(date);
    if (idx === -1) data.closedDates.push(date);
    else data.closedDates.splice(idx, 1);
    saveData(data);
    return idx === -1;
  }

  async resetDemo() {
    const fresh = resetData();
    await this.init();
    return fresh.business;
  }

  // Users (Auth & RBAC)
  async findUserByEmail(email) {
    const data = loadData();
    const target = email.toLowerCase().trim();
    return (data.users || []).find((u) => u.email.toLowerCase() === target) || null;
  }

  async findUserById(id) {
    const data = loadData();
    return (data.users || []).find((u) => u.id === id) || null;
  }

  async listUsers() {
    const data = loadData();
    return (data.users || []).map(({ passwordHash: _p, ...u }) => u);
  }

  async createUser({ name, email, passwordHash, role = 'barber', barberId = null }) {
    const data = loadData();
    if (!data.users) data.users = [];
    const normalized = email.toLowerCase().trim();
    if (data.users.some((u) => u.email.toLowerCase() === normalized)) {
      const err = new Error('Ya existe un usuario con ese correo electrónico.');
      err.statusCode = 409;
      throw err;
    }
    const user = {
      id: `usr-${Date.now()}`,
      email: normalized,
      name: name.trim(),
      passwordHash,
      role,
      barberId: role === 'barber' && barberId ? barberId : null,
      active: true,
      createdAt: new Date().toISOString(),
    };
    data.users.push(user);
    saveData(data);
    const { passwordHash: _p, ...safe } = user;
    return safe;
  }

  async updateUser(id, patch) {
    const data = loadData();
    const idx = (data.users || []).findIndex((u) => u.id === id);
    if (idx === -1) return null;
    const allowed = ['name', 'role', 'barberId', 'active', 'passwordHash'];
    for (const k of allowed) {
      if (patch[k] !== undefined) data.users[idx][k] = patch[k];
    }
    saveData(data);
    const { passwordHash: _p, ...safe } = data.users[idx];
    return safe;
  }

  async deleteUser(id) {
    const data = loadData();
    data.users = (data.users || []).filter((u) => u.id !== id);
    saveData(data);
  }

  // Clients CRM & Document Lookup
  _computeJsonClientStats(client, allAppointments) {
    const cleanPhone = (client.phone || '').replace(/\D/g, '');
    const apts = allAppointments.filter(
      (a) =>
        (client.documentNumber && a.clientDocument === client.documentNumber) ||
        (cleanPhone && a.clientPhone.replace(/\D/g, '') === cleanPhone)
    );
    const active = apts.filter((a) => !isInactiveAppointmentStatus(a.status));
    const totalSpent = active.reduce((s, a) => s + Number(a.price || 0), 0);
    const sortedDates = apts.map((a) => a.date).sort();
    const barberCounts = new Map();
    for (const a of active) {
      barberCounts.set(a.barberName, (barberCounts.get(a.barberName) || 0) + 1);
    }
    let preferredBarber = '—';
    let maxB = 0;
    for (const [bName, cnt] of barberCounts.entries()) {
      if (cnt > maxB) {
        maxB = cnt;
        preferredBarber = bName;
      }
    }
    return {
      ...client,
      totalVisits: apts.length,
      confirmedVisits: active.length,
      totalSpent,
      lastVisitDate: sortedDates[sortedDates.length - 1] || '',
      preferredBarber,
    };
  }

  async lookupClientByDocument(documentNumber, documentType) {
    const clean = String(documentNumber || '').trim().replace(/\s+/g, '');
    if (!clean) return { found: false };
    const data = loadData();
    const client = (data.clients || []).find(
      (c) =>
        c.documentNumber === clean &&
        (!documentType || !c.documentType || c.documentType === documentType.toUpperCase())
    );
    if (!client) return { found: false };
    const stats = this._computeJsonClientStats(client, data.appointments || []);
    return {
      found: true,
      documentType: stats.documentType || 'CC',
      documentNumber: stats.documentNumber,
      name: stats.name,
      phone: stats.phone,
      email: stats.email || '',
      preferredStyle: stats.preferredStyle || '',
      totalVisits: stats.totalVisits,
      confirmedVisits: stats.confirmedVisits,
    };
  }

  async listClients() {
    const data = loadData();
    const clients = [...(data.clients || [])];
    // Ensure clients from seed appointments are also represented
    for (const a of data.appointments || []) {
      const p = a.clientPhone.replace(/\D/g, '') || a.clientPhone;
      if (!clients.some((c) => c.phone === p)) {
        clients.push({
          id: `cli-seed-${p}`,
          documentNumber: a.clientDocument || '',
          name: a.clientName,
          phone: p,
          email: '',
          birthDate: '',
          address: '',
          preferredStyle: '',
          notes: '',
        });
      }
    }
    return clients
      .map((c) => this._computeJsonClientStats(c, data.appointments || []))
      .sort((a, b) => b.confirmedVisits - a.confirmedVisits || b.totalSpent - a.totalSpent);
  }

  async createClient(input) {
    const data = loadData();
    if (!data.clients) data.clients = [];
    const cleanPhone = String(input.phone || '').replace(/\D/g, '') || String(input.phone || '').trim();
    const cleanDoc = String(input.documentNumber || '').trim().replace(/\s+/g, '');
    if (
      data.clients.some(
        (c) => (cleanDoc && c.documentNumber === cleanDoc) || (cleanPhone && c.phone === cleanPhone)
      )
    ) {
      const err = new Error('Ya existe un cliente registrado con ese documento o teléfono.');
      err.statusCode = 409;
      throw err;
    }
    const created = {
      id: `cli-${Date.now()}`,
      documentType: String(input.documentType || 'CC').trim().toUpperCase(),
      documentNumber: cleanDoc,
      name: String(input.name || '').trim(),
      phone: cleanPhone,
      email: String(input.email || '').trim(),
      birthDate: String(input.birthDate || '').trim(),
      address: String(input.address || '').trim(),
      preferredStyle: String(input.preferredStyle || '').trim(),
      notes: String(input.notes || '').trim(),
    };
    data.clients.push(created);
    saveData(data);
    return this._computeJsonClientStats(created, data.appointments || []);
  }

  async updateClient(id, patch) {
    const data = loadData();
    if (!data.clients) data.clients = [];
    const idx = data.clients.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const fields = ['documentType', 'documentNumber', 'name', 'phone', 'email', 'birthDate', 'address', 'preferredStyle', 'notes'];
    for (const f of fields) {
      if (patch[f] !== undefined) data.clients[idx][f] = String(patch[f]).trim();
    }
    saveData(data);
    return this._computeJsonClientStats(data.clients[idx], data.appointments || []);
  }

  async deleteClient(id) {
    const data = loadData();
    data.clients = (data.clients || []).filter((c) => c.id !== id);
    saveData(data);
  }
}
