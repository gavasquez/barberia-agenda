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
} from '../../domain/entities/types';
import type { IBarberRepository } from '../../domain/ports/IBarberRepository';
import { getStoredAuthToken } from '../../context/AuthContext';
import { LocalStorageRepository } from './LocalStorageRepository';

export class HttpApiRepository implements IBarberRepository {
  private fallback = new LocalStorageRepository();
  private getSocketId?: () => string | null;

  constructor(getSocketId?: () => string | null) {
    this.getSocketId = getSocketId;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const socketId = this.getSocketId?.();
    const token = getStoredAuthToken();
    const res = await fetch(path, {
      headers: {
        'Content-Type': 'application/json',
        ...(socketId ? { 'x-socket-id': socketId } : {}),
        ...(token && token !== 'static-demo-token' ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
      ...options,
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new TypeError('API_UNAVAILABLE');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Error de comunicación con el servidor');
    }
    return data as T;
  }

  private async withFallback<T>(apiCall: () => Promise<T>, localCall: () => Promise<T>): Promise<T> {
    try {
      return await apiCall();
    } catch (err) {
      if (err instanceof TypeError) {
        return localCall();
      }
      throw err;
    }
  }

  getConfig(): Promise<AppConfigSnapshot> {
    return this.withFallback(
      () => this.request<AppConfigSnapshot>('/api/config'),
      () => this.fallback.getConfig()
    );
  }

  updateBusiness(patch: Partial<BusinessConfig>): Promise<BusinessConfig> {
    return this.withFallback(
      async () => {
        const res = await this.request<{ business: BusinessConfig }>('/api/config', {
          method: 'PUT',
          body: JSON.stringify(patch),
        });
        return res.business;
      },
      () => this.fallback.updateBusiness(patch)
    );
  }

  createBarber(input: Omit<Barber, 'id' | 'active'>): Promise<Barber> {
    return this.withFallback(
      () => this.request<Barber>('/api/barbers', { method: 'POST', body: JSON.stringify(input) }),
      () => this.fallback.createBarber(input)
    );
  }

  updateBarber(id: string, patch: Partial<Barber>): Promise<Barber> {
    return this.withFallback(
      () =>
        this.request<Barber>(`/api/barbers/${id}`, {
          method: 'PUT',
          body: JSON.stringify(patch),
        }),
      () => this.fallback.updateBarber(id, patch)
    );
  }

  deleteBarber(id: string): Promise<void> {
    return this.withFallback(
      async () => {
        await this.request(`/api/barbers/${id}`, { method: 'DELETE' });
      },
      () => this.fallback.deleteBarber(id)
    );
  }

  createPaymentAccount(input: Omit<PaymentAccount, 'id' | 'active'>): Promise<PaymentAccount> {
    return this.withFallback(
      () =>
        this.request<PaymentAccount>('/api/payment-accounts', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => this.fallback.createPaymentAccount(input)
    );
  }

  updatePaymentAccount(id: string, patch: Partial<PaymentAccount>): Promise<PaymentAccount> {
    return this.withFallback(
      () =>
        this.request<PaymentAccount>(`/api/payment-accounts/${id}`, {
          method: 'PUT',
          body: JSON.stringify(patch),
        }),
      () => this.fallback.updatePaymentAccount(id, patch)
    );
  }

  deletePaymentAccount(id: string): Promise<void> {
    return this.withFallback(
      async () => {
        await this.request(`/api/payment-accounts/${id}`, { method: 'DELETE' });
      },
      () => this.fallback.deletePaymentAccount(id)
    );
  }

  createService(input: Omit<ServiceItem, 'id' | 'active'>): Promise<ServiceItem> {
    return this.withFallback(
      () =>
        this.request<ServiceItem>('/api/services', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => this.fallback.createService(input)
    );
  }

  updateService(id: string, patch: Partial<ServiceItem>): Promise<ServiceItem> {
    return this.withFallback(
      () =>
        this.request<ServiceItem>(`/api/services/${id}`, {
          method: 'PUT',
          body: JSON.stringify(patch),
        }),
      () => this.fallback.updateService(id, patch)
    );
  }

  deleteService(id: string): Promise<void> {
    return this.withFallback(
      async () => {
        await this.request(`/api/services/${id}`, { method: 'DELETE' });
      },
      () => this.fallback.deleteService(id)
    );
  }

  createServiceCategory(input: { name: string }): Promise<ServiceCategory> {
    return this.withFallback(
      () =>
        this.request<ServiceCategory>('/api/service-categories', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => this.fallback.createServiceCategory(input)
    );
  }

  updateServiceCategory(id: string, patch: Partial<ServiceCategory>): Promise<ServiceCategory> {
    return this.withFallback(
      () =>
        this.request<ServiceCategory>(`/api/service-categories/${id}`, {
          method: 'PUT',
          body: JSON.stringify(patch),
        }),
      () => this.fallback.updateServiceCategory(id, patch)
    );
  }

  deleteServiceCategory(id: string): Promise<void> {
    return this.withFallback(
      async () => {
        await this.request(`/api/service-categories/${id}`, { method: 'DELETE' });
      },
      () => this.fallback.deleteServiceCategory(id)
    );
  }

  getDayAvailability(
    date: string,
    serviceId?: string,
    barberId = 'any',
    serviceType: ServiceModality = 'in_shop'
  ): Promise<DayAvailability> {
    const q = new URLSearchParams({ date, barberId, serviceType });
    if (serviceId) q.set('serviceId', serviceId);
    return this.withFallback(
      () => this.request<DayAvailability>(`/api/availability?${q.toString()}`),
      () => this.fallback.getDayAvailability(date, serviceId, barberId, serviceType)
    );
  }

  getDaysSummary(
    days: number,
    serviceId?: string,
    barberId = 'any',
    serviceType: ServiceModality = 'in_shop'
  ): Promise<DaySummary[]> {
    const q = new URLSearchParams({ days: String(days), barberId, serviceType });
    if (serviceId) q.set('serviceId', serviceId);
    return this.withFallback(
      async () => {
        const res = await this.request<{ days: DaySummary[] }>(
          `/api/availability/days?${q.toString()}`
        );
        return res.days;
      },
      () => this.fallback.getDaysSummary(days, serviceId, barberId, serviceType)
    );
  }

  getAppointments(filters?: {
    date?: string;
    barberId?: string;
    query?: string;
  }): Promise<Appointment[]> {
    const q = new URLSearchParams();
    if (filters?.date) q.set('date', filters.date);
    if (filters?.barberId) q.set('barberId', filters.barberId);
    if (filters?.query) q.set('query', filters.query);
    return this.withFallback(
      async () => {
        const res = await this.request<{ appointments: Appointment[] }>(
          `/api/appointments?${q.toString()}`
        );
        return res.appointments;
      },
      () => this.fallback.getAppointments(filters)
    );
  }

  createAppointment(input: CreateAppointmentInput): Promise<Appointment> {
    return this.withFallback(
      () =>
        this.request<Appointment>('/api/appointments', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      () => this.fallback.createAppointment(input)
    );
  }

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
  ): Promise<Appointment> {
    return this.withFallback(
      () =>
        this.request<Appointment>(`/api/appointments/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
        }),
      () => this.fallback.updateAppointment(id, patch)
    );
  }

  toggleSlotBlock(date: string, time: string, barberId: string): Promise<string[]> {
    return this.withFallback(
      async () => {
        const res = await this.request<{ blockedSlots: string[] }>('/api/blocks/toggle', {
          method: 'POST',
          body: JSON.stringify({ date, time, barberId }),
        });
        return res.blockedSlots;
      },
      () => this.fallback.toggleSlotBlock(date, time, barberId)
    );
  }

  toggleClosedDay(date: string): Promise<boolean> {
    return this.withFallback(
      async () => {
        const res = await this.request<{ isClosedDay: boolean }>('/api/blocks/day', {
          method: 'POST',
          body: JSON.stringify({ date }),
        });
        return res.isClosedDay;
      },
      () => this.fallback.toggleClosedDay(date)
    );
  }

  lookupClientByDocument(documentNumber: string, documentType?: string): Promise<ClientLookupResult> {
    const params = new URLSearchParams({ document: documentNumber });
    if (documentType) params.set('type', documentType);
    return this.withFallback(
      () => this.request<ClientLookupResult>(`/api/clients/lookup?${params.toString()}`),
      () => this.fallback.lookupClientByDocument(documentNumber, documentType)
    );
  }
}
