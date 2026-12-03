# Code Flow — Multi-Language Provider Report

Date: 2026-12-03

Evidence record for `code-flow-multilanguage-providers`. It records observed
behavior and provider limitations; skipped or blocked scenarios are not
reported as passed.

## Environment

| Item | Value |
|---|---|
| VS Code Extension Host | 1.149.0 |
| Dart extension | 3.148.0 (installed in isolated test directory) |
| TypeScript/JavaScript language features | Built-in `vscode.typescript-language-features` |
| Dart SDK | 3.13.2 |
| Node.js | v24.19.0 |
| Isolated extensions directory | `.vscode-test/extensions` |

## What changed

- Added `CodeFlowLanguage` for `dart`, `typescript`, `typescriptreact`,
  `javascript` and `javascriptreact`; document `languageId` is authoritative,
  with extension fallback for `.ts`, `.mts`, `.cts`, `.tsx`, `.js`, `.mjs`,
  `.cjs` and `.jsx`.
- Added `ProviderOutcome<T>` with success, empty, partial, unsupported,
  unavailable, ambiguous, error, timeout and stale statuses. The engine unwraps
  outcomes and preserves partial/unsupported distinctions.
- Added `CompositeLanguageProviderAdapter` and a shared
  `TypeScriptLanguageProviderAdapter` over public VS Code commands.
- Preserved native `CallHierarchyItem` handles and prepared implementation
  candidates at their real declarations.
- Generalised classification (`node_modules` external, TypeScript library SDK,
  generated/declaration suffixes), source highlighting and language labels.
- Generalised invalidation to all supported source extensions and relevant
  configuration changes. Caches are invalidated per language and affected node,
  not by clearing every language.
- Updated the editor context menu, command copy, search and empty states to the
  supported language set.

## Real-provider results

Command:

```bash
npm run test:integration
```

Result:

```text
Code Flow Explorer TypeScript and JavaScript integration
[CodeFlow] TypeScript features: true
  ✔ explores a TypeScript controller flow and complete source
  ✔ resolves and expands a TypeScript repository implementation
  ✔ explores a React TypeScript component handler without claiming hook execution
  ✔ explores CommonJS functions and reports the direct audit call
  ✔ prepares a JavaScript arrow function assigned to a variable when supported
  ✔ does not fabricate a dynamic JavaScript destination
  ✔ isolates language selection across Dart, TypeScript and JavaScript
```

The run also kept the Dart suite passing: complete source, call-site/body entry
resolution, implementations, recursion and real implementation expansion.

## Evidence details

- TypeScript controller: `PaymentController.registerPayment` called
  `RegisterPaymentUseCase.execute`; complete source contained
  `this.useCase.execute(input)`.
- TypeScript implementation: `PaymentRepository` resolved
  `PaymentRepositoryImpl.register`; expansion reached `PaymentDataSource.insert`
  and source contained `this.dataSource.insert(payment)`.
- React: `CustomerForm.handleSubmit` was prepared as `typescriptreact`; source
  contained the customer creation call. No hook execution was claimed.
- JavaScript: CommonJS `add` called `log`; the source and language were
  JavaScript.
- Dynamic dispatch: `invoke` did not produce a fabricated `ping` destination.
- Cross-language: Dart, TypeScript and JavaScript roots reported the correct
  language in the same workspace.

## Commands

| Command | Result |
|---|---|
| `npm run check:types` | PASSED |
| `npm run lint` | PASSED |
| `npm run test:unit` | PASSED — 78 files / 612 tests |
| `npm run test:integration` | PASSED — 45 tests with real Dart and built-in TypeScript/JavaScript providers |

## Limitations

- Fastify route registration is a callback reference, not a direct
  call-hierarchy edge to the handler. The feature does not invent it.
- JSX rendering is not a direct function call.
- A function returned by a React hook is not evidence that the hook executes in
  the event handler.
- Dynamic JavaScript dispatch can remain unresolved; the call site is preserved
  and no destination is fabricated.
- Arrow functions or functions assigned to variables may be exposed as variable
  symbols by some provider versions; the adapter keeps the kind unknown unless
  the provider gives reliable evidence.
- The alias fixture (`alias-consumer.ts`) is present, but alias destination
  resolution is not asserted as a mandatory pass because it is provider- and
  configuration-dependent.
- Visual review and human acceptance remain outside this change and pending.

## Status

Multi-language provider and real-provider validation is complete for the
covered scenarios. Unsupported or provider-dependent relationships remain
explicit limitations. Full UI/visual validation and human acceptance remain in
later changes.
