# Code Flow Explorer — Step 1 proof-of-concept report

Date: 2026-12-02
VS Code baseline: `^1.147.0`

## What was verified without Dart

- The extension registers `ikanban.exploreCodeFlow` and `ikanban.openCodeFlowExplorer`, contributes the Dart-only editor context menu entry and opens the shared iKanban panel in the Code Flow area.
- The typed `codeflow/*` protocol validates start, search, expand, collapse, discard, source, context, implementations, bind, refresh, open-in-editor and dispose requests; malformed messages are rejected before any provider or filesystem call.
- The flow engine, scheduler, LRU caches, source-range validation and webview reducer are covered by unit, component and host-chain tests.
- The Extension Host suite opens the Code Flow area without a persisted session.

## Dart provider verification

The test environment does not have the Dart extension (`Dart-Code.dart-code`) or a Dart SDK installed. The end-to-end suite in `src/test/codeflow.test.ts` therefore reports three pending tests instead of simulating provider success. The extension intentionally does not fake call hierarchy, source ranges or implementation results.

The following public commands are the only integration points and are implemented behind `DartLanguageProviderAdapter`:

- `vscode.prepareCallHierarchy`
- `vscode.provideOutgoingCalls`
- `vscode.executeImplementationProvider`
- `vscode.executeDefinitionProvider`
- `vscode.executeDocumentSymbolProvider`
- `vscode.executeWorkspaceSymbolProvider`
- `vscode.executeHoverProvider`
- `vscode.workspace.openTextDocument`

## Results to record when Dart is available

Run:

```bash
npm run test:integration
```

with the Dart extension and Dart SDK installed, then record:

1. Whether `prepareCallHierarchy` resolves a method by name and from inside its body.
2. Which direct calls `provideOutgoingCalls` returns for `PaymentCubit.registerPayment()`.
3. Whether the hierarchy range covers the complete Dart method, including async bodies and named parameters.
4. Whether `executeImplementationProvider` returns both `PaymentRepositoryImpl` and `AccountRepositoryImpl` for `PaymentRepository.register`.
5. Whether recursive calls are reported with useful ranges and can be marked circular without expanding again.
6. Any provider limitations that require the **Open in Editor** fallback or a user-visible warning.

## Known limitations until that run

- Dart provider availability and range quality are environment-dependent and must not be presented as guaranteed.
- Candidate implementations are provider results, not proof of runtime binding.
- The feature never resolves DI containers or runs project code.
- A provider timeout does not cancel work inside the Dart Analysis Server; it only frees the logical request and keeps the pending promise counted until it settles.
- Source rendering uses the current VS Code document, including unsaved edits; if the provider returns a stale range, the UI reports the limitation instead of guessing.

No source was sent to an external service and no project code was executed during this proof of concept.

## Definition of Done review

| Criterion | Status | Evidence |
|---|---|---|
| Start a flow from a Dart method | Implemented; real Dart run pending | Commands, context menu, host router and `src/test/codeflow.test.ts` (pending without Dart) |
| Understand subsequent calls without manual file navigation | Implemented | Tree/graph views, details panel and incremental call loading tests |
| Expand exclusively on demand | Verified | Engine lazy-expansion and deduplication tests |
| Complete source when ranges resolve | Implemented | `SourceCodeService` tests, unsaved/CRLF/Unicode/range-fallback cases; Open in Editor fallback |
| Interfaces and candidate implementations | Implemented | Adapter/engine/router implementation tests; real Dart result pending |
| Cycles handled correctly | Verified | Self, indirect, three-node, diamond and deep-graph tests |
| Explicit memory limits | Verified | Limit tests and centralized `CODE_FLOW_LIMITS` |
| Concurrent requests controlled | Verified | Request scheduler concurrency, queue, timeout and dedupe tests |
| Stale responses do not contaminate sessions | Verified | Generation/session checks, stale reducer and disposal tests |
| Caches invalidated and disposed | Verified | LRU, invalidation, refresh and close tests |
| Tree and Graph reuse loaded data | Verified | Graph projection tests; view switch issues no provider call |
| No project code execution | Verified by design | No execution APIs; read-only adapter and request validation |
| Works without AI | Verified | No AI dependency or call |
| Relevant automated tests pass | Verified | `npm run check` and Extension Host suite; Dart E2E tests report pending |
| Existing iKanban features remain operational | Verified | Existing unit and Extension Host tests pass |
| Dart provider limitations documented | Verified | This report |
| Extensible and free of unnecessary abstractions | Implemented | `LanguageProviderAdapter` port plus pure engine |
| Central success criterion: lower cognitive effort | Addressed | Context-preserving tree/graph plus full source and breadcrumbs |

The only outstanding verification is executing the three Dart E2E tests with the Dart extension and SDK installed. They are deliberately skipped rather than simulated.

## Follow-up: sample and cursor fallback

The standalone sample is at `samples/dart_flow_demo` and was verified with `dart analyze` (`No issues found!`). Entry resolution now falls back to `executeDocumentSymbolProvider` when `prepareCallHierarchy` at the cursor returns nothing, selects the innermost enclosing function/method/constructor and retries at its selection range. The Dart E2E suite covers a method name, a call site and a body position when the Dart extension is available; without the extension those cases remain pending rather than simulated.
