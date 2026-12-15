import React, { createContext, useContext, useMemo } from 'react';
import { EventBus } from '../application/events/EventBus';
import { BookingService } from '../application/services/BookingService';
import { ConfigService } from '../application/services/ConfigService';
import type { IPaymentGateway } from '../domain/ports/IPaymentGateway';
import { WhatsAppNotificationChannel } from '../infrastructure/notifications/WhatsAppNotificationChannel';
import { ManualTransferStrategy } from '../infrastructure/payments/ManualTransferStrategy';
import { createRepository } from '../infrastructure/repositories/repositoryFactory';

interface AppServices {
  bookingService: BookingService;
  configService: ConfigService;
  paymentGateway: IPaymentGateway;
  whatsappChannel: WhatsAppNotificationChannel;
  eventBus: EventBus;
}

const AppServicesContext = createContext<AppServices | null>(null);

export function AppServicesProvider({ children }: { children: React.ReactNode }) {
  const services = useMemo<AppServices>(() => {
    const repo = createRepository();
    const eventBus = new EventBus();
    const whatsappChannel = new WhatsAppNotificationChannel();
    const paymentGateway = new ManualTransferStrategy();

    // Wire Observer/Notification channels to Domain Events
    eventBus.subscribe('BOOKING_CREATED', (payload) => whatsappChannel.dispatch(payload));
    eventBus.subscribe('DEPOSIT_VERIFIED', (payload) => whatsappChannel.dispatch(payload));
    eventBus.subscribe('BOOKING_CANCELLED', (payload) => whatsappChannel.dispatch(payload));

    return {
      bookingService: new BookingService(repo, eventBus),
      configService: new ConfigService(repo),
      paymentGateway,
      whatsappChannel,
      eventBus,
    };
  }, []);

  return <AppServicesContext.Provider value={services}>{children}</AppServicesContext.Provider>;
}

export function useAppServices(): AppServices {
  const ctx = useContext(AppServicesContext);
  if (!ctx) throw new Error('useAppServices must be used inside AppServicesProvider');
  return ctx;
}
