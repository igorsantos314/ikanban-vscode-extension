# Design

## Context

See `proposal.md` for motivation and the four delta specs for behavior. The existing extension is TypeScript with a React webview. `extension.ts` registers commands and owns `BoardPanel`; `PanelMessageRouter` validates Zod requests (`src/shared/protocol.ts`) and dispatches to application services; `BoardPanel` hosts one webview panel with Board and OpenSpec areas selected by `ProductNav`; the webview talks to the host only through `BoardClient.request()` and push messages. State is reducer-based (`boardState`, `openspec/state`). The UI uses the layered theme tokens in `styles.css`, the `os-*` split-pane pattern and 4-px theme focus outlines. Tests are split between Vitest/jsdom component and unit tests and `@vscode/test-cli` Extension Host tests (`src/test`), with a Dart fixture to be added.

The project requires VS Code `^1.147.0`. The Dart extension is optional and, when present, exposes standard LSP call hierarchy and implementation providers. VS Code documents the public commands `vscode.prepareCallHierarchy`, `vscode.provideOutgoingCalls`, `vscode.executeImplementationProvider`, `vscode.executeDefinitionProvider`, `vscode.executeDocumentSymbolProvider`, `vscode.executeWorkspaceSymbolProvider`, `vscode.executeHoverProvider` and `vscode.workspace.openTextDocument`. Dart/Flutter call hierarchy support exists in modern Dart SDKs, but the exact ranges and implementation results must be validated in the Step 1 proof of concept; the feature must remain honest when a provider is incomplete.

## Goals / Non-Goals

**Goals:**

- Keep the flow engine pure TypeScript: no `vscode` import, no React, no DOM, deterministic and unit-testable.
- Keep the Extension Host as the single source of truth and send incremental graph data to the webview.
- Reuse the existing panel, protocol style, theme, split-pane and test conventions.
- Make provider limitations and stale analysis explicit rather than guessing.
- Validate the risky Dart behaviors before building the full UI.

**Non-Goals:**

- No Dart parser, analysis server, LSP client, background index, graph database or AI.
- No persistent flow sessions, no cross-window sharing and no Expand All.
- No automatic DI container resolution, runtime binding claims or code execution.
- No rewrite of the Kanban board, OpenSpec Explorer or existing protocol.

## Decisions

### Reuse the existing iKanban panel and add a third area

Extend `PanelArea` to `'board' | 'openSpec' | 'codeFlow'` and add a `CodeFlow` item to `ProductNav`. `ikanban.exploreCodeFlow` and `ikanban.openCodeFlowExplorer` show/reveal the existing `BoardPanel` and activate the area. A restored panel opens Code Flow without a session. This preserves one authoritative webview, avoids a second messaging stack and matches the existing `area/activated` push. Alternative: a dedicated `createWebviewPanel` for Code Flow; rejected because it duplicates lifecycle, messaging and theme plumbing.

### Layer split and new modules

- `src/domain/codeflow/*`: pure flow types, identity, limits, cycle/authored, scheduler queue and LRU caches.
- `src/application/codeflow/*`: `CodeFlowService` (session orchestration), `FlowEngine`, `SourceCodeService`, `DependencyResolver`, `RequestScheduler`, ports for providers and documents.
- `src/infrastructure/codeflow/*`: `DartLanguageProviderAdapter` over `vscode.commands`, document/workspace access, generated/external classification.
- `src/shared/codeflow.ts` and extend `src/shared/protocol.ts`: normalized DTOs and Zod schemas.
- `src/vscode/codeFlowSession.ts`, `codeFlowRouter.ts`, `codeFlowWatcher.ts`: host wiring.
- `src/webview/codeflow/*`: area component, reducer, tree, graph, source/details, filters, history.
- `BoardSession` gains a lazily created `codeFlow` service, so the board path does not pay the cost when the area is unused.

`FlowEngine` exposes operations (`start`, `expand`, `collapse`, `discard`, `select`, `bind`, `refresh`) and returns increments; it never imports `vscode` or React. Alternative: put engine logic in the webview; rejected because the host must remain authoritative and provider calls belong in the Extension Host.

### Dart adapter abstraction

Define a minimal `LanguageProviderAdapter` port: resolve entry symbol, outgoing calls, implementations, document symbols, workspace symbols, source document. `DartLanguageProviderAdapter` implements it with the public commands, `workspace.openTextDocument` and `workspace.textDocuments`. Future JS/TS adapters implement the same port without touching the engine. Do not wrap private Dart APIs, do not start an analysis server and do not create an LSP client.

