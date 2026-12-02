import 'register_payment_use_case.dart';

class PaymentCubit {
  PaymentCubit(this.useCase);

  final RegisterPaymentUseCase useCase;

  Future<void> registerPayment(String payment) async {
    await useCase.call(payment);
    await sharedAudit(payment);
  }
}

Future<void> sharedAudit(String payment) async {
  await Future<void>.delayed(const Duration(milliseconds: 1));
}
