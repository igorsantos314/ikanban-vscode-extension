# Design

## Context

See `proposal.md` for motivation and the two delta specs for behavior. Entry resolution currently lives in `CodeFlowService.resolveEntry` and calls only `LanguageProviderAdapter.prepare` at the cursor position. The Dart adapter exposes `documentSymbols`, but the service never uses it. The shared webview initializes `App.activeArea` from `document.body.dataset.area` only; `BoardPanel` creates the HTML with `area: 'board'` by default, so a recreated webview always starts on Board. Webview local storage already persists the card density layout, so it is the established pattern for surviving webview recreation.

## Goals / Non-Goals

**Goals:**

- Make cursor-based entry resolution behave as the existing spec already requires: resolve at the cursor, fall back to the innermost enclosing declaration, retry the provider there, and report distinct failures.
- Add a real Dart sample package that a user can open as the workspace and exercise immediately.
- Restore the last active area across webview hide/recreate without persisting the Code Flow graph.
- Keep explicit commands (`Open Board`, `OpenSpec`, Code Flow) authoritative.

**Non-Goals:**

- No Code Flow graph/session persistence.
- No new Dart parser, LSP client or analysis server.
- No change to provider command usage or the graph model.
- No redesign of the product navigation or panel layout.

## Decisions

### Entry resolution fallback

Add a small pure helper in the application layer:

1. Call `adapter.prepare(uri, cursor)`.
2. If it returns items, use them.
3. Otherwise call `adapter.documentSymbols(uri)`.
4. Keep only `function`, `method`, `abstractMethod` and `constructor` candidates whose `range` contains the cursor.
5. Pick the innermost candidate by smallest range (start/end ordering), which handles nested functions and callbacks where the provider exposes them.
6. Retry `adapter.prepare(uri, candidate.selectionRange.start)`.
7. Return the retried items, or throw a typed `CodeFlowUnavailableError` with an actionable message.

The helper is independent of VS Code and testable with the fake adapter. It does not synthesize a `CallHierarchyItem`; if the provider still returns nothing after retrying at the declaration, the feature reports that the provider returned no hierarchy rather than guessing.

### Distinct failure classification

Extend the adapter port with `isAvailable()` and implement it in `DartLanguageProviderAdapter` by checking the Dart extension in `DartProviderApi` (the real API uses `vscode.extensions.getExtension('Dart-Code.dart-code')`; the fake returns true/false). `CodeFlowService.resolveEntry` classifies:

- analysis unavailable: `isAvailable()` is false;
- cursor outside a Dart function/method: `prepare` empty and no enclosing document symbol;
- provider returned no hierarchy: an enclosing symbol was found but the retry returned nothing.

All three use `CodeFlowUnavailableError`, whose `userMessage` is already surfaced by the command error path. The messages include an invitation to use **Open Code Flow Explorer** for explicit symbol search.

### Dart sample package

Add `samples/dart_flow_demo/` with `pubspec.yaml`, `analysis_options.yaml`, `README.md` and `lib/` sources:

- `payment_cubit.dart` with `registerPayment()` calling a use case and a shared audit function;
- `register_payment_use_case.dart`;
- `payment_repository.dart` interface;
- `payment_repository_impl.dart` and `account_repository_impl.dart` candidates;
- `payment_dao.dart` and `account_dao.dart`;
- `shared.dart` with a function called from multiple paths;
- `callback_example.dart` with a closure and recursion;
- `payment.g.dart` as a generated-code filter target;
- same-named methods in different classes.

The README tells the user to open the sample folder as the workspace, install the Dart extension/SDK, place the cursor on `PaymentCubit.registerPayment` (or inside its body), and run **Explore Code Flow**. The sample is documentation/test material, not part of the extension runtime.

### Active-area persistence

Add `src/webview/areaPersistence.ts` with `readActiveArea()`/`writeActiveArea()` using a single `localStorage` key. The area type remains `'board' | 'openSpec' | 'codeFlow'`; unknown values fall back to `board`.

`App` resolves its initial area in this order:

1. a valid explicit `document.body.dataset.area`;
2. the persisted area;
3. `board`.

The `area/activated` push and the product-nav change handler both write the persisted area. This means a user who selects Code Flow and then hides/recreates the webview returns to Code Flow; because graph state is not persisted, Code Flow opens in its search state.

### Stop forcing Board on restore

`WebviewHtmlOptions.area` and `BoardPanel`'s constructor area become optional. `buildWebviewHtml` omits the `data-area` attribute when no explicit area is supplied, so `App` falls back to persisted storage. `BoardPanel.show`/`restore` only pass an area when a command explicitly requests one:

- `initialize`, `open`, `createTask`, and `refresh` that opens the panel use `board`;
- `openSpecExplorer` uses `openSpec`;
- `exploreCodeFlow` and `openCodeFlowExplorer` use `codeFlow`;
- serializer restore passes no area and lets the webview restore the remembered one.

Explicit commands still activate their stated area and therefore update the remembered choice. No new protocol request is needed.

### Tests

- Unit: fallback helper with cursor on a method name, inside a body, on a call site, inside a nested function, outside a symbol, with no analysis, and with a provider that still returns empty.
- Integration: `CodeFlowService.resolveEntry` with the fake adapter for each branch; `webviewHtml` omits `data-area` for restore; `App` area resolution and persistence with a fake client/localStorage.
- E2E: the new sample with the Dart extension installed; the existing suite skips when Dart is unavailable and records that limitation.
- Regression: existing Code Flow engine/router, Kanban, OpenSpec and persistence tests continue to pass.

## Risks / Trade-offs

- **Provider still empty after retry** → Report the limitation and offer search/editor; never fabricate a graph.
- **Nested symbols may not appear in Dart document symbols** → The innermost available declaration is used; the message explains when only the outer method is available.
- **Generic localStorage key** → The iKanban panel is single per workspace; if multi-panel support arrives, the key can be scoped by workspace name. The current persistence is intentionally simple.
- **Explicit command behavior** → Commands continue to override the remembered area, so `Open Board` never surprises the user by opening Code Flow.
- **Sample drift** → The sample is a small standalone package and is covered by the Dart E2E suite when available.

## Migration Plan

No data migration. Clearing webview local storage returns the default Board area. Existing panels restore the remembered area or Board on first use. No board, YAML or graph schema changes.

## Open Questions

None.
