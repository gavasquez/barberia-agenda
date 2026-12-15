import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { BusinessConfig, DayAvailability } from '../../../domain/entities/types';
import { formatFullDate } from '../../../shared/utils/format';

interface Props {
  business: BusinessConfig;
  date: string;
  barberLabel?: string;
  dayAvailability: DayAvailability | null;
}

export function AvailabilityImageModule({
  business,
  date,
  barberLabel,
  dayAvailability,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<'story' | 'square'>('story');
  const [copied, setCopied] = useState(false);

  const availableSlots = (dayAvailability?.slots || []).filter((s) => s.status === 'available');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = format === 'story' ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#09090b');
    grad.addColorStop(0.5, '#18181b');
    grad.addColorStop(1, '#272017');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, W - 84, H - 84);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 34px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HORARIOS DISPONIBLES', W / 2, format === 'story' ? 170 : 120);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 66px Inter, sans-serif';
    ctx.fillText(business.name.toUpperCase(), W / 2, format === 'story' ? 255 : 195);

    ctx.fillStyle = '#d4d4d8';
    ctx.font = '600 32px Inter, sans-serif';
    const fullDate = formatFullDate(date);
    ctx.fillText(
      fullDate.charAt(0).toUpperCase() + fullDate.slice(1),
      W / 2,
      format === 'story' ? 320 : 250
    );

    if (barberLabel) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = '700 28px Inter, sans-serif';
      ctx.fillText(`Barbero: ${barberLabel}`, W / 2, format === 'story' ? 368 : 292);
    }

    const startY = format === 'story' ? 450 : 345;
    const allSlots = dayAvailability?.slots || [];
    const isAllPast = allSlots.length > 0 && allSlots.every((s) => s.status === 'past' || s.status === 'lunch');
    if (dayAvailability?.isClosedDay) {
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '700 44px Inter, sans-serif';
      ctx.fillText('Día cerrado', W / 2, H / 2);
    } else if (isAllPast) {
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '800 44px Inter, sans-serif';
      ctx.fillText('FECHA SIN CUPOS (PASADA)', W / 2, H / 2);
    } else if (availableSlots.length === 0) {
      ctx.fillStyle = '#fb7185';
      ctx.font = '800 48px Inter, sans-serif';
      ctx.fillText('AGENDA LLENA', W / 2, H / 2);
    } else {
      const cols = format === 'story' ? 2 : 3;
      const boxW = format === 'story' ? 420 : 290;
      const boxH = format === 'story' ? 115 : 88;
      const gapX = 30;
      const gapY = format === 'story' ? 26 : 20;
      const totalW = cols * boxW + (cols - 1) * gapX;
      const startX = (W - totalW) / 2;

      availableSlots.slice(0, format === 'story' ? 16 : 15).forEach((slot, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = startX + col * (boxW + gapX);
        const y = startY + row * (boxH + gapY);

        ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, y, boxW, boxH, 20);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${format === 'story' ? 40 : 32}px Inter, sans-serif`;
        ctx.fillText(slot.label, x + boxW / 2, y + boxH / 2 + 12);
      });
    }

    const footerY = H - 150;
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 32px Inter, sans-serif';
    ctx.fillText('AGENDA DIRECTO SIN FILAS', W / 2, footerY);

    ctx.fillStyle = '#a1a1aa';
    ctx.font = '600 26px Inter, sans-serif';
    ctx.fillText(`${business.address || ''} · ${business.instagram || ''}`, W / 2, footerY + 48);
  }, [business, date, barberLabel, dayAvailability, availableSlots, format]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `horarios-${date}-${format}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyText = async () => {
    const slotsText =
      availableSlots.length > 0
        ? availableSlots.map((s) => `• ${s.label}`).join('\n')
        : 'Agenda llena para este día';
    const text = `✂️ *${business.name}*\n📅 Cupos libres ${formatFullDate(date)}${
      barberLabel ? ` (${barberLabel})` : ''
    }:\n\n${slotsText}\n\n📲 Reserva aquí: ${window.location.origin}${window.location.pathname}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 grid md:grid-cols-2 gap-6 items-start">
      <div className="space-y-4">
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-white text-base">
            Generador automático de imagen para estados
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Descarga la imagen lista con tus cupos libres reales para WhatsApp o Instagram.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFormat('story')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              format === 'story'
                ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 border-transparent'
                : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            Estado 9:16
          </button>
          <button
            type="button"
            onClick={() => setFormat('square')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              format === 'square'
                ? 'bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 border-transparent'
                : 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            Post 1:1
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="w-full py-3 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Descargar imagen PNG
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="w-full py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Texto copiado' : 'Copiar texto con cupos para WhatsApp'}
          </button>
        </div>
      </div>

      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          className="max-h-[460px] w-auto rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-lg"
        />
      </div>
    </div>
  );
}
