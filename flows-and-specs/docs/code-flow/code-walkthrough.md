# Code Flow Code Walkthrough

## Entry points

- Commands: `ikanban.openCodeFlowExplorer`, `ikanban.exploreCodeFlow`, `ikanban.showCodeFlowDiagnostics`.
- `BoardPanel` creates the webview and `CodeFlowRouter`.
- `CodeFlowWorkspaceRegistry` exposes one `CodeFlowService` per authorized workspace folder.
- `CodeFlowProjectService` owns lazy filesystem reads and file search.

## Webview communication

1. Webview sends a typed `codeflow/*` request with a unique request ID.
2. `PanelMessageRouter` validates the request and forwards it to `CodeFlowRouter`.
3. `CodeFlowRouter` selects the workspace service or project service, records request diagnostics and returns a response.
4. Incremental patches (`CodeFlowPatch`) update the reducer without rebuilding unrelated state.
5. The webview reports `codeflow/renderCompleted` for trace correlation.

## Provider adapters

- `LanguageProviderAdapter` is the language-independent contract.
- `DartLanguageProviderAdapter` and `TypeScriptLanguageProviderAdapter` use public VS Code commands and preserve native handles.
- `CompositeLanguageProviderAdapter` routes by document language and merges workspace symbol results.
- Provider outcomes distinguish success, empty, partial, unsupported, unavailable, ambiguous, error, timeout and stale.

## Flow Engine

- Starts a session with a root and only its direct outgoing calls.
- Expands one occurrence per explicit request.
- Detects cycles from path ancestors, not a global visited set.
- Enforces node, edge, occurrence, depth, request and cache limits.
- Keeps source and provider caches bounded and workspace/language scoped.

## Project explorer

- `listDirectory` reads one level through `workspace.fs`.
- Default and configured excludes hide dependencies, build outputs and caches.
- File search uses `workspace.findFiles` with limits and stale-response suppression.
- Path validation rejects absolute paths, traversal, URI-shaped paths and unauthorized roots.

## Source Reader and reading modes

- `SourceCodeService` revalidates ranges against the current document and returns complete source or an explicit limitation.
- `sourceSegments.ts` splits provider call-site ranges into safe interactive spans.
- `FlowDetails` renders source, calls, implementations and dependencies and opens the destination inspector.
- `ReadingList` renders pinned functions as separate labeled source units.
- Focus Mode snapshots and restores the three-pane layout.

## Graph rendering

- `FlowGraph` projects visible occurrences with dagre left-to-right layout.
- Positions are stored per session in the explorer.
- Controls provide zoom, fit, reset, center and branch focus.
- Cycles, candidates and manual bindings carry textual/style labels, not color alone.

## Diagnostics and testing

- `CodeFlowDiagnostics` retains bounded structured events and never logs source bodies.
- Provider/Extension Host suite: `src/test/codeflow*.test.ts`.
- ExTester UI suite: `ui-test/codeflow.test.ts`.
- Benchmark: `scripts/codeflow-benchmark.cjs`.
- Evidence and reports: `docs/code-flow/`.
