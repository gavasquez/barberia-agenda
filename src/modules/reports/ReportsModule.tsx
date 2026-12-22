import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BarChart3,
  Clock,
  Download,
  FileSpreadsheet,
  Printer,
  Scissors,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Barber, BusinessConfig } from '../../domain/entities/types';
import { BarberLoader } from '../../shared/components/BarberLoader';
import { formatCOP, formatFullDate, formatTime12h } from '../../shared/utils/format';

interface ExecutiveReport {
  from: string;
  to: string;
  barberId: string;
  generatedAt: string;
  summary: {
    totalAppointments: number;
    activeAppointments: number;
    completedAppointments: number;
    preConfirmedAppointments: number;
    cancelledAppointments: number;
    noShowAppointments?: number;
    completionRate: number;
    cancellationRate: number;
    totalRevenue: number;
    completedRevenue: number;
    depositsCollected: number;
    pendingDeposits: number;
    averageTicket: number;
    uniqueClients: number;
    returningClients: number;
  };
  byService: Array<{
    serviceName: string;
    count: number;
    completed: number;
    revenue: number;
    sharePct: number;
  }>;
  byBarber: Array<{
    barberId: string;
    barberName: string;
    total: number;
    active: number;
    completed: number;
    cancelled: number;
    completionRate: number;
    revenue: number;
    averageTicket: number;
  }>;
  byHour: Array<{
    time: string;
    count: number;
    revenue: number;
  }>;
  byDay: Array<{
    date: string;
    active: number;
    completed: number;
    cancelled: number;
    revenue: number;
  }>;
  byPaymentMethod: Array<{
    label: string;
    count: number;
    deposits: number;
    total: number;
  }>;
  topClients: Array<{
    clientName: string;
    clientPhone: string;
    clientDocument: string;
    visits: number;
    totalSpent: number;
  }>;
}