### Symbol identity and snapshots

Identity is `normalize(uri)|symbolKind|startLine:startCharacter|qualifiedName` with the current document version/generation as the snapshot key. `selectionRange` is retained separately for declaration lookup and `range` for source extraction. Name-only identity is prohibited. Positions are valid for the snapshot, not permanent. This makes two same-named methods distinct and lets shared symbols deduplicate correctly.

### Lazy expansion and cycle handling

`start` creates the root and one outgoing-call request. `expand` validates session/generation/limits, checks the LRU cache and in-flight map, then calls the adapter, normalizes targets, deduplicates by identity, and returns `nodesAdded`/`edgesAdded`/`nodeUpdated`. No operation recursively calls another. Cycle detection runs over the selected occurrence's ancestor chain stored in the tree path; a repeat is marked `circular` and its expansion is disabled. Iterative DFS/BFS is used for any graph-wide traversal. Shared symbols are keyed in one graph store; occurrences hold path/ancestor information separately.

### Request scheduler, limits and stale responses

Implement a small host-side scheduler with request metadata `{ requestId, sessionId, generation, operation, symbolKey }`, a concurrency limit of 2, a queue limit of 20, deduplication by operation+symbol+generation, and a 15 s logical timeout using `Promise.race` without pretending the provider was cancelled. Responses from another session/generation are dropped. A root change/replacement increments the session and clears the queue. Limits live in one `CODE_FLOW_LIMITS` module and are passed to the engine; no scattered magic numbers. The engine reports `limitReached`, `partial`, `timedOut` and `stale` states.

### Cache design

Three LRU caches: outgoing calls (100 entries), implementations (100 entries), source (50 entries, estimated bytes) with an estimated combined 8 MiB budget. Keys include workspace URI, symbol identity and generation. Store normalized `FlowNode`/`FlowEdge`/`SourceView` data, not raw provider objects. Invalidate by generation after any relevant Dart document/workspace event; clear all on panel close, workspace switch or `disposeSession`. The cache is never consulted as truth when its generation is stale.

### Source extraction

Prefer the full `CallHierarchyItem.range`; use the `selectionRange` to confirm the declaration and `DocumentSymbol.range` when the hierarchy range is missing or inconsistent. Read the current `TextDocument` from `workspace.textDocuments` (dirty content included) or `openTextDocument`. Validate the range against the document length and snapshot version. If validation fails, return a `SourceUnavailable` limitation with **Open in Editor**; never guess with regex or brace counting. Preserve indentation, line breaks and real line numbers. Highlight with `highlight.js/lib/core` plus its Dart grammar, rendering escaped code and mapping token classes to theme-aware CSS variables. For large bodies, use the same bounded row windowing as the tree or return a "too large for inline view" limitation with the editor fallback.

### Implementation resolution

`Find Implementations` calls `vscode.executeImplementationProvider` at the symbol's `selectionRange.start` only on explicit request. Normalize locations to symbol candidates using the same identity rule and deduplicate. Emit `implementationCandidate` edges; a user choice emits `manualImplementationBinding`. Label every candidate as a candidate; never claim runtime activation. Do not infer `*Impl` names and do not read DI registrations. Empty results are a provider result with retry, not a negative proof.

### Protocol and webview state

Add `codeflow/*` variants to the Zod discriminated union. Requests carry `sessionId` and `requestId` where applicable. Responses return `{ session, nodesAdded, edgesAdded, nodesUpdated, limits, status }` increments, never the full graph. Host pushes `codeflow/updated` with an increment and `codeflow/status` with generation/staleness/limit notices. The webview `codeFlowReducer` keeps `Map<nodeId, FlowNode>`, `Map<edgeId, FlowEdge>`, selected occurrence, breadcrumb path, history, view, filters and per-node UI state. It drops messages whose session/generation is older than its current state. This mirrors `openspec` push handling without duplicating caches.

### UI composition

The supplied `ui.svg` is the visual reference for the compact header, left call tree and right source/detail panel; spacing and colors come from the existing iKanban theme tokens rather than hard-coded values.

