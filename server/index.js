import express from 'express';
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
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Config & Services
app.get('/api/config', (req, res) => {
  const data = loadData();
  res.json({
    business: data.business,
    services: data.services,
    today: getBogotaDateStr(0),
  });
});

app.put('/api/config', (req, res) => {
  const data = loadData();
  data.business = { ...data.business, ...req.body };
  saveData(data);
  res.json({ business: data.business });
});

app.post('/api/services', (req, res) => {
  const data = loadData();
  const { name, description = '', duration = 30, price = 20000 } = req.body;
  if (!name?.trim()) {
    return res.status(400).json({ error: 'El nombre del servicio es obligatorio.' });
  }
  const newService = {
    id: `srv-${Date.now()}`,
    name: name.trim(),
    description: description.trim(),
    duration: Number(duration) || 30,
    price: Number(price) || 0,
    active: true,
  };
  data.services.push(newService);
  saveData(data);
  res.status(201).json(newService);
});

app.put('/api/services/:id', (req, res) => {
  const data = loadData();
  const idx = data.services.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Servicio no encontrado.' });
  data.services[idx] = { ...data.services[idx], ...req.body };
  saveData(data);
  res.json(data.services[idx]);
});

app.delete('/api/services/:id', (req, res) => {
  const data = loadData();
  data.services = data.services.filter((s) => s.id !== req.params.id);
  saveData(data);
  res.json({ ok: true });
});

// Availability
app.get('/api/availability', (req, res) => {
  const data = loadData();
  const date = req.query.date || getBogotaDateStr(0);
  const serviceId = req.query.serviceId;
  const service = data.services.find((s) => s.id === serviceId);
  const duration = service ? service.duration : 30;
  const result = computeDaySlots(data, date, duration, false);
  res.json(result);
});

app.get('/api/availability/days', (req, res) => {
  const data = loadData();
  const daysCount = Math.min(Number(req.query.days) || 14, 30);
  const serviceId = req.query.serviceId;
  const service = data.services.find((s) => s.id === serviceId);
  const duration = service ? service.duration : 30;

  const days = [];
  for (let i = 0; i < daysCount; i++) {
    const dateStr = getBogotaDateStr(i);
    const info = computeDaySlots(data, dateStr, duration, false);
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
  const { date, time, serviceId, clientName, clientPhone, notes = '', status } = req.body;

  if (!date || !time || !serviceId || !clientName?.trim() || !clientPhone?.trim()) {
    return res.status(400).json({ error: 'Faltan datos obligatorios para agendar.' });
  }

  const service = data.services.find((s) => s.id === serviceId);
  if (!service) {
    return res.status(404).json({ error: 'Servicio no encontrado.' });
  }

  const dayInfo = computeDaySlots(data, date, service.duration, false);
  const slot = dayInfo.slots.find((s) => s.time === time);
  if (!slot || slot.status !== 'available') {
    return res.status(409).json({
      error: 'Ese horario ya no está disponible. Por favor elige otro.',
    });
  }

  const codeNum = Math.floor(100 + Math.random() * 900);
  const appointment = {
    id: `apt-${Date.now()}`,
    code: `BC-${codeNum}`,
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

  data.appointments.push(appointment);
  saveData(data);
  res.status(201).json(appointment);
});

app.patch('/api/appointments/:id', (req, res) => {
  const data = loadData();
  const idx = data.appointments.findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Cita no encontrada.' });

  const allowed = ['status', 'notes'];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      data.appointments[idx][key] = req.body[key];
    }
  }
  saveData(data);
  res.json(data.appointments[idx]);
});

// Blocks & Closed Days
app.post('/api/blocks/toggle', (req, res) => {
  const data = loadData();
  const { date, time } = req.body;
  if (!date || !time) return res.status(400).json({ error: 'Fecha y hora requeridas.' });

  if (!data.blockedSlots[date]) {
    data.blockedSlots[date] = [];
  }
  const idx = data.blockedSlots[date].indexOf(time);
  if (idx === -1) {
    data.blockedSlots[date].push(time);
  } else {
    data.blockedSlots[date].splice(idx, 1);
  }
  saveData(data);
  res.json({ blockedSlots: data.blockedSlots[date] });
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
  res.json({ isClosedDay: idx === -1 });
});

app.post('/api/reset-demo', (req, res) => {
  const fresh = resetData();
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

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Barberia Agenda server running on http://localhost:${PORT}`);
});
