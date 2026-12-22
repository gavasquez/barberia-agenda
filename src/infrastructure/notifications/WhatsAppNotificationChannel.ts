import type {
  INotificationChannel,
  NotificationPayload,
} from '../../domain/ports/INotificationChannel';
import {
  buildWhatsAppUrl,
  formatCOP,
  formatFullDate,
  formatTime12h,
} from '../../shared/utils/format';

export class WhatsAppNotificationChannel implements INotificationChannel {
  readonly id = 'whatsapp';
  readonly label = 'WhatsApp';

  buildActionUrl(payload: NotificationPayload): string {
    const { appointment: apt, business, type } = payload;

    const homeLine =
      apt.serviceType === 'home'
        ? `\n• Modalidad: A domicilio${apt.homeAddress ? `\n• Dirección: ${apt.homeAddress}` : ''}`
        : '';

    if (type === 'BOOKING_CREATED') {
      const text = apt.depositRequired
        ? `Hola *${business.name}*, acabo de pre-confirmar mi cita (${apt.code}):\n• Cliente: ${apt.clientName}\n• Servicio: ${apt.serviceName}${homeLine}\n• Barbero: ${apt.barberName}\n• Fecha: ${formatFullDate(apt.date)} - ${formatTime12h(apt.time)}\n• Total: ${formatCOP(apt.price)}\n• Abono (${apt.depositPercentage}%): ${formatCOP(apt.depositAmount)}${apt.paymentAccountLabel ? ` vía ${apt.paymentAccountLabel}` : ''}${apt.paymentReference ? `\n• Referencia: ${apt.paymentReference}` : ''}\nAdjunto el comprobante de pago.`
        : `Hola *${business.name}*, acabo de agendar mi cita (${apt.code}):\n• Cliente: ${apt.clientName}\n• Servicio: ${apt.serviceName}${homeLine}\n• Barbero: ${apt.barberName}\n• Fecha: ${formatFullDate(apt.date)} - ${formatTime12h(apt.time)}\n• Total: ${formatCOP(apt.price)}`;
      return buildWhatsAppUrl(business.whatsapp, text);
    }

    if (type === 'DEPOSIT_VERIFIED') {
      return buildWhatsAppUrl(
        apt.clientPhone,
        `Hola ${apt.clientName}, tu abono de ${formatCOP(apt.depositAmount)} fue verificado. Tu cita (${apt.code}) en *${business.name}* está 100% CONFIRMADA para el ${formatFullDate(apt.date)} a las *${formatTime12h(apt.time)}* con ${apt.barberName}. ¡Te esperamos!`
      );
    }

    const reminderText =
      apt.status === 'pre_confirmed'
        ? `Hola ${apt.clientName}, recibimos tu pre-reserva (${apt.code}) en *${business.name}* para el ${formatFullDate(apt.date)} a las *${formatTime12h(apt.time)}* con ${apt.barberName}. Recuerda enviarnos el comprobante del abono de *${formatCOP(apt.depositAmount)}* para confirmar tu cupo.`
        : `Hola ${apt.clientName}, te recordamos tu cita confirmada en *${business.name}* el ${formatFullDate(apt.date)} a las *${formatTime12h(apt.time)}* con ${apt.barberName} (${apt.serviceName}). ¡Te esperamos!`;

    return buildWhatsAppUrl(apt.clientPhone, reminderText);
  }

  async dispatch(_payload: NotificationPayload): Promise<void> {
    // Future: trigger WhatsApp Cloud API / Twilio / Webhook automatically here.
  }
}
