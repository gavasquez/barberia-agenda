import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, BellRing, Check, Clock, Volume2, VolumeX, X } from 'lucide-react';
import type { BookingService } from '../../../application/services/BookingService';
import { isInactiveAppointmentStatus } from '../../../domain/entities/types';
import type {
  BarberNotificationEvent,
  IRealtimeClient,
} from '../../../domain/ports/IRealtimeClient';
import {
  formatTime12h,
  getBogotaDateStr,
  getBogotaNowMinutes,
  timeToMinutes,
} from '../../../domain/rules/availability';

export interface BarberAlertItem extends BarberNotificationEvent {
  read: boolean;
  receivedAt: number;
}

const LEAD_MINUTES = 15;

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = [880, 1174.66];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.35);
    });
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    // ignore autoplay restriction
  }
}

function sendBrowserNotification(title: string, body: string) {
  try {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch {
    // ignore
  }
}

export function useBarberNotifications(
  barberId: string | null | undefined,
  bookingService: BookingService,
  realtimeClient: IRealtimeClient
) {
  // barberId === 'all' listens to all barbers (for admin/receptionist); a specific ID listens only to that barber.
  const [items, setItems] = useState<BarberAlertItem[]>([]);
  const [activeBanner, setActiveBanner] = useState<BarberAlertItem | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [browserPermission, setBrowserPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  );

  const seenIdsRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const pushAlert = useCallback((ev: BarberNotificationEvent) => {
    if (seenIdsRef.current.has(ev.id)) return;
    seenIdsRef.current.add(ev.id);

    const item: BarberAlertItem = {
      ...ev,
      read: false,
      receivedAt: ev.ts || Date.now(),
    };

    setItems((prev) => [item, ...prev].slice(0, 20));
    if (ev.type === 'upcoming_service') {
      setActiveBanner(item);
    }

    if (soundEnabledRef.current) {
      playChime();
    }

    const title =
      ev.type === 'upcoming_service'
        ? `Próximo servicio en ${ev.minutesUntil ?? LEAD_MINUTES} min`
        : 'Nueva cita agendada';
    const body = `${ev.clientName} · ${ev.serviceName} (${formatTime12h(ev.time)})`;
    sendBrowserNotification(title, body);
  }, []);

  // Socket subscription
  useEffect(() => {
    if (!barberId) return;
    realtimeClient.subscribeBarber(barberId);
    const unsub = realtimeClient.onBarberNotification((ev) => {
      if (barberId === 'all' || ev.barberId === barberId) {
        pushAlert(ev);
      }
    });
    return () => {
      unsub();
      realtimeClient.unsubscribeBarber(barberId);
    };
  }, [barberId, realtimeClient, pushAlert]);

  // Client-side fallback check every 30s (also covers static mode & reconnects)
  useEffect(() => {
    if (!barberId) return;
    let cancelled = false;

    const checkToday = async () => {
      try {
        const today = getBogotaDateStr(0);
        const nowMin = getBogotaNowMinutes();
        const apts = await bookingService.listAppointments({
          date: today,
          barberId: barberId === 'all' ? undefined : barberId,
        });
        if (cancelled) return;
        for (const apt of apts) {
          if (
            isInactiveAppointmentStatus(apt.status) ||
            apt.status === 'completed' ||
            apt.status === 'in_progress'
          )
            continue;
          const diff = timeToMinutes(apt.time) - nowMin;
          if (diff > 0 && diff <= LEAD_MINUTES) {
            pushAlert({
              id: `rem-${apt.id}`,
              type: 'upcoming_service',
              appointmentId: apt.id,
              barberId: apt.barberId,
              clientName: apt.clientName,
              serviceName: apt.serviceName,
              date: apt.date,
              time: apt.time,
              code: apt.code,
              minutesUntil: diff,
            });
          }
        }
      } catch {
        // ignore
      }
    };

    checkToday();
    const timer = window.setInterval(checkToday, 30 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [barberId, bookingService, pushAlert]);

  const requestBrowserPermission = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const res = await Notification.requestPermission();
      setBrowserPermission(res);
    } catch {
      // ignore
    }
  };

  const markAllRead = () => {
    setItems((prev) => prev.map((it) => ({ ...it, read: true })));
  };

  const dismissBanner = () => setActiveBanner(null);

  const unreadCount = items.filter((i) => !i.read).length;

  return {
    items,
    unreadCount,
    activeBanner,
    soundEnabled,
    setSoundEnabled,
    browserPermission,
    requestBrowserPermission,
    markAllRead,
    dismissBanner,
  };
}

export function BarberNotificationBell({
  items,
  unreadCount,
  soundEnabled,
  onToggleSound,
  browserPermission,
  onRequestBrowserPermission,
  onMarkAllRead,
}: {
  items: BarberAlertItem[];
  unreadCount: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  browserPermission: NotificationPermission;
  onRequestBrowserPermission: () => void;
  onMarkAllRead: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open && unreadCount > 0) onMarkAllRead();
        }}
        title="Notificaciones de próximos servicios (15 min antes)"
        className={`relative px-3 py-2.5 min-h-[40px] rounded-xl cursor-pointer transition inline-flex items-center gap-1.5 text-xs font-bold border ${
          unreadCount > 0
            ? 'bg-amber-500 border-amber-400 text-zinc-950'
            : 'bg-amber-500/10 hover:bg-amber-500/20 dark:bg-zinc-800 dark:hover:bg-zinc-700 border-amber-500/30 dark:border-zinc-700 text-amber-700 dark:text-amber-300'
        }`}
      >
        {unreadCount > 0 ? <BellRing className="w-4 h-4 animate-pulse" /> : <Bell className="w-4 h-4" />}
        <span>Alertas</span>
        {unreadCount > 0 && (
          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-extrabold flex items-center justify-center">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-20 sm:top-auto sm:mt-2 sm:w-80 z-50 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-2xl p-3 space-y-2.5 text-left">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200 dark:border-zinc-800">
            <div className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              Alertas (15 min antes)
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleSound}
                title={soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}
                className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {browserPermission === 'default' && (
            <button
              type="button"
              onClick={onRequestBrowserPermission}
              className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-bold text-center cursor-pointer"
            >
              Activar notificaciones del navegador
            </button>
          )}

          {items.length === 0 ? (
            <div className="text-center py-5 text-xs text-zinc-500 dark:text-zinc-400">
              Sin alertas por ahora. Te avisaremos automáticamente 15 min antes de cada servicio.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950/80 border border-zinc-200 dark:border-zinc-800 text-xs space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        it.type === 'upcoming_service'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {it.type === 'upcoming_service'
                        ? `En ${it.minutesUntil ?? 15} min`
                        : 'Nueva cita'}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400">
                      {formatTime12h(it.time)}
                    </span>
                  </div>
                  <div className="font-bold text-zinc-900 dark:text-white">{it.clientName}</div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{it.serviceName}</div>
                </div>
              ))}
            </div>
          )}

          {items.length > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="w-full py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              Marcar todo como leído
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function BarberUpcomingBanner({
  alert,
  onDismiss,
}: {
  alert: BarberAlertItem;
  onDismiss: () => void;
}) {
  return (
    <div className="rounded-2xl bg-amber-500 text-zinc-950 p-3.5 sm:p-4 shadow-lg flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-zinc-950 text-amber-400 flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-extrabold uppercase tracking-wider">
            Próximo servicio en {alert.minutesUntil ?? 15} min · {formatTime12h(alert.time)}
          </div>
          <div className="font-extrabold text-sm sm:text-base truncate">
            {alert.clientName} — {alert.serviceName}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="px-3 py-1.5 rounded-xl bg-zinc-950 text-amber-400 text-xs font-bold shrink-0 cursor-pointer"
      >
        Entendido
      </button>
    </div>
  );
}
