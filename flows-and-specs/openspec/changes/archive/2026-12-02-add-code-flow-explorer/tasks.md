# Tasks

## QA matrix

| Use case | Rule or constraint | Main scenario | Edge cases | Expected result | Test level |
|---|---|---|---|---|---|
| AC-01 Start flow | Root plus direct calls only | Cursor on `registerPayment()` | Cursor inside body; multiple roots; non-Dart | Root and direct calls only, no child expansion | Unit + integration + E2E |
| AC-02 Expand node | Explicit on-demand expansion | Expand one tree/graph node | Repeated clicks; cached node; queue full | One provider request, only new nodes/edges | Unit + webview |
| AC-03 Read source | Full symbol body | Select a method | Arrow function; async; named params; Unicode; CRLF | Complete read-only body, real lines | Unit + webview |
| AC-04 Implementations | Candidate, not runtime | Find Implementations on interface | One, many, none, duplicates, external | Candidates listed, manual binding distinct | Unit + integration |
| AC-05 Cycles | Per-path ancestors | A→B→C→A | Self-call; diamond sharing | Cycle marked, no infinite expansion, shared node reused | Unit + E2E |
| AC-06 Shared symbol | One node, multiple paths | Two callers call `D` | Paths through different branches | One node, two paths, no false cycle | Unit + webview |
| AC-07 Limits | Preserve loaded state | Node/edge/depth/visible limit | Queue limit; large provider result | Existing graph kept, specific limit reported, partial badge | Unit + component |
| AC-08 Code change | Conservative invalidation | Edit a loaded method | Unsaved doc; rename; delete; workspace folder change | Generation advances, affected nodes stale, no full rebuild | Integration + E2E |
| AC-09 Session switch | Discard stale responses | Start a new flow during expansion | Out-of-order responses; timeout | Old response ignored, new session intact | Unit + integration |
| AC-10 Close | Dispose feature resources | Close panel with active session | Workspace switch; deactivate | Caches, queue, timers, listeners released | Unit + integration |
| AC-11 View switch | Same loaded data | Tree → Graph → Tree | Expand in graph; selection preserved | No provider call on switch, same graph shown | Webview |
| AC-12 Provider unavailable | Explicit limitation | Dart extension missing | Empty response; provider error; partial response | Clear state, Kanban still works, node-local failure isolated | Integration + E2E |
| Filtering | Projection only | Toggle external/generated/SDK | Multi-package workspace; hidden count | Loaded data projected, no re-analysis | Unit + webview |
| History | Bounded navigation | Back/forward and breadcrumb click | Shared symbol via two paths | Selected path restored, history ≤ 50 | Unit + webview |
| Security | Read-only, validated | Send malformed/oversized message | Untrusted workspace; outside URI; symlink | Rejected, no file/provider call, no source HTML execution | Unit + integration |

## 1. Foundation, dependencies and proof of concept

- [x] 1.1 Add `src/shared/codeflow.ts` DTOs and extend `src/shared/protocol.ts` with `codeflow/startFlow`, `searchSymbols`, `expandNode`, `collapseNode`, `discardBranch`, `getSourceCode`, `findImplementations`, `bindImplementation`, `refreshNode`, `refreshFlow`, `openInEditor`, `disposeSession`, plus incremental push schemas; verify with protocol parser tests for valid, malformed and unknown messages
- [x] 1.2 Add the webview dependencies `@xyflow/react`, `@dagrejs/dagre` and `highlight.js`; verify `npm install`, `npm run build:webview` and record license, approximate bundle-size and no-runtime-network notes in the change or README
- [x] 1.3 Define the `LanguageProviderAdapter` port and implement `DartLanguageProviderAdapter` using only public VS Code commands and `workspace.openTextDocument`; verify unit tests with mocked `vscode.commands` and document services for prepare/outgoing/implementations/document symbols/workspace symbols
- [x] 1.4 Create the Dart fixture (`src/test/fixtures/workspace/dart-flow`) with a controller/cubit, use case, repository interface, two implementations, DAO, shared function, recursive function, same-named methods, async methods, generated file and callback; verify the fixture has no external dependencies and the expected call paths are documented
- [x] 1.5 Run the Step 1 proof of concept in the Extension Host: resolve a method by name and from inside its body, load direct outgoing calls, extract full source ranges and query implementations; verify with the written report in `docs/code-flow-poc.md`, including the pending Dart-environment limitation when the Dart extension is unavailable
- [x] 1.6 Record the QA matrix above as the implementation checklist; verify every AC-01…AC-12 and each engine/source/scheduler/cache rule maps to at least one test level

