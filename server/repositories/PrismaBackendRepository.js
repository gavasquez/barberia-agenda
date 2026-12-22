import { PrismaClient, Prisma } from '@prisma/client';
import { seedDatabase } from '../../prisma/seed.js';
import {
  computeDaySlots,
  formatProperName,
  getBogotaDateStr,
  isInactiveAppointmentStatus,
} from '../store.js';

export class PrismaBackendRepository {
  constructor() {
    this.prisma = new PrismaClient();
  }

  get mode() {
    return 'postgresql';
  }

  async init() {
    await this.prisma.$connect();
    await seedDatabase(this.prisma);
  }

  async _buildStoreSnapshot(tx = this.prisma, extraBlockedSlots = {}) {
    const [business, barbers, paymentAccounts, services, appointments, blocks, closed] =
      await Promise.all([
        tx.businessConfig.findUnique({ where: { id: 'default' } }),
        tx.barber.findMany({ orderBy: { createdAt: 'asc' } }),
        tx.paymentAccount.findMany({ orderBy: { createdAt: 'asc' } }),
        tx.service.findMany({ orderBy: { createdAt: 'asc' } }),
        tx.appointment.findMany({ orderBy: [{ date: 'asc' }, { time: 'asc' }] }),
        tx.blockedSlot.findMany(),
        tx.closedDate.findMany(),
      ]);

    const blockedSlots = {};
    for (const blk of blocks) {
      const key = `${blk.date}__${blk.barberId}`;
      if (!blockedSlots[key]) blockedSlots[key] = [];
      blockedSlots[key].push(blk.time);
    }
    for (const [key, times] of Object.entries(extraBlockedSlots || {})) {
      if (!blockedSlots[key]) blockedSlots[key] = [];
      for (const t of times) {
        if (!blockedSlots[key].includes(t)) blockedSlots[key].push(t);
      }
    }

    return {
      business,
      barbers,
      paymentAccounts,
      services,
      appointments,
      blockedSlots,
      closedDates: closed.map((c) => c.date),
    };
  }

  async getConfigSnapshot() {
    const [business, barbers, paymentAccounts, services, serviceCategories] = await Promise.all([
      this.prisma.businessConfig.findUnique({ where: { id: 'default' } }),
      this.prisma.barber.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.paymentAccount.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.service.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.serviceCategory.findMany({ orderBy: { createdAt: 'asc' } }),
    ]);

    const { adminPin: _hidden, ...publicBusiness } = business || {};

    return {
      business: publicBusiness,
      barbers,
      paymentAccounts,
      services,
      serviceCategories,
      today: getBogotaDateStr(0),
      storageMode: this.mode,
    };
  }

  async updateBusiness(patch) {
    const { id: _ignore, updatedAt: _u, ...safePatch } = patch;
    return this.prisma.businessConfig.update({
      where: { id: 'default' },
      data: safePatch,
    });
  }

  async createBarber(input) {
    return this.prisma.barber.create({
      data: {
        name: input.name.trim(),
        role: (input.role || 'Barbero').trim(),
        bio: (input.bio || '').trim(),
        avatarColor: input.avatarColor || '#d97706',
        photoUrl: (input.photoUrl || '').trim(),
        whatsapp: (input.whatsapp || '').trim(),
        offersHomeService: input.offersHomeService !== false,
        active: true,
      },
    });
  }

  async updateBarber(id, patch) {
    try {
      const { id: _id, createdAt: _c, ...safe } = patch;
      return await this.prisma.barber.update({ where: { id }, data: safe });
    } catch {
      return null;
    }
  }

  async deleteBarber(id) {
    await this.prisma.barber.delete({ where: { id } }).catch(() => {});
  }

  async createPaymentAccount(input) {
    return this.prisma.paymentAccount.create({
      data: {
        bankName: input.bankName.trim(),
        accountType: (input.accountType || 'Cuenta').trim(),
        accountNumber: input.accountNumber.trim(),
        accountHolder: (input.accountHolder || '').trim(),
        notes: (input.notes || '').trim(),
        active: true,
      },
    });
  }

  async updatePaymentAccount(id, patch) {
    try {
      const { id: _id, createdAt: _c, ...safe } = patch;
      return await this.prisma.paymentAccount.update({ where: { id }, data: safe });
    } catch {
      return null;
    }
  }

