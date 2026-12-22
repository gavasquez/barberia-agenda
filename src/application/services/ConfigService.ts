import type {
  AppConfigSnapshot,
  Barber,
  BusinessConfig,
  PaymentAccount,
  ServiceCategory,
  ServiceItem,
} from '../../domain/entities/types';
import type { IBarberRepository } from '../../domain/ports/IBarberRepository';

export class ConfigService {
  constructor(private readonly repo: IBarberRepository) {}

  getConfig(): Promise<AppConfigSnapshot> {
    return this.repo.getConfig();
  }

  updateBusiness(patch: Partial<BusinessConfig>): Promise<BusinessConfig> {
    return this.repo.updateBusiness(patch);
  }

  addBarber(input: Omit<Barber, 'id' | 'active'>): Promise<Barber> {
    return this.repo.createBarber(input);
  }

  updateBarber(id: string, patch: Partial<Barber>): Promise<Barber> {
    return this.repo.updateBarber(id, patch);
  }

  deleteBarber(id: string): Promise<void> {
    return this.repo.deleteBarber(id);
  }

  addPaymentAccount(input: Omit<PaymentAccount, 'id' | 'active'>): Promise<PaymentAccount> {
    return this.repo.createPaymentAccount(input);
  }

  updatePaymentAccount(id: string, patch: Partial<PaymentAccount>): Promise<PaymentAccount> {
    return this.repo.updatePaymentAccount(id, patch);
  }

  deletePaymentAccount(id: string): Promise<void> {
    return this.repo.deletePaymentAccount(id);
  }

  addService(input: Omit<ServiceItem, 'id' | 'active'>): Promise<ServiceItem> {
    return this.repo.createService(input);
  }

  updateService(id: string, patch: Partial<ServiceItem>): Promise<ServiceItem> {
    return this.repo.updateService(id, patch);
  }

  deleteService(id: string): Promise<void> {
    return this.repo.deleteService(id);
  }

  addServiceCategory(name: string): Promise<ServiceCategory> {
    return this.repo.createServiceCategory({ name });
  }

  updateServiceCategory(id: string, patch: Partial<ServiceCategory>): Promise<ServiceCategory> {
    return this.repo.updateServiceCategory(id, patch);
  }

  deleteServiceCategory(id: string): Promise<void> {
    return this.repo.deleteServiceCategory(id);
  }

  toggleSlotBlock(date: string, time: string, barberId: string): Promise<string[]> {
    return this.repo.toggleSlotBlock(date, time, barberId);
  }

  toggleClosedDay(date: string): Promise<boolean> {
    return this.repo.toggleClosedDay(date);
  }
}
