import { PaymentRepositoryImpl } from './payment.repository.impl.js';
import type { PaymentRepository } from './payment.repository.js';
import type { Payment, PaymentInput } from './payment.types.js';
import { validatePayment } from './payment.validator.js';

export class RegisterPaymentUseCase {
  constructor(private readonly repository: PaymentRepository = new PaymentRepositoryImpl()) {}

  async execute(input: PaymentInput): Promise<Payment> {
    const payment = validatePayment(input);
    return this.repository.register(payment);
  }
}