  async deletePaymentAccount(id) {
    await this.prisma.paymentAccount.delete({ where: { id } }).catch(() => {});
  }

  async createService(input) {
    return this.prisma.service.create({
      data: {
        name: input.name.trim(),
        category: (input.category || 'Cortes').trim(),
        description: (input.description || '').trim(),
        duration: Number(input.duration) || 30,
        price: Number(input.price) || 0,
        active: true,
      },
    });
  }

  async updateService(id, patch) {
    try {
      const { id: _id, createdAt: _c, ...safe } = patch;
      return await this.prisma.service.update({ where: { id }, data: safe });
    } catch {
      return null;
    }
  }

  async deleteService(id) {
    await this.prisma.service.delete({ where: { id } }).catch(() => {});
  }

  async createServiceCategory(input) {
    const name = input.name.trim();
    const existing = await this.prisma.serviceCategory.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      const err = new Error('Ya existe una categoría con ese nombre.');
      err.statusCode = 409;
      throw err;
    }
    return this.prisma.serviceCategory.create({
      data: { name, active: true },
    });
  }

  async updateServiceCategory(id, patch) {
    const current = await this.prisma.serviceCategory.findUnique({ where: { id } });
    if (!current) return null;
    const data = {};
    if (typeof patch.active === 'boolean') data.active = patch.active;
    if (typeof patch.name === 'string' && patch.name.trim()) {
      const newName = patch.name.trim();
      const dup = await this.prisma.serviceCategory.findFirst({
        where: { name: { equals: newName, mode: 'insensitive' }, NOT: { id } },
      });
      if (dup) {
        const err = new Error('Ya existe otra categoría con ese nombre.');
        err.statusCode = 409;
        throw err;
      }
      data.name = newName;
    }
    const updated = await this.prisma.serviceCategory.update({ where: { id }, data });
    if (data.name && data.name !== current.name) {
      await this.prisma.service.updateMany({
        where: { category: current.name },
        data: { category: data.name },
      });
    }
    return updated;
  }

  async deleteServiceCategory(id) {
    await this.prisma.serviceCategory.delete({ where: { id } }).catch(() => {});
  }

  async getDayAvailability(
    date,
    serviceId,
    barberId = 'any',
    extraBlockedSlots = {},
    serviceType = 'in_shop'
  ) {
    const data = await this._buildStoreSnapshot(this.prisma, extraBlockedSlots);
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
    const data = await this._buildStoreSnapshot(this.prisma, extraBlockedSlots);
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
    const where = {};
    if (date) where.date = date;
    if (barberId && barberId !== 'all') where.barberId = barberId;

    let list = await this.prisma.appointment.findMany({
      where,
      orderBy: [{ date: 'asc' }, { time: 'asc' }],
    });

    if (query) {
      const q = query.toLowerCase().replace(/\s+/g, '');
      list = list.filter(
        (a) =>
          a.code.toLowerCase().includes(q) ||
          a.clientPhone.replace(/\D/g, '').includes(q) ||
          (a.clientDocument || '').toLowerCase().replace(/\s+/g, '').includes(q)
      );
    }
    return list;
  }

  /**
   * Transactional booking with Serializable isolation + PostgreSQL unique index `activeSlotKey`.
   * Prevents double-booking even when two clients submit at the exact same millisecond.
   */
  async createAppointment(input) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const data = await this._buildStoreSnapshot(tx);
          const service = data.services.find((s) => s.id === input.serviceId);
          if (!service) {
            const err = new Error('Servicio no encontrado.');
            err.statusCode = 404;
            throw err;
          }

          const isHome = input.serviceType === 'home';
          if (isHome && data.business?.homeServiceEnabled === false) {
            const err = new Error('El servicio a domicilio no está habilitado actualmente.');
            err.statusCode = 400;
            throw err;
          }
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
          if (!barber) {
            const err = new Error(
              isHome
                ? 'El barbero seleccionado no atiende servicio a domicilio.'
                : 'No hay barberos disponibles.'
            );
            err.statusCode = 409;
            throw err;
          }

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

          const cleanName = formatProperName(input.clientName);
          const cleanPhone = input.clientPhone.replace(/\D/g, '') || input.clientPhone.trim();
          const cleanDocType = (input.clientDocumentType || 'CC').trim().toUpperCase();
          const cleanDoc = (input.clientDocument || '').trim().replace(/\s+/g, '');
          const cleanEmail = (input.clientEmail || '').trim();

          let client = null;
          if (cleanDoc) {
            client = await tx.client.findUnique({ where: { documentNumber: cleanDoc } });
          }
          if (!client) {
            client = await tx.client.findUnique({ where: { phone: cleanPhone } });
          }

          if (client) {
            client = await tx.client.update({
              where: { id: client.id },
              data: {
                name: cleanName,
                phone: cleanPhone,
                ...(cleanDoc ? { documentType: cleanDocType, documentNumber: cleanDoc } : {}),
                ...(cleanEmail ? { email: cleanEmail } : {}),
                ...(cleanHomeAddress ? { address: cleanHomeAddress } : {}),
              },
            });
          } else {
            client = await tx.client.create({
              data: {
                documentType: cleanDocType,
                documentNumber: cleanDoc || null,
                phone: cleanPhone,
                name: cleanName,
                email: cleanEmail,
                address: cleanHomeAddress,
              },
            });
          }

          const code = `BC-${Math.floor(1000 + Math.random() * 9000)}`;
          const activeSlotKey = isInactiveAppointmentStatus(finalStatus)
            ? null
            : `${barber.id}__${input.date}__${input.time}`;

          return tx.appointment.create({
            data: {
              code,
              date: input.date,
              time: input.time,
              barberId: barber.id,
              barberName: barber.name,
              serviceId: service.id,
              serviceName: service.name,
              clientId: client.id,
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
              clientDocumentType: cleanDocType,
              clientDocument: cleanDoc,
              clientName: cleanName,
              clientPhone: input.clientPhone.trim(),
              notes: (input.notes || '').trim(),
              status: finalStatus,
              activeSlotKey,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (err) {
      if (err?.code === 'P2002' || err?.code === 'P2034') {
        const conflict = new Error(
          'Ese horario acaba de ser reservado por otro cliente. Por favor elige otra hora.'
        );
        conflict.statusCode = 409;
        throw conflict;
      }
      throw err;
    }
  }

  async updateAppointment(id, patch) {
    const existing = await this.prisma.appointment.findUnique({ where: { id } });
    if (!existing) return null;

    const isRescheduling =
      (patch.date !== undefined && patch.date !== existing.date) ||
      (patch.time !== undefined && patch.time !== existing.time) ||
      (patch.barberId !== undefined && patch.barberId !== existing.barberId);

    const buildData = (targetDate, targetTime, targetBarberId, targetBarberName) => {
      const nextStatus = patch.status !== undefined ? patch.status : existing.status;
      const data = {};
      if (patch.status !== undefined) data.status = patch.status;
      if (isRescheduling || patch.status !== undefined) {
        data.activeSlotKey = isInactiveAppointmentStatus(nextStatus)
          ? null
          : `${targetBarberId}__${targetDate}__${targetTime}`;
      }
      if (isRescheduling) {
        data.date = targetDate;
        data.time = targetTime;
        data.barberId = targetBarberId;
        data.barberName = targetBarberName;
        data.barberReminderSentAt = null;
      }
      if (patch.notes !== undefined) data.notes = patch.notes;
      if (patch.depositPaid !== undefined) data.depositPaid = patch.depositPaid;
      if (patch.depositPercentage !== undefined)
        data.depositPercentage = Number(patch.depositPercentage);
      if (patch.depositAmount !== undefined) data.depositAmount = Number(patch.depositAmount);
      if (patch.remainingAmount !== undefined) data.remainingAmount = Number(patch.remainingAmount);
      if (patch.paymentReference !== undefined) data.paymentReference = patch.paymentReference;
      if (patch.paymentReceiptUrl !== undefined) data.paymentReceiptUrl = patch.paymentReceiptUrl;
      return data;
    };

    if (!isRescheduling) {
      const data = buildData(existing.date, existing.time, existing.barberId, existing.barberName);
      return this.prisma.appointment.update({ where: { id }, data });
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const targetDate = patch.date || existing.date;
          const targetTime = patch.time || existing.time;
          const targetBarberId = patch.barberId || existing.barberId;

          const barber = await tx.barber.findUnique({ where: { id: targetBarberId } });
          if (!barber || barber.active === false) {
            const err = new Error('El barbero seleccionado no está disponible.');
            err.statusCode = 400;
            throw err;
          }

          const snapshot = await this._buildStoreSnapshot(tx);
          snapshot.appointments = snapshot.appointments.filter((a) => a.id !== id);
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

          const data = buildData(targetDate, targetTime, barber.id, barber.name);
          return tx.appointment.update({ where: { id }, data });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
    } catch (err) {
      if (err?.code === 'P2002' || err?.code === 'P2034') {
        const conflict = new Error(
          'Ese horario acaba de ser ocupado por otro cliente. Elige otra hora.'
        );
        conflict.statusCode = 409;
        throw conflict;
      }
      throw err;
    }
  }

  async getPendingReminders(date) {
    return this.prisma.appointment.findMany({
      where: {
        date,
        status: { in: ['pre_confirmed', 'pending', 'confirmed'] },
        barberReminderSentAt: null,
      },
      orderBy: { time: 'asc' },
    });
  }

  async markBarberReminderSent(id) {
    await this.prisma.appointment
      .update({
        where: { id },
        data: { barberReminderSentAt: new Date() },
      })
      .catch(() => {});
  }

  async toggleSlotBlock(date, time, barberId = 'all') {
    const existing = await this.prisma.blockedSlot.findUnique({
      where: { date_time_barberId: { date, time, barberId } },
    });
    if (existing) {
      await this.prisma.blockedSlot.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.blockedSlot.create({ data: { date, time, barberId } });
    }
    const list = await this.prisma.blockedSlot.findMany({ where: { date, barberId } });
    return list.map((b) => b.time);
  }

  async toggleClosedDay(date) {
    const existing = await this.prisma.closedDate.findUnique({ where: { date } });
    if (existing) {
      await this.prisma.closedDate.delete({ where: { id: existing.id } });
      return false;
    }
    await this.prisma.closedDate.create({ data: { date } });
    return true;
  }

  async resetDemo() {
    await this.prisma.$transaction([
      this.prisma.appointment.deleteMany(),
      this.prisma.blockedSlot.deleteMany(),
      this.prisma.closedDate.deleteMany(),
      this.prisma.client.deleteMany(),
      this.prisma.businessConfig.deleteMany(),
    ]);
    await seedDatabase(this.prisma);
    return this.prisma.businessConfig.findUnique({ where: { id: 'default' } });
  }

  // Users (Auth & RBAC)
  async findUserByEmail(email) {
    return this.prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  }

  async findUserById(id) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async listUsers() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        barberId: true,
        active: true,
        createdAt: true,
      },
    });
  }

  async createUser({ name, email, passwordHash, role = 'barber', barberId = null }) {
    try {
      return await this.prisma.user.create({
        data: {
          name: name.trim(),
          email: email.toLowerCase().trim(),
          passwordHash,
          role,
          barberId: role === 'barber' && barberId ? barberId : null,
          active: true,
        },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          barberId: true,
          active: true,
          createdAt: true,
        },
      });
    } catch (err) {
      if (err?.code === 'P2002') {
        const dup = new Error('Ya existe un usuario con ese correo electrónico.');
        dup.statusCode = 409;
        throw dup;
      }
      throw err;
    }
  }

  async updateUser(id, patch) {
    try {
      const data = {};
      if (patch.name !== undefined) data.name = patch.name.trim();
      if (patch.role !== undefined) data.role = patch.role;
      if (patch.barberId !== undefined) data.barberId = patch.barberId || null;
      if (patch.active !== undefined) data.active = Boolean(patch.active);
      if (patch.passwordHash !== undefined) data.passwordHash = patch.passwordHash;
      return await this.prisma.user.update({
        where: { id },
        data,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          barberId: true,
          active: true,
          createdAt: true,
        },
      });
    } catch {
      return null;
    }
  }

  async deleteUser(id) {
    await this.prisma.user.delete({ where: { id } }).catch(() => {});
  }

  // Clients CRM & Document Lookup
  _computeClientStats(client, appointments) {
    const active = appointments.filter((a) => !isInactiveAppointmentStatus(a.status));
    const totalSpent = active.reduce((s, a) => s + Number(a.price || 0), 0);
    const sortedDates = appointments.map((a) => a.date).sort();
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
      id: client.id,
      documentType: client.documentType || 'CC',
      documentNumber: client.documentNumber || '',
      name: client.name,
      phone: client.phone,
      email: client.email || '',
      birthDate: client.birthDate || '',
      address: client.address || '',
      preferredStyle: client.preferredStyle || '',
      notes: client.notes || '',
      totalVisits: appointments.length,
      confirmedVisits: active.length,
      totalSpent,
      lastVisitDate: sortedDates[sortedDates.length - 1] || '',
      preferredBarber,
    };
  }

  async lookupClientByDocument(documentNumber, documentType) {
    const clean = String(documentNumber || '').trim().replace(/\s+/g, '');
    if (!clean) return { found: false };
    const client = await this.prisma.client.findUnique({
      where: { documentNumber: clean },
      include: { appointments: true },
    });
    if (!client) return { found: false };
    if (documentType && client.documentType && client.documentType !== documentType.toUpperCase()) {
      return { found: false };
    }
    const active = client.appointments.filter((a) => !isInactiveAppointmentStatus(a.status));
    return {
      found: true,
      documentType: client.documentType || 'CC',
      documentNumber: client.documentNumber || clean,
      name: client.name,
      phone: client.phone,
      email: client.email || '',
      address: client.address || '',
      preferredStyle: client.preferredStyle || '',
      totalVisits: client.appointments.length,
      confirmedVisits: active.length,
    };
  }

  async listClients() {
    const clients = await this.prisma.client.findMany({
      include: { appointments: true },
      orderBy: { updatedAt: 'desc' },
    });
    return clients
      .map((c) => this._computeClientStats(c, c.appointments || []))
      .sort((a, b) => b.confirmedVisits - a.confirmedVisits || b.totalSpent - a.totalSpent);
  }

  async createClient(input) {
    const cleanPhone = String(input.phone || '').replace(/\D/g, '') || String(input.phone || '').trim();
    const cleanDoc = String(input.documentNumber || '').trim().replace(/\s+/g, '') || null;
    try {
      const created = await this.prisma.client.create({
        data: {
          documentType: String(input.documentType || 'CC').trim().toUpperCase(),
          documentNumber: cleanDoc,
          name: String(input.name || '').trim(),
          phone: cleanPhone,
          email: String(input.email || '').trim(),
          birthDate: String(input.birthDate || '').trim(),
          address: String(input.address || '').trim(),
          preferredStyle: String(input.preferredStyle || '').trim(),
          notes: String(input.notes || '').trim(),
        },
      });
      return this._computeClientStats(created, []);
    } catch (err) {
      if (err?.code === 'P2002') {
        const dup = new Error('Ya existe un cliente registrado con ese documento o teléfono.');
        dup.statusCode = 409;
        throw dup;
      }
      throw err;
    }
  }

  async updateClient(id, patch) {
    try {
      const data = {};
      if (patch.documentType !== undefined) {
        data.documentType = String(patch.documentType).trim().toUpperCase() || 'CC';
      }
      if (patch.documentNumber !== undefined) {
        data.documentNumber = String(patch.documentNumber).trim().replace(/\s+/g, '') || null;
      }
      if (patch.name !== undefined) data.name = String(patch.name).trim();
      if (patch.phone !== undefined) {
        data.phone = String(patch.phone).replace(/\D/g, '') || String(patch.phone).trim();
      }
      if (patch.email !== undefined) data.email = String(patch.email).trim();
      if (patch.birthDate !== undefined) data.birthDate = String(patch.birthDate).trim();
      if (patch.address !== undefined) data.address = String(patch.address).trim();
      if (patch.preferredStyle !== undefined) data.preferredStyle = String(patch.preferredStyle).trim();
      if (patch.notes !== undefined) data.notes = String(patch.notes).trim();

      const updated = await this.prisma.client.update({
        where: { id },
        data,
        include: { appointments: true },
      });
      return this._computeClientStats(updated, updated.appointments || []);
    } catch (err) {
      if (err?.code === 'P2002') {
        const dup = new Error('Ese documento o teléfono ya pertenece a otro cliente.');
        dup.statusCode = 409;
        throw dup;
      }
      return null;
    }
  }

  async deleteClient(id) {
    await this.prisma.client.delete({ where: { id } }).catch(() => {});
  }
}
