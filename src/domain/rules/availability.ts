import {
  isInactiveAppointmentStatus,
  type Appointment,
  type BusinessConfig,
  type DayAvailability,
  type PersistedStore,
  type TimeSlot,
} from '../entities/types';

export const DEFAULT_HERO_IMAGE =
  'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1800&q=85';

export function getBogotaDateStr(offsetDays = 0): string {
  const now = new Date();
  const bogotaNow = new Date(
    now.toLocaleString('en-US', { timeZone: 'America/Bogota' })
  );
  bogotaNow.setDate(bogotaNow.getDate() + offsetDays);
  const y = bogotaNow.getFullYear();
  const m = String(bogotaNow.getMonth() + 1).padStart(2, '0');
  const d = String(bogotaNow.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(t: string): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function calculateDepositRule(price: number, business: BusinessConfig) {
  const required =
    Boolean(business.depositEnabled) && Number(business.depositPercentage) > 0;
  const percentage = required ? Number(business.depositPercentage) : 0;
  const depositAmount = required ? Math.round((price * percentage) / 100) : 0;
  return {
    required,
    percentage,
    depositAmount,
    remainingAmount: price - depositAmount,
    totalAmount: price,
  };
}

function getBlockedForBarber(
  blockedSlots: Record<string, string[]>,
  dateStr: string,
  barberId: string
): string[] {
  const specific = blockedSlots[`${dateStr}__${barberId}`] || [];
  const globalBlocked = blockedSlots[`${dateStr}__all`] || [];
  return [...new Set([...specific, ...globalBlocked])];
}

export function getBogotaNowMinutes(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Bogota',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

export function computeBarberDaySlots(
  data: PersistedStore,
  dateStr: string,
  barberId: string,
  durationMinutes = 30
): DayAvailability {
  const { business, appointments, blockedSlots, closedDates } = data;
  const dateObj = new Date(`${dateStr}T12:00:00`);
  const weekday = dateObj.getDay();
  const todayStr = getBogotaDateStr(0);
  const nowMinutes = getBogotaNowMinutes();
  const isPastDay = dateStr < todayStr;
  const isToday = dateStr === todayStr;

  const isClosedDay =
    closedDates.includes(dateStr) ||
    (business.closedWeekdays || []).includes(weekday);

  const openMins = timeToMinutes(business.openTime || '09:00');
  const closeMins = timeToMinutes(business.closeTime || '20:00');
  const lunchStart = business.lunchStart ? timeToMinutes(business.lunchStart) : null;
  const lunchEnd = business.lunchEnd ? timeToMinutes(business.lunchEnd) : null;
  const interval = business.slotInterval || 30;
  const buffer = Math.max(0, Number(business.bufferMinutes ?? 10));

  const barberAppointments: Appointment[] = appointments.filter(
    (a) => a.date === dateStr && a.barberId === barberId && !isInactiveAppointmentStatus(a.status)
  );
  const dayBlocked = getBlockedForBarber(blockedSlots, dateStr, barberId);

  const slots: TimeSlot[] = [];
  for (let mins = openMins; mins < closeMins; mins += interval) {
    const time = minutesToTime(mins);
    const endMins = mins + durationMinutes;

    if (isClosedDay) {
      slots.push({ time, label: formatTime12h(time), status: 'closed' });
      continue;
    }

    const isLunch =
      lunchStart !== null &&
      lunchEnd !== null &&
      mins < lunchEnd &&
      mins + interval > lunchStart;

    if (isLunch) {
      slots.push({ time, label: formatTime12h(time), status: 'lunch' });
      continue;
    }

    const exactAppointment = barberAppointments.find((a) => {
      const aStart = timeToMinutes(a.time);
      const aEnd = aStart + (a.duration || 30);
      return mins >= aStart && mins < aEnd;
    });

    if (exactAppointment) {
      slots.push({
        time,
        label: formatTime12h(time),
        status: 'booked',
        appointmentId: exactAppointment.id,
        clientName: exactAppointment.clientName,
        appointmentStatus: exactAppointment.status,
      });
      continue;
    }

    if (dayBlocked.includes(time)) {
      slots.push({ time, label: formatTime12h(time), status: 'blocked' });
      continue;
    }

    if (isPastDay || (isToday && mins <= nowMinutes)) {
      slots.push({ time, label: formatTime12h(time), status: 'past' });
      continue;
    }

    let fits = endMins <= closeMins;
    if (fits && lunchStart !== null && lunchEnd !== null) {
      if (mins < lunchEnd && endMins > lunchStart) fits = false;
    }
    if (fits) {
      for (const a of barberAppointments) {
        const aStart = timeToMinutes(a.time);
        const aEnd = aStart + (a.duration || 30) + buffer;
        const reqEnd = endMins + buffer;
        if (mins < aEnd && reqEnd > aStart) {
          fits = false;
          break;
        }
      }
    }
    if (fits) {
      for (const bTime of dayBlocked) {
        const bStart = timeToMinutes(bTime);
        const bEnd = bStart + interval;
        if (mins < bEnd && endMins > bStart) {
          fits = false;
          break;
        }
      }
    }

    slots.push({
      time,
      label: formatTime12h(time),
      status: fits ? 'available' : 'unavailable',
      availableBarberIds: fits ? [barberId] : [],
    });
  }

  return {
    date: dateStr,
    barberId,
    isClosedDay,
    slots,
    availableCount: slots.filter((s) => s.status === 'available').length,
    bookedCount: barberAppointments.length,
  };
}

export function computeAggregatedDaySlots(
  data: PersistedStore,
  dateStr: string,
  durationMinutes = 30,
  barberId = 'any'
): DayAvailability {
  const activeBarbers = (data.barbers || []).filter((b) => b.active !== false);
  if (barberId && barberId !== 'any') {
    return computeBarberDaySlots(data, dateStr, barberId, durationMinutes);
  }
  if (activeBarbers.length === 0) {
    return {
      date: dateStr,
      barberId: 'any',
      isClosedDay: true,
      slots: [],
      availableCount: 0,
      bookedCount: 0,
    };
  }

  const perBarber = activeBarbers.map((b) =>
    computeBarberDaySlots(data, dateStr, b.id, durationMinutes)
  );
  const base = perBarber[0];
  const mergedSlots: TimeSlot[] = base.slots.map((slot, idx) => {
    const freeBarbers = perBarber
      .filter((pb) => pb.slots[idx]?.status === 'available')
      .map((pb) => pb.barberId);

    if (base.isClosedDay) {
      return { time: slot.time, label: slot.label, status: 'closed', availableBarberIds: [] };
    }
    if (slot.status === 'lunch') {
      return { time: slot.time, label: slot.label, status: 'lunch', availableBarberIds: [] };
    }
    if (perBarber.every((pb) => pb.slots[idx]?.status === 'past')) {
      return { time: slot.time, label: slot.label, status: 'past', availableBarberIds: [] };
    }
    if (freeBarbers.length > 0) {
      return {
        time: slot.time,
        label: slot.label,
        status: 'available',
        availableBarberIds: freeBarbers,
      };
    }
    const globalBlocked = (data.blockedSlots?.[`${dateStr}__all`] || []).includes(slot.time);
    const allBlocked =
      globalBlocked || perBarber.every((pb) => pb.slots[idx]?.status === 'blocked');
    if (allBlocked) {
      return { time: slot.time, label: slot.label, status: 'blocked', availableBarberIds: [] };
    }
    return { time: slot.time, label: slot.label, status: 'booked', availableBarberIds: [] };
  });

  const totalBooked = data.appointments.filter(
    (a) => a.date === dateStr && !isInactiveAppointmentStatus(a.status)
  ).length;

  return {
    date: dateStr,
    barberId: 'any',
    isClosedDay: base.isClosedDay,
    slots: mergedSlots,
    availableCount: mergedSlots.filter((s) => s.status === 'available').length,
    bookedCount: totalBooked,
  };
}
