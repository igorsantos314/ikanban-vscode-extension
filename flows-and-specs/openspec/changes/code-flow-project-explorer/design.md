# Design

## Context

See `proposal.md` for motivation. The language foundation and provider registry are in place. The current webview has a search-first state and a two-pane exploration/source layout. The host panel is bound to one board workspace folder, and the Code Flow service is constructed for that folder. The engine already supports workspace-scoped identity.

The project explorer needs two things the current architecture does not provide: filesystem navigation independent of the board folder, and a Code Flow service per authorized workspace folder in a multi-root workspace.

## Goals / Non-Goals

**Goals:**

- Make workspace folders, files and document symbols first-class entry points.
- Keep navigation lazy and read-only.
- Preserve the active flow while browsing.
- Validate every path and workspace identifier before I/O.

**Non-Goals:**

- Automatic project indexing, background scanning, dependency graphs or full-text search.
- Cross-project edges or manual frontend/backend bindings (a later change).
- Editing, executing or building the explored project.
- The final three-pane proportions, reading mode and focus mode (a later change).

## Decisions

### 1. One Code Flow service per workspace folder, routed by workspace ID

Add a `CodeFlowWorkspaceRegistry` owned by the panel/extension. It exposes authorized workspace folders as `{ id, name, uri, index }`, creates a `CodeFlowService` per folder on first use, and maps session IDs to their owning folder. Requests carry a `workspaceId` when they are not already scoped by a session. The registry rejects a workspace ID that is not an authorized folder. The panel's existing board session remains the default workspace when a request omits the ID.

This avoids rebuilding `BoardPanel` around a multi-root board session while still allowing Code Flow to explore any authorized folder. The alternative — tying the panel to one folder and requiring a new panel per project — was rejected because the project explorer must list all workspace folders.

### 2. Project tree service over `workspace.fs`, not `findFiles`

`CodeFlowProjectService` exposes:

- `listDirectory(workspaceId, relativePath)`: `workspace.fs.readDirectory` on one directory, filters excluded entries, maps `FileType` and language, marks symbolic links, returns immediate children only.
- `searchFiles(workspaceId, query)`: `workspace.findFiles` with a `RelativePattern` and explicit excludes, limited results, no persistent index.
- `readText(workspaceId, uri)`: bounded read for non-source preview.
- `invalidate(uri)`: drops affected directory cache entries.

Directory listings are cached in a small LRU (initially 100 directories) and invalidated by the existing file watcher. The tree never recursively walks. Symbolic links are returned with `symlink: true` and are not expanded or read by default.

Alternatives considered: `workspace.findFiles('**/*')` on open (too expensive), a custom recursive walker (duplicates VS Code and risks cycles), and no cache (repeated reads while expanding/collapsing).

### 3. Path containment is a single reusable validation step

A helper validates `(workspaceId, relativePath|uri)` by:

1. Resolving the workspace folder from the authorized registry.
2. Rejecting absolute paths, `..` segments, unsupported schemes and non-string input.
3. Joining with the folder URI and checking that the resulting path is the folder or a descendant using normalized path segments.
4. Rejecting symbolic-link traversal and any URI outside the authorized roots.

All project, preview, symbol, caller and reference requests call this helper before touching the filesystem or a provider. This is deliberately centralized so a new request cannot bypass it.

### 4. Document symbols are fetched once per file, never per symbol

`codeflow/getDocumentSymbols` takes the workspace ID and file URI, resolves the document language, calls the adapter's document-symbol operation once and returns a flattened hierarchy with `parentId`, `depth`, `ownerName`, `kind`, `range`, `selectionRange`, `language` and a `callHierarchy: 'unknown'` marker. The marker is not a claim that the symbol can or cannot be prepared.

Selecting a symbol shows a source preview. **Explore Calls** calls `prepareCallHierarchy` at the symbol's selection range only when the user explicitly requests it. If the provider returns no item, the UI shows the limitation; if it returns several, the host returns the candidates and the UI asks the user to choose. The selected candidate then starts the flow.

Alternatives considered: preparing every symbol when the file loads (hundreds of provider calls) and assuming every document symbol is a valid call root (false promises).

### 5. Source preview uses the existing source service without a session

`codeflow/getSourcePreview` builds a transient node from the document symbol, validates the range against the current document, re-resolves from document symbols when necessary and returns a `CodeFlowSource` with a stable preview ID. It does not create a session, does not load calls and does not mutate the graph. The preview ID is namespaced so it cannot collide with engine node IDs.

The preview is read-only and uses the same large-source and stale-range rules as the reader. Non-source files are read as bounded text and are never passed to a language adapter.

### 6. Incoming calls and references are explicit, separate results

Add adapter operations `incomingCalls` and `references`, both returning `ProviderOutcome`. The adapter prepares the native call-hierarchy item at the requested location when needed. `codeflow/findCallers` accepts either a session node or a workspace location:

- Session path: the engine returns normalized caller nodes and call sites without inserting them into the outgoing tree.
- Location path: the host prepares the symbol and returns callers without creating a session.

`codeflow/findReferences` returns locations only. Neither operation creates call edges, and both are capped and stale-guarded.

### 7. Project state is separate from flow state

The webview reducer gains a `project` slice: workspace list, active workspace, directory nodes, expanded keys, selected file, symbols, selected symbol, preview source, callers, references, search state and recent entries. Flow state remains in its existing slice. File and symbol selection update only the project slice and the preview; starting a flow is the only action that replaces the flow session.

Recent entries are stored in webview local storage keyed by workspace ID, bounded to 20, and are not analyzed until selected.

### 8. Limits are added to the centralized budget

Add `directoryEntries` (initially 500), `fileSearchResults` (50), `documentSymbols` (500), `recentEntries` (20), `incomingCalls` (50) and `referenceResults` (50) to `CODE_FLOW_LIMITS`. Each is independently testable. Exceeding a limit returns a partial result with an explicit message.

## Risks / Trade-offs

- **Multi-root registry complexity** → keep one service per folder and route by workspace ID; test isolation and disposal.
- **Directory listings can be large** → cap entries, cache only expanded directories, invalidate on change.
- **`workspace.findFiles` glob semantics** → escape user input, keep a result limit and test special characters.
- **Provider document symbols may not expose arrow functions** → show them as `unknown` or not at all, never invent a function kind; the TypeScript fixture records the actual behavior.
- **Preview and flow node IDs can collide** → namespace preview IDs and test the reducer.
- **Symbolic links** → list them as non-expandable links and do not read or traverse them by default.
- **Flow replacement can surprise** → only explicit **Explore Calls**/start actions replace the flow; browsing never does.

## Migration Plan

No persisted user data changes. The protocol adds requests and optional workspace IDs; existing search/editor entry points continue to work with the default workspace. The left panel is additive. If a real provider is unavailable, its symbol operation reports BLOCKED/limitation rather than an empty hierarchy.

## Open Questions

- Whether the final layout places Files and Symbols as two stacked collapsible sections (the proposal assumes that shape) is confirmed by the UI change; this design only requires both to be independently accessible.
