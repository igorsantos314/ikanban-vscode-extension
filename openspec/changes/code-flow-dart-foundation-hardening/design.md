# Design

## Context

See `proposal.md` for motivation. The current implementation is a Dart-only pipeline: `CodeFlowService` gates on the Dart extension, `DartLanguageProviderAdapter` maps public VS Code results into `ProviderSymbol`, `FlowEngine` owns the session graph, and `FlowDetails`/`FlowTree`/`FlowGraph` project it in the webview. The current suite is mostly fake-provider based; the real Dart suite skips when `Dart-Code.dart-code` is absent, and the local `.vscode-test` download contains only VS Code's built-in Dart grammar, not the Dart extension or SDK.

The design below changes only the foundation. Multi-language adapters, the project explorer, reading mode and the full acceptance harness are separate changes.

## Goals / Non-Goals

**Goals:**

- Make the real Dart provider path reproducible and observable.
- Preserve native `CallHierarchyItem` instances for every provider request that needs them.
- Make symbol identity and source extraction correct in the presence of call sites, shared symbols and edits.
- Make tree and graph projections truthful for cycles, shared paths and candidates.
- Add bounded diagnostics that can prove where an interaction lost information.

**Non-Goals:**

- TypeScript, JavaScript, TSX, JSX, project navigation, reading mode and focus mode.
- A custom workspace index, runtime tracing, DI-container resolution or endpoint inference.
- Persisting Code Flow sessions across webview recreation.
- Changing iKanban board or OpenSpec behavior.

## Decisions

### 1. Diagnostics as a typed, injected event sink

Add an application-level diagnostics contract with a bounded ring buffer (configurable, initially 500 events) and an optional mirror to the existing `iKanban` output channel. Events are typed records, not free-form strings. `FlowEngine`, `SourceCodeService`, the adapter and `CodeFlowRouter` receive the sink through constructor injection so unit tests can assert event sequences.

Trace identity uses the existing protocol `requestId`. The host passes it into the service call; the engine stamps it on request/response events; the response patch carries an optional `traceId`; the webview emits `codeflow/renderCompleted` with that trace identifier after applying the patch. This avoids inventing a second correlation mechanism and keeps the webview protocol backwards-compatible.

Alternatives considered: a global logger (hard to correlate and test), source-level console logging (violates the no-source-logging rule), and OpenTelemetry-style spans (unnecessary dependency for a local feature).

### 2. Provider handles stay native and stay in the host

`ProviderSymbol.handle` remains opaque and is never serialized to the webview. The Dart adapter stores the exact `CallHierarchyItem` returned by `vscode.prepareCallHierarchy` and passes it unchanged to `vscode.provideOutgoingCalls`. When an implementation candidate has no handle, the adapter resolves one by calling `prepareCallHierarchy` at the candidate's declaration position before asking for outgoing calls. If no item can be prepared, the adapter returns a structured failure that the engine records as an unresolved occurrence instead of constructing a synthetic item.

An implementation location is also resolved against the document-symbol provider to obtain owner, kind and declaration range. When that lookup fails, the candidate is marked location-only and the UI must not invent a class name or abstract status.

Alternatives considered: reconstructing a `CallHierarchyItem` from name/URI/range (the current behavior, rejected because it is not guaranteed to be accepted by the provider) and asking `executeDefinitionProvider` for every call (too many provider requests and not the same object).

### 3. Identity keyed by workspace, declaration and kind

The engine key becomes a composite of workspace identifier, normalized document URI, symbol kind, declaration selection range (start and end) and qualified name/owner. The generated node id is an opaque hash of that key, not a line-only label. Caches are keyed by workspace identifier, not the display name. The snapshot remains scoped to the session generation, so identities are not treated as permanent across edits.

Alternatives considered: URI plus range only (merges overloads on the same line), URI plus name (merges same-named methods in different classes), and name plus position without workspace (collides across multi-root folders).

### 4. Source extraction revalidates before reading

