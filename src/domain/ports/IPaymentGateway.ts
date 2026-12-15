import type { BusinessConfig, PaymentAccount } from '../entities/types';

export interface DepositCalculation {
  required: boolean;
  percentage: number;
  depositAmount: number;
  remainingAmount: number;
  totalAmount: number;
}

/**
 * Strategy Pattern Port for Payment Gateways:
 * Current implementation: ManualTransferStrategy (configurable accounts + deposit %).
 * Future implementations: WompiStrategy, MercadoPagoStrategy, StripeStrategy.
 */
export interface IPaymentGateway {
  readonly id: string;
  readonly name: string;
  readonly type: 'manual_transfer' | 'online_gateway';
  calculateDeposit(price: number, business: BusinessConfig): DepositCalculation;
  getInstructions(accounts: PaymentAccount[], depositAmount: number): string;
}
