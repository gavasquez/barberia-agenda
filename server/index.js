import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { getBogotaDateStr } from './store.js';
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

io.on('connection', (socket) => {
  socket.emit('realtime:ready', { socketId: socket.id, storageMode: repo.mode });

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
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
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
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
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
    const { name, email, password, role = 'barber' } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
      return res.status(400).json({
        error: 'Nombre, correo y contraseña (mínimo 6 caracteres) son obligatorios.',
      });
    }
    const passwordHash = await hashPassword(password);
    const created = await repo.createUser({ name, email, passwordHash, role });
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

// Availability
app.get(
  '/api/availability',
  wrap(async (req, res) => {
    const socketId = String(req.headers['x-socket-id'] || '');
    const date = req.query.date || getBogotaDateStr(0);
    const result = await repo.getDayAvailability(
      date,
      req.query.serviceId,
      req.query.barberId || 'any',
      getExtraBlockedFromHolds(socketId)
    );
    res.json(result);
  })
);

app.get(
  '/api/availability/days',
  wrap(async (req, res) => {
    const socketId = String(req.headers['x-socket-id'] || '');
    const daysCount = Math.min(Number(req.query.days) || 14, 30);
    const days = await repo.getDaysSummary(
      daysCount,
      req.query.serviceId,
      req.query.barberId || 'any',
      getExtraBlockedFromHolds(socketId)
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
  wrap(async (req, res) => {
    res.json({ clients: await repo.listClients() });
  })
);

app.post(
  '/api/clients',
  requireAuth,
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
    const appointment = await repo.createAppointment(req.body);

    for (const [key, hold] of slotHolds.entries()) {
      if (hold.date === date && hold.time === time) {
        slotHolds.delete(key);
      }
    }
    emitAvailability(date, appointment.barberId, 'appointment_created');
    res.status(201).json(appointment);
  })
);

app.patch(
  '/api/appointments/:id',
  wrap(async (req, res) => {
    const keys = Object.keys(req.body || {});
    const isClientCancelOnly = keys.length === 1 && keys[0] === 'status' && req.body.status === 'cancelled';
    if (!isClientCancelOnly) {
      const token = extractBearerToken(req);
      if (!token) {
        return res.status(401).json({ error: 'Debes iniciar sesión para modificar citas.' });
      }
      try {
        verifyToken(token);
      } catch {
        return res.status(401).json({ error: 'Sesión expirada o inválida.' });
      }
    }
    const updated = await repo.updateAppointment(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Cita no encontrada.' });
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
    const blockedSlots = await repo.toggleSlotBlock(date, time, barberId);
    emitAvailability(date, barberId, 'slot_block_toggled');
    res.json({ blockedSlots });
  })
);

app.post(
  '/api/blocks/day',
  requireAuth,
  wrap(async (req, res) => {
    const { date } = req.body || {};
    if (!date) return res.status(400).json({ error: 'Fecha requerida.' });
    const isClosedDay = await repo.toggleClosedDay(date);
    emitAvailability(date, 'any', 'closed_day_toggled');
    res.json({ isClosedDay });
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
