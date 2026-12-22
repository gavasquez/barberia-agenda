export interface AvailabilityUpdateEvent {
  date: string;
  barberId?: string;
  reason?: string;
  ts?: number;
}

export interface BarberNotificationEvent {
  id: string;
  type: 'upcoming_service' | 'new_booking';
  appointmentId: string;
  barberId: string;
  clientName: string;
  serviceName: string;
  date: string;
  time: string;
  code: string;
  minutesUntil?: number;
  ts?: number;
}

export interface IRealtimeClient {
  readonly connected: boolean;
  readonly socketId: string | null;
  connect(): void;
  disconnect(): void;
  holdSlot(date: string, barberId: string, time: string): void;
  releaseSlot(): void;
  subscribeBarber(barberId: string): void;
  unsubscribeBarber(barberId: string): void;
  onAvailabilityUpdate(listener: (ev: AvailabilityUpdateEvent) => void): () => void;
  onBarberNotification(listener: (ev: BarberNotificationEvent) => void): () => void;
  onConfigUpdate(listener: () => void): () => void;
  onConnectionChange(listener: (connected: boolean) => void): () => void;
}
