# Code Flow Explorer — Step 1 proof-of-concept report

Date: 2026-12-02
VS Code baseline: `^1.147.0`

## What was verified without Dart

- The extension registers `ikanban.exploreCodeFlow` and `ikanban.openCodeFlowExplorer`, contributes the Dart-only editor context menu entry and opens the shared iKanban panel in the Code Flow area.
- The typed `codeflow/*` protocol validates start, search, expand, collapse, discard, source, context, implementations, bind, refresh, open-in-editor and dispose requests; malformed messages are rejected before any provider or filesystem call.
- The flow engine, scheduler, LRU caches, source-range validation and webview reducer are covered by unit, component and host-chain tests.
- The Extension Host suite opens the Code Flow area without a persisted session.

## Dart provider verification

The original baseline did not have the Dart extension installed in the isolated
`.vscode-test` environment, so four end-to-end tests were pending. That was an
environment limitation, not provider evidence.

The isolated Extension Host now installs `Dart-Code.dart-code` through
`@vscode/test-cli` `installExtensions` and uses the installed Dart SDK. The real
run used VS Code 1.149.0 and Dart extension 3.148.0. The suite passed call
hierarchy, call-site/body entry resolution, complete source, implementation
candidates and recursion. The extension intentionally does not fake call
hierarchy, source ranges or implementation results.

Corrections from the foundation hardening:

- Native `CallHierarchyItem` handles are preserved for outgoing-call requests.
- Implementation candidates are prepared at their real declaration before
  expansion; unresolved candidates are marked location-only or unresolved.
- Symbol identity includes workspace, document, kind, declaration selection
  range and qualified name.
- Source ranges are revalidated against the current document version and must
  contain the declaration selection range; call-site ranges are never used as
  the callee body.
- Stale re-expansion replaces direct children instead of merging old and new
  calls.
- Limits are preflighted so an edge cannot reference a node that was not
  inserted.
- Structured diagnostics correlate webview requests, provider responses,
  graph updates and render completion without logging source text.
- The hand-authored fixture expectations live in
  `src/test/fixtures/workspace/dart-flow/EXPECTED.md`.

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

## Reading workspace verification

The reading workspace was validated through React component tests and the real
Extension Host suite:

- Three resizable panes with lateral collapse and per-workspace layout
  persistence.
- Source Reader metadata, language highlighting, complete source and action
  set.
- Provider call-site segmentation with a destination inspector, Add to
  Exploration and Open in Editor; no per-token provider requests.
- Dependencies view with direct calls, candidates and an explicit
  call-hierarchy completeness caveat.
- Reading Mode pin limit, source-on-demand, reorder/remove/refresh and no
  synthetic concatenation.
- Focus Mode layout snapshot and restoration.
- Graph zoom/fit/reset/center/branch-focus and keyboard node selection.

Visual screenshot review and human acceptance remain pending.

## Project explorer verification

The project explorer was validated against the real Extension Host workspace:

- Workspace folders are listed without indexing the project.
- One directory level is read at a time; nested directories load on expansion.
- `node_modules` and other excluded directories are hidden.
- File search is bounded and excludes dependency directories.
- Selecting a file requests document symbols only; it does not start call
  analysis.
- Source preview shows the complete current document range without creating a
  flow session.
- Callers and references are requested explicitly and remain separate from the
  outgoing call tree.
- Absolute paths, traversal, URI-shaped paths and unauthorized workspace IDs are
  rejected before filesystem access.

VS Code 1.149.0 `workspace.fs.readDirectory` omitted a symbolic-link entry even
though `workspace.fs.stat` reported a symbolic link. Code Flow did not follow
the link and rejected a direct request for its path; this provider limitation is
recorded rather than presented as a shown-link pass.

## Multi-language provider verification

The same engine and public VS Code commands now support TypeScript, TSX,
JavaScript and JSX through a shared adapter. Language is taken from the
document `languageId`, with extension fallback for `.ts`, `.mts`, `.cts`,
`.tsx`, `.js`, `.mjs`, `.cjs` and `.jsx`.