## 2. Flow Engine

- [x] 2.1 Add pure flow types, `CODE_FLOW_LIMITS`, identity normalization and snapshot keys in `src/domain/codeflow`; verify unit tests for same name/different owner, same symbol/two paths, empty/unknown metadata and snapshot-scoped identity
- [x] 2.2 Implement the session graph store with root, nodes, edges, occurrence paths, selected occurrence, filters, history and generation; verify unit tests for node/edge deduplication and shared-symbol reuse
- [x] 2.3 Implement `start`, `expand`, `collapse`, `discardBranch`, `select` and `exploreFromHere` semantics with no cascading or prefetch; verify unit tests for root-only initial load, one-node expansion, selecting without expanding, branch reopen reuse and shared-node retention
- [x] 2.4 Implement per-path cycle detection with iterative traversal and cycle markings; verify direct recursion, two-node, three-node, diamond-sharing and deep-graph stack-safety tests
- [x] 2.5 Implement the request scheduler with request metadata, concurrency 2, queue 20, equivalent-request deduplication, 15 s logical timeout and stale session/generation dropping; verify dedupe, queue overflow, timeout, out-of-order and provider-failure isolation tests
- [x] 2.6 Implement separate LRU caches for outgoing calls, implementations and source with entry and estimated-memory budgets; verify insertion, retrieval, eviction, invalidation and disposal tests
- [x] 2.7 Enforce node, edge, depth, visible-occurrence and batch limits and add local `Load More Calls` behavior; verify each limit preserves loaded state, reports the restriction and does not freeze
- [x] 2.8 Implement bounded history, breadcrumb path selection and `manualImplementationBinding` edges; verify 50-entry eviction, shared-symbol path selection and manual-binding session scoping

## 3. Source, implementations and classification services

- [x] 3.1 Implement `SourceCodeService` using hierarchy range, selection range, document-symbol range and current `TextDocument`; verify complete source for async, named parameters, constructors, arrow functions, nested functions, braces in strings/comments, Unicode, CRLF and unsaved documents
- [x] 3.2 Add range validation and the `SourceUnavailable` limitation with **Open in Editor**; verify invalid/stale ranges never produce guessed code and no regex/brace-count extraction exists
- [x] 3.3 Add large-source handling with row windowing or an explicit size limitation; verify no silent truncation and the editor fallback
- [x] 3.4 Implement `DependencyResolver` with `executeImplementationProvider` on explicit request, candidate deduplication and manual binding; verify one/many/none/duplicate/external candidates and no naming-convention or DI inference
- [x] 3.5 Implement workspace/external/SDK/generated classification, configurable `.g.dart`/`.freezed.dart` detection and multi-root package handling; verify filters and classification unit tests without creating a project index

## 4. Extension Host integration

- [x] 4.1 Implement `CodeFlowService` session orchestration and `CodeFlowRouter` dispatch for all `codeflow/*` requests; verify router tests for valid, invalid, duplicate, stale-session and limit responses
- [x] 4.2 Add the `CodeFlow` panel area to `BoardPanel`, `ProductNav`, `area/activated` and lazy `BoardSession` wiring; verify panel reuse, area switch state preservation, restore-without-session and no Code Flow work when the area is unused
- [x] 4.3 Add `ikanban.exploreCodeFlow` and `ikanban.openCodeFlowExplorer` commands and the Dart-only `editor/context` menu item; verify Command Palette registration, context-menu visibility on Dart vs non-Dart, and reconcile the command list with the active OpenSpec Explorer change
- [x] 4.4 Add `CodeFlowWatcher` for Dart document changes/saves, renames, deletions, workspace folders and Dart analysis configuration; verify conservative invalidation, generation bump, stale marking and no automatic full rebuild
- [x] 4.5 Implement Refresh Node, Refresh Flow and Explore From Here end to end; verify revalidation after edits and that dirty documents are used
- [x] 4.6 Implement read-only security checks: trust handling, URI/range/session validation, authorized-root reads, symlink/path handling, CSP and escaped source; verify malicious-message, outside-path and untrusted-workspace tests
- [x] 4.7 Dispose the session, caches, queue, timers and listeners on panel close, workspace switch, new root and deactivation; verify no background work remains and Kanban/OpenSpec continue to work

