# Proposal

## Why

After the language foundation, a developer can start a flow only by searching for a symbol or by invoking a command from an already open editor. There is no project explorer, no file hierarchy, no document-symbol browser and no way to inspect a symbol's source before starting a flow. The feature therefore still depends on the conventional VS Code Explorer and editor tabs to find the entry point, which defeats the comprehension-workspace goal.

This change makes the project itself the entry point: workspace folders, lazy directories, files, semantic symbols and explicit symbol actions become available inside Code Flow Explorer without indexing the workspace or analyzing symbols the user has not chosen.

## What Changes

- Add workspace-folder selection for single-root and multi-root workspaces. Code Flow Explorer SHALL list authorized workspace folders, let the user choose the active project, and keep project identity separate in sessions and caches. Opening the feature without a workspace SHALL show clear instructions and SHALL NOT analyze anything.
- Add a lazy project tree backed by `vscode.workspace.fs.readDirectory`. Directories load only when expanded; expanded state, selected file and directory refresh state are preserved during the session. The tree uses file/folder icons, language labels, a configurable exclusion set (`.git`, `node_modules`, `.dart_tool`, `build`, `dist`, `coverage`, cache and dependency directories) and respects workspace exclusion settings. Symbolic links are not followed and filesystem cycles are prevented.
- Add file-name search through `vscode.workspace.findFiles` with an explicit result limit, exclusions, debounce and stale-response cancellation. No recursive project scan occurs on open.
- Add a document-symbol explorer. Selecting a source file opens or reads the current document, requests document symbols, preserves the semantic hierarchy and lists classes, interfaces, functions, methods, constructors, getters, setters, fields, nested functions, React components, hooks and functions assigned to variables when the provider reports them. Selecting a symbol shows its complete source in the reader and offers **Explore Calls**, **Find Callers**, **Find References**, **Explore From Here** and **Open in Editor**.
- Add on-demand symbol source preview without creating a flow or analyzing every function in the file. Selecting a file SHALL NOT initiate call analysis. A symbol that cannot serve as a call-hierarchy root remains readable and explicitly reports the limitation.
- Add incoming-call exploration and reference lookup as explicit provider operations with bounded results. Incoming calls are shown separately from the outgoing tree and are never fabricated. References are listed as navigation locations, not converted into call edges.
- Preserve the current flow when the developer browses another file or symbol. File/symbol exploration SHALL NOT destroy or silently replace the active graph; starting a new flow remains an explicit action.
- Add recent entry points scoped to the active workspace, with a bounded list and no automatic analysis.
- Validate every webview path, URI, workspace identifier and symbol location against authorized workspace folders before reading the filesystem.

## Capabilities

### New Capabilities

- `code-flow-project-explorer`: workspace selection, lazy directory tree, file search and exclusions, document-symbol explorer, source preview, recent entry points and explicit symbol actions.

### Modified Capabilities

- `code-flow-engine`: add bounded incoming-call exploration and reference lookup without mixing callers into the outgoing call tree.
- `code-flow-language-providers`: add incoming-call and reference operations to the language-provider contract with explicit capability outcomes.
- `code-flow-ui`: add the project/symbol panel and symbol actions while preserving the active flow and the source reader.

## Impact

- **Application**: new project/workspace service, lazy directory and file-search service, symbol-preview service, incoming-call/reference operations, path containment validation.
- **Protocol/host**: workspace-folder listing and selection, directory listing, file search, document symbols, source preview, callers, references and refresh-directory requests; per-workspace session routing.
- **Infrastructure**: filesystem listing with exclusions and symlink safety, language detection for files, bounded directory cache and invalidation on changes.
- **Webview**: left panel with Files and Symbols, file icons, search, expansion state, symbol list, preview and actions; flow and source panels remain.
- **Security**: workspace-bound path validation, read-only transport, no arbitrary file reads outside authorized folders, no symlink recursion.
- **Tests**: lazy-listing tests, exclusion and symlink tests, multi-root isolation, document-symbol mapping, preview source, incoming calls, references, and UI interaction tests.
- **Compatibility**: existing search and editor entry points remain available. No new language server, index or runtime execution is introduced.
