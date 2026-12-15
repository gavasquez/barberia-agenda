import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  loadData,
  saveData,
  resetData,
  computeDaySlots,
  getBogotaDateStr,
} from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
});

const PORT = process.env.PORT || 3001;
const HOLD_TTL_MS = 5 * 60 * 1000; // 5 minutes temporary soft-lock

/**
 * In-memory temporary slot holds while a client is completing pre-confirmation.
 * Key: `${date}__${barberId}__${time}`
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

function applyHoldsToData(data, excludeSocketId = '') {
  pruneExpiredHolds();
  if (slotHolds.size === 0) return data;

  const clonedBlocked = { ...data.blockedSlots };
  for (const hold of slotHolds.values()) {
    if (excludeSocketId && hold.socketId === excludeSocketId) continue;
    const key = `${hold.date}__${hold.barberId}`;
    const existing = clonedBlocked[key] ? [...clonedBlocked[key]] : [];
    if (!existing.includes(hold.time)) existing.push(hold.time);
    clonedBlocked[key] = existing;
  }
  return { ...data, blockedSlots: clonedBlocked };
}

io.on('connection', (socket) => {
  socket.emit('realtime:ready', { socketId: socket.id });

  socket.on('slot:hold', ({ date, barberId = 'any', time } = {}) => {
    if (!date || !time) return;
    // Release any previous hold by this socket first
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

// Config, Barbers, Payment Accounts & Services
app.get('/api/config', (req, res) => {
  const data = loadData();
  res.json({
    business: data.business,
    barbers: data.barbers,
    paymentAccounts: data.paymentAccounts,
    services: data.services,
    today: getBogotaDateStr(0),
  });
});

app.put('/api/config', (req, res) => {
  const data = loadData();
  data.business = { ...data.business, ...req.body };
  saveData(data);
  emitConfig('business_updated');
  res.json({ business: data.business });
});

// Barbers CRUD
app.post('/api/barbers', (req, res) => {
  const data = loadData();
  const { name, role = 'Barbero', bio = '', avatarColor = '#d97706', photoUrl = '', whatsapp = '' } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'El nombre del barbero es obligatorio.' });
  const barber = {
    id: `brb-${Date.now()}`,
    name: name.trim(),
    role: role.trim(),
    bio: bio.trim(),
    avatarColor,
    photoUrl: photoUrl.trim(),
    whatsapp: whatsapp.trim(),
    active: true,
  };
  data.barbers.push(barber);
  saveData(data);
  emitConfig('barber_created');
  res.status(201).json(barber);
});

app.put('/api/barbers/:id', (req, res) => {
  const data = loadData();
  const idx = data.barbers.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Barbero no encontrado.' });
  data.barbers[idx] = { ...data.barbers[idx], ...req.body };
  saveData(data);
  emitConfig('barber_updated');
  res.json(data.barbers[idx]);
});

app.delete('/api/barbers/:id', (req, res) => {
  const data = loadData();
  data.barbers = data.barbers.filter((b) => b.id !== req.params.id);
  saveData(data);
  emitConfig('barber_deleted');
  res.json({ ok: true });
});

// Payment Accounts CRUD
app.post('/api/payment-accounts', (req, res) => {
  const data = loadData();
  const { bankName, accountType = 'Cuenta', accountNumber, accountHolder = '', notes = '' } = req.body;
  if (!bankName?.trim() || !accountNumber?.trim()) {
    return res.status(400).json({ error: 'Banco/método y número de cuenta son obligatorios.' });
  }
  const account = {
    id: `pay-${Date.now()}`,
    bankName: bankName.trim(),
    accountType: accountType.trim(),
    accountNumber: accountNumber.trim(),
    accountHolder: accountHolder.trim(),
    notes: notes.trim(),
    active: true,
  };
  data.paymentAccounts.push(account);
  saveData(data);
  emitConfig('account_created');
  res.status(201).json(account);
});

app.put('/api/payment-accounts/:id', (req, res) => {
  const data = loadData();
  const idx = data.paymentAccounts.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Cuenta no encontrada.' });
  data.paymentAccounts[idx] = { ...data.paymentAccounts[idx], ...req.body };
  saveData(data);
  emitConfig('account_updated');
  res.json(data.paymentAccounts[idx]);
});

app.delete('/api/payment-accounts/:id', (req, res) => {
  const data = loadData();
  data.paymentAccounts = data.paymentAccounts.filter((p) => p.id !== req.params.id);
  saveData(data);
  emitConfig('account_deleted');
  res.json({ ok: true });
});

// Services CRUD
app.post('/api/services', (req, res) => {
  const data = loadData();
  const { name, category = 'Cortes', description = '', duration = 30, price = 20000 } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'El nombre del servicio es obligatorio.' });
  }
  const newService = {
    id: `srv-${Date.now()}`,
    name: name.trim(),
    category: category.trim(),
    description: description.trim(),
    duration: Number(duration) || 30,
    price: Number(price) || 0,
    active: true,
  };
  data.services.push(newService);
  saveData(data);
  emitConfig('service_created');
  res.status(201).json(newService);
});

app.put('/api/services/:id', (req, res) => {
  const data = loadData();
  const idx = data.services.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Servicio no encontrado.' });
  data.services[idx] = { ...data.services[idx], ...req.body };
  saveData(data);
  emitConfig('service_updated');
  res.json(data.services[idx]);
});

app.delete('/api/services/:id', (req, res) => {
  const data = loadData();
  data.services = data.services.filter((s) => s.id !== req.params.id);
  saveData(data);
  emitConfig('service_deleted');
  res.json({ ok: true });
});

// Availability (includes active temporary holds from other sockets)
app.get('/api/availability', (req, res) => {
  const raw = loadData();
  const socketId = req.headers['x-socket-id'] || '';
  const data = applyHoldsToData(raw, String(socketId));
  const date = req.query.date || getBogotaDateStr(0);
  const serviceId = req.query.serviceId;
  const barberId = req.query.barberId || 'any';
  const service = data.services.find((s) => s.id === serviceId);
  const duration = service ? service.duration : 30;
  const result = computeDaySlots(data, date, duration, barberId);
  res.json(result);
});

app.get('/api/availability/days', (req, res) => {
  const raw = loadData();
  const socketId = req.headers['x-socket-id'] || '';
  const data = applyHoldsToData(raw, String(socketId));
  const daysCount = Math.min(Number(req.query.days) || 14, 30);
  const serviceId = req.query.serviceId;
  const barberId = req.query.barberId || 'any';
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
  res.json({ days });
});

// Appointments
app.get('/api/appointments', (req, res) => {
  const data = loadData();
  let list = [...data.appointments];

  if (req.query.date) {
    list = list.filter((a) => a.date === req.query.date);
  }
  if (req.query.barberId && req.query.barberId !== 'all') {
    list = list.filter((a) => a.barberId === req.query.barberId);
  }
  if (req.query.query) {
    const q = req.query.query.toLowerCase().replace(/\s+/g, '');
    list = list.filter(
      (a) =>
        a.code.toLowerCase().includes(q) ||
        a.clientPhone.replace(/\D/g, '').includes(q)
    );
  }

  list.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.time.localeCompare(b.time);
  });

  res.json({ appointments: list });
});

app.post('/api/appointments', (req, res) => {
  const data = loadData();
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
  } = req.body;

  if (!date || !time || !serviceId || !clientName?.trim() || !clientPhone?.trim()) {
    return res.status(400).json({ error: 'Faltan datos obligatorios para agendar.' });
  }

  const service = data.services.find((s) => s.id === serviceId);
  if (!service) {
    return res.status(404).json({ error: 'Servicio no encontrado.' });
  }

  const dayInfo = computeDaySlots(data, date, service.duration, barberId);
  const slot = dayInfo.slots.find((s) => s.time === time);
  if (!slot || slot.status !== 'available') {
    return res.status(409).json({
      error: 'Ese horario ya no está disponible. Por favor elige otro.',
    });
  }

  const assignedBarberId =
    barberId === 'any'
      ? slot.availableBarberIds?.[0] || data.barbers.find((b) => b.active !== false)?.id
      : barberId;
  const barber = data.barbers.find((b) => b.id === assignedBarberId);

  const depositEnabled = Boolean(data.business.depositEnabled) && Number(data.business.depositPercentage) > 0;
  const depositPct = depositEnabled ? Number(data.business.depositPercentage) : 0;
  const depositAmount = depositEnabled ? Math.round((service.price * depositPct) / 100) : 0;
  const remainingAmount = service.price - depositAmount;

  const finalStatus = status || (depositEnabled ? 'pre_confirmed' : 'confirmed');

  const codeNum = Math.floor(100 + Math.random() * 900);
  const appointment = {
    id: `apt-${Date.now()}`,
    code: `BC-${codeNum}`,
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

  data.appointments.push(appointment);
  saveData(data);

  // Clear any temporary hold for this slot
  for (const [key, hold] of slotHolds.entries()) {
    if (hold.date === date && hold.time === time) {
      slotHolds.delete(key);
    }
  }
  emitAvailability(date, appointment.barberId, 'appointment_created');

  res.status(201).json(appointment);
});

app.patch('/api/appointments/:id', (req, res) => {
  const data = loadData();
  const idx = data.appointments.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Cita no encontrada.' });

  const allowed = ['status', 'notes', 'depositPaid', 'paymentReference'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      data.appointments[idx][key] = req.body[key];
    }
  }
  saveData(data);
  emitAvailability(data.appointments[idx].date, data.appointments[idx].barberId, 'appointment_updated');
  res.json(data.appointments[idx]);
});

// Blocks & Closed Days
app.post('/api/blocks/toggle', (req, res) => {
  const data = loadData();
  const { date, time, barberId = 'all' } = req.body;
  if (!date || !time) return res.status(400).json({ error: 'Fecha y hora requeridas.' });

  const key = `${date}__${barberId}`;
  if (!data.blockedSlots[key]) {
    data.blockedSlots[key] = [];
  }
  const idx = data.blockedSlots[key].indexOf(time);
  if (idx === -1) {
    data.blockedSlots[key].push(time);
  } else {
    data.blockedSlots[key].splice(idx, 1);
  }
  saveData(data);
  emitAvailability(date, barberId, 'slot_block_toggled');
  res.json({ blockedSlots: data.blockedSlots[key] });
});

app.post('/api/blocks/day', (req, res) => {
  const data = loadData();
  const { date } = req.body;
  if (!date) return res.status(400).json({ error: 'Fecha requerida.' });

  const idx = data.closedDates.indexOf(date);
  if (idx === -1) {
    data.closedDates.push(date);
  } else {
    data.closedDates.splice(idx, 1);
  }
  saveData(data);
  emitAvailability(date, 'any', 'closed_day_toggled');
  res.json({ isClosedDay: idx === -1 });
});

app.post('/api/reset-demo', (req, res) => {
  const fresh = resetData();
  emitConfig('demo_reset');
  res.json({ ok: true, business: fresh.business });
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
  console.log(`Barberia Agenda server + Socket.IO running on http://localhost:${PORT}`);
});