## 5. Webview shell, state and Tree View

- [x] 5.1 Implement the `codeFlowReducer` with incremental node/edge patches, stale-message dropping, selection, breadcrumbs, bounded history, filters and Tree/Graph state; verify reducer tests for out-of-order increments and session replacement
- [x] 5.2 Implement the Code Flow shell, compact header, workspace/root display, New Flow/Refresh/Filters, Tree/Graph toggle, loaded-node indicator and resizable/collapsible split; verify layout, keyboard divider and narrow-panel tests
- [x] 5.3 Implement search-first behavior with 350 ms debounce, 50-result limit, stale-response protection and no automatic query; verify search, empty and Dart-unavailable tests
- [x] 5.4 Implement the Tree View with type icons, owner, direct-call count, state/cycle labels, independent select/expand actions, collapse/discard and row virtualization; verify tree rendering, virtualization and no Expand All
- [x] 5.5 Add keyboard navigation and accessible names for tree selection, expansion and collapse; verify keyboard-only and high-contrast tests

## 6. Source/details panel and implementations UI

- [x] 6.1 Implement the details header and Source Code tab with `highlight.js` Dart, real line numbers, read-only scrolling and escaped text; verify highlighting, safe rendering and Open in Editor/Copy Code/Explore From Here actions
- [x] 6.2 Implement the Calls tab with loaded calls, locations, Load Direct Calls and navigation, plus call-site highlighting when range data is available; verify loading/empty/error states
- [x] 6.3 Implement the Implementations tab with Find Implementations, candidate labels, retry and manual binding; verify one/many/none/duplicate candidates and the manual edge label
- [x] 6.4 Implement on-demand owner class, directly used field and constructor context without loading the whole class/imports; verify lazy loading and no default transitive dependency dump
- [x] 6.5 Implement large-source rendering/fallback and verify no silent truncation

## 7. Graph View

- [x] 7.1 Implement the Graph View with `@xyflow/react` and `@dagrejs/dagre`, projecting only loaded session data and issuing no provider queries on open or switch; verify the switch-without-request test
- [x] 7.2 Implement zoom in/out, fit, pan, selection, root identification and on-demand expansion; verify interaction tests and that expansion preserves selection/positions where possible
- [x] 7.3 Distinguish call edges from implementation-candidate edges and represent cycles without duplicate nodes; verify non-color labels/accessibility and cycle tests
- [x] 7.4 Ensure only the active view renders fully and the inactive view is not kept mounted; verify with component instrumentation and performance checks

## 8. Filters, states, history and accessibility

- [x] 8.1 Implement the filters panel for workspace/external/SDK/generated, hidden-count notice and session-scoped projection; verify toggles do not call providers
- [x] 8.2 Implement all required states: no project, no symbol, Dart unavailable, analysis unavailable, loading calls/source, no calls, no implementations, circular, outdated, timeout, graph limit and symbol error; verify node-local errors leave the rest usable
- [x] 8.3 Implement breadcrumbs and back/forward history in the webview; verify shared-symbol path selection, 50-entry bound and cycle navigation
- [x] 8.4 Verify accessibility and theme behavior across Light, Dark, High Contrast and keyboard-only use; verify focus indicators, accessible names and non-color distinction

## 9. Robustness, performance and end-to-end verification

- [x] 9.1 Add integration tests for webview → host router → provider adapter → flow engine, covering expansion, source, implementations, filters, invalidation, invalid messages and session disposal with mocked providers
- [x] 9.2 Add the Dart fixture end-to-end suite when the Dart extension/SDK is available: start flow, direct calls, expand, source, implementations, cycles, shared symbols and provider limitations; document skips and real provider gaps
- [x] 9.3 Add performance tests for 300 unique nodes, 1000 edges, complex cycles, shared paths, repeated expansions, large provider responses, large source, repeated open/close, root switching and cache/listener cleanup; measure host and webview separately
- [x] 9.4 Run `npm run check`, the Extension Host test suite, `npm run build` and a packaged VSIX smoke test; confirm existing Kanban, task, pagination, OpenSpec and agent-skill behavior remains intact
- [x] 9.5 Update `README.md` and the feature documentation with commands, Dart-only scope, read-only/security policy, known Dart provider limitations, filters, limits and the no-AI/no-background-index guarantees
- [x] 9.6 Verify the Definition of Done item by item and record any unmet Dart provider limitation before considering the change complete