`CodeFlowSource` gains the document version, the requested range and the resolved range. The source service opens the current document, validates the stored range against the current `lineCount` and version, and when invalid re-resolves the declaration from document symbols using the selection range before reading. It never accepts a call-site range as the callee body. If re-resolution fails, it returns an explicit unavailable result with an Open in Editor fallback.

The source reader continues to render escaped text only. Language highlighting remains Dart for this change.

Alternatives considered: caching document text with the range (memory-heavy and stale), brace counting (wrong for strings/comments), and always showing the whole file (breaks the “complete function” contract).

### 5. Stale expansion replaces direct children

`expandInternal` treats `node.expansion === 'stale'` as a replace operation: it removes direct child occurrences and their exclusively owned edges/nodes, resets `childrenLoaded`, then inserts the current provider result. Shared descendants referenced by another path are retained. This fixes the current behavior where old and new direct calls are merged.

### 6. Limits are preflighted, not repaired

Before inserting a call target, the engine computes the remaining node, edge and occurrence budgets. It inserts only if the whole target (node, edge and occurrence) fits; otherwise it marks the result partial and reports the blocking limit. This prevents the current temporary-overflow-then-delete behavior and guarantees no edge references a deleted node.

### 7. Tree and graph project occurrences, not raw node identities

`CodeFlowOccurrence` gains a stable `order` assigned from provider result order, with a symbol-key tie-breaker. The tree sorts siblings by `order`, not by generated occurrence id.

The graph is built from occurrences that are on a loaded path. Each graph node is keyed by occurrence id and carries the underlying node id for selection. A circular occurrence is rendered with its cycle label; a shared non-circular occurrence is not. Implementation candidates without an occurrence are excluded from the graph and remain in the implementation list until bound or added to a path. The root stays visible under filters with an explanatory marker. Positions are stored per session and per occurrence in a ref; only new occurrences are laid out, and a manual fit action is explicit.

Alternatives considered: deduplicating graph nodes by symbol (loses path context and cycle evidence) and re-running dagre on every patch (unstable and expensive).

### 8. Real-provider tests are first-class and failures are classified

The Extension Host suite declares `Dart-Code.dart-code` in `installExtensions` and uses an isolated extensions directory. If the extension or SDK is unavailable, the suite records **BLOCKED** in the test report and the QA matrix; it does not mark the scenario passed. Tests use observable readiness (provider command answers a known fixture request) with bounded polling and explicit timeouts instead of fixed sleeps.

The hand-written ground truth lives next to the fixture and lists expected symbols, direct calls, implementations, cycles and known limitations. Test assertions compare against that document; they do not snapshot engine output into the expectations.

## Risks / Trade-offs

- **Dart extension or SDK unavailable in CI** → install in an isolated extensions directory; if installation is impossible, mark the real-provider scenarios BLOCKED and keep fake-provider unit coverage separate.
- **Occurrence-level graph grows faster than node-level graph** → keep the existing node/edge/occurrence limits, exclude collapsed descendants, and virtualize the tree.
- **Native handles are provider-specific and may not survive serialization** → they never leave the Extension Host; the webview receives only normalized data.
- **Dart ranges may still be provider-dependent** → treat the provider range as evidence, revalidate against the document, and fall back to Open in Editor with an explicit limitation.
- **Diagnostics add memory pressure** → bounded ring buffer and no source bodies; diagnostics are disabled or reduced in production if needed.
- **Exact limit accounting changes existing partial-result behavior** → assert the new behavior with regression tests and document the user-visible partial state.

## Migration Plan

No persisted user data changes. The internal DTOs add optional fields, so existing protocol messages remain valid. Existing Dart behavior is preserved; falsified behaviors (synthetic handles, stale child merging) are corrected. The README and the test report must be updated with the real-provider status and the BLOCKED classification when Dart is unavailable.

## Open Questions

- Whether the Dart extension can be installed unattended in the target CI environment is environmental rather than architectural; the test report records the outcome.
