# Tasks

## 1. Dart sample package

- [x] 1.1 Create `samples/dart_flow_demo/pubspec.yaml`, `analysis_options.yaml` and `README.md` with no external dependencies and instructions to open the folder as the workspace, place the cursor on `PaymentCubit.registerPayment` or inside its body, and run Explore Code Flow
- [x] 1.2 Create the sample `lib/` with `payment_cubit.dart`, `register_payment_use_case.dart`, the `PaymentRepository` interface, `PaymentRepositoryImpl`, `AccountRepositoryImpl`, `PaymentDao`, `AccountDao`, a shared function, a recursive function, a callback, same-named methods and `payment.g.dart`; verify the expected call path is documented in the sample README
- [x] 1.3 Verify the sample with `dart analyze` when the Dart SDK is available; when it is not available, record the skipped verification in the sample README instead of claiming success
- [x] 1.4 Extend `src/test/codeflow.test.ts` to exercise the sample root method, a call site inside its body, direct calls, source extraction and recursive/candidate behavior; keep the Dart-extension skip path and document the pending result when unavailable

## 2. Entry resolution fallback

- [x] 2.1 Add `isAvailable()` to the language-provider port, implement it in `DartLanguageProviderAdapter`/`DartProviderApi` using `vscode.extensions.getExtension('Dart-Code.dart-code')`, and add it to the fake adapter; verify unavailable and available branches
- [x] 2.2 Add a pure `findEnclosingSymbol` helper that filters document symbols to functions, methods, abstract methods and constructors whose range contains the cursor, selects the innermost by range, and returns the symbol or undefined; verify method-name, body, call-site, nested-function and outside-symbol cases
- [x] 2.3 Update `CodeFlowService.resolveEntry` to prepare at the cursor, retry at the enclosing symbol's selection range, and classify unavailable analysis, cursor outside a symbol and no-hierarchy responses with distinct actionable messages; verify each branch with the fake adapter
- [x] 2.4 Ensure the editor command and webview search surface the new messages and offer explicit symbol search; verify the command error path and the search-first state remain usable
- [x] 2.5 Verify the fixed flow end to end against the sample when Dart is installed: cursor on the method name, cursor on a call site and cursor inside the body all resolve the intended root; record pending status when Dart is unavailable

## 3. Remembered active area

- [x] 3.1 Add `src/webview/areaPersistence.ts` with typed read/write helpers and unknown-value fallback; verify persistence, invalid values and unavailable storage
- [x] 3.2 Update `App` to resolve the initial area as explicit host area, persisted area, then Board, and to write the area on product-nav changes and `area/activated` pushes; verify the precedence and write-through tests
- [x] 3.3 Make the webview HTML and `BoardPanel` area optional so a restored panel omits `data-area` and lets the webview use the remembered area; verify `buildWebviewHtml` and the restore path
- [x] 3.4 Pass explicit areas from the extension commands (`board` for initialize/open/create-task, `openSpec` for the explorer, `codeFlow` for both Code Flow commands) so explicit commands remain authoritative and update the remembered choice; verify command/area tests
- [x] 3.5 Verify that a webview hidden and recreated while on OpenSpec or Code Flow returns to that area, and that Code Flow opens in the no-entry search state because the graph is not persisted
- [x] 3.6 Verify that running `iKanban: Open Board` while Code Flow was remembered opens Board and remembers Board for the next restore

## 4. Documentation and verification

- [x] 4.1 Update `README.md` with the sample path, how to open it, cursor placement, the remembered-area behavior and the explicit-command precedence
- [x] 4.2 Run `npm run check`, `npm run build`, the Extension Host suite and `npm run package`; confirm existing Kanban, OpenSpec, Code Flow, pagination and agent-skill behavior remains intact
- [x] 4.3 Record any Dart-extension/SDK limitation and the pending E2E result in `docs/code-flow-poc.md` or the sample README; do not simulate provider success
