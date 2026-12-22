import type {
  AppConfigSnapshot,
  Appointment,
  Barber,
  BusinessConfig,
  ClientLookupResult,
  CreateAppointmentInput,
  DayAvailability,
  DaySummary,
  PaymentAccount,
  ServiceCategory,
  ServiceItem,
  ServiceModality,
} from '../entities/types';

/**
 * Repository Pattern Port:
 * Allows swapping LocalStorage, REST API, or PostgreSQL/Prisma without touching UI or Use Cases.
 */
export interface IBarberRepository {
  getConfig(): Promise<AppConfigSnapshot>;
  updateBusiness(patch: Partial<BusinessConfig>): Promise<BusinessConfig>;

  createBarber(input: Omit<Barber, 'id' | 'active'>): Promise<Barber>;
  updateBarber(id: string, patch: Partial<Barber>): Promise<Barber>;
  deleteBarber(id: string): Promise<void>;

  createPaymentAccount(input: Omit<PaymentAccount, 'id' | 'active'>): Promise<PaymentAccount>;
  updatePaymentAccount(id: string, patch: Partial<PaymentAccount>): Promise<PaymentAccount>;
  deletePaymentAccount(id: string): Promise<void>;

  createService(input: Omit<ServiceItem, 'id' | 'active'>): Promise<ServiceItem>;
  updateService(id: string, patch: Partial<ServiceItem>): Promise<ServiceItem>;
  deleteService(id: string): Promise<void>;

  createServiceCategory(input: { name: string }): Promise<ServiceCategory>;
  updateServiceCategory(id: string, patch: Partial<ServiceCategory>): Promise<ServiceCategory>;
  deleteServiceCategory(id: string): Promise<void>;

  getDayAvailability(
    date: string,
    serviceId?: string,
    barberId?: string,
    serviceType?: ServiceModality
  ): Promise<DayAvailability>;
  getDaysSummary(
    days: number,
    serviceId?: string,
    barberId?: string,
    serviceType?: ServiceModality
  ): Promise<DaySummary[]>;

  getAppointments(filters?: {
    date?: string;
    barberId?: string;
    query?: string;
  }): Promise<Appointment[]>;
  createAppointment(input: CreateAppointmentInput): Promise<Appointment>;
  updateAppointment(
    id: string,
    patch: Partial<
      Pick<
        Appointment,
        | 'status'
        | 'notes'
        | 'depositPaid'
        | 'depositPercentage'
        | 'depositAmount'
        | 'remainingAmount'
        | 'paymentReference'
        | 'paymentReceiptUrl'
      >
    >
  ): Promise<Appointment>;

  toggleSlotBlock(date: string, time: string, barberId: string): Promise<string[]>;
  toggleClosedDay(date: string): Promise<boolean>;

  lookupClientByDocument(documentNumber: string, documentType?: string): Promise<ClientLookupResult>;
}
