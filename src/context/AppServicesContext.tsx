import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { EventBus } from '../application/events/EventBus';
import { BookingService } from '../application/services/BookingService';
import { ConfigService } from '../application/services/ConfigService';
import type { IPaymentGateway } from '../domain/ports/IPaymentGateway';
import type { IRealtimeClient } from '../domain/ports/IRealtimeClient';
import { WhatsAppNotificationChannel } from '../infrastructure/notifications/WhatsAppNotificationChannel';
import { ManualTransferStrategy } from '../infrastructure/payments/ManualTransferStrategy';
import { SocketRealtimeClient } from '../infrastructure/realtime/SocketRealtimeClient';
import { createRepository } from '../infrastructure/repositories/repositoryFactory';

interface AppServices {
  bookingService: BookingService;
  configService: ConfigService;
  paymentGateway: IPaymentGateway;
  whatsappChannel: WhatsAppNotificationChannel;
  realtimeClient: IRealtimeClient;
  realtimeConnected: boolean;
  eventBus: EventBus;
}

const AppServicesContext = createContext<AppServices | null>(null);

export function AppServicesProvider({ children }: { children: React.ReactNode }) {
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const core = useMemo(() => {
    const realtimeClient = new SocketRealtimeClient();
    const repo = createRepository(() => realtimeClient.socketId);
    const eventBus = new EventBus();
    const whatsappChannel = new WhatsAppNotificationChannel();
    const paymentGateway = new ManualTransferStrategy();

    eventBus.subscribe('BOOKING_CREATED', (payload) => whatsappChannel.dispatch(payload));
    eventBus.subscribe('DEPOSIT_VERIFIED', (payload) => whatsappChannel.dispatch(payload));
    eventBus.subscribe('BOOKING_CANCELLED', (payload) => whatsappChannel.dispatch(payload));

    return {
      bookingService: new BookingService(repo, eventBus),
      configService: new ConfigService(repo),
      paymentGateway,
      whatsappChannel,
      realtimeClient,
      eventBus,
    };
  }, []);

  useEffect(() => {
    core.realtimeClient.connect();
    const unsub = core.realtimeClient.onConnectionChange(setRealtimeConnected);
    return () => {
      unsub();
      core.realtimeClient.disconnect();
    };
  }, [core]);

  const value = useMemo<AppServices>(
    () => ({ ...core, realtimeConnected }),
    [core, realtimeConnected]
  );

  return <AppServicesContext.Provider value={value}>{children}</AppServicesContext.Provider>;
}

export function useAppServices(): AppServices {
  const ctx = useContext(AppServicesContext);
  if (!ctx) throw new Error('useAppServices must be used inside AppServicesProvider');
  return ctx;
}
