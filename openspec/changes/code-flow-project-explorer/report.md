# Code Flow — Project Explorer Report

Date: 2026-12-03

Evidence record for `code-flow-project-explorer`.

## Environment

| Item | Value |
|---|---|
| VS Code Extension Host | 1.149.0 |
| Dart extension | 3.148.0 |
| TypeScript/JavaScript features | Built-in |
| Node.js | v24.19.0 |
| Test workspace | `src/test/fixtures/workspace` |
| Isolated extensions | `.vscode-test/extensions` |

## What changed

- Added `CodeFlowWorkspaceRegistry` with one service per authorized workspace
  folder, session-to-workspace routing and a shared project service.
- Added `CodeFlowProjectService` over `vscode.workspace.fs.readDirectory` and
  `vscode.workspace.findFiles`: one directory level at a time, exclusions,
  directory cache, per-directory refresh and symlink rejection.
- Added pure path validation (`normalizeRelativePath`, `isPathInside`,
  `isExcludedPath`, `escapeGlob`) and rejection of absolute paths, traversal,
  URIs and paths outside authorized roots.
- Added document-symbol discovery with parent/depth projection and a
  `callHierarchy: unknown` marker. File selection does not start call analysis.
- Added source preview through the existing source service, using the current
  document and safe range rules.
- Added incoming-call and reference provider operations for Dart and
  TypeScript/JavaScript, with explicit limits and no call-edge fabrication.
- Added a project/symbol panel in the webview: workspace selector, lazy tree,
  file search, recent entry points, symbol list, symbol actions and source
  preview.
- Added a `codeflow/openLocation` request so symbol previews and references can
  open the editor without starting a flow.

## Real-provider results

Command:

```bash
npm run test:integration
```

Result: **56 passing**, including the new project suite:

```text
Code Flow Explorer project explorer integration
  ✔ lists workspace folders without indexing them
  ✔ lists one directory level and hides excluded dependency directories
  ✔ lists only the requested nested directory
  ✔ lists a symbolic link without following it
  ✔ searches files by name with exclusions and a limit
  ✔ loads document symbols for a selected file without call analysis
  ✔ previews complete source without creating a flow session
  ✔ finds callers and references at a symbol location
  ✔ rejects paths outside the workspace before filesystem access
```

The Dart and TypeScript/JavaScript suites remained green.

## Observed provider limitation

VS Code 1.149.0 `workspace.fs.readDirectory` omitted a symbolic-link entry even
though `workspace.fs.stat` reported `Directory | SymbolicLink`. The feature did
not follow the link and rejected a direct request for its path. The visual tree
therefore cannot show that specific entry through the public API. This is
recorded as a provider limitation, not treated as a passed “link is shown”
scenario. When the API exposes a symlink entry, the tree renders it as
non-expandable.

## Security and resource behavior

- Root listing returns only immediate children; nested directories are read on
  demand.
- Directory listings and file searches are bounded (`500` entries and `50`
  results initially).
- `node_modules`, `.git`, `.dart_tool`, build/dist/coverage/cache directories
  and workspace excludes are hidden.
- Absolute paths, `..`, URI-shaped paths and unauthorized workspace IDs are
  rejected before filesystem access.
- Project browsing does not replace the active flow; starting a flow is an
  explicit action.

## Commands

| Command | Result |
|---|---|
| `npm run check:types` | PASSED |
| `npm run lint` | PASSED |
| `npm run test:unit` | PASSED — 81 files / 638 tests |
| `npm run test:integration` | PASSED — 56 tests |

## Limitations

- Multi-root workspace selection is implemented in the registry and webview,
  but a dedicated multi-root fixture/UI run is deferred to the instrumented
  validation change.
- Rename/delete invalidation is wired through the watcher, but a dedicated
  project-tree rename scenario is deferred.
- Visual review of the new project panel and preview is pending; no screenshots
  were produced in this change.
- Human acceptance remains pending.
