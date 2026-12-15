import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Download, Copy, Check, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { api, formatFullDate } from '../utils/format';

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export default function AvailabilityImageGenerator({
  business,
  barbers = [],
  selectedDate,
  onDateChange,
  days,
}) {
  const [format, setFormat] = useState('story');
  const [barberId, setBarberId] = useState('any');
  const [availability, setAvailability] = useState(null);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef(null);

  const activeBarbers = barbers.filter((b) => b.active !== false);
  const selectedBarber = activeBarbers.find((b) => b.id === barberId);

  const loadAvailability = useCallback(async () => {
    try {
      const res = await api(
        `/api/availability?date=${encodeURIComponent(selectedDate)}&barberId=${encodeURIComponent(
          barberId
        )}`
      );
      setAvailability(res);
    } catch {
      setAvailability(null);
    }
  }, [selectedDate, barberId]);

  useEffect(() => {
    loadAvailability();
  }, [loadAvailability]);

  useEffect(() => {
    if (!availability || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const isStory = format === 'story';
    const W = 1080;
    const H = isStory ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#141210');
    grad.addColorStop(0.5, '#1c1917');
    grad.addColorStop(1, '#0c0a09');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W * 0.85, H * 0.1, 20, W * 0.85, H * 0.1, 460);
    glow.addColorStop(0, 'rgba(245, 158, 11, 0.22)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 36);
    ctx.stroke();

    const topY = isStory ? 120 : 85;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    drawRoundedRect(ctx, W / 2 - 240, topY, 480, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 24px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      selectedBarber ? `AGENDA · ${selectedBarber.name.toUpperCase()}` : 'HORARIOS DISPONIBLES',
      W / 2,
      topY + 37
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${isStory ? 66 : 52}px Inter, system-ui, sans-serif`;
    ctx.fillText(business.name.toUpperCase(), W / 2, topY + (isStory ? 136 : 114));

    const dateLabel = formatFullDate(selectedDate).toUpperCase();
    ctx.fillStyle = '#d6d3d1';
    ctx.font = `600 ${isStory ? 34 : 26}px Inter, system-ui, sans-serif`;
    ctx.fillText(dateLabel, W / 2, topY + (isStory ? 196 : 160));

    const visibleSlots = availability.slots.filter((s) => s.status !== 'lunch');
    const freeCount = visibleSlots.filter((s) => s.status === 'available').length;
    ctx.fillStyle = freeCount > 0 ? '#34d399' : '#fb7185';
    ctx.font = `700 ${isStory ? 28 : 23}px Inter, system-ui, sans-serif`;
    ctx.fillText(
      availability.isClosedDay
        ? 'CERRADO ESTE DÍA'
        : freeCount > 0
        ? `${freeCount} CUPOS LIBRES`
        : 'AGENDA LLENA',
      W / 2,
      topY + (isStory ? 250 : 204)
    );

    const gridTop = topY + (isStory ? 305 : 238);
    const cols = isStory ? 3 : 4;
    const padX = 84;
    const gapX = 20;
    const gapY = isStory ? 22 : 16;
    const cellW = (W - padX * 2 - gapX * (cols - 1)) / cols;
    const cellH = isStory ? 96 : 74;

    if (!availability.isClosedDay) {
      visibleSlots.slice(0, isStory ? 24 : 20).forEach((slot, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = padX + col * (cellW + gapX);
        const y = gridTop + row * (cellH + gapY);
        const isFree = slot.status === 'available';

        ctx.fillStyle = isFree ? 'rgba(16, 185, 129, 0.16)' : 'rgba(255, 255, 255, 0.04)';
        drawRoundedRect(ctx, x, y, cellW, cellH, 18);
        ctx.fill();

        ctx.strokeStyle = isFree ? 'rgba(52, 211, 153, 0.65)' : 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = isFree ? 2.5 : 1.5;
        drawRoundedRect(ctx, x, y, cellW, cellH, 18);
        ctx.stroke();

        ctx.fillStyle = isFree ? '#ffffff' : '#57534e';
        ctx.font = `700 ${isStory ? 30 : 25}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(slot.label, x + cellW / 2, y + (isStory ? 44 : 35));

        ctx.fillStyle = isFree ? '#34d399' : '#78716c';
        ctx.font = `700 ${isStory ? 19 : 16}px Inter, system-ui, sans-serif`;
        ctx.fillText(isFree ? 'DISPONIBLE' : 'OCUPADO', x + cellW / 2, y + (isStory ? 75 : 59));
      });
    }

    const footerY = H - (isStory ? 250 : 175);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    drawRoundedRect(ctx, 84, footerY, W - 168, isStory ? 155 : 105, 24);
    ctx.fill();

    ctx.fillStyle = '#fbbf24';
    ctx.font = `800 ${isStory ? 30 : 25}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      business.depositEnabled && business.depositPercentage > 0
        ? `RESERVA EN LÍNEA CON ${business.depositPercentage}% DE ABONO`
        : 'RESERVA EN LÍNEA SIN ESPERAR RESPUESTA',
      W / 2,
      footerY + (isStory ? 58 : 44)
    );

    ctx.fillStyle = '#e7e5e4';
    ctx.font = `500 ${isStory ? 26 : 22}px Inter, system-ui, sans-serif`;
    ctx.fillText(
      `WhatsApp: +${business.whatsapp}  ·  ${business.address}`,
      W / 2,
      footerY + (isStory ? 108 : 80)
    );
  }, [availability, business, format, selectedDate, selectedBarber]);

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `cupos-${selectedDate}-${format}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const handleCopyText = async () => {
    if (!availability) return;
    const freeSlots = availability.slots.filter((s) => s.status === 'available');
    const lines = [
      `*${business.name}* — Horarios disponibles${selectedBarber ? ` (${selectedBarber.name})` : ''}`,
      `Fecha: ${formatFullDate(selectedDate)}`,
      '',
      ...(freeSlots.length > 0
        ? freeSlots.map((s) => `- ${s.label} (Disponible)`)
        : ['Agenda llena para este día']),
      '',
      `Agenda tu cupo directo aquí: ${window.location.href}`,
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900">
        <div className="font-bold text-sm mb-1 flex items-center gap-1.5">
          <ImageIcon className="w-4 h-4 text-amber-700" />
          Generador automático para Estados de WhatsApp e Instagram
        </div>
        <p className="text-amber-800/90">
          Genera la imagen con los cupos reales de toda la barbería o de un barbero específico, lista
          para descargar y subir a estados.
        </p>
      </div>

      <div className="bg-white border border-stone-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-stone-300 rounded-xl bg-white"
          >
            {days.map((d) => (
              <option key={d.date} value={d.date}>
                {formatFullDate(d.date)}
              </option>
            ))}
          </select>

          <select
            value={barberId}
            onChange={(e) => setBarberId(e.target.value)}
            className="px-3 py-2 text-xs font-semibold border border-stone-300 rounded-xl bg-white"
          >
            <option value="any">Todos los barberos</option>
            {activeBarbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-stone-200 p-0.5 bg-stone-100 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFormat('story')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                format === 'story' ? 'bg-stone-900 text-white' : 'text-stone-600'
              }`}
            >
              Estado 9:16
            </button>
            <button
              type="button"
              onClick={() => setFormat('square')}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                format === 'square' ? 'bg-stone-900 text-white' : 'text-stone-600'
              }`}
            >
              Cuadrada 1:1
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAvailability}
            className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 cursor-pointer"
            title="Actualizar cupos"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="px-3 py-2 rounded-xl border border-stone-300 hover:bg-stone-50 text-stone-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copiado' : 'Copiar texto'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Descargar PNG
          </button>
        </div>
      </div>

      <div className="bg-stone-200/70 rounded-2xl p-4 flex justify-center">
        <canvas
          ref={canvasRef}
          className={`rounded-2xl shadow-xl border border-stone-300 max-w-full h-auto ${
            format === 'story' ? 'max-h-[540px]' : 'max-h-[440px]'
          }`}
        />
      </div>
    </div>
  );
}
