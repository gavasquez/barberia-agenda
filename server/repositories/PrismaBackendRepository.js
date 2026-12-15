import { PrismaClient, Prisma } from '@prisma/client';
import { seedDatabase } from '../../prisma/seed.js';
import { computeDaySlots, getBogotaDateStr } from '../store.js';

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
    const [business, barbers, paymentAccounts, services] = await Promise.all([
      this.prisma.businessConfig.findUnique({ where: { id: 'default' } }),
      this.prisma.barber.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.paymentAccount.findMany({ orderBy: { createdAt: 'asc' } }),
      this.prisma.service.findMany({ orderBy: { createdAt: 'asc' } }),
    ]);

    const { adminPin: _hidden, ...publicBusiness } = business || {};

    return {
      business: publicBusiness,
      barbers,
      paymentAccounts,
      services,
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

  async getDayAvailability(date, serviceId, barberId = 'any', extraBlockedSlots = {}) {
    const data = await this._buildStoreSnapshot(this.prisma, extraBlockedSlots);
    const service = data.services.find((s) => s.id === serviceId);
    const duration = service ? service.duration : 30;
    return computeDaySlots(data, date, duration, barberId);
  }

  async getDaysSummary(daysCount, serviceId, barberId = 'any', extraBlockedSlots = {}) {
    const data = await this._buildStoreSnapshot(this.prisma, extraBlockedSlots);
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
          a.code.toLowerCase().includes(q) || a.clientPhone.replace(/\D/g, '').includes(q)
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
          if (!barber) {
            const err = new Error('No hay barberos disponibles.');
            err.statusCode = 409;
            throw err;
          }

          const depositEnabled =
            Boolean(data.business.depositEnabled) && Number(data.business.depositPercentage) > 0;
          const depositPct = depositEnabled ? Number(data.business.depositPercentage) : 0;
          const depositAmount = depositEnabled ? Math.round((service.price * depositPct) / 100) : 0;
          const remainingAmount = service.price - depositAmount;
          const finalStatus = input.status || (depositEnabled ? 'pre_confirmed' : 'confirmed');

          const cleanPhone = input.clientPhone.replace(/\D/g, '') || input.clientPhone.trim();
          const client = await tx.client.upsert({
            where: { phone: cleanPhone },
            update: { name: input.clientName.trim() },
            create: { phone: cleanPhone, name: input.clientName.trim() },
          });

          const code = `BC-${Math.floor(1000 + Math.random() * 9000)}`;
          const activeSlotKey =
            finalStatus === 'cancelled' ? null : `${barber.id}__${input.date}__${input.time}`;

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

    const data = {};
    if (patch.status !== undefined) {
      data.status = patch.status;
      data.activeSlotKey =
        patch.status === 'cancelled'
          ? null
          : `${existing.barberId}__${existing.date}__${existing.time}`;
    }
    if (patch.notes !== undefined) data.notes = patch.notes;
    if (patch.depositPaid !== undefined) data.depositPaid = patch.depositPaid;
    if (patch.paymentReference !== undefined) data.paymentReference = patch.paymentReference;

    return this.prisma.appointment.update({ where: { id }, data });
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
      select: { id: true, email: true, name: true, role: true, active: true, createdAt: true },
    });
  }

  async createUser({ name, email, passwordHash, role = 'barber' }) {
    try {
      return await this.prisma.user.create({
        data: {
          name: name.trim(),
          email: email.toLowerCase().trim(),
          passwordHash,
          role,
          active: true,
        },
        select: { id: true, email: true, name: true, role: true, active: true, createdAt: true },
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
      if (patch.active !== undefined) data.active = Boolean(patch.active);
      if (patch.passwordHash !== undefined) data.passwordHash = patch.passwordHash;
      return await this.prisma.user.update({
        where: { id },
        data,
        select: { id: true, email: true, name: true, role: true, active: true, createdAt: true },
      });
    } catch {
      return null;
    }
  }

  async deleteUser(id) {
    await this.prisma.user.delete({ where: { id } }).catch(() => {});
  }
}
