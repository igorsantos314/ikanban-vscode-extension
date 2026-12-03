class PaymentValidationException implements Exception {
  PaymentValidationException(this.message);

  final String message;

  @override
  String toString() => 'PaymentValidationException: $message';
}

class PaymentValidator {
  void validateAmount(num amount) {
    if (amount <= 0) {
      throw PaymentValidationException('Payment amount must be positive.');
    }
  }

  void validateCurrency(String currency) {
    if (currency.trim().isEmpty) {
      throw PaymentValidationException('Currency is required.');
    }
  }
}
