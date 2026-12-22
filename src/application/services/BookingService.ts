import {
  isInactiveAppointmentStatus,
  type Appointment,
  type AppointmentStatus,
  type BusinessConfig,
  type ClientLookupResult,
  type ClientSummary,
  type CreateAppointmentInput,
  type DayAvailability,
  type DaySummary,
  type ServiceModality,
} from '../../domain/entities/types';
import type { IBarberRepository } from '../../domain/ports/IBarberRepository';
import type { EventBus } from '../events/EventBus';

export class BookingService {
  constructor(
    private readonly repo: IBarberRepository,
    private readonly eventBus: EventBus
  ) {}

  getDayAvailability(
    date: string,
    serviceId?: string,
    barberId = 'any',
    serviceType: ServiceModality = 'in_shop'
  ): Promise<DayAvailability> {
    return this.repo.getDayAvailability(date, serviceId, barberId, serviceType);
  }

  getDaysSummary(
    days = 14,
    serviceId?: string,
    barberId = 'any',
    serviceType: ServiceModality = 'in_shop'
  ): Promise<DaySummary[]> {
    return this.repo.getDaysSummary(days, serviceId, barberId, serviceType);
  }

  listAppointments(filters?: {
    date?: string;
    barberId?: string;
    query?: string;
  }): Promise<Appointment[]> {
    return this.repo.getAppointments(filters);
  }

  lookupClientByDocument(documentNumber: string, documentType?: string): Promise<ClientLookupResult> {
    return this.repo.lookupClientByDocument(documentNumber, documentType);
  }

  async createBooking(
    input: CreateAppointmentInput,
    business: BusinessConfig
  ): Promise<Appointment> {
    const appointment = await this.repo.createAppointment(input);
    await this.eventBus.publish({
      type: 'BOOKING_CREATED',
      appointment,
      business,
    });
    return appointment;
  }

  async verifyDepositAndConfirm(
    id: string,
    business: BusinessConfig,
    options?: { markFullPayment?: boolean; totalPrice?: number }
  ): Promise<Appointment> {
    const patch: Partial<
      Pick<
        Appointment,
        'status' | 'depositPaid' | 'depositPercentage' | 'depositAmount' | 'remainingAmount'
      >
    > = {
      status: 'confirmed',
      depositPaid: true,
    };
    if (options?.markFullPayment && typeof options.totalPrice === 'number') {
      patch.depositPercentage = 100;
      patch.depositAmount = options.totalPrice;
      patch.remainingAmount = 0;
    }
    const appointment = await this.repo.updateAppointment(id, patch);
    await this.eventBus.publish({
      type: 'DEPOSIT_VERIFIED',
      appointment,
      business,
    });
    return appointment;
  }

  async updateStatus(
    id: string,
    status: AppointmentStatus,
    business?: BusinessConfig
  ): Promise<Appointment> {
    const patch: Partial<Appointment> = { status };
    if (status === 'payment_rejected') {
      patch.depositPaid = false;
    }
    const appointment = await this.repo.updateAppointment(id, patch);
    if (
      business &&
      (status === 'cancelled' ||
        status === 'cancelled_by_client' ||
        status === 'cancelled_by_barber')
    ) {
      await this.eventBus.publish({
        type: 'BOOKING_CANCELLED',
        appointment,
        business,
      });
    }
    return appointment;
  }

  async rescheduleBooking(
    id: string,
    payload: { date: string; time: string; barberId?: string; notes?: string }
  ): Promise<Appointment> {
    return this.repo.updateAppointment(id, payload);
  }

  async markCompleted(id: string): Promise<Appointment> {
    return this.repo.updateAppointment(id, { status: 'completed' });
  }

  async cancelBooking(
    id: string,
    business: BusinessConfig,
    reason: 'cancelled_by_client' | 'cancelled_by_barber' | 'cancelled' = 'cancelled_by_client'
  ): Promise<Appointment> {
    return this.updateStatus(id, reason, business);
  }

  async getClientDirectory(): Promise<ClientSummary[]> {
    const all = await this.repo.getAppointments();
    const map = new Map<
      string,
      {
        phone: string;
        name: string;
        totalVisits: number;
        confirmedVisits: number;
        totalSpent: number;
        lastVisitDate: string;
        barberCounts: Record<string, number>;
      }
    >();

    for (const apt of all) {
      const key = apt.clientPhone.replace(/\D/g, '') || apt.clientName.toLowerCase();
      const existing = map.get(key) || {
        phone: apt.clientPhone,
        name: apt.clientName,
        totalVisits: 0,
        confirmedVisits: 0,
        totalSpent: 0,
        lastVisitDate: apt.date,
        barberCounts: {},
      };

      existing.name = apt.clientName;
      existing.totalVisits += 1;
      if (!isInactiveAppointmentStatus(apt.status)) {
        existing.confirmedVisits += 1;
        existing.totalSpent += apt.price || 0;
      }
      if (apt.date > existing.lastVisitDate) {
        existing.lastVisitDate = apt.date;
      }
      if (apt.barberName) {
        existing.barberCounts[apt.barberName] =
          (existing.barberCounts[apt.barberName] || 0) + 1;
      }
      map.set(key, existing);
    }

    return [...map.values()]
      .map((c) => {
        const preferredBarber =
          Object.entries(c.barberCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Sin preferencia';
        return {
          phone: c.phone,
          name: c.name,
          totalVisits: c.totalVisits,
          confirmedVisits: c.confirmedVisits,
          totalSpent: c.totalSpent,
          lastVisitDate: c.lastVisitDate,
          preferredBarber,
        };
      })
      .sort((a, b) => b.totalSpent - a.totalSpent);
  }
}
