export type UserRole = 'admin' | 'barber' | 'receptionist' | 'client';
export type ServiceModality = 'in_shop' | 'home';

export type AppointmentStatus =
  | 'pre_confirmed'
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'no_show'
  | 'payment_rejected'
  | 'cancelled_by_client'
  | 'cancelled_by_barber'
  | 'cancelled';

export const INACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'cancelled',
  'cancelled_by_client',
  'cancelled_by_barber',
  'no_show',
  'payment_rejected',
];

export const CANCELLED_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'cancelled',
  'cancelled_by_client',
  'cancelled_by_barber',
];

export function isInactiveAppointmentStatus(status: AppointmentStatus): boolean {
  return INACTIVE_APPOINTMENT_STATUSES.includes(status);
}

export function isCancelledAppointmentStatus(status: AppointmentStatus): boolean {
  return CANCELLED_APPOINTMENT_STATUSES.includes(status);
}

export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  pre_confirmed: {
    label: 'Pre-confirmada',
    shortLabel: 'Pre-confirmada',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  },
  pending: {
    label: 'Pendiente',
    shortLabel: 'Pendiente',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  },
  confirmed: {
    label: 'Confirmada',
    shortLabel: 'Confirmada',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  },
  in_progress: {
    label: 'En atención',
    shortLabel: 'En atención',
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  },
  completed: {
    label: 'Completada',
    shortLabel: 'Completada',
    badgeClass: 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300',
  },
  no_show: {
    label: 'No se presentó',
    shortLabel: 'No se presentó',
    badgeClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
  },
  payment_rejected: {
    label: 'Pago rechazado',
    shortLabel: 'Pago rechazado',
    badgeClass: 'bg-red-500/15 text-red-600 dark:text-red-400',
  },
  cancelled_by_client: {
    label: 'Cancelada por el cliente',
    shortLabel: 'Cancelada (cliente)',
    badgeClass: 'bg-rose-500/15 text-rose-500',
  },
  cancelled_by_barber: {
    label: 'Cancelada por la barbería',
    shortLabel: 'Cancelada (barbería)',
    badgeClass: 'bg-rose-500/15 text-rose-500',
  },
  cancelled: {
    label: 'Cancelada',
    shortLabel: 'Cancelada',
    badgeClass: 'bg-rose-500/15 text-rose-500',
  },
};

export type SlotStatus =
  | 'available'
  | 'booked'
  | 'blocked'
  | 'lunch'
  | 'closed'
  | 'unavailable'
  | 'past';

export interface BusinessConfig {
  name: string;
  tagline: string;
  description: string;
  whatsapp: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  mapsUrl: string;
  scheduleText: string;
  instagram: string;
  facebook: string;
  tiktok: string;
  footerNote: string;
  logoUrl?: string;
  heroImageUrl: string;
  openTime: string;
  closeTime: string;
  lunchStart: string;
  lunchEnd: string;
  slotInterval: number;
  bufferMinutes?: number;
  closedWeekdays: number[];
  depositEnabled: boolean;
  depositPercentage: number;
  depositDeadlineMinutes: number;
  depositReceiptRequired?: boolean;
  homeServiceEnabled?: boolean;
  homeServiceFee?: number;
  homeServiceExtraMinutes?: number;
  adminPin: string;
}

export interface Barber {
  id: string;
  name: string;
  role: string;
  bio: string;
  avatarColor: string;
  photoUrl: string;
  whatsapp: string;
  offersHomeService?: boolean;
  active: boolean;
}

export interface PaymentAccount {
  id: string;
  bankName: string;
  accountType: string;
  accountNumber: string;
  accountHolder: string;
  notes: string;
  active: boolean;
}

export interface ServiceCategory {
  id: string;
  name: string;
  active: boolean;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  description: string;
  duration: number;
  price: number;
  active: boolean;
}

export interface Appointment {
  id: string;
  code: string;
  date: string;
  time: string;
  barberId: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  duration: number;
  price: number;
  serviceType?: ServiceModality;
  homeAddress?: string;
  homeFee?: number;
  depositRequired: boolean;
  depositPercentage: number;
  depositAmount: number;
  remainingAmount: number;
  depositPaid: boolean;
  paymentAccountLabel: string;
  paymentReference: string;
  paymentReceiptUrl?: string;
  clientDocumentType?: string;
  clientDocument?: string;
  clientName: string;
  clientPhone: string;
  notes: string;
  status: AppointmentStatus;
  createdAt: string;
}

export interface TimeSlot {
  time: string;
  label: string;
  status: SlotStatus;
  availableBarberIds?: string[];
  appointmentId?: string;
  clientName?: string;
  appointmentStatus?: AppointmentStatus;
}

export interface DayAvailability {
  date: string;
  barberId: string;
  isClosedDay: boolean;
  slots: TimeSlot[];
  availableCount: number;
  bookedCount: number;
}

export interface DaySummary {
  date: string;
  isClosedDay: boolean;
  availableCount: number;
  bookedCount: number;
}

export interface AppConfigSnapshot {
  business: BusinessConfig;
  barbers: Barber[];
  paymentAccounts: PaymentAccount[];
  services: ServiceItem[];
  serviceCategories?: ServiceCategory[];
  today: string;
}

export interface CreateAppointmentInput {
  date: string;
  time: string;
  serviceId: string;
  barberId: string;
  clientDocumentType?: string;
  clientDocument?: string;
  clientName: string;
  clientPhone: string;
  clientEmail?: string;
  notes?: string;
  paymentAccountLabel?: string;
  paymentReference?: string;
  paymentReceiptUrl?: string;
  paymentMode?: 'deposit' | 'full';
  serviceType?: ServiceModality;
  homeAddress?: string;
  status?: AppointmentStatus;
  depositPaid?: boolean;
}

export interface ClientProfile {
  id: string;
  documentType: string;
  documentNumber: string;
  name: string;
  phone: string;
  email: string;
  birthDate: string;
  address: string;
  preferredStyle: string;
  notes: string;
  totalVisits: number;
  confirmedVisits: number;
  totalSpent: number;
  lastVisitDate: string;
  preferredBarber: string;
}

export interface ClientLookupResult {
  found: boolean;
  documentType?: string;
  documentNumber?: string;
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  preferredStyle?: string;
  totalVisits?: number;
  confirmedVisits?: number;
}

export interface ClientSummary {
  phone: string;
  name: string;
  totalVisits: number;
  confirmedVisits: number;
  totalSpent: number;
  lastVisitDate: string;
  preferredBarber: string;
}

export interface PersistedStore {
  version: number;
  business: BusinessConfig;
  barbers: Barber[];
  paymentAccounts: PaymentAccount[];
  services: ServiceItem[];
  serviceCategories?: ServiceCategory[];
  appointments: Appointment[];
  blockedSlots: Record<string, string[]>;
  closedDates: string[];
}
