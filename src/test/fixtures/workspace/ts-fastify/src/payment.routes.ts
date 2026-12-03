import { PaymentController } from './payment.controller.js';
import type { Payment, PaymentInput } from './payment.types.js';

export interface RouteRegistrar {
  post(
    path: string,
    handler: (request: { body: PaymentInput }) => Promise<Payment>,
  ): void;
}

export function registerPaymentRoutes(app: RouteRegistrar): void {
  const controller = new PaymentController();
  app.post('/payments', (request) => controller.registerPayment(request.body));
}
