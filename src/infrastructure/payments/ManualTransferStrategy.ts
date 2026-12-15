import type { BusinessConfig, PaymentAccount } from '../../domain/entities/types';
import type { DepositCalculation, IPaymentGateway } from '../../domain/ports/IPaymentGateway';
import { calculateDepositRule } from '../../domain/rules/availability';
import { formatCOP } from '../../shared/utils/format';

export class ManualTransferStrategy implements IPaymentGateway {
  readonly id = 'manual_transfer';
  readonly name = 'Transferencia / Cuentas Configurables';
  readonly type = 'manual_transfer' as const;

  calculateDeposit(price: number, business: BusinessConfig): DepositCalculation {
    return calculateDepositRule(price, business);
  }

  getInstructions(accounts: PaymentAccount[], depositAmount: number): string {
    const active = accounts.filter((a) => a.active !== false);
    if (active.length === 0) {
      return `Coordina el abono de ${formatCOP(depositAmount)} directamente por WhatsApp.`;
    }
    return `Transfiere ${formatCOP(depositAmount)} a cualquiera de las ${active.length} cuentas autorizadas y envía el comprobante.`;
  }
}
