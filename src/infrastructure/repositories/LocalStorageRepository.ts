import {
  isInactiveAppointmentStatus,
  type AppConfigSnapshot,
  type Appointment,
  type Barber,
  type BusinessConfig,
  type ClientLookupResult,
  type CreateAppointmentInput,
  type DayAvailability,
  type DaySummary,
  type PaymentAccount,
  type PersistedStore,
  type ServiceCategory,
  type ServiceItem,
  type ServiceModality,
} from '../../domain/entities/types';
import type { IBarberRepository } from '../../domain/ports/IBarberRepository';
import {
  calculateDepositRule,
  computeAggregatedDaySlots,
  getBogotaDateStr,
} from '../../domain/rules/availability';
import { createInitialStore } from './seedData';

const STORAGE_KEY = 'barberia_agenda_clean_v3';

export class LocalStorageRepository implements IBarberRepository {
  private read(): PersistedStore {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createInitialStore();
        this.write(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as PersistedStore;
      if (!parsed.version || parsed.version < 3) {
        const seed = createInitialStore();
        this.write(seed);
        return seed;
      }
      return parsed;
    } catch {
      return createInitialStore();
    }
  }

  private write(data: PersistedStore): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota
    }
  }

  private ensureCategories(data: PersistedStore): ServiceCategory[] {
    if (!data.serviceCategories || data.serviceCategories.length === 0) {
      const names = Array.from(
        new Set([
          ...data.services.map((s) => (s.category || '').trim()).filter(Boolean),
          'Cortes',
          'Barba',
          'Combos',
          'Tratamientos',
        ])
      );
      data.serviceCategories = names.map((name, i) => ({
        id: `cat-${i + 1}`,
        name,
        active: true,
      }));
      this.write(data);
    }
    return data.serviceCategories;
  }

  async getConfig(): Promise<AppConfigSnapshot> {
    const data = this.read();
    const serviceCategories = this.ensureCategories(data);
    return {
      business: data.business,
      barbers: data.barbers,
      paymentAccounts: data.paymentAccounts,
      services: data.services,
      serviceCategories,
      today: getBogotaDateStr(0),
    };
  }

  async updateBusiness(patch: Partial<BusinessConfig>): Promise<BusinessConfig> {
    const data = this.read();
    data.business = { ...data.business, ...patch };
    this.write(data);
    return data.business;
  }

  async createBarber(input: Omit<Barber, 'id' | 'active'>): Promise<Barber> {
    const data = this.read();
    if (!input.name.trim()) throw new Error('El nombre del barbero es obligatorio.');
    const barber: Barber = {
      ...input,
      id: `brb-${Date.now()}`,
      name: input.name.trim(),
      active: true,
    };
    data.barbers.push(barber);
    this.write(data);
    return barber;
  }

  async updateBarber(id: string, patch: Partial<Barber>): Promise<Barber> {
    const data = this.read();
    const idx = data.barbers.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Barbero no encontrado.');
    data.barbers[idx] = { ...data.barbers[idx], ...patch };
    this.write(data);
    return data.barbers[idx];
  }

  async deleteBarber(id: string): Promise<void> {
    const data = this.read();
    data.barbers = data.barbers.filter((b) => b.id !== id);
    this.write(data);
  }

  async createPaymentAccount(
    input: Omit<PaymentAccount, 'id' | 'active'>
  ): Promise<PaymentAccount> {
    const data = this.read();
    if (!input.bankName.trim() || !input.accountNumber.trim()) {
      throw new Error('Banco/método y número de cuenta son obligatorios.');
    }
    const acc: PaymentAccount = {
      ...input,
      id: `pay-${Date.now()}`,
      bankName: input.bankName.trim(),
      accountNumber: input.accountNumber.trim(),
      active: true,
    };
    data.paymentAccounts.push(acc);
    this.write(data);
    return acc;
  }

  async updatePaymentAccount(
    id: string,
    patch: Partial<PaymentAccount>
  ): Promise<PaymentAccount> {
    const data = this.read();
    const idx = data.paymentAccounts.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Cuenta no encontrada.');
    data.paymentAccounts[idx] = { ...data.paymentAccounts[idx], ...patch };
    this.write(data);
    return data.paymentAccounts[idx];
  }

  async deletePaymentAccount(id: string): Promise<void> {
    const data = this.read();
    data.paymentAccounts = data.paymentAccounts.filter((p) => p.id !== id);
    this.write(data);
  }

  async createService(input: Omit<ServiceItem, 'id' | 'active'>): Promise<ServiceItem> {
    const data = this.read();
    if (!input.name.trim()) throw new Error('El nombre del servicio es obligatorio.');
    const srv: ServiceItem = {
      ...input,
      id: `srv-${Date.now()}`,
      name: input.name.trim(),
      duration: Number(input.duration) || 30,
      price: Number(input.price) || 0,
      active: true,
    };
    data.services.push(srv);
    this.write(data);
    return srv;
  }

  async updateService(id: string, patch: Partial<ServiceItem>): Promise<ServiceItem> {
    const data = this.read();
    const idx = data.services.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Servicio no encontrado.');
    data.services[idx] = { ...data.services[idx], ...patch };
    this.write(data);
    return data.services[idx];
  }

  async deleteService(id: string): Promise<void> {
    const data = this.read();
    data.services = data.services.filter((s) => s.id !== id);
    this.write(data);
  }

  async createServiceCategory(input: { name: string }): Promise<ServiceCategory> {
    const data = this.read();
    const cats = this.ensureCategories(data);
    const name = input.name.trim();
    if (!name) throw new Error('El nombre de la categoría es obligatorio.');
    if (cats.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('Ya existe una categoría con ese nombre.');
    }
    const cat: ServiceCategory = { id: `cat-${Date.now()}`, name, active: true };
    cats.push(cat);
    this.write(data);
    return cat;
  }

  async updateServiceCategory(
    id: string,
    patch: Partial<ServiceCategory>
  ): Promise<ServiceCategory> {
    const data = this.read();
    const cats = this.ensureCategories(data);
    const idx = cats.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Categoría no encontrada.');
    const prevName = cats[idx].name;
    const nextName = patch.name?.trim() || prevName;
    if (
      nextName.toLowerCase() !== prevName.toLowerCase() &&
      cats.some((c) => c.id !== id && c.name.toLowerCase() === nextName.toLowerCase())
    ) {
      throw new Error('Ya existe otra categoría con ese nombre.');
    }
    cats[idx] = {
      ...cats[idx],
      name: nextName,
      active: typeof patch.active === 'boolean' ? patch.active : cats[idx].active,
    };
    if (nextName !== prevName) {
      data.services = data.services.map((s) =>
        s.category === prevName ? { ...s, category: nextName } : s
      );
    }
    this.write(data);
    return cats[idx];
  }

  async deleteServiceCategory(id: string): Promise<void> {
    const data = this.read();
    const cats = this.ensureCategories(data);
    data.serviceCategories = cats.filter((c) => c.id !== id);
    this.write(data);
  }

  async getDayAvailability(
    date: string,
    serviceId?: string,
    barberId = 'any',
    serviceType: ServiceModality = 'in_shop'
  ): Promise<DayAvailability> {
    const data = this.read();
    const service = data.services.find((s) => s.id === serviceId);
    const isHome = serviceType === 'home';
    const extraMins = isHome ? Math.max(0, Number(data.business.homeServiceExtraMinutes ?? 30)) : 0;
    const duration = (service ? service.duration : 30) + extraMins;
    const filteredData = isHome
      ? { ...data, barbers: data.barbers.filter((b) => b.offersHomeService !== false) }
      : data;
    return computeAggregatedDaySlots(filteredData, date, duration, barberId);
  }

  async getDaysSummary(
    daysCount: number,
    serviceId?: string,
    barberId = 'any',
    serviceType: ServiceModality = 'in_shop'
  ): Promise<DaySummary[]> {
    const data = this.read();
    const service = data.services.find((s) => s.id === serviceId);
    const isHome = serviceType === 'home';
    const extraMins = isHome ? Math.max(0, Number(data.business.homeServiceExtraMinutes ?? 30)) : 0;
    const duration = (service ? service.duration : 30) + extraMins;
    const filteredData = isHome
      ? { ...data, barbers: data.barbers.filter((b) => b.offersHomeService !== false) }
      : data;
    const result: DaySummary[] = [];
    for (let i = 0; i < daysCount; i++) {
      const dateStr = getBogotaDateStr(i);
      const info = computeAggregatedDaySlots(filteredData, dateStr, duration, barberId);
      result.push({
        date: dateStr,
        isClosedDay: info.isClosedDay,
        availableCount: info.availableCount,
        bookedCount: info.bookedCount,
      });
    }
    return result;
  }

  async getAppointments(filters?: {
    date?: string;
    barberId?: string;
    query?: string;
  }): Promise<Appointment[]> {
    const data = this.read();
    let list = [...data.appointments];
    if (filters?.date) list = list.filter((a) => a.date === filters.date);
    if (filters?.barberId && filters.barberId !== 'all') {
      list = list.filter((a) => a.barberId === filters.barberId);
    }
    if (filters?.query) {
      const q = filters.query.toLowerCase().replace(/\s+/g, '');
      list = list.filter(
        (a) =>
          a.code.toLowerCase().includes(q) ||
          a.clientPhone.replace(/\D/g, '').includes(q)
      );
    }
    list.sort((a, b) =>
      a.date !== b.date ? a.date.localeCompare(b.date) : a.time.localeCompare(b.time)
    );
    return list;
  }

  async createAppointment(input: CreateAppointmentInput): Promise<Appointment> {
    const data = this.read();
    const service = data.services.find((s) => s.id === input.serviceId);
    if (!service) throw new Error('Servicio no encontrado.');

    const isHome = input.serviceType === 'home';
    const homeAddress = isHome ? (input.homeAddress || '').trim() : '';
    if (isHome && !homeAddress) {
      throw new Error('La dirección es obligatoria para el servicio a domicilio.');
    }
    const homeFee = isHome ? Math.max(0, Number(data.business.homeServiceFee ?? 15000)) : 0;
    const extraMins = isHome ? Math.max(0, Number(data.business.homeServiceExtraMinutes ?? 30)) : 0;
    const effectiveDuration = service.duration + extraMins;
    const totalPrice = service.price + homeFee;
    const filteredData = isHome
      ? { ...data, barbers: data.barbers.filter((b) => b.offersHomeService !== false) }
      : data;

    const dayInfo = computeAggregatedDaySlots(
      filteredData,
      input.date,
      effectiveDuration,
      input.barberId
    );
    const slot = dayInfo.slots.find((s) => s.time === input.time);
    if (!slot || slot.status !== 'available') {
      throw new Error('Ese horario ya no está disponible. Por favor elige otro.');
    }

    const assignedBarberId =
      input.barberId === 'any'
        ? slot.availableBarberIds?.[0] ||
          filteredData.barbers.find((b) => b.active !== false)?.id ||
          ''
        : input.barberId;
    const barber = data.barbers.find((b) => b.id === assignedBarberId);
    const deposit = calculateDepositRule(totalPrice, data.business);

    const apt: Appointment = {
      id: `apt-${Date.now()}`,
      code: `BC-${Math.floor(100 + Math.random() * 900)}`,
      date: input.date,
      time: input.time,
      barberId: barber?.id || assignedBarberId,
      barberName: barber?.name || 'Barbero asignado',
      serviceId: service.id,
      serviceName: service.name,
      duration: effectiveDuration,
      price: totalPrice,
      serviceType: isHome ? 'home' : 'in_shop',
      homeAddress,
      homeFee,
      depositRequired: deposit.required,
      depositPercentage:
        deposit.required && input.paymentMode === 'full' ? 100 : deposit.percentage,
      depositAmount:
        deposit.required && input.paymentMode === 'full' ? totalPrice : deposit.depositAmount,
      remainingAmount:
        deposit.required && input.paymentMode === 'full' ? 0 : deposit.remainingAmount,
      depositPaid: Boolean(input.depositPaid),
      paymentAccountLabel: (input.paymentAccountLabel || '').trim(),
      paymentReference: (input.paymentReference || '').trim(),
      paymentReceiptUrl: (input.paymentReceiptUrl || '').trim(),
      clientDocumentType: (input.clientDocumentType || 'CC').trim().toUpperCase(),
      clientDocument: (input.clientDocument || '').trim().replace(/\s+/g, ''),
      clientName: input.clientName.trim(),
      clientPhone: input.clientPhone.trim(),
      notes: (input.notes || '').trim(),
      status: input.status || (deposit.required ? 'pre_confirmed' : 'confirmed'),
      createdAt: new Date().toISOString(),
    };

    data.appointments.push(apt);
    this.write(data);
    return apt;
  }

  async updateAppointment(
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
    const data = this.read();
    const idx = data.appointments.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Cita no encontrada.');
    data.appointments[idx] = { ...data.appointments[idx], ...patch };
    this.write(data);
    return data.appointments[idx];
  }

  async toggleSlotBlock(date: string, time: string, barberId: string): Promise<string[]> {
    const data = this.read();
    const key = `${date}__${barberId}`;
    if (!data.blockedSlots[key]) data.blockedSlots[key] = [];
    const idx = data.blockedSlots[key].indexOf(time);
    if (idx === -1) data.blockedSlots[key].push(time);
    else data.blockedSlots[key].splice(idx, 1);
    this.write(data);
    return data.blockedSlots[key];
  }

  async toggleClosedDay(date: string): Promise<boolean> {
    const data = this.read();
    const idx = data.closedDates.indexOf(date);
    if (idx === -1) data.closedDates.push(date);
    else data.closedDates.splice(idx, 1);
    this.write(data);
    return idx === -1;
  }

  async lookupClientByDocument(
    documentNumber: string,
    documentType?: string
  ): Promise<ClientLookupResult> {
    const clean = documentNumber.trim().replace(/\s+/g, '');
    if (!clean) return { found: false };
    const data = this.read();
    const matches = data.appointments.filter(
      (a) =>
        (a.clientDocument || '') === clean &&
        (!documentType || !a.clientDocumentType || a.clientDocumentType === documentType.toUpperCase())
    );
    if (matches.length === 0) return { found: false };
    const latest = matches[matches.length - 1];
    const active = matches.filter((a) => !isInactiveAppointmentStatus(a.status));
    return {
      found: true,
      documentType: latest.clientDocumentType || 'CC',
      documentNumber: clean,
      name: latest.clientName,
      phone: latest.clientPhone,
      totalVisits: matches.length,
      confirmedVisits: active.length,
    };
  }
}
