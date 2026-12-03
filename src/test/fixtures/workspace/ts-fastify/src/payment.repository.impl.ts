import { PaymentDataSource } from './payment.datasource.js';
import type { PaymentRepository } from './payment.repository.js';
import type { Payment, PaymentInput } from './payment.types.js';

export class PaymentRepositoryImpl implements PaymentRepository {
  constructor(private readonly dataSource = new PaymentDataSource()) {}

  async register(payment: PaymentInput): Promise<Payment> {
    return this.dataSource.insert(payment);
  }
}
