# Dart Flow Demo

A standalone Dart package for exercising the iKanban **Code Flow Explorer**. It has no external dependencies.

## Open it

1. Open this folder (`samples/dart_flow_demo`) as the VS Code workspace so the Dart extension can analyze it.
2. Install the Dart extension and a Dart SDK.
3. Open `lib/payment_cubit.dart`.
4. Put the cursor on `registerPayment` or inside its body.
5. Run `iKanban: Explore Code Flow` from the Command Palette or the Dart editor context menu.

Expected path:

```text
PaymentCubit.registerPayment
  -> RegisterPaymentUseCase.call
  -> PaymentRepository.register (interface)
  -> PaymentRepositoryImpl.register (candidate)
  -> GeneratedPaymentSerializer.serialize
  -> PaymentDao.insertPayment
  -> AccountDao.updateBalance
  -> auditPayment
  -> sharedAudit
```

`AccountRepositoryImpl.register` is the second candidate for `PaymentRepository.register`. `account_repository_impl.dart` intentionally declares the same `register` method name as `PaymentRepositoryImpl`.

Try the cursor on a call such as `useCase.call(payment)` or `auditPayment(payment)`; the enclosing `registerPayment` method should be resolved. `callback_example.dart` contains a closure, a recursive method and a shared callback. `payment.g.dart` is a generated file and is hidden by the default generated-code filter.

## Verification

Run `dart analyze` in this folder when a Dart SDK is available. Verified on 2026-12-02 with `dart analyze`: `No issues found!` If the SDK is not installed, the analysis is skipped; the sample README records that limitation rather than reporting a false success.

The Dart extension and SDK are required for real call hierarchy, source ranges and implementation candidates. Without them, the Code Flow area reports that Dart analysis is unavailable and the feature does not fabricate a graph.
