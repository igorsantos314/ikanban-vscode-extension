import 'account_dao.dart';
import 'payment.g.dart';
import 'payment_dao.dart';
import 'payment_repository.dart';
import 'shared.dart';

class PaymentRepositoryImpl implements PaymentRepository {
  PaymentRepositoryImpl();

  final PaymentDao _paymentDao = PaymentDao();
  final AccountDao _accountDao = AccountDao();
  final GeneratedPaymentSerializer _serializer = GeneratedPaymentSerializer();

  @override
  Future<void> register(String payment) async {
    _serializer.serialize(payment);
    await _paymentDao.insertPayment(payment);
    await _accountDao.updateBalance(payment);
    await auditPayment(payment);
  }
}
