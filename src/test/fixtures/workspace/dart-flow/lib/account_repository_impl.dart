import 'payment_repository.dart';

class AccountRepositoryImpl implements PaymentRepository {
  @override
  Future<void> register(String payment) async {
    await sharedAudit(payment);
  }
}

Future<void> sharedAudit(String payment) async {}
