import { io, type Socket } from 'socket.io-client';
import type {
  AvailabilityUpdateEvent,
  BarberNotificationEvent,
  IRealtimeClient,
} from '../../domain/ports/IRealtimeClient';

/**
 * Socket.IO realtime adapter.
 * Silently stays inactive in static GitHub Pages mode (VITE_STATIC_MODE=true)
 * so there are zero console connection errors when running without a server.
 */
export class SocketRealtimeClient implements IRealtimeClient {
  private socket: Socket | null = null;
  private availabilityListeners = new Set<(ev: AvailabilityUpdateEvent) => void>();
  private barberNotificationListeners = new Set<(ev: BarberNotificationEvent) => void>();
  private configListeners = new Set<() => void>();
  private connectionListeners = new Set<(connected: boolean) => void>();
  private subscribedBarberId: string | null = null;
  private _connected = false;
  private _socketId: string | null = null;

  get connected(): boolean {
    return this._connected;
  }

  get socketId(): string | null {
    return this._socketId;
  }

  connect(): void {
    if (this.socket || import.meta.env.VITE_STATIC_MODE === 'true') return;

    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      timeout: 4000,
    });

    socket.on('connect', () => {
      this._connected = true;
      this._socketId = socket.id || null;
      if (this.subscribedBarberId) {
        socket.emit('barber:subscribe', { barberId: this.subscribedBarberId });
      }
      this.connectionListeners.forEach((fn) => fn(true));
    });

    socket.on('disconnect', () => {
      this._connected = false;
      this._socketId = null;
      this.connectionListeners.forEach((fn) => fn(false));
    });

    socket.on('availability:updated', (ev: AvailabilityUpdateEvent) => {
      this.availabilityListeners.forEach((fn) => fn(ev));
    });

    socket.on('barber:notification', (ev: BarberNotificationEvent) => {
      this.barberNotificationListeners.forEach((fn) => fn(ev));
    });

    socket.on('config:updated', () => {
      this.configListeners.forEach((fn) => fn());
    });

    this.socket = socket;
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this._connected = false;
    this._socketId = null;
  }

  holdSlot(date: string, barberId: string, time: string): void {
    if (!this._connected || !this.socket) return;
    this.socket.emit('slot:hold', { date, barberId, time });
  }

  releaseSlot(): void {
    if (!this._connected || !this.socket) return;
    this.socket.emit('slot:release');
  }

  subscribeBarber(barberId: string): void {
    this.subscribedBarberId = barberId;
    if (this._connected && this.socket) {
      this.socket.emit('barber:subscribe', { barberId });
    }
  }

  unsubscribeBarber(barberId: string): void {
    if (this.subscribedBarberId === barberId) {
      this.subscribedBarberId = null;
    }
    if (this._connected && this.socket) {
      this.socket.emit('barber:unsubscribe', { barberId });
    }
  }

  onAvailabilityUpdate(listener: (ev: AvailabilityUpdateEvent) => void): () => void {
    this.availabilityListeners.add(listener);
    return () => this.availabilityListeners.delete(listener);
  }

  onBarberNotification(listener: (ev: BarberNotificationEvent) => void): () => void {
    this.barberNotificationListeners.add(listener);
    return () => this.barberNotificationListeners.delete(listener);
  }

  onConfigUpdate(listener: () => void): () => void {
    this.configListeners.add(listener);
    return () => this.configListeners.delete(listener);
  }

  onConnectionChange(listener: (connected: boolean) => void): () => void {
    this.connectionListeners.add(listener);
    listener(this._connected);
    return () => this.connectionListeners.delete(listener);
  }
}
