import type { Payment, PaymentInput } from './payment.types.js';

export function validatePayment(input: PaymentInput): Payment {
  if (input.amount <= 0) {
    throw new Error('Payment amount must be positive.');
  }
  return {
    id: 'pending',
    amount: input.amount,
    currency: input.currency,
  };
}
