import type { Appointment, BusinessConfig } from '../entities/types';

export type NotificationEventType =
  | 'BOOKING_CREATED'
  | 'DEPOSIT_VERIFIED'
  | 'BOOKING_REMINDER'
  | 'BOOKING_CANCELLED';

export interface NotificationPayload {
  type: NotificationEventType;
  appointment: Appointment;
  business: BusinessConfig;
}

/**
 * Observer / Channel Port for Notifications:
 * Current implementation: WhatsAppNotificationChannel.
 * Future implementations: EmailChannel, SMSChannel, WebhookChannel.
 */
export interface INotificationChannel {
  readonly id: string;
  readonly label: string;
  buildActionUrl?(payload: NotificationPayload): string;
  dispatch(payload: NotificationPayload): Promise<void>;
}
