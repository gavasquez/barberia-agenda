import type { NotificationEventType, NotificationPayload } from '../../domain/ports/INotificationChannel';

type Listener = (payload: NotificationPayload) => void | Promise<void>;

/**
 * Observer / Pub-Sub EventBus:
 * Decouples core booking use cases from side effects (WhatsApp, Email, SMS, Analytics, Webhooks).
 */
export class EventBus {
  private listeners = new Map<NotificationEventType, Set<Listener>>();

  subscribe(event: NotificationEventType, listener: Listener): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
    return () => {
      this.listeners.get(event)?.delete(listener);
    };
  }

  async publish(payload: NotificationPayload): Promise<void> {
    const set = this.listeners.get(payload.type);
    if (!set) return;
    await Promise.all([...set].map((fn) => Promise.resolve(fn(payload))));
  }
}
