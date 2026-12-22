import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  getBogotaDateStr,
  getBogotaNowMinutes,
  isCancelledAppointmentStatus,
  isInactiveAppointmentStatus,
  timeToMinutes,
} from './store.js';
import { createBackendRepository } from './repositories/index.js';
import {
  extractBearerToken,
  hashPassword,
  requireAuth,
  requireRole,
  signToken,
  verifyPassword,
  verifyToken,
} from './auth/jwt.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
});

const PORT = process.env.PORT || 3001;
const HOLD_TTL_MS = 5 * 60 * 1000;

const repo = await createBackendRepository();

/**
 * In-memory temporary slot holds while a client is completing pre-confirmation.
 */
const slotHolds = new Map();

function pruneExpiredHolds() {
  const now = Date.now();
  const changedDates = new Set();
  for (const [key, hold] of slotHolds.entries()) {
    if (hold.expiresAt <= now) {
      slotHolds.delete(key);
      changedDates.add(hold.date);
    }
  }
  for (const date of changedDates) {
    io.emit('availability:updated', { date, reason: 'hold_expired' });
  }
}

setInterval(pruneExpiredHolds, 15000);

function emitAvailability(date, barberId = 'any', reason = 'updated') {
  io.emit('availability:updated', { date, barberId, reason, ts: Date.now() });
}

function emitConfig(reason = 'config_updated') {
  io.emit('config:updated', { reason, ts: Date.now() });
}

function getExtraBlockedFromHolds(excludeSocketId = '') {
  pruneExpiredHolds();
  const extra = {};
  for (const hold of slotHolds.values()) {
    if (excludeSocketId && hold.socketId === excludeSocketId) continue;
    const key = `${hold.date}__${hold.barberId}`;
    if (!extra[key]) extra[key] = [];
    if (!extra[key].includes(hold.time)) extra[key].push(hold.time);
  }
  return extra;
}

function emitBarberNotification(barberId, payload) {
  if (!barberId) return;
  const event = {
    ...payload,
    barberId,
    ts: Date.now(),
  };
  io.to(`barber:${barberId}`).emit('barber:notification', event);
  io.to('barber:all').emit('barber:notification', event);
}

const BARBER_REMINDER_LEAD_MINUTES = 15;

async function checkUpcomingBarberReminders() {
  try {
    const today = getBogotaDateStr(0);
    const nowMin = getBogotaNowMinutes();
    const pending = await repo.getPendingReminders(today);
    for (const apt of pending) {
      const aptMin = timeToMinutes(apt.time);
      const diff = aptMin - nowMin;
      if (diff > 0 && diff <= BARBER_REMINDER_LEAD_MINUTES) {
        await repo.markBarberReminderSent(apt.id);
        emitBarberNotification(apt.barberId, {
          id: `rem-${apt.id}`,
          type: 'upcoming_service',
          appointmentId: apt.id,
          clientName: apt.clientName,
          serviceName: apt.serviceName,
          date: apt.date,
          time: apt.time,
          code: apt.code,
          minutesUntil: diff,
        });
      }
    }
  } catch {
    // ignore transient scheduler errors
  }
}

setInterval(checkUpcomingBarberReminders, 30 * 1000).unref();

