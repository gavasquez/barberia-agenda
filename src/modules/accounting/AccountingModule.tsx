import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Download,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Appointment, Barber } from '../../domain/entities/types';
import { formatCOP, formatFullDate, formatTime12h } from '../../shared/utils/format';

interface AccountingReport {
  from: string;
  to: string;
  barberId: string;
  summary: {
    totalAppointments: number;
    cancelledAppointments: number;
    noShowAppointments?: number;
    completedAppointments: number;
    totalRevenue: number;
    completedRevenue: number;
    depositsCollected: number;
    pendingDeposits: number;
    remainingToCollect: number;
    averageTicket: number;
  };
  byDay: Array<{
    date: string;
    appointments: number;
    completed: number;
    depositsCollected: number;
    totalRevenue: number;
  }>;
  byBarber: Array<{
    barberId: string;
    barberName: string;
    appointments: number;
    completed: number;
    depositsCollected: number;
    totalRevenue: number;
  }>;
  byPaymentMethod: Array<{
    label: string;
    count: number;
    deposits: number;
    total: number;
  }>;
  transactions: Appointment[];
}

interface Props {
  today: string;
  barbers: Barber[];
  lockedBarberId?: string | null;
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function startOfMonth(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`;
}

export function AccountingModule({ today, barbers, lockedBarberId }: Props) {
  const { token } = useAuth();
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [barberFilter, setBarberFilter] = useState(lockedBarberId || 'all');
  const [preset, setPreset] = useState<'today' | '7d' | 'month' | 'custom'>('today');
  const [report, setReport] = useState<AccountingReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (lockedBarberId) setBarberFilter(lockedBarberId);
  }, [lockedBarberId]);

  const loadReport = useCallback(async () => {
    if (!token || token === 'static-demo-token') {
      setError('El módulo de Contabilidad requiere el backend con base de datos.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        from,
        to,
        barberId: lockedBarberId || barberFilter,
      });
      const res = await fetch(`/api/accounting?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'No se pudo cargar el reporte.');
        return;
      }
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [token, from, to, barberFilter, lockedBarberId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const applyPreset = (p: 'today' | '7d' | 'month') => {
    setPreset(p);
    if (p === 'today') {
      setFrom(today);
      setTo(today);
    } else if (p === '7d') {
      setFrom(shiftDate(today, -6));
      setTo(today);
    } else if (p === 'month') {
      setFrom(startOfMonth(today));
      setTo(today);
    }
  };

  const handleExportCSV = () => {
    if (!report) return;
    const headers = [
      'Fecha',
      'Hora',
      'Código',
      'Barbero',
      'Cliente',
      'Documento',
      'Servicio',
      'Modalidad',
      'Recargo Domicilio',
      'Estado',
      'Total',
      'Abono Pagado',
      'Saldo',
      'Cuenta/Método',
    ];
    const rows = report.transactions.map((t) => [
      t.date,
      formatTime12h(t.time),
      t.code,
      t.barberName,
      t.clientName,
      t.clientDocument || '',
      t.serviceName,
      t.serviceType === 'home' ? 'A domicilio' : 'En barbería',
      t.serviceType === 'home' ? Number(t.homeFee || 0) : 0,
      t.status,
      t.price,
      t.depositPaid ? t.depositAmount : 0,
      t.depositPaid ? t.remainingAmount : t.price,
      t.paymentAccountLabel || 'Efectivo / En sitio',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ingresos-${from}-a-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* FILTERS */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-amber-500" />
              {lockedBarberId ? 'Mis ingresos y contabilidad' : 'Contabilidad e ingresos diarios'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Control de facturación, abonos verificados y saldo por cobrar.
            </p>
          </div>
          {report && report.transactions.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel (CSV)
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-zinc-200 dark:border-zinc-700 overflow-hidden text-xs font-semibold">
            {(
              [
                ['today', 'Hoy'],
                ['7d', 'Últimos 7 días'],
                ['month', 'Este mes'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => applyPreset(key)}
                className={`px-3 py-1.5 cursor-pointer transition ${
                  preset === key
                    ? 'bg-amber-500 text-zinc-950 font-bold'
                    : 'bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-zinc-400" />
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPreset('custom');
              }}
              className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <span className="text-zinc-400">a</span>
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPreset('custom');
              }}
              className="px-2.5 py-1.5 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
          </div>

          {!lockedBarberId && (
            <select
              value={barberFilter}
              onChange={(e) => setBarberFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            >
              <option value="all">Todos los barberos</option>
              {barbers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-zinc-400">Calculando ingresos...</div>
      ) : report ? (
        <>
          {/* KPI CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-amber-500" />
                Facturación total
              </div>
              <div className="text-xl font-extrabold text-zinc-900 dark:text-white mt-1">
                {formatCOP(report.summary.totalRevenue)}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                {report.summary.totalAppointments} citas activas · Prom:{' '}
                {formatCOP(report.summary.averageTicket)}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" />
                Abonos verificados
              </div>
              <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                {formatCOP(report.summary.depositsCollected)}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                Pendientes de verificar: {formatCOP(report.summary.pendingDeposits)}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] text-amber-600 dark:text-amber-400">
                Saldo por cobrar en silla
              </div>
              <div className="text-xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                {formatCOP(report.summary.remainingToCollect)}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                Completadas: {formatCOP(report.summary.completedRevenue)}
              </div>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-amber-500" />
                Citas completadas
              </div>
              <div className="text-xl font-extrabold text-zinc-900 dark:text-white mt-1">
                {report.summary.completedAppointments}{' '}
                <span className="text-xs font-normal text-zinc-500">
                  / {report.summary.totalAppointments}
                </span>
              </div>
              <div className="text-[11px] text-rose-500 mt-0.5">
                Canceladas: {report.summary.cancelledAppointments}
                {Number(report.summary.noShowAppointments || 0) > 0
                  ? ` · No asistieron: ${report.summary.noShowAppointments}`
                  : ''}
              </div>
            </div>
          </div>

          {/* BREAKDOWNS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* BY DAY */}
            <div className="min-w-0 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
              <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-500">
                Ingresos por día
              </h4>
              {report.byDay.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">
                  Sin movimientos en este rango de fechas.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                        <th className="py-2 pr-2">Fecha</th>
                        <th className="py-2 px-2 text-center">Citas</th>
                        <th className="py-2 px-2 text-right">Abonos</th>
                        <th className="py-2 pl-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {report.byDay.map((d) => (
                        <tr key={d.date}>
                          <td className="py-2 pr-2 font-semibold text-zinc-900 dark:text-zinc-100 capitalize">
                            {formatFullDate(d.date)}
                          </td>
                          <td className="py-2 px-2 text-center text-zinc-600 dark:text-zinc-300">
                            {d.appointments}
                          </td>
                          <td className="py-2 px-2 text-right text-emerald-600 dark:text-emerald-400 font-semibold">
                            {formatCOP(d.depositsCollected)}
                          </td>
                          <td className="py-2 pl-2 text-right font-extrabold text-zinc-900 dark:text-white">
                            {formatCOP(d.totalRevenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* BY BARBER & PAYMENT METHOD */}
            <div className="space-y-4">
              {!lockedBarberId && (
                <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-500">
                    Producción por barbero
                  </h4>
                  {report.byBarber.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-2 text-center">Sin datos.</p>
                  ) : (
                    <div className="space-y-2">
                      {report.byBarber.map((b) => (
                        <div
                          key={b.barberId}
                          className="flex items-center justify-between gap-2 text-xs p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                        >
                          <div>
                            <div className="font-bold text-zinc-900 dark:text-white">
                              {b.barberName}
                            </div>
                            <div className="text-[11px] text-zinc-500">
                              {b.appointments} citas ({b.completed} completadas)
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-extrabold text-amber-600 dark:text-amber-400">
                              {formatCOP(b.totalRevenue)}
                            </div>
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                              Abonos: {formatCOP(b.depositsCollected)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4 space-y-3">
                <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-500">
                  Por método / cuenta de pago
                </h4>
                {report.byPaymentMethod.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2 text-center">Sin datos.</p>
                ) : (
                  <div className="space-y-2">
                    {report.byPaymentMethod.map((pm) => (
                      <div
                        key={pm.label}
                        className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                      >
                        <div>
                          <span className="font-bold text-zinc-900 dark:text-white">
                            {pm.label}
                          </span>{' '}
                          <span className="text-zinc-500">({pm.count} citas)</span>
                        </div>
                        <div className="text-right font-bold text-zinc-900 dark:text-zinc-100">
                          {formatCOP(pm.total)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
