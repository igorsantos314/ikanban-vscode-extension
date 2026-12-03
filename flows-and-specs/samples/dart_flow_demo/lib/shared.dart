Future<void> auditPayment(String payment) async {
  await sharedAudit(payment);
}

Future<void> sharedAudit(String payment) async {
  await Future<void>.delayed(const Duration(milliseconds: 1));
}