io.on('connection', (socket) => {
  socket.emit('realtime:ready', { socketId: socket.id, storageMode: repo.mode });

  socket.on('barber:subscribe', ({ barberId } = {}) => {
    if (barberId && typeof barberId === 'string') {
      socket.join(`barber:${barberId}`);
    }
  });

  socket.on('barber:unsubscribe', ({ barberId } = {}) => {
    if (barberId && typeof barberId === 'string') {
      socket.leave(`barber:${barberId}`);
    }
  });

  socket.on('slot:hold', ({ date, barberId = 'any', time } = {}) => {
    if (!date || !time) return;
    for (const [key, hold] of slotHolds.entries()) {
      if (hold.socketId === socket.id) {
        slotHolds.delete(key);
        emitAvailability(hold.date, hold.barberId, 'hold_released');
      }
    }
    const targetBarber = barberId === 'any' ? 'all' : barberId;
    const key = `${date}__${targetBarber}__${time}`;
    slotHolds.set(key, {
      socketId: socket.id,
      date,
      barberId: targetBarber,
      time,
      expiresAt: Date.now() + HOLD_TTL_MS,
    });
    emitAvailability(date, targetBarber, 'slot_held');
  });

  socket.on('slot:release', () => {
    for (const [key, hold] of slotHolds.entries()) {
      if (hold.socketId === socket.id) {
        slotHolds.delete(key);
        emitAvailability(hold.date, hold.barberId, 'hold_released');
      }
    }
  });

  socket.on('disconnect', () => {
    for (const [key, hold] of slotHolds.entries()) {
      if (hold.socketId === socket.id) {
        slotHolds.delete(key);
        emitAvailability(hold.date, hold.barberId, 'hold_released');
      }
    }
  });
});

app.use(cors());
app.use(express.json({ limit: '5mb' }));

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Health & storage mode check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, storageMode: repo.mode, realtime: 'socket.io' });
});

// Authentication (JWT + bcrypt)
app.post(
  '/api/auth/login',
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email?.trim() || !password) {
      return res.status(400).json({ error: 'Ingresa tu correo y contraseña.' });
    }
    const user = await repo.findUserByEmail(email);
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }
    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        barberId: user.barberId || null,
      },
    });
  })
);

app.get(
  '/api/auth/me',
  requireAuth,
  wrap(async (req, res) => {
    const user = await repo.findUserById(req.user.sub);
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Usuario inactivo o no encontrado.' });
    }
    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        barberId: user.barberId || null,
      },
    });
  })
);

app.post(
  '/api/auth/change-password',
  requireAuth,
  wrap(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        error: 'La nueva contraseña debe tener al menos 6 caracteres.',
      });
    }
    const user = await repo.findUserById(req.user.sub);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'La contraseña actual es incorrecta.' });
    }
    const passwordHash = await hashPassword(newPassword);
    await repo.updateUser(user.id, { passwordHash });
    res.json({ ok: true });
  })
);

// Users CRUD (RBAC — Admin only)
app.get(
  '/api/users',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    res.json({ users: await repo.listUsers() });
  })
);

app.post(
  '/api/users',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const { name, email, password, role = 'barber', barberId = null } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({
        error: 'Nombre, correo y contraseña (mínimo 6 caracteres) son obligatorios.',
      });
    }
    if (role === 'barber' && !barberId) {
      return res.status(400).json({
        error: 'Debes seleccionar el barbero asociado para usuarios con rol Barbero.',
      });
    }
    const passwordHash = await hashPassword(password);
    const created = await repo.createUser({
      name,
      email,
      passwordHash,
      role,
      barberId: role === 'barber' ? barberId : null,
    });
    res.status(201).json(created);
  })
);

app.patch(
  '/api/users/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const patch = { ...req.body };
    if (patch.password) {
      if (patch.password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      }
      patch.passwordHash = await hashPassword(patch.password);
      delete patch.password;
    }
    const updated = await repo.updateUser(req.params.id, patch);
    if (!updated) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json(updated);
  })
);

app.delete(
  '/api/users/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (req.params.id === req.user.sub) {
      return res.status(400).json({ error: 'No puedes eliminar tu propio usuario activo.' });
    }
    await repo.deleteUser(req.params.id);
    res.json({ ok: true });
  })
);

// Config
app.get(
  '/api/config',
  wrap(async (req, res) => {
    res.json(await repo.getConfigSnapshot());
  })
);

app.put(
  '/api/config',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const business = await repo.updateBusiness(req.body);
    emitConfig('business_updated');
    res.json({ business });
  })
);

