import 'account_dao.dart';
import 'payment_dao.dart';
import 'payment_repository.dart';

class PaymentRepositoryImpl implements PaymentRepository {
  PaymentRepositoryImpl();

  final PaymentDao _paymentDao = PaymentDao();
  final AccountDao _accountDao = AccountDao();

  @override
  Future<void> register(String payment) async {
    await _paymentDao.insertPayment(payment);
    await _accountDao.updateBalance(payment);
  }
}
