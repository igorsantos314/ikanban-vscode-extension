import { RegisterPaymentUseCase } from './register-payment.use-case.js';
import type { Payment, PaymentInput } from './payment.types.js';

export class PaymentController {
  constructor(private readonly useCase = new RegisterPaymentUseCase()) {}

  async registerPayment(input: PaymentInput): Promise<Payment> {
    return this.useCase.execute(input);
  }
}
