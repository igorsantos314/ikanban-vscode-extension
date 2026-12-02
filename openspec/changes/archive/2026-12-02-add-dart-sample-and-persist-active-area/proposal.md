# Proposal

## Why

The Code Flow Explorer currently reports "No Dart function or method could be resolved at this position" because entry resolution only asks `vscode.prepareCallHierarchy` at the exact cursor position and never uses the document-symbol fallback already required by the spec. The repository also has no user-facing Dart example, so the feature is hard to exercise. Separately, when the webview is hidden and recreated, the active product area resets to Board instead of returning to OpenSpec or Code Flow.

## What Changes

- Add a standalone Dart sample package under `samples/dart_flow_demo/` with a controller/cubit, use case, repository interface, two implementations, DAOs, shared function, recursion, async methods, same-named methods, generated file and callbacks. Include a README explaining how to open it as the workspace and where to place the cursor.
- Implement the documented entry-resolution fallback: when `prepareCallHierarchy` at the cursor returns nothing, locate the innermost Dart function, method or constructor whose range contains the cursor with `executeDocumentSymbolProvider`, then retry `prepareCallHierarchy` at that symbol's selection range.
- Distinguish "Dart extension/analysis unavailable", "cursor is not inside a function or method" and "provider returned no call hierarchy" so the user gets an actionable message instead of one ambiguous error.
- Persist the active iKanban area (`board`, `openSpec`, `codeFlow`) in webview local storage. On a webview reload/recreation, prefer an explicit host-selected area, then the persisted area, then Board.
- Stop forcing Board as the implicit area when restoring a panel; explicit commands (`Open Board`, `Open OpenSpec Explorer`, `Explore Code Flow`, `Open Code Flow Explorer`) still activate their own area and update the remembered choice.
- Do not persist the Code Flow graph/session; if the area is restored after a webview recreation, Code Flow opens in its no-entry search state, consistent with the existing session rule.
- Add unit, component and integration tests for fallback resolution, actionable diagnostics, area persistence and restore behavior. Add Dart E2E coverage that runs when the Dart extension is available and skips with a documented limitation otherwise.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `code-flow-dart-analysis`: entry-symbol resolution now uses the document-symbol fallback and reports distinct unavailable/not-inside-symbol/no-hierarchy outcomes.
- `vscode-integration`: the webview remembers and restores the last active area across reloads and panel recreation, while explicit commands keep their stated behavior.

## Impact

- **Dart analysis**: `CodeFlowService`, entry-resolution tests and Dart E2E coverage.
- **Webview/host**: `App`, `webviewHtml`, `BoardPanel`, `extension` and local-storage helpers; no protocol shape change required for area persistence.
- **Samples**: new `samples/dart_flow_demo/` Dart package and README.
- **Docs/tests**: README guidance and tests for the sample, fallback and restore behavior.
- **No changes** to YAML/board storage, the Code Flow graph model, provider command list or persistence guarantees.

## Assumptions

- Only the active area is restored, not the Code Flow graph, selection or history.
- The sample is a separate Dart package; opening `samples/dart_flow_demo` as the workspace gives the Dart extension the best analysis context.
- The Dart extension and SDK remain required for real call-hierarchy results; the sample does not replace that dependency.
- `retainContextWhenHidden` remains `false`; persistence uses webview local storage so hiding/recreating the webview does not force Board.
- Explicit area commands override the remembered area; a panel restored without an explicit area uses the remembered area.
