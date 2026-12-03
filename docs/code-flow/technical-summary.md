# Code Flow Technical Summary

## Architectural flow

`Webview → codeflow/* protocol → CodeFlowRouter → CodeFlowService → FlowEngine → language provider adapter → VS Code commands`

- `src/shared/codeflow.ts` — normalized language, node, edge, source, project, caller and reference DTOs.
- `src/shared/codeflowDiagnostics.ts` — bounded structured diagnostic event types.
- `src/application/codeflow/flowEngine.ts` — session graph, lazy expansion, cycles, limits, selection/history support, callers and caches.
- `src/application/codeflow/codeFlowService.ts` — entry resolution, document symbols, previews, references and diagnostics-facing service.
- `src/application/codeflow/languageProviderRegistry.ts` — composite adapter routing by document language.
- `src/application/codeflow/providerOutcome.ts` — explicit provider success/empty/unsupported/partial outcomes.
- `src/application/codeflow/projectPaths.ts` — path containment, traversal rejection and exclusion helpers.
- `src/infrastructure/codeflow/*` — Dart and TypeScript/JavaScript adapters plus classification.
- `src/vscode/codeFlowRouter.ts` — validates protocol requests and routes workspace/session/project operations.
- `src/vscode/codeFlowProjectService.ts` — lazy `workspace.fs` tree, file search, exclusions and directory cache.
- `src/vscode/codeFlowWorkspaceRegistry.ts` — one service per authorized workspace folder.
- `src/webview/codeflow/*` — project explorer, flow tree/graph, Source Reader, interactive call sites, dependencies, Reading Mode and Focus Mode.

## Corrected problems

- Native `CallHierarchyItem` handles are preserved and implementation candidates are prepared at their declaration.
- Workspace-aware, declaration-based symbol identity replaces line-only identity.
- Source extraction revalidates document versions and rejects call-site ranges as function bodies.
- Stale expansion replaces direct children instead of merging old data.
- Limits are preflighted so no dangling node/edge references are created.
- Graph projection uses occurrences, marks cycles, excludes unbound candidates and preserves positions.
- Empty provider results are distinct from unsupported capabilities.
- Project paths are constrained to authorized workspace roots.
- Cache invalidation is scoped by language and affected node.

## Known limitations

- Manual cross-project frontend/backend binding is not implemented (E2E-07 blocked).
- Route registration, JSX rendering and hook return values are not fabricated as direct calls.
- Dynamic JavaScript dispatch can remain unresolved.
- VS Code `workspace.fs.readDirectory` omitted one symlink entry in the test environment; Code Flow did not follow it and rejected direct access.
- Light/High Contrast visual evidence and full visual review are outstanding.
- Human acceptance is pending.