interface Props {
  business: BusinessConfig;
  today: string;
  barbers: Barber[];
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function ReportsModule({ business, today, barbers }: Props) {
  const { user, token } = useAuth();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [barberFilter, setBarberFilter] = useState('all');
  const [preset, setPreset] = useState<'today' | '7d' | '30d' | 'month' | 'year' | 'custom'>(
    'month'
  );
  const [report, setReport] = useState<ExecutiveReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  const loadReport = useCallback(async () => {
    if (!isAdmin) {
      setError('Acceso denegado: los reportes ejecutivos son exclusivos para administradores.');
      setLoading(false);
      return;
    }
    if (!token || token === 'static-demo-token') {
      setError('Los reportes ejecutivos requieren conexión al backend con base de datos.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ from, to, barberId: barberFilter });
      const res = await fetch(`/api/reports/executive?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'No se pudo generar el reporte ejecutivo.');
        return;
      }
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, token, from, to, barberFilter]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const applyPreset = (p: 'today' | '7d' | '30d' | 'month' | 'year') => {
    setPreset(p);
    if (p === 'today') {
      setFrom(today);
      setTo(today);
    } else if (p === '7d') {
      setFrom(shiftDate(today, -6));
      setTo(today);
    } else if (p === '30d') {
      setFrom(shiftDate(today, -29));
      setTo(today);
    } else if (p === 'month') {
      setFrom(`${today.slice(0, 7)}-01`);
      setTo(today);
    } else if (p === 'year') {
      setFrom(`${today.slice(0, 4)}-01-01`);
      setTo(today);
    }
  };

  const handleExportCSV = () => {
    if (!report) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines: string[] = [];

    lines.push([esc(`REPORTE EJECUTIVO - ${business.name}`), esc(`${from} a ${to}`)].join(','));
    lines.push('');
    lines.push(['INDICADOR', 'VALOR'].map(esc).join(','));
    lines.push(['Total citas (incl. canceladas)', report.summary.totalAppointments].map(esc).join(','));
    lines.push(['Citas activas', report.summary.activeAppointments].map(esc).join(','));
    lines.push(['Citas atendidas', report.summary.completedAppointments].map(esc).join(','));
    lines.push(['Citas canceladas', report.summary.cancelledAppointments].map(esc).join(','));
    lines.push(['No se presentaron', report.summary.noShowAppointments || 0].map(esc).join(','));
    lines.push(['Tasa cumplimiento (%)', `${report.summary.completionRate}%`].map(esc).join(','));
    lines.push(['Tasa cancelacion (%)', `${report.summary.cancellationRate}%`].map(esc).join(','));
    lines.push(['Ingresos proyectados', report.summary.totalRevenue].map(esc).join(','));
    lines.push(['Ingresos atendidos', report.summary.completedRevenue].map(esc).join(','));
    lines.push(['Abonos verificados', report.summary.depositsCollected].map(esc).join(','));
    lines.push(['Ticket promedio', report.summary.averageTicket].map(esc).join(','));
    lines.push(['Clientes unicos', report.summary.uniqueClients].map(esc).join(','));
    lines.push(['Clientes recurrentes', report.summary.returningClients].map(esc).join(','));

    lines.push('');
    lines.push(['DESEMPENO POR BARBERO'].map(esc).join(','));
    lines.push(['Barbero', 'Totales', 'Atendidas', 'Canceladas', 'Cumplimiento %', 'Facturacion', 'Ticket Promedio'].map(esc).join(','));
    for (const b of report.byBarber) {
      lines.push(
        [b.barberName, b.total, b.completed, b.cancelled, `${b.completionRate}%`, b.revenue, b.averageTicket]
          .map(esc)
          .join(',')
      );
    }

    lines.push('');
    lines.push(['RANKING DE SERVICIOS'].map(esc).join(','));
    lines.push(['Servicio', 'Cantidad', 'Atendidos', 'Ingresos', 'Participacion %'].map(esc).join(','));
    for (const s of report.byService) {
      lines.push([s.serviceName, s.count, s.completed, s.revenue, `${s.sharePct}%`].map(esc).join(','));
    }

    lines.push('');
    lines.push(['TOP CLIENTES'].map(esc).join(','));
    lines.push(['Cliente', 'Documento', 'Telefono', 'Visitas', 'Total Gastado'].map(esc).join(','));
    for (const c of report.topClients) {
      lines.push([c.clientName, c.clientDocument, c.clientPhone, c.visits, c.totalSpent].map(esc).join(','));
    }

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `reporte-gerencial-${from}-a-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isAdmin) {
    return (
      <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-6 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
        <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">
          Módulo exclusivo para Administradores
        </h3>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">
          Tu rol actual no tiene permisos para ejecutar reportes gerenciales.
        </p>
      </div>
    );
  }

  const maxHourCount = Math.max(1, ...(report?.byHour.map((h) => h.count) || [1]));

  return (
    <div className="space-y-4">
      {/* FILTERS & ACTIONS */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-amber-500" />
              Reportes Gerenciales (Solo Administrador)
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Analítica de servicios, productividad por barbero, horas pico, retención y exportación.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!report}
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel (CSV)
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 disabled:opacity-40 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / PDF
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['today', 'Hoy'],
                ['7d', '7 días'],
                ['30d', '30 días'],
                ['month', 'Este mes'],
                ['year', 'Este año'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => applyPreset(id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                  preset === id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] font-semibold text-zinc-500">Desde</label>
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setPreset('custom');
                setFrom(e.target.value);
              }}
              className="px-2.5 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label className="text-[11px] font-semibold text-zinc-500">Hasta</label>
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setPreset('custom');
                setTo(e.target.value);
              }}
              className="px-2.5 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
          </div>

          <select
            value={barberFilter}
            onChange={(e) => setBarberFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-semibold border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
          >
            <option value="all">Todos los barberos</option>
            {barbers.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-xs text-amber-600 dark:text-amber-300">
          {error}
        </div>
      )}

      {loading && !report && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <BarberLoader size="md" label="Generando reporte ejecutivo..." />
        </div>
      )}

      {report && (
        <>
          {/* PRINT HEADER */}
          <div className="hidden print:block border-b border-zinc-300 pb-3 mb-4">
            <h1 className="text-xl font-black text-zinc-900">
              Reporte Ejecutivo — {business.name}
            </h1>
            <p className="text-xs text-zinc-600">
              Periodo: {from} al {to} · Generado por Administrador
            </p>
          </div>

          {/* EXECUTIVE KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
                Ingresos del periodo
              </div>
              <div className="text-xl font-black text-zinc-900 dark:text-white mt-1">
                {formatCOP(report.summary.totalRevenue)}
              </div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                Atendido: {formatCOP(report.summary.completedRevenue)}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                <BarChart3 className="w-3.5 h-3.5 text-emerald-500" />
                Cumplimiento
              </div>
              <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {report.summary.completionRate}%
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {report.summary.completedAppointments} de {report.summary.totalAppointments} citas
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-semibold text-zinc-500">Cancelación</div>
              <div className="text-xl font-black text-rose-500 mt-1">
                {report.summary.cancellationRate}%
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {report.summary.cancelledAppointments} canceladas
                {Number(report.summary.noShowAppointments || 0) > 0
                  ? ` · ${report.summary.noShowAppointments} no asistió`
                  : ''}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] font-semibold text-zinc-500">Ticket promedio</div>
              <div className="text-xl font-black text-zinc-900 dark:text-white mt-1">
                {formatCOP(report.summary.averageTicket)}
              </div>
              <div className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                Abonos: {formatCOP(report.summary.depositsCollected)}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 col-span-2 lg:col-span-1">
              <div className="text-[11px] font-semibold text-zinc-500 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-amber-500" />
                Clientes únicos
              </div>
              <div className="text-xl font-black text-zinc-900 dark:text-white mt-1">
                {report.summary.uniqueClients}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {report.summary.returningClients} recurrentes
              </div>
            </div>
          </div>

          {/* SERVICES & BARBER PERFORMANCE */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
              <h4 className="font-bold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                <Scissors className="w-4 h-4 text-amber-500" />
                Servicios más solicitados
              </h4>
              {report.byService.length === 0 ? (
                <div className="text-xs text-zinc-500 py-6 text-center">
                  Sin datos de servicios en este rango.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {report.byService.map((s) => (
                    <div key={s.serviceName} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-zinc-900 dark:text-white">
                          {s.serviceName}
                        </span>
                        <span className="text-zinc-500">
                          {s.count} citas ·{' '}
                          <strong className="text-amber-600 dark:text-amber-400">
                            {formatCOP(s.revenue)}
                          </strong>{' '}
                          ({s.sharePct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 rounded-full"
                          style={{ width: `${Math.max(4, s.sharePct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
              <h4 className="font-bold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-500" />
                Desempeño por barbero
              </h4>
              {report.byBarber.length === 0 ? (
                <div className="text-xs text-zinc-500 py-6 text-center">
                  Sin actividad de barberos en este rango.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                        <th className="py-1.5 pr-2">Barbero</th>
                        <th className="py-1.5 px-2 text-center">Atend.</th>
                        <th className="py-1.5 px-2 text-center">Canc.</th>
                        <th className="py-1.5 px-2 text-center">Cumpl.</th>
                        <th className="py-1.5 pl-2 text-right">Facturado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                      {report.byBarber.map((b) => (
                        <tr key={b.barberId}>
                          <td className="py-2 pr-2 font-bold text-zinc-900 dark:text-white">
                            {b.barberName}
                          </td>
                          <td className="py-2 px-2 text-center text-emerald-600 dark:text-emerald-400 font-semibold">
                            {b.completed}
                          </td>
                          <td className="py-2 px-2 text-center text-rose-500">{b.cancelled}</td>
                          <td className="py-2 px-2 text-center font-semibold text-zinc-700 dark:text-zinc-300">
                            {b.completionRate}%
                          </td>
                          <td className="py-2 pl-2 text-right font-extrabold text-amber-600 dark:text-amber-400">
                            {formatCOP(b.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* PEAK HOURS & TOP CLIENTS */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
              <h4 className="font-bold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-500" />
                Horas pico de mayor demanda
              </h4>
              {report.byHour.length === 0 ? (
                <div className="text-xs text-zinc-500 py-6 text-center">
                  Sin reservas para calcular horas pico.
                </div>
              ) : (
                <div className="space-y-2">
                  {report.byHour.slice(0, 8).map((h) => {
                    const pct = Math.round((h.count / maxHourCount) * 100);
                    return (
                      <div key={h.time} className="flex items-center gap-3 text-xs">
                        <span className="w-20 font-bold text-zinc-800 dark:text-zinc-200 shrink-0">
                          {formatTime12h(h.time)}
                        </span>
                        <div className="flex-1 h-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.max(8, pct)}%` }}
                          />
                        </div>
                        <span className="w-24 text-right text-zinc-500 shrink-0">
                          <strong className="text-zinc-900 dark:text-white">{h.count}</strong> citas
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
              <h4 className="font-bold text-sm text-zinc-900 dark:text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-amber-500" />
                Top clientes del periodo
              </h4>
              {report.topClients.length === 0 ? (
                <div className="text-xs text-zinc-500 py-6 text-center">
                  Sin clientes registrados en este periodo.
                </div>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {report.topClients.map((c, idx) => (
                    <div
                      key={`${c.clientName}-${idx}`}
                      className="flex items-center justify-between text-xs border-b border-zinc-100 dark:border-zinc-800/70 pb-1.5"
                    >
                      <div>
                        <div className="font-bold text-zinc-900 dark:text-white">
                          {idx + 1}. {c.clientName}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {c.clientDocument ? `Doc: ${c.clientDocument} · ` : ''}
                          {c.clientPhone}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-extrabold text-amber-600 dark:text-amber-400">
                          {formatCOP(c.totalSpent)}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {c.visits} {c.visits === 1 ? 'visita' : 'visitas'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* DAILY SUMMARY */}
          {report.byDay.length > 0 && (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2">
              <h4 className="font-bold text-sm text-zinc-900 dark:text-white">
                Resumen diario del periodo
              </h4>
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                      <th className="py-1.5 pr-3">Fecha</th>
                      <th className="py-1.5 px-2 text-center">Activas</th>
                      <th className="py-1.5 px-2 text-center">Atendidas</th>
                      <th className="py-1.5 px-2 text-center">Canceladas</th>
                      <th className="py-1.5 pl-2 text-right">Facturación</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
                    {report.byDay.map((d) => (
                      <tr key={d.date}>
                        <td className="py-2 pr-3 font-semibold text-zinc-900 dark:text-white capitalize">
                          {formatFullDate(d.date)}
                        </td>
                        <td className="py-2 px-2 text-center">{d.active}</td>
                        <td className="py-2 px-2 text-center text-emerald-600 dark:text-emerald-400 font-semibold">
                          {d.completed}
                        </td>
                        <td className="py-2 px-2 text-center text-rose-500">{d.cancelled}</td>
                        <td className="py-2 pl-2 text-right font-extrabold text-zinc-900 dark:text-white">
                          {formatCOP(d.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
