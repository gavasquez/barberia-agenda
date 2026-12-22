import React, { useState } from 'react';
import { CreditCard, Plus, Save, Trash2, Wallet } from 'lucide-react';
import { useAppServices } from '../../context/AppServicesContext';
import type { BusinessConfig, PaymentAccount } from '../../domain/entities/types';

interface Props {
  business: BusinessConfig;
  paymentAccounts: PaymentAccount[];
  onChanged: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function PaymentsModule({ business, paymentAccounts, onChanged, onNotify }: Props) {
  const { configService } = useAppServices();
  const [depositEnabled, setDepositEnabled] = useState(business.depositEnabled);
  const [depositPercentage, setDepositPercentage] = useState(business.depositPercentage);
  const [depositDeadlineMinutes, setDepositDeadlineMinutes] = useState(
    business.depositDeadlineMinutes
  );
  const [depositReceiptRequired, setDepositReceiptRequired] = useState(
    Boolean(business.depositReceiptRequired)
  );

  const [newAcc, setNewAcc] = useState({
    bankName: '',
    accountType: 'Billetera digital',
    accountNumber: '',
    accountHolder: '',
    notes: '',
  });

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    await configService.updateBusiness({
      depositEnabled,
      depositPercentage: Number(depositPercentage),
      depositDeadlineMinutes: Number(depositDeadlineMinutes),
      depositReceiptRequired,
    });
    await onChanged();
    onNotify('Política de abono guardada');
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAcc.bankName.trim() || !newAcc.accountNumber.trim()) return;
    await configService.addPaymentAccount({
      bankName: newAcc.bankName.trim(),
      accountType: newAcc.accountType.trim() || 'Cuenta',
      accountNumber: newAcc.accountNumber.trim(),
      accountHolder: newAcc.accountHolder.trim(),
      notes: newAcc.notes.trim(),
    });
    setNewAcc({
      bankName: '',
      accountType: 'Billetera digital',
      accountNumber: '',
      accountHolder: '',
      notes: '',
    });
    await onChanged();
    onNotify('Cuenta agregada');
  };

  const handleToggle = async (acc: PaymentAccount) => {
    await configService.updatePaymentAccount(acc.id, { active: acc.active === false });
    await onChanged();
    onNotify('Estado de cuenta actualizado');
  };

  const handleDelete = async (id: string) => {
    await configService.deletePaymentAccount(id);
    await onChanged();
    onNotify('Cuenta eliminada');
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSavePolicy}
        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-amber-500" />
              Pre-confirmación y porcentaje de abono
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Define si las reservas requieren abono previo y qué porcentaje se cobra.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-bold text-zinc-800 dark:text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={depositEnabled}
              onChange={(e) => setDepositEnabled(e.target.checked)}
              className="w-4 h-4 accent-amber-500"
            />
            Exigir abono previo
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Porcentaje de abono (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={depositPercentage}
              onChange={(e) => setDepositPercentage(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Plazo para enviar comprobante (minutos)
            </label>
            <input
              type="number"
              min={5}
              max={1440}
              value={depositDeadlineMinutes}
              onChange={(e) => setDepositDeadlineMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 cursor-pointer">
          <input
            type="checkbox"
            checked={depositReceiptRequired}
            onChange={(e) => setDepositReceiptRequired(e.target.checked)}
            disabled={!depositEnabled}
            className="w-4 h-4 mt-0.5 accent-amber-500"
          />
          <div>
            <div className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
              Exigir imagen del comprobante de pago al pre-confirmar
            </div>
            <div className="text-[11px] text-zinc-500">
              Si está desactivado (por defecto), el cliente puede adjuntar la captura del pago de
              forma opcional.
            </div>
          </div>
        </label>

        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          Guardar política
        </button>
      </form>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-bold text-zinc-900 dark:text-white text-sm flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-amber-500" />
            Cuentas parametrizables ({paymentAccounts.length})
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Se muestran al cliente en la pantalla de pre-confirmación (Strategy:{' '}
            <code>ManualTransferStrategy</code>).
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {paymentAccounts.map((acc) => (
            <div
              key={acc.id}
              className="border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 rounded-2xl p-3.5 flex items-start justify-between gap-2"
            >
              <div>
                <div className="font-bold text-zinc-900 dark:text-white text-sm">
                  {acc.bankName}{' '}
                  <span className="text-xs font-normal text-zinc-500">· {acc.accountType}</span>
                </div>
                <div className="font-mono font-bold text-amber-600 dark:text-amber-400 text-sm mt-0.5">
                  {acc.accountNumber}
                </div>
                {acc.accountHolder && (
                  <div className="text-xs text-zinc-500">Titular: {acc.accountHolder}</div>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleToggle(acc)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    acc.active !== false
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                  }`}
                >
                  {acc.active !== false ? 'Visible' : 'Oculta'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(acc.id)}
                  className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleAddAccount}
          className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5"
        >
          <div className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
            Agregar nueva cuenta de pago
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={newAcc.bankName}
              onChange={(e) => setNewAcc({ ...newAcc, bankName: e.target.value })}
              placeholder="Banco / Billetera (ej. Nequi)"
              className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <input
              type="text"
              value={newAcc.accountType}
              onChange={(e) => setNewAcc({ ...newAcc, accountType: e.target.value })}
              placeholder="Tipo (Ahorros, Llave Bre-B...)"
              className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <input
              type="text"
              required
              value={newAcc.accountNumber}
              onChange={(e) => setNewAcc({ ...newAcc, accountNumber: e.target.value })}
              placeholder="Número de cuenta o celular"
              className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newAcc.accountHolder}
              onChange={(e) => setNewAcc({ ...newAcc, accountHolder: e.target.value })}
              placeholder="Titular"
              className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <input
              type="text"
              value={newAcc.notes}
              onChange={(e) => setNewAcc({ ...newAcc, notes: e.target.value })}
              placeholder="Instrucciones opcionales"
              className="px-3 py-2 text-sm border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 rounded-xl"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-amber-500 text-amber-400 dark:text-zinc-950 text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Agregar cuenta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