// Barbers CRUD
app.post(
  '/api/barbers',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!req.body?.name?.trim()) {
      return res.status(400).json({ error: 'El nombre del barbero es obligatorio.' });
    }
    const barber = await repo.createBarber(req.body);
    emitConfig('barber_created');
    res.status(201).json(barber);
  })
);

app.put(
  '/api/barbers/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const updated = await repo.updateBarber(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Barbero no encontrado.' });
    emitConfig('barber_updated');
    res.json(updated);
  })
);

app.delete(
  '/api/barbers/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    await repo.deleteBarber(req.params.id);
    emitConfig('barber_deleted');
    res.json({ ok: true });
  })
);

// Payment Accounts CRUD
app.post(
  '/api/payment-accounts',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!req.body?.bankName?.trim() || !req.body?.accountNumber?.trim()) {
      return res.status(400).json({ error: 'Banco/método y número de cuenta son obligatorios.' });
    }
    const account = await repo.createPaymentAccount(req.body);
    emitConfig('account_created');
    res.status(201).json(account);
  })
);

app.put(
  '/api/payment-accounts/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const updated = await repo.updatePaymentAccount(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Cuenta no encontrada.' });
    emitConfig('account_updated');
    res.json(updated);
  })
);

app.delete(
  '/api/payment-accounts/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    await repo.deletePaymentAccount(req.params.id);
    emitConfig('account_deleted');
    res.json({ ok: true });
  })
);

// Services CRUD
app.post(
  '/api/services',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!req.body?.name?.trim()) {
      return res.status(400).json({ error: 'El nombre del servicio es obligatorio.' });
    }
    const srv = await repo.createService(req.body);
    emitConfig('service_created');
    res.status(201).json(srv);
  })
);

app.put(
  '/api/services/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const updated = await repo.updateService(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Servicio no encontrado.' });
    emitConfig('service_updated');
    res.json(updated);
  })
);

app.delete(
  '/api/services/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    await repo.deleteService(req.params.id);
    emitConfig('service_deleted');
    res.json({ ok: true });
  })
);

// Service Categories CRUD
app.post(
  '/api/service-categories',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    if (!req.body?.name?.trim()) {
      return res.status(400).json({ error: 'El nombre de la categoría es obligatorio.' });
    }
    const category = await repo.createServiceCategory(req.body);
    emitConfig('category_created');
    res.status(201).json(category);
  })
);

app.put(
  '/api/service-categories/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const updated = await repo.updateServiceCategory(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Categoría no encontrada.' });
    emitConfig('category_updated');
    res.json(updated);
  })
);

app.delete(
  '/api/service-categories/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    await repo.deleteServiceCategory(req.params.id);
    emitConfig('category_deleted');
    res.json({ ok: true });
  })
);

// Availability
app.get(
  '/api/availability',
  wrap(async (req, res) => {
    const socketId = String(req.headers['x-socket-id'] || '');
    const date = req.query.date || getBogotaDateStr(0);
    const serviceType = req.query.serviceType === 'home' ? 'home' : 'in_shop';
    const result = await repo.getDayAvailability(
      date,
      req.query.serviceId,
      req.query.barberId || 'any',
      getExtraBlockedFromHolds(socketId),
      serviceType
    );
    res.json(result);
  })
);

app.get(
  '/api/availability/days',
  wrap(async (req, res) => {
    const socketId = String(req.headers['x-socket-id'] || '');
    const daysCount = Math.min(Number(req.query.days) || 14, 30);
    const serviceType = req.query.serviceType === 'home' ? 'home' : 'in_shop';
    const days = await repo.getDaysSummary(
      daysCount,
      req.query.serviceId,
      req.query.barberId || 'any',
      getExtraBlockedFromHolds(socketId),
      serviceType
    );
    res.json({ days });
  })
);

// Clients CRM & Public Document Lookup
app.get(
  '/api/clients/lookup',
  wrap(async (req, res) => {
    const doc = req.query.document || '';
    const docType = req.query.type || '';
    const result = await repo.lookupClientByDocument(doc, docType);
    res.json(result);
  })
);

