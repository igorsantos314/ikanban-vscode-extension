import 'payment_repository_impl.dart';
import 'register_payment_use_case.dart';
import 'shared.dart';

class PaymentCubit {
  PaymentCubit()
      : useCase = RegisterPaymentUseCase(PaymentRepositoryImpl());

  final RegisterPaymentUseCase useCase;

  Future<void> registerPayment(String payment) async {
    await useCase.call(payment);
    await auditPayment(payment);
  }
}
