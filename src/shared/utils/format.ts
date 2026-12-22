export function formatCOP(amount: number): string {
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

export function parseDateLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatShortDay(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return 'Hoy';
  return SHORT_DAYS[parseDateLocal(dateStr).getDay()];
}

export function formatDayNumber(dateStr: string): number {
  return parseDateLocal(dateStr).getDate();
}

export function formatShortMonth(dateStr: string): string {
  return SHORT_MONTHS[parseDateLocal(dateStr).getMonth()];
}

export function formatFullDate(dateStr: string): string {
  const d = parseDateLocal(dateStr);
  return `${FULL_DAYS[d.getDay()]} ${d.getDate()} de ${FULL_MONTHS[d.getMonth()]}`;
}

export function formatTime12h(t: string): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  let clean = String(phone || '').replace(/\D/g, '');
  if (clean.length === 10 && clean.startsWith('3')) {
    clean = `57${clean}`;
  }
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

export function formatProperName(value: string, preserveTrailingSpace = false): string {
  if (!value) return '';
  const hasTrailing = preserveTrailingSpace && /\s$/.test(value);
  const formatted = value
    .trimStart()
    .replace(/\s+/g, ' ')
    .trimEnd()
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLocaleLowerCase('es-CO');
      return lower.charAt(0).toLocaleUpperCase('es-CO') + lower.slice(1);
    })
    .join(' ');
  return hasTrailing && formatted ? `${formatted} ` : formatted;
}
