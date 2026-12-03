# Code Flow Manual Acceptance Guide

## Representative feature

Use the Dart fixture flow:

`PaymentCubit.registerPayment() → RegisterPaymentUseCase.call() → PaymentRepository.register() → PaymentRepositoryImpl.register() → PaymentDao.insertPayment()`

A real project with an entry point, business validation, an interface, a
concrete implementation and persistence may be used instead.

## Steps

1. Open the Dart fixture workspace or a representative project in VS Code.
2. Run `iKanban: Open Code Flow Explorer`.
3. In the project panel, expand `dart-flow`, `lib`, select `payment_cubit.dart`.
4. Select `registerPayment` and read its complete source.
5. Select `Explore Calls` and inspect the direct calls.
6. Expand `RegisterPaymentUseCase.call`.
7. Find implementations for `PaymentRepository.register` and select `PaymentRepositoryImpl`.
8. Expand the implementation and inspect the persistence method.
9. Use breadcrumbs and Back/Forward to return to the Cubit.
10. Pin at least three related functions and open Reading Mode.
11. Switch to Graph Mode, use Fit to View and Center Selected.
12. Enter and exit Focus Mode.

## Evaluation form

Score each dimension from 1 (very poor) to 5 (excellent):

| Dimension | Score | Notes |
|---|---:|---|
| Ease of locating the entry point | | |
| Ease of following calls | | |
| Ease of resolving dependencies/interfaces | | |
| Source code readability | | |
| Preservation of exploration context | | |
| Amount of simultaneous information | | |
| Need to open external source files | | |
| Need to ask an AI for explanations | | |
| Confidence in displayed relationships | | |
| Visual comfort | | |
| Confidence when modifying the feature | | |

Initial target: at least 4 in navigation, readability, confidence and visual
comfort.

## Status

**PENDING HUMAN REVIEW.** The agent has not assigned scores or approved this
session.
