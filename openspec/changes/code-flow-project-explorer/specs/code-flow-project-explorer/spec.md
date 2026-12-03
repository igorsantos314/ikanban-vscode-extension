# Spec Delta

## Purpose

Makes the project itself the entry point of Code Flow Explorer through workspace selection, lazy directory and file navigation, semantic symbol browsing and explicit symbol actions, without indexing the workspace or analyzing unselected symbols.

## ADDED Requirements

### Requirement: Workspace selection

When Code Flow Explorer opens, it SHALL list the currently available authorized workspace folders and SHALL allow the user to select the active project. It SHALL support single-root and multi-root workspaces, SHALL identify the project associated with the current exploration and SHALL keep symbols from different projects distinct. When no workspace folder is available, it SHALL show clear instructions for opening a folder and SHALL NOT start analysis. Opening the explorer SHALL NOT analyze the whole workspace.

#### Scenario: Single-root workspace

- **WHEN** the explorer opens with one workspace folder
- **THEN** that folder is the active project and its root is shown in the project tree

#### Scenario: Multi-root selection

- **WHEN** the workspace has several folders
- **THEN** the user can choose the active project and the selection is reflected in the tree and session

#### Scenario: No workspace

- **WHEN** no workspace folder is open
- **THEN** the explorer instructs the user to open a folder and sends no provider request

#### Scenario: No automatic analysis

- **WHEN** the explorer opens and a project is selected
- **THEN** no call hierarchy, document symbol or source request is sent until the user selects a file or symbol

### Requirement: Lazy directory tree and exclusions

The project tree SHALL list a directory only when the user explicitly expands it. It SHALL allow expanding and collapsing directories, refreshing an individual directory, highlighting the selected file, and preserving expanded state during the session. It SHALL display file and folder icons and language information when relevant.

It SHALL hide by default `.git`, `node_modules`, `.dart_tool`, `build`, `dist`, `coverage`, package caches and generated dependency directories, and SHALL respect applicable workspace `files.exclude` and `search.exclude` settings. It SHALL NOT recursively follow symbolic links or create filesystem exploration cycles. When the public filesystem API exposes a symbolic link, the tree SHALL show it as a non-expandable link; when the public API omits a symbolic-link entry, the tree SHALL NOT follow it and SHALL record the provider limitation. A direct request for a symbolic-link path SHALL be rejected. It SHALL NOT recursively read the whole project when the explorer opens.

#### Scenario: Expand one directory

- **WHEN** the user expands `lib/features`
- **THEN** only that directory is read and its immediate children are listed

#### Scenario: Excluded directory

- **WHEN** a directory is in the default exclusion set or the active workspace excludes
- **THEN** it is hidden from the tree by default

#### Scenario: Symbolic link

- **WHEN** a directory entry is exposed by the public filesystem API as a symbolic link
- **THEN** the tree shows it as a non-expandable link and does not follow it

#### Scenario: Provider omits a symbolic link

- **WHEN** the public filesystem API omits a symbolic-link entry
- **THEN** the tree does not follow it, a direct request for that path is rejected and the provider limitation is recorded

#### Scenario: Preserve expansion

- **WHEN** the user selects a file and later returns to the tree
- **THEN** previously expanded directories remain expanded

#### Scenario: Refresh one directory

- **WHEN** the user refreshes a directory
- **THEN** only that directory listing is re-read

### Requirement: File search

The explorer SHALL allow searching for files by name within the active project. Search SHALL use VS Code's workspace file search with explicit exclusions and a result limit, SHALL debounce input, SHALL ignore stale responses and SHALL offer cancellation or supersession when a newer query starts. Search SHALL NOT trigger provider analysis and SHALL NOT build a persistent file index.

#### Scenario: Search by file name

- **WHEN** the user types `payment`
- **THEN** matching files within the active project and limits are listed after the debounce

#### Scenario: Search excludes dependencies

- **WHEN** a matching path is inside `node_modules` or another excluded directory
- **THEN** it is not returned by default

#### Scenario: Stale search response

- **WHEN** an older search response arrives after a newer query
- **THEN** the older response is ignored

#### Scenario: Search limit

- **WHEN** more files match than the configured limit
- **THEN** the result is marked partial and the limit is reported

### Requirement: File selection and document symbols

Selecting a source file SHALL open or read the current document, request its document symbols, display the semantic hierarchy and allow selecting individual classes, interfaces, methods and functions. The hierarchy SHALL preserve provider nesting and SHALL show the owner context. Selecting a file SHALL NOT initiate call analysis for every function it contains.

When the document has no recognized symbols, the explorer SHALL show a meaningful empty state and SHALL NOT fabricate a semantic structure. Non-source files MAY be inspected as text when supported, but SHALL NOT trigger language analysis.

#### Scenario: Open a Dart file

- **WHEN** the user selects `payment_cubit.dart`
- **THEN** the symbol panel lists `PaymentCubit` and its methods, including `registerPayment`

#### Scenario: Open a TypeScript file

- **WHEN** the user selects `payment.controller.ts`
- **THEN** the symbol panel lists the controller class and its methods

#### Scenario: Large file

