import 'payment_repository.dart';
import 'shared.dart';

class AccountRepositoryImpl implements PaymentRepository {
  @override
  Future<void> register(String payment) async {
    await auditPayment(payment);
  }
}