- `CodeFlowExplorer` shell: compact header, product nav entry, split panes, resizable divider (reuse `os-divider` behavior), collapsible left pane.
- `FlowTree`: fixed-row virtualization implemented locally with a windowing hook (no extra dependency), independent select/expand controls, type icons and textual state labels.
- `FlowGraph`: `@xyflow/react` for pan/zoom/selection/custom nodes/edges and `@dagrejs/dagre` for a left-to-right hierarchical layout. Render only when the Graph tab is active; keep previous positions per session in webview state. An SVG/HTML fallback is unnecessary because the dependency is bundled.
- `FlowDetails`: tabs Source/Calls/Implementations, `highlight.js` source, copy/open/explore actions, on-demand owner/field context.
- `FlowFilters`: checkbox projection over loaded data; hidden-count notice; no provider calls.
- `CodeFlowStates`: no project, no symbol, Dart unavailable, analysis unavailable, loading, empty calls, no implementations, circular, stale, timeout, limit, node error.
- Use existing `btn`, `input`, `banner`, `os-*` visual language and tokens; distinguish types/edges with icon+text, not color alone.

### Generated, external and SDK classification

Classify by `workspace.getWorkspaceFolder(uri)`, normalized path containment, authorized workspace/package roots from workspace folders and `pubspec.yaml` locations, and configurable generated suffixes (`.g.dart`, `.freezed.dart`, plus future settings). SDK detection uses `dart.sdkPath`/resolved package URIs where available and a path heuristic otherwise. External files are still readable if the user explicitly reveals them; filters only project loaded data. Multi-root workspaces evaluate each folder separately. No project-wide index is created.

### Event-driven invalidation

`CodeFlowWatcher` listens to `workspace.onDidChangeTextDocument` for `dart`, `onDidSaveTextDocument`, `onDidRenameFiles`, `onDidDeleteFiles`, `onDidChangeWorkspaceFolders` and `onDidChangeConfiguration` for Dart analysis settings. It debounces and asks the session to invalidate conservatively, bump generation and mark nodes stale. Dirty documents are read from the current text document. Refresh Node revalidates one symbol; Refresh Flow revalidates loaded nodes; Explore From Here starts a new session. No automatic full rebuild.

### Security and packaging

Keep the existing CSP (`default-src 'none'`, nonce scripts, local resources). Bundle `@xyflow/react`, `@dagrejs/dagre` and `highlight.js` in the Vite webview. No runtime fetch, no localhost server, no telemetry with source. Validate every message with Zod and every URI/range/session against limits. Use `workspace.isTrusted` and read-only file access. Render code as text; never `dangerouslySetInnerHTML`. Document that these rules do not isolate the extension from other installed language providers.

### Testing strategy

- Unit: identity/dedupe, lazy expansion, cycle cases, limits, scheduler dedupe/timeout/stale, LRU eviction, source range validation, implementation normalization, filters.
- Component: header/layout, tree select vs expand, graph projection without requests, tabs, states, keyboard/accessibility, safe rendering.
- Integration: `codeflow/*` protocol validation, router dispatch, incremental push, session disposal, watcher invalidation, mocked provider adapter.
- E2E: a Dart fixture with controller/use case/repository/implementations/DAO/shared and recursive calls; run only when the Dart extension and SDK are available, otherwise document the skip.
- Performance: synthetic 300-node/1000-edge graph, repeated expansions, large source, root switching, panel open/close and memory trends. Measure host and webview separately.
- Regression: existing board, dialog, pagination, OpenSpec Explorer and agent-skill tests must continue to pass.

## Risks / Trade-offs

- **Dart provider ranges may be incomplete** → Step 1 PoC records real behavior; the source panel shows an explicit limitation and Open in Editor instead of guessed code.
- **`vscode.provideOutgoingCalls` is a built-in command, not a strongly typed public API** → isolate it behind the adapter, validate shapes at runtime and keep a clear error path.
- **Graph layout cost and bundle size** → React Flow + dagre are bundled once; render Graph only when active, preserve positions and avoid continuous relayout.
- **Tree virtualization complexity** → fixed-row windowing with measured row height; cap visible occurrences at 500.
- **Conservative invalidation may mark too much stale** → acceptable for MVP; offer Refresh Node/Flow and do not discard loaded results automatically.
- **Active `add-openspec-explorer` change also modifies command registration and panel lifecycle** → this design assumes that change is archived first; reconcile the command list if it is not.
- **Workspace Trust / external paths** → read-only and authorized-root checks; external code is visible only through explicit filters or actions.
- **Memory in a long session** → explicit limits, LRU budgets and disposal tests; the 8 MiB figure is an estimate, not a hard process limit.

## Migration Plan

No board, YAML, protocol-compatible data or persisted graph migration. Add the new commands, menu entry, area and dependencies in one change; existing board and OpenSpec areas must keep working without a Code Flow session. Rollback is a normal revert; no user data is written.

## Open Questions

None. The Step 1 proof of concept resolves provider behavior and range reliability empirically; it does not change the feature contract.
