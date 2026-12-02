import 'payment_repository.dart';

class RegisterPaymentUseCase {
  RegisterPaymentUseCase(this.repository);

  final PaymentRepository repository;

  Future<void> call(String payment) async {
    await repository.register(payment);
  }
}
