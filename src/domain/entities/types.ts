export type UserRole = 'admin' | 'barber' | 'receptionist' | 'client';

export type AppointmentStatus =
  | 'pre_confirmed'
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled';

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
