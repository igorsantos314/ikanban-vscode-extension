import type { Payment, PaymentInput } from './payment.types.js';

export interface PaymentRepository {
  register(payment: PaymentInput): Promise<Payment>;
}
