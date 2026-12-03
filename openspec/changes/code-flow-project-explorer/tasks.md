# Tasks

## 1. Workspace registry and path security

- [x] 1.1 Add `CodeFlowWorkspaceRegistry` with authorized workspace-folder descriptors, per-folder `CodeFlowService` creation, session-to-workspace routing and disposal; unit-test resolution, isolation and disposal.
- [x] 1.2 Add the centralized path validator for workspace ID, relative path and URI containment, including absolute paths, `..`, unsupported schemes and unregistered folders; unit-test accepted and rejected cases.
- [x] 1.3 Add the new protocol requests and schemas for workspace listing, directory listing, file search, document symbols, source preview, callers, references and directory refresh; test malformed payloads are rejected before I/O.
- [x] 1.4 Route existing Code Flow requests through the workspace registry without breaking the default workspace; add regression tests for existing start/search/expand/source paths.

## 2. Lazy project tree

- [x] 2.1 Implement `CodeFlowProjectService.listDirectory` over `workspace.fs.readDirectory`, returning immediate children with file type, language, relative path and symlink marker; test one-level reads with a fake filesystem.
- [x] 2.2 Implement the default exclusion set and workspace `files.exclude`/`search.exclude` handling; test `.git`, `node_modules`, `.dart_tool`, `build`, `dist`, `coverage`, cache directories and custom excludes.
- [x] 2.3 Add a bounded directory-listing LRU, per-directory invalidation and a refresh operation; test cache hits, eviction and invalidation.
- [x] 2.4 Ensure symbolic links are listed but not followed, read or expanded; test a self-referential link and a link to a parent directory.
- [x] 2.5 Add entry-count limits and return a partial result when a directory exceeds them; test the limit.

## 3. File search and file selection

- [x] 3.1 Implement file-name search through `workspace.findFiles` with escaped input, explicit excludes, result limit and no persistent index; test normal, special-character, excluded and limit cases.
- [x] 3.2 Add debounce and stale-response suppression in the webview search state; test that an older result cannot replace a newer query.
- [x] 3.3 Implement file selection: read/open the document, detect its language and request document symbols once; verify no call-hierarchy request is made on selection.
- [x] 3.4 Add the language label and file/folder icon mapping for the supported languages and non-source files; test icon and label output.

## 4. Symbol explorer and source preview

- [x] 4.1 Implement `codeflow/getDocumentSymbols` with provider outcomes, flattened parent/depth/owner data and the `callHierarchy: unknown` marker; test nested classes/methods and functions assigned to variables.
- [x] 4.2 Implement `codeflow/getSourcePreview` for a document symbol using the source service, document version and safe-range rules, with a namespaced preview ID; test complete source, unsaved edits, stale range and large source.
- [x] 4.3 Implement the symbol actions: Explore Calls with explicit prepare and ambiguous-candidate selection, Explore From Here, Open in Editor, Find Callers and Find References; test each action's provider calls.
- [x] 4.4 Implement meaningful empty and unsupported states for files with no symbols, unsupported languages and symbols that cannot be prepared; test that no hierarchy is fabricated.

## 5. Incoming calls and references

- [x] 5.1 Add `incomingCalls` and `references` to the provider contract and both adapters, with `ProviderOutcome` statuses and native-handle preparation; test supported, empty, unsupported and failed outcomes.
- [x] 5.2 Implement session and location caller lookup with deduplication, limits, call-site preservation and stale-response discard; test both paths and the partial limit.
- [x] 5.3 Implement reference lookup as locations only; test that references never create call edges.
- [x] 5.4 Add UI callers and references sections separate from the outgoing tree; test that selecting a caller can start a flow and that references remain navigation-only.

## 6. Webview project panel

- [x] 6.1 Add the project state slice (workspaces, active workspace, directory nodes, expanded keys, selected file, symbols, preview, callers, references, search and recent entries) and reducer tests for independent updates.
- [x] 6.2 Add the left panel with collapsible Files and Symbols sections, workspace selection, lazy expand/collapse, selected-file highlight, refresh, search and loading/empty/limit states; test interactions with a fake client.
- [x] 6.3 Ensure browsing a file or symbol does not replace the active flow, and that Explore Calls is the explicit replacement action; test flow preservation and replacement.
- [x] 6.4 Add recent entry points stored per workspace with the configured limit and no automatic analysis; test persistence and bounded growth.
- [x] 6.5 Add keyboard accessibility for tree expansion, file selection, symbol selection and panel collapse; test focus and activation paths.

## 7. Verification and documentation

- [x] 7.1 Add Extension Host tests for lazy directory listing, exclusions, symlink safety, file search, document symbols and preview against the real VS Code filesystem.
- [x] 7.2 Add real-provider tests for symbol lists and source preview in Dart and TypeScript when available; classify unavailable providers as BLOCKED.
- [x] 7.3 Run `npm run check` and fix all type, lint and unit failures.
- [x] 7.4 Run `npm run test:integration` and record passed, failed and blocked project-explorer scenarios.
- [x] 7.5 Update `README.md` and the Code Flow documentation with workspace selection, lazy navigation, symbol actions and limitations; update the QA matrix rows covered by this change.
