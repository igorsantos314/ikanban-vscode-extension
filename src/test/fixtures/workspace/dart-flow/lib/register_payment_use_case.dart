import 'payment_repository.dart';
import 'payment_repository_impl.dart';

class RegisterPaymentUseCase {
  RegisterPaymentUseCase()
      : repository = PaymentRepositoryImpl();

  final PaymentRepository repository;

  Future<void> call(String payment) async {
    await repository.register(payment);
  }
}
