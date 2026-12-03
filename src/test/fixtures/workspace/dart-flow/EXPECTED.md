# Dart Code Flow Fixture — Expected Results

This document is authored by hand and is independent of the Flow Engine under
test. The JSON block is consumed by the real-provider Extension Host tests.

```json
{
  "version": 1,
  "fixture": "dart-flow",
  "root": {
    "file": "lib/payment_cubit.dart",
    "owner": "PaymentCubit",
    "name": "registerPayment",
    "qualifiedName": "PaymentCubit.registerPayment",
    "directCalls": ["call", "sharedAudit"]
  },
  "useCase": {
    "file": "lib/register_payment_use_case.dart",
    "owner": "RegisterPaymentUseCase",
    "name": "call",
    "directCalls": ["register"]
  },
  "repository": {
    "file": "lib/payment_repository.dart",
    "owner": "PaymentRepository",
    "name": "register",
    "expectedCandidates": ["PaymentRepositoryImpl.register", "AccountRepositoryImpl.register"]
  },
  "implementation": {
    "file": "lib/payment_repository_impl.dart",
    "owner": "PaymentRepositoryImpl",
    "name": "register",
    "directCalls": ["insertPayment", "updateBalance"]
  },
  "recursion": {
    "file": "lib/callback_example.dart",
    "owner": "CallbackExample",
    "name": "recursive",
    "selfCircular": true
  },
  "shared": [
    {
      "name": "sharedAudit",
      "callers": ["PaymentCubit.registerPayment", "AccountRepositoryImpl.register"]
    }
  ],
  "source": {
    "rootContains": [
      "Future<void> registerPayment(String payment) async",
      "await useCase.call(payment)",
      "await sharedAudit(payment)"
    ],
    "implementationContains": [
      "Future<void> register(String payment) async",
      "_paymentDao.insertPayment(payment)",
      "_accountDao.updateBalance(payment)"
    ]
  },
  "limitations": [
    "The provider may omit SDK calls or return additional framework calls; assertions check the expected workspace calls.",
    "AccountRepositoryImpl.register is an implementation candidate for PaymentRepository.register only when the Dart provider reports it.",
    "Call-site ranges are provider-defined and are checked for containment, not exact character offsets."
  ]
}
```
