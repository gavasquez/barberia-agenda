import {
  loadData,
  saveData,
  resetData,
  computeDaySlots,
  getBogotaDateStr,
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
    const { adminPin: _hidden, ...publicBusiness } = data.business || {};
    return {
      business: publicBusiness,
      barbers: data.barbers,
      paymentAccounts: data.paymentAccounts,
      services: data.services,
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

  async getDayAvailability(date, serviceId, barberId = 'any', extraBlockedSlots = {}) {
    const data = await this.getAvailabilitySnapshot(extraBlockedSlots);
    const service = data.services.find((s) => s.id === serviceId);
    const duration = service ? service.duration : 30;
    return computeDaySlots(data, date, duration, barberId);
  }

  async getDaysSummary(daysCount, serviceId, barberId = 'any', extraBlockedSlots = {}) {
    const data = await this.getAvailabilitySnapshot(extraBlockedSlots);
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
          a.code.toLowerCase().includes(q) || a.clientPhone.replace(/\D/g, '').includes(q)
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

    const barberId = input.barberId || 'any';
    const dayInfo = computeDaySlots(data, input.date, service.duration, barberId);
    const slot = dayInfo.slots.find((s) => s.time === input.time);
    if (!slot || slot.status !== 'available') {
      const err = new Error('Ese horario ya no está disponible. Por favor elige otro.');
      err.statusCode = 409;
      throw err;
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
      duration: service.duration,
      price: service.price,
      depositRequired: depositEnabled,
      depositPercentage: depositPct,
      depositAmount,
      remainingAmount,
      depositPaid: Boolean(input.depositPaid),
      paymentAccountLabel: (input.paymentAccountLabel || '').trim(),
      paymentReference: (input.paymentReference || '').trim(),
      clientName: input.clientName.trim(),
      clientPhone: input.clientPhone.trim(),
      notes: (input.notes || '').trim(),
      status: finalStatus,
      createdAt: new Date().toISOString(),
    };

    data.appointments.push(appointment);
    saveData(data);
    return appointment;
  }

  async updateAppointment(id, patch) {
    const data = loadData();
    const idx = data.appointments.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const allowed = ['status', 'notes', 'depositPaid', 'paymentReference'];
    for (const key of allowed) {
      if (patch[key] !== undefined) data.appointments[idx][key] = patch[key];
    }
    saveData(data);
    return data.appointments[idx];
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

  async createUser({ name, email, passwordHash, role = 'barber' }) {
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
    const allowed = ['name', 'role', 'active', 'passwordHash'];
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
}
