import type { Payment, PaymentInput } from './payment.types.js';

export class PaymentDataSource {
  async insert(payment: PaymentInput): Promise<Payment> {
    return {
      id: `payment-${payment.amount}`,
      amount: payment.amount,
      currency: payment.currency,
    };
  }
}