app.get(
  '/api/clients',
  requireAuth,
  requireRole('admin', 'receptionist'),
  wrap(async (req, res) => {
    res.json({ clients: await repo.listClients() });
  })
);

app.post(
  '/api/clients',
  requireAuth,
  requireRole('admin', 'receptionist'),
  wrap(async (req, res) => {
    if (!req.body?.name?.trim() || !req.body?.phone?.trim()) {
      return res.status(400).json({ error: 'Nombre y teléfono son obligatorios.' });
    }
    const client = await repo.createClient(req.body);
    res.status(201).json(client);
  })
);

app.patch(
  '/api/clients/:id',
  requireAuth,
  requireRole('admin', 'receptionist'),
  wrap(async (req, res) => {
    const updated = await repo.updateClient(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Cliente no encontrado.' });
    res.json(updated);
  })
);

app.delete(
  '/api/clients/:id',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    await repo.deleteClient(req.params.id);
    res.json({ ok: true });
  })
);

// Appointments
app.get(
  '/api/appointments',
  wrap(async (req, res) => {
    const appointments = await repo.listAppointments({
      date: req.query.date,
      barberId: req.query.barberId,
      query: req.query.query,
    });
    res.json({ appointments });
  })
);

app.post(
  '/api/appointments',
  wrap(async (req, res) => {
    const { date, time, serviceId, clientName, clientPhone } = req.body || {};
    if (!date || !time || !serviceId || !clientName?.trim() || !clientPhone?.trim()) {
      return res.status(400).json({ error: 'Faltan datos obligatorios para agendar.' });
    }
    const isStaffCall = Boolean(extractBearerToken(req));
    if (!isStaffCall) {
      const snap = await repo.getConfigSnapshot();
      const biz = snap.business || {};
      if (
        biz.depositEnabled &&
        Number(biz.depositPercentage) > 0 &&
        biz.depositReceiptRequired &&
        !String(req.body?.paymentReceiptUrl || '').trim()
      ) {
        return res
          .status(400)
          .json({ error: 'Debes adjuntar la imagen del comprobante de pago para pre-confirmar.' });
      }
    }
    const appointment = await repo.createAppointment(req.body);

    for (const [key, hold] of slotHolds.entries()) {
      if (hold.date === date && hold.time === time) {
        slotHolds.delete(key);
      }
    }
    emitAvailability(date, appointment.barberId, 'appointment_created');
    emitBarberNotification(appointment.barberId, {
      id: `new-${appointment.id}`,
      type: 'new_booking',
      appointmentId: appointment.id,
      clientName: appointment.clientName,
      serviceName: appointment.serviceName,
      date: appointment.date,
      time: appointment.time,
      code: appointment.code,
    });
    res.status(201).json(appointment);
  })
);

app.patch(
  '/api/appointments/:id',
  requireAuth,
  wrap(async (req, res) => {
    const authUser = req.user;
    const existingList = await repo.listAppointments({});
    const target = existingList.find((a) => a.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Cita no encontrada.' });

    if (authUser.role === 'barber' && authUser.barberId) {
      if (target.barberId !== authUser.barberId) {
        return res.status(403).json({
          error: 'No tienes permisos para modificar citas de otro barbero.',
        });
      }
      if (req.body?.barberId && req.body.barberId !== authUser.barberId) {
        return res.status(403).json({
          error: 'Solo un administrador o recepcionista puede reasignar la cita a otro barbero.',
        });
      }
    }

    const updated = await repo.updateAppointment(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Cita no encontrada.' });
    if (target.date !== updated.date || target.barberId !== updated.barberId) {
      emitAvailability(target.date, target.barberId, 'appointment_rescheduled');
    }
    emitAvailability(updated.date, updated.barberId, 'appointment_updated');
    res.json(updated);
  })
);

// Blocks & Closed Days
app.post(
  '/api/blocks/toggle',
  requireAuth,
  wrap(async (req, res) => {
    const { date, time, barberId = 'all' } = req.body || {};
    if (!date || !time) return res.status(400).json({ error: 'Fecha y hora requeridas.' });
    const effectiveBarberId =
      req.user.role === 'barber' && req.user.barberId ? req.user.barberId : barberId;
    const blockedSlots = await repo.toggleSlotBlock(date, time, effectiveBarberId);
    emitAvailability(date, effectiveBarberId, 'slot_block_toggled');
    res.json({ blockedSlots });
  })
);

app.post(
  '/api/blocks/day',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const { date } = req.body || {};
    if (!date) return res.status(400).json({ error: 'Fecha requerida.' });
    const isClosedDay = await repo.toggleClosedDay(date);
    emitAvailability(date, 'any', 'closed_day_toggled');
    res.json({ isClosedDay });
  })
);

