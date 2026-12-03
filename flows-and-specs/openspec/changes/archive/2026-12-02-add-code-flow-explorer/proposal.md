# Proposal

## Why

Understanding a Dart/Flutter feature often means jumping between a controller, a use case, a repository interface, its implementation and one or more DAOs. VS Code navigation usually lands on the abstract declaration, so the developer must keep the whole call path in their head while opening several files. Code Flow Explorer makes that path visible and explorable in one place, using only the language providers the Dart extension already runs.

## What Changes

- Add a Dart-only **Code Flow Explorer** reachable from the editor context menu, the Command Palette and the existing iKanban product navigation.
- Resolve a function or method at the cursor and show only its **direct outgoing calls** as the root expansion.
- Expand any node **on demand**, sharing a single session graph and never prefetching descendants.
- Provide a **Tree View** as the default projection and a **Graph View** over the same already-loaded nodes and edges, with no extra provider calls when switching views.
- Show the **complete source** of the selected symbol, read-only, with real line numbers and Dart syntax highlighting.
- Expose **candidate implementations** for interfaces and abstract methods through `vscode.executeImplementationProvider`, with explicit manual binding and clear "candidate, not runtime" labeling.
- Handle circular references per path, shared symbols across paths, graph limits, request deduplication, timeouts, stale responses, LRU caches and session disposal.
- Add filters for workspace, external package, Dart/Flutter SDK and generated code; filters change the projection of loaded data and never trigger a full re-analysis.
- Refresh node/flow or restart from a symbol after source changes, invalidating ranges and cached analysis conservatively.
- Add typed webview messages for starting, searching, expanding, reading source, finding implementations, binding, refreshing and disposing; the Extension Host remains the source of truth.
- Add `@xyflow/react` and `@dagrejs/dagre` for the graph view, and `highlight.js` for Dart syntax highlighting. All are bundled locally; no network access or AI is involved.
- Keep the feature strictly read-only: no project code execution, no file edits, no telemetry containing source, and no parallel Dart Analysis Server or LSP connection.

## Capabilities

### New Capabilities

- `code-flow-engine`: session graph model, symbol identity, lazy expansion, deduplication, cycle detection, limits, request scheduling, caches, invalidation, pagination and disposal.
- `code-flow-dart-analysis`: Dart language-provider adapter, entry-symbol resolution, direct calls, source retrieval, implementation candidates, symbol search and generated/external classification.
- `code-flow-ui`: webview shell, product access point, header, breadcrumbs, tree and graph projections, source/details panel, filters, history, resizable layout and all loading/error/limit states.

### Modified Capabilities

- `vscode-integration`: new commands and Dart editor context menu, Code Flow panel area and lifecycle, typed Code Flow messaging, workspace/document event invalidation, Workspace Trust and security rules, and resource disposal without regressing the Kanban or OpenSpec Explorer.

## Impact

- **Extension Host**: new application/infrastructure modules for the flow engine, Dart provider adapter, source service and implementation resolver; a Code Flow router and session manager; document/workspace listeners.
- **Webview**: a new `codeflow` area in the existing React app, reusing `BoardClient`-style request/push messaging, the product navigation, split-pane patterns and theme tokens; new graph, tree and source components.
- **Manifest/dependencies**: new commands and `editor/context` menu entries for `dart`; new webview dependencies (`@xyflow/react`, `@dagrejs/dagre`, `highlight.js`) bundled by Vite.
- **Protocol**: new `codeflow/*` requests and incremental push messages, validated with Zod like the existing protocol.
- **Tests**: unit suites for engine/scheduler/cache/source/implementations, webview component tests, extension integration tests with mocked providers, Dart fixture end-to-end tests when the Dart extension is available, performance/regression checks.
- **No changes** to board YAML, task storage, Kanban behavior or OpenSpec persistence. The feature is read-only and local.

## Assumptions

- The existing single webview panel hosts a third area, `CodeFlow`, alongside Board and OpenSpec; opening the feature reuses/reveals that panel instead of creating a parallel UI stack.
- The Dart extension (`Dart-Code.dart-code`) is optional. Without it, the feature reports "Dart extension unavailable" and does not affect the rest of iKanban.
- Only public VS Code commands are used; provider behavior and range accuracy are treated as best-effort, with explicit fallbacks such as **Open in Editor**.
- One active flow session per workspace for the MVP; no persisted graphs, no background indexing and no Expand All.
- The initial engineering limits from the request are centralized defaults and may be tuned after profiling.
- Generated/external classification uses configurable path and extension heuristics, not a project-wide index.
