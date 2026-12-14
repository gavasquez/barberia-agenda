export function formatCOP(amount) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

const SHORT_DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const FULL_DAYS = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];
const SHORT_MONTHS = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];
const FULL_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function parseDateLocal(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatShortDay(dateStr, todayStr) {
  if (dateStr === todayStr) return 'Hoy';
  const d = parseDateLocal(dateStr);
  return SHORT_DAYS[d.getDay()];
}

export function formatDayNumber(dateStr) {
  return parseDateLocal(dateStr).getDate();
}

export function formatShortMonth(dateStr) {
  return SHORT_MONTHS[parseDateLocal(dateStr).getMonth()];
}

export function formatFullDate(dateStr) {
  const d = parseDateLocal(dateStr);
  return `${FULL_DAYS[d.getDay()]} ${d.getDate()} de ${FULL_MONTHS[d.getMonth()]}`;
}

export function formatTime12h(t) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function buildWhatsAppUrl(phone, text) {
  let clean = String(phone || '').replace(/\D/g, '');
  if (clean.length === 10 && clean.startsWith('3')) {
    clean = `57${clean}`;
  }
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

import { localApi } from './localStore';

const STATIC_MODE = import.meta.env.VITE_STATIC_MODE === 'true';

export async function api(path, options = {}) {
  if (STATIC_MODE) {
    return localApi(path, options);
  }
  try {
    const res = await fetch(path, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return localApi(path, options);
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Error de comunicación con el servidor');
    }
    return data;
  } catch (err) {
    if (err instanceof TypeError) {
      return localApi(path, options);
    }
    throw err;
  }
}