// Accounting / Daily Revenue Report (barbers automatically scoped to own barberId)
app.get(
  '/api/accounting',
  requireAuth,
  wrap(async (req, res) => {
    const today = getBogotaDateStr(0);
    const from = String(req.query.from || today);
    const to = String(req.query.to || today);
    const requestedBarber = String(req.query.barberId || 'all');
    const effectiveBarberId =
      req.user.role === 'barber' && req.user.barberId ? req.user.barberId : requestedBarber;

    const all = await repo.listAppointments({
      barberId: effectiveBarberId !== 'all' ? effectiveBarberId : undefined,
    });
    const inRange = all.filter((a) => a.date >= from && a.date <= to);
    const active = inRange.filter((a) => !isInactiveAppointmentStatus(a.status));
    const cancelled = inRange.filter((a) => isCancelledAppointmentStatus(a.status));
    const noShows = inRange.filter((a) => a.status === 'no_show');

    const totalRevenue = active.reduce((s, a) => s + Number(a.price || 0), 0);
    const completedRevenue = active
      .filter((a) => a.status === 'completed')
      .reduce((s, a) => s + Number(a.price || 0), 0);
    const depositsCollected = active
      .filter((a) => a.depositPaid)
      .reduce((s, a) => s + Number(a.depositAmount || 0), 0);
    const pendingDeposits = active
      .filter((a) => a.depositRequired && !a.depositPaid)
      .reduce((s, a) => s + Number(a.depositAmount || 0), 0);
    const remainingToCollect = active
      .filter((a) => a.status !== 'completed')
      .reduce(
        (s, a) => s + (a.depositPaid ? Number(a.remainingAmount || 0) : Number(a.price || 0)),
        0
      );

    const dayMap = new Map();
    for (const a of active) {
      const cur = dayMap.get(a.date) || {
        date: a.date,
        appointments: 0,
        completed: 0,
        depositsCollected: 0,
        totalRevenue: 0,
      };
      cur.appointments += 1;
      if (a.status === 'completed') cur.completed += 1;
      if (a.depositPaid) cur.depositsCollected += Number(a.depositAmount || 0);
      cur.totalRevenue += Number(a.price || 0);
      dayMap.set(a.date, cur);
    }
    const byDay = Array.from(dayMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    const barberMap = new Map();
    for (const a of active) {
      const cur = barberMap.get(a.barberId) || {
        barberId: a.barberId,
        barberName: a.barberName,
        appointments: 0,
        completed: 0,
        depositsCollected: 0,
        totalRevenue: 0,
      };
      cur.appointments += 1;
      if (a.status === 'completed') cur.completed += 1;
      if (a.depositPaid) cur.depositsCollected += Number(a.depositAmount || 0);
      cur.totalRevenue += Number(a.price || 0);
      barberMap.set(a.barberId, cur);
    }
    const byBarber = Array.from(barberMap.values()).sort(
      (a, b) => b.totalRevenue - a.totalRevenue
    );

    const payMap = new Map();
    for (const a of active) {
      const label = a.paymentAccountLabel?.trim() || 'Efectivo / En sitio';
      const cur = payMap.get(label) || { label, count: 0, deposits: 0, total: 0 };
      cur.count += 1;
      if (a.depositPaid) cur.deposits += Number(a.depositAmount || 0);
      cur.total += Number(a.price || 0);
      payMap.set(label, cur);
    }
    const byPaymentMethod = Array.from(payMap.values()).sort((a, b) => b.total - a.total);

    res.json({
      from,
      to,
      barberId: effectiveBarberId,
      summary: {
        totalAppointments: active.length,
        cancelledAppointments: cancelled.length,
        noShowAppointments: noShows.length,
        completedAppointments: active.filter((a) => a.status === 'completed').length,
        totalRevenue,
        completedRevenue,
        depositsCollected,
        pendingDeposits,
        remainingToCollect,
        averageTicket: active.length > 0 ? Math.round(totalRevenue / active.length) : 0,
      },
      byDay,
      byBarber,
      byPaymentMethod,
      transactions: active,
    });
  })
);

// Executive Reports (Admin ONLY)
app.get(
  '/api/reports/executive',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const today = getBogotaDateStr(0);
    const from = String(req.query.from || `${today.slice(0, 7)}-01`);
    const to = String(req.query.to || today);
    const barberId = String(req.query.barberId || 'all');

    const all = await repo.listAppointments({
      barberId: barberId !== 'all' ? barberId : undefined,
    });
    const inRange = all.filter((a) => a.date >= from && a.date <= to);
    const active = inRange.filter((a) => !isInactiveAppointmentStatus(a.status));
    const completed = active.filter((a) => a.status === 'completed');
    const preConfirmed = active.filter((a) => a.status === 'pre_confirmed');
    const cancelled = inRange.filter((a) => isCancelledAppointmentStatus(a.status));
    const noShows = inRange.filter((a) => a.status === 'no_show');

    const totalRevenue = active.reduce((s, a) => s + Number(a.price || 0), 0);
    const completedRevenue = completed.reduce((s, a) => s + Number(a.price || 0), 0);
    const depositsCollected = active
      .filter((a) => a.depositPaid)
      .reduce((s, a) => s + Number(a.depositAmount || 0), 0);
    const pendingDeposits = active
      .filter((a) => a.depositRequired && !a.depositPaid)
      .reduce((s, a) => s + Number(a.depositAmount || 0), 0);

    // Unique & returning clients in period
    const clientVisits = new Map();
    for (const a of active) {
      const key =
        (a.clientDocument || '').trim() ||
        (a.clientPhone || '').replace(/\D/g, '') ||
        a.clientName.toLowerCase();
      const cur = clientVisits.get(key) || {
        clientName: a.clientName,
        clientPhone: a.clientPhone,
        clientDocument: a.clientDocument || '',
        visits: 0,
        totalSpent: 0,
      };
      cur.visits += 1;
      cur.totalSpent += Number(a.price || 0);
      clientVisits.set(key, cur);
    }
    const clientList = Array.from(clientVisits.values());
    const uniqueClients = clientList.length;
    const returningClients = clientList.filter((c) => c.visits > 1).length;
    const topClients = clientList
      .sort((a, b) => b.totalSpent - a.totalSpent || b.visits - a.visits)
      .slice(0, 15);

    // Ranking by service
    const serviceMap = new Map();
    for (const a of active) {
      const key = a.serviceName || 'Servicio';
      const cur = serviceMap.get(key) || {
        serviceName: key,
        count: 0,
        completed: 0,
        revenue: 0,
      };
      cur.count += 1;
      if (a.status === 'completed') cur.completed += 1;
      cur.revenue += Number(a.price || 0);
      serviceMap.set(key, cur);
    }
    const byService = Array.from(serviceMap.values())
      .map((s) => ({
        ...s,
        sharePct: totalRevenue > 0 ? Math.round((s.revenue / totalRevenue) * 100) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    // Performance by barber (includes cancellations for completion rate)
    const barberMap = new Map();
    for (const a of inRange) {
      const cur = barberMap.get(a.barberId) || {
        barberId: a.barberId,
        barberName: a.barberName,
        total: 0,
        active: 0,
        completed: 0,
        cancelled: 0,
        revenue: 0,
      };
      cur.total += 1;
      if (isInactiveAppointmentStatus(a.status)) {
        cur.cancelled += 1;
      } else {
        cur.active += 1;
        cur.revenue += Number(a.price || 0);
        if (a.status === 'completed') cur.completed += 1;
      }
      barberMap.set(a.barberId, cur);
    }
    const byBarber = Array.from(barberMap.values())
      .map((b) => ({
        ...b,
        completionRate: b.total > 0 ? Math.round((b.completed / b.total) * 100) : 0,
        averageTicket: b.active > 0 ? Math.round(b.revenue / b.active) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    // Peak hours demand
    const hourMap = new Map();
    for (const a of active) {
      const cur = hourMap.get(a.time) || { time: a.time, count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += Number(a.price || 0);
      hourMap.set(a.time, cur);
    }
    const byHour = Array.from(hourMap.values()).sort((a, b) => b.count - a.count);

    // Daily trend
    const dayMap = new Map();
    for (const a of inRange) {
      const cur = dayMap.get(a.date) || {
        date: a.date,
        active: 0,
        completed: 0,
        cancelled: 0,
        revenue: 0,
      };
      if (isInactiveAppointmentStatus(a.status)) {
        cur.cancelled += 1;
      } else {
        cur.active += 1;
        cur.revenue += Number(a.price || 0);
        if (a.status === 'completed') cur.completed += 1;
      }
      dayMap.set(a.date, cur);
    }
    const byDay = Array.from(dayMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    // Payment methods
    const payMap = new Map();
    for (const a of active) {
      const label = a.paymentAccountLabel?.trim() || 'Efectivo / En sitio';
      const cur = payMap.get(label) || { label, count: 0, deposits: 0, total: 0 };
      cur.count += 1;
      if (a.depositPaid) cur.deposits += Number(a.depositAmount || 0);
      cur.total += Number(a.price || 0);
      payMap.set(label, cur);
    }
    const byPaymentMethod = Array.from(payMap.values()).sort((a, b) => b.total - a.total);

    res.json({
      from,
      to,
      barberId,
      generatedAt: new Date().toISOString(),
      summary: {
        totalAppointments: inRange.length,
        activeAppointments: active.length,
        completedAppointments: completed.length,
        preConfirmedAppointments: preConfirmed.length,
        cancelledAppointments: cancelled.length,
        noShowAppointments: noShows.length,
        completionRate:
          inRange.length > 0 ? Math.round((completed.length / inRange.length) * 100) : 0,
        cancellationRate:
          inRange.length > 0 ? Math.round((cancelled.length / inRange.length) * 100) : 0,
        totalRevenue,
        completedRevenue,
        depositsCollected,
        pendingDeposits,
        averageTicket: active.length > 0 ? Math.round(totalRevenue / active.length) : 0,
        uniqueClients,
        returningClients,
      },
      byService,
      byBarber,
      byHour,
      byDay,
      byPaymentMethod,
      topClients,
    });
  })
);

app.post(
  '/api/reset-demo',
  requireAuth,
  requireRole('admin'),
  wrap(async (req, res) => {
    const business = await repo.resetDemo();
    emitConfig('demo_reset');
    res.json({ ok: true, business });
  })
);

// Error handler
app.use((err, req, res, _next) => {
  const status = err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Error interno del servidor' });
});

// Serve built frontend in production
const distPath = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(
    `Barberia Agenda server + Socket.IO running on http://localhost:${PORT} [storage=${repo.mode}]`
  );
});