The real-provider suite recorded:

- TypeScript controller → use case flow, including complete source.
- TypeScript repository interface → concrete implementation → data source.
- React TypeScript event handler with correct `typescriptreact` language and
  source; no hook execution was invented.
- CommonJS function → audit call.
- Intentionally dynamic JavaScript call with no fabricated destination.
- Cross-language isolation: Dart, TypeScript and JavaScript flows selected the
  correct adapter and language.

The run used VS Code 1.149.0 with the built-in TypeScript language features and
Dart extension 3.148.0. Fixtures live under `ts-fastify`, `react-ts` and
`js-modules`; their `EXPECTED.md` files are hand-authored and are not generated
by the Flow Engine.

Provider limitations observed or preserved:

- Fastify route registration is a callback reference, not a direct
  call-hierarchy edge to the handler.
- JSX rendering is not a direct function call.
- A function returned by a React hook is not evidence that the hook executes
  inside the event handler.
- Dynamic JavaScript dispatch can remain unresolved; no destination is
  invented.
- Arrow functions or functions assigned to variables may be exposed as
  variable symbols by some provider versions; the adapter keeps the kind
  unknown unless the provider gives reliable evidence.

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
| Start a flow from a Dart method | Verified with real Dart provider | Commands, context menu, host router and `src/test/codeflow.test.ts` (VS Code 1.149.0, Dart 3.148.0) |
| Understand subsequent calls without manual file navigation | Implemented | Tree/graph views, details panel and incremental call loading tests |
| Expand exclusively on demand | Verified | Engine lazy-expansion and deduplication tests |
| Complete source when ranges resolve | Implemented | `SourceCodeService` tests, unsaved/CRLF/Unicode/range-fallback cases; Open in Editor fallback |
| Interfaces and candidate implementations | Verified with real Dart provider | Adapter/engine/router tests plus real implementation-candidate expansion in `src/test/codeflow.test.ts` |
| Cycles handled correctly | Verified | Self, indirect, three-node, diamond and deep-graph tests |
| Explicit memory limits | Verified | Limit tests and centralized `CODE_FLOW_LIMITS` |
| Concurrent requests controlled | Verified | Request scheduler concurrency, queue, timeout and dedupe tests |
| Stale responses do not contaminate sessions | Verified | Generation/session checks, stale reducer and disposal tests |
| Caches invalidated and disposed | Verified | LRU, invalidation, refresh and close tests |
| Tree and Graph reuse loaded data | Verified | Graph projection tests; view switch issues no provider call |
| No project code execution | Verified by design | No execution APIs; read-only adapter and request validation |
| Works without AI | Verified | No AI dependency or call |
| Relevant automated tests pass | Verified | `npm run check` and Extension Host suite; Dart E2E tests pass when the isolated Dart extension is installed and report BLOCKED otherwise |
| Existing iKanban features remain operational | Verified | Existing unit and Extension Host tests pass |
| Dart provider limitations documented | Verified | This report |
| Extensible and free of unnecessary abstractions | Implemented | `LanguageProviderAdapter` port plus pure engine |
| Central success criterion: lower cognitive effort | Addressed | Context-preserving tree/graph plus full source and breadcrumbs |

The Dart E2E suite now runs against the real extension in the isolated
environment. When the extension or SDK is unavailable, the suite logs a
BLOCKED notice and skips the affected scenario; it never reports a skip as a
pass.

## Follow-up: sample and cursor fallback

The standalone sample is at `samples/dart_flow_demo` and was verified with `dart analyze` (`No issues found!`). Entry resolution now falls back to `executeDocumentSymbolProvider` when `prepareCallHierarchy` at the cursor returns nothing, selects the innermost enclosing function/method/constructor and retries at its selection range. The Dart E2E suite covers a method name, a call site and a body position against the real Dart extension; without the extension those cases are reported as BLOCKED rather than simulated. Visual review of the tree, graph and source reader remains pending until the instrumented UI harness is available.