- **WHEN** the user selects a file with many symbols
- **THEN** only its document symbols are requested and no call analysis starts

#### Scenario: No symbols

- **WHEN** the document-symbol provider returns no recognized symbols
- **THEN** the panel explains that no symbols were returned and offers Open in Editor

#### Scenario: Non-source file

- **WHEN** the user selects `package.json`
- **THEN** the file can be inspected as text without language analysis

### Requirement: Symbol selection and actions

Selecting a symbol SHALL display its complete source in the source reader, including its qualified name, owning class, relative path and range. The explorer SHALL offer **Explore Calls**, **Find Callers**, **Find References**, **Explore From Here** and **Open in Editor** for symbols that can be resolved by the provider.

When a symbol cannot serve as a call-hierarchy root, the explorer SHALL show its source and explicitly communicate that call exploration is unavailable for that symbol. **Find Callers** and **Find References** SHALL be performed only on explicit request and SHALL NOT be converted into outgoing call edges. A symbol reference SHALL NOT be presented as a direct call.

#### Scenario: Select a method

- **WHEN** the user selects `registerPayment()`
- **THEN** its complete source is shown with the class, file and range

#### Scenario: Explore calls

- **WHEN** the user activates Explore Calls on a resolvable method
- **THEN** a flow starts with that method as root and only its direct calls are loaded

#### Scenario: Find callers

- **WHEN** the user activates Find Callers on a method
- **THEN** incoming calls are listed separately with caller names, owners and call sites

#### Scenario: Find references

- **WHEN** the user activates Find References
- **THEN** reference locations are listed without being turned into call edges

#### Scenario: Symbol is not a call root

- **WHEN** the provider cannot prepare a call hierarchy for the selected symbol
- **THEN** the source remains readable and the limitation is stated

#### Scenario: Reference is not a call

- **WHEN** a symbol is only referenced and the call hierarchy reports no call
- **THEN** it is shown as a reference, not as a confirmed call

### Requirement: Source preview without flow analysis

The explorer SHALL retrieve and display a selected symbol's complete source without creating a new flow or expanding its calls. Source preview SHALL validate the document, range and workspace boundary, SHALL use the current document content including unsaved edits, and SHALL apply the same safe-range and large-source rules as the source reader.

#### Scenario: Preview before exploring

- **WHEN** the user selects a symbol but does not activate Explore Calls
- **THEN** its source is shown and no call-hierarchy request is made

#### Scenario: Unsaved edit

- **WHEN** the document has unsaved changes
- **THEN** the preview shows the current editor content

#### Scenario: Invalid range

- **WHEN** the symbol range is stale or invalid
- **THEN** the preview reports the limitation and offers Open in Editor

### Requirement: Flow preservation and recent entry points

Browsing files and symbols SHALL NOT destroy or silently replace the active flow. Starting a flow SHALL remain an explicit action. If the developer starts a flow from another file or symbol, the previous flow MAY be replaced only after an explicit action and the replacement SHALL be observable. The explorer SHALL keep a bounded list of recent entry points for the active workspace and SHALL NOT analyze a recent entry until it is selected.

#### Scenario: Inspect another file during a flow

- **WHEN** a flow is open and the user selects another file
- **THEN** the existing graph and selection remain available and the new file's symbols are shown separately

#### Scenario: Start a new flow

- **WHEN** the user explicitly starts a flow from another symbol
- **THEN** a new session replaces the previous active session and the replacement is visible

#### Scenario: Recent entry points

- **WHEN** the user has started flows from several symbols
- **THEN** the most recent entries are listed up to the configured limit

### Requirement: Project navigation diagnostics

The project explorer SHALL emit bounded local diagnostic events for directory expansion, document selection, document-symbol requests and results, file searches, preview requests and results, caller and reference requests, and rejected paths. Each event SHALL include the workspace identifier and, when applicable, the request identifier, duration, result count and error category. It SHALL NOT include source text. These events SHALL follow the retention and privacy rules of the diagnostics capability.

#### Scenario: Directory expansion is traceable

- **WHEN** the user expands a directory
- **THEN** a diagnostic event records the workspace, directory, duration and child count

#### Scenario: Rejected path is traceable

- **WHEN** a path request is rejected by validation
- **THEN** a diagnostic event records the rejection category without reading the filesystem

#### Scenario: Preview does not log source

- **WHEN** a source preview is loaded
- **THEN** the diagnostic event records the range and length but not the source text

### Requirement: Workspace-bound path validation

Every project tree, search, preview, symbol, caller and reference request SHALL validate the workspace identifier, URI and path against authorized workspace folders before reading the filesystem. The feature SHALL reject paths that escape the authorized roots, unsupported URI schemes, symbolic-link traversal and malformed messages. It SHALL remain read-only.

#### Scenario: Path outside the workspace

- **WHEN** a webview message requests `/etc/passwd`
- **THEN** the request is rejected before any filesystem read

#### Scenario: Other workspace folder

- **WHEN** a request names a workspace folder that is not currently authorized
- **THEN** the request is rejected

#### Scenario: Malformed message

- **WHEN** a project-tree request is missing a workspace identifier or contains an invalid path
- **THEN** the router returns a validation error and calls no provider or filesystem API
