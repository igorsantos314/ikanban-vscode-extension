import { PaymentController } from '@/payment.controller';
import type { Payment, PaymentInput } from '@/payment.types';

export async function consumeAliasedFlow(input: PaymentInput): Promise<Payment> {
  const controller = new PaymentController();
  return controller.registerPayment(input);
}
