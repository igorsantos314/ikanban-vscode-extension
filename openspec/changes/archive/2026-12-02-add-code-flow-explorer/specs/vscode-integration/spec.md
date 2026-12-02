# Spec Delta

## MODIFIED Requirements

### Requirement: Command registration

The extension SHALL register exactly the commands `ikanban.initialize`, `ikanban.open`, `ikanban.openSpecExplorer`, `ikanban.exploreCodeFlow`, `ikanban.openCodeFlowExplorer`, `ikanban.createTask`, `ikanban.validate`, `ikanban.refresh` and `ikanban.installAgentSkill`. The scaffold `ikanban.helloWorld` command SHALL be removed. Commands SHALL appear in the Command Palette with clear titles. Activation SHALL occur when one of the contributed commands is invoked or when an iKanban webview needs to be restored.

#### Scenario: Commands available

- **WHEN** the extension is activated
- **THEN** all nine iKanban commands are registered and visible in the Command Palette

#### Scenario: OpenSpec command is available

- **WHEN** the user searches the Command Palette for the OpenSpec Explorer
- **THEN** `iKanban: Open OpenSpec Explorer` is offered and opens the webview in the OpenSpec area

#### Scenario: Code Flow commands are available

- **WHEN** the user searches the Command Palette for Code Flow
- **THEN** `iKanban: Explore Code Flow` and `iKanban: Open Code Flow Explorer` are offered

#### Scenario: AI skill command is available

- **WHEN** the user searches the Command Palette for the iKanban skill installer
- **THEN** `ikanban.installAgentSkill` is offered with a clear title and installs the portable skill when invoked

#### Scenario: Create task command is available

- **WHEN** the user searches the Command Palette for creating a task
- **THEN** `iKanban: Create New Task` is offered and starts the task creation flow

#### Scenario: Hello World removed

- **WHEN** the user searches the Command Palette for `Hello World`
- **THEN** no iKanban Hello World command is offered

#### Scenario: Command activation

- **WHEN** the user runs `ikanban.open` before any board is open
- **THEN** the extension activates and opens or restores the board interface

### Requirement: Webview panel lifecycle

`ikanban.open` SHALL open the Kanban interface in a webview panel in the editor area. `ikanban.openSpecExplorer` SHALL open or reveal the same iKanban webview in the OpenSpec area. `ikanban.exploreCodeFlow` SHALL open or reveal the same webview in the Code Flow area with a new flow from the active cursor, while `ikanban.openCodeFlowExplorer` SHALL open or reveal it without an entry symbol. The extension SHALL prevent unnecessary duplicate panels, reuse the existing panel, and reveal it when requested. The user SHALL be able to switch among Board, OpenSpec and Code Flow areas without closing the panel, and each area's applicable state SHALL be preserved while its element still exists. When the panel is reopened or revealed, the extension SHALL refresh the active area from disk. A restored Code Flow panel SHALL NOT restore a stale graph session; it SHALL open in the no-entry search state. The panel SHALL display meaningful empty, initialization, no-OpenSpec, no-flow, Dart-unavailable or error states without crashing or closing, and SHALL use the active VS Code theme.

#### Scenario: Open creates one panel

- **WHEN** the user runs `ikanban.open` twice
- **THEN** only one board panel is present and the existing panel is revealed

#### Scenario: Reopen refreshes state

- **WHEN** the user closes and reopens the board after editing YAML externally
- **THEN** the panel shows the current persisted state

#### Scenario: Empty state before initialization

- **WHEN** the selected workspace has no `.ikanban/board.yaml`
- **THEN** the panel shows an initialization state with an action to initialize the board

#### Scenario: Panel survives errors

- **WHEN** loading the board, OpenSpec data or Code Flow data fails
- **THEN** the panel remains open and displays the error with a retry action

#### Scenario: OpenSpec reuses the panel

- **WHEN** the board panel is already open and the user runs the OpenSpec command
- **THEN** the existing iKanban panel is revealed in the OpenSpec area instead of creating a second panel

#### Scenario: Code Flow reuses the panel

- **WHEN** the user starts a flow while the iKanban panel is already open
- **THEN** the existing panel is revealed in the Code Flow area instead of creating a second panel

#### Scenario: Area switch preserves state

- **WHEN** the user switches from Code Flow to the board and back while the session is still valid
- **THEN** the Code Flow graph, selection and filters are shown again

#### Scenario: Restore has no stale session

- **WHEN** a Code Flow webview is restored after VS Code restarts
- **THEN** it opens in the no-entry search state instead of showing a persisted graph

### Requirement: Typed webview messaging

React and the extension host SHALL communicate only through a centralized typed messaging protocol. Every request SHALL include a message type, a request ID when a response is expected, and a payload. Every response SHALL include the request ID and either validated data or a structured error containing a code and a user-readable message. The protocol SHALL include the board types `board/load`, `board/initialize`, `board/validate`, `column/create`, `column/update`, `column/delete`, `column/reorder`, `task/create`, `task/update`, `task/delete`, `task/move`, `checklist/create`, `checklist/update`, `checklist/delete`, `checklistItem/create`, `checklistItem/update`, `checklistItem/delete`, `checklistItem/toggle`; the OpenSpec types `openspec/load`, `openspec/element`, `openspec/compare`, `openspec/review/update`, `openspec/review/load`; the Code Flow types `codeflow/startFlow`, `codeflow/searchSymbols`, `codeflow/expandNode`, `codeflow/collapseNode`, `codeflow/discardBranch`, `codeflow/getSourceCode`, `codeflow/findImplementations`, `codeflow/bindImplementation`, `codeflow/refreshNode`, `codeflow/refreshFlow`, `codeflow/openInEditor` and `codeflow/disposeSession`; and `file/open`. Code Flow requests SHALL carry a session ID and request ID where applicable. The host SHALL push `openspec/updated` after a debounced OpenSpec change and SHALL push Code Flow graph changes incrementally. Every incoming message SHALL be validated against a runtime schema. Unknown message types, malformed payloads and missing request IDs where required SHALL be rejected with structured errors.

#### Scenario: Valid request receives a response

- **WHEN** the webview sends `task/update` with a request ID and a valid payload
- **THEN** the host replies with the same request ID and the update result or a structured error

#### Scenario: OpenSpec request receives a response

- **WHEN** the webview sends `openspec/review/update` with a request ID and a valid payload
- **THEN** the host persists the review update and replies with the authoritative review result or a structured error

#### Scenario: Valid Code Flow request

- **WHEN** the webview sends `codeflow/expandNode` with a request ID, session ID and node identity
- **THEN** the host replies with that request ID and the incremental nodes and edges, or a structured error

#### Scenario: Unknown message rejected

- **WHEN** the webview sends an unregistered message type
- **THEN** the host replies with an unsupported-message error and performs no filesystem or provider operation

#### Scenario: Malformed payload rejected

- **WHEN** a message payload fails schema validation
- **THEN** the host replies with a validation error and does not trust any client-side validation

#### Scenario: Structured error response

- **WHEN** an application use case fails
- **THEN** the response contains an error code and an actionable message without a raw stack trace

#### Scenario: Request ID correlation

- **WHEN** multiple requests are in flight
- **THEN** each response is correlated to its request by ID and cannot resolve a different request

#### Scenario: Stale session response rejected

- **WHEN** a Code Flow response belongs to a session that was replaced
- **THEN** the host and webview ignore it and the current session is unchanged

#### Scenario: Incremental graph delivery

- **WHEN** a node is expanded successfully
- **THEN** the host sends only the new or changed nodes and edges, not the entire graph

## ADDED Requirements

### Requirement: Code Flow editor entry points

The extension SHALL contribute **Explore Code Flow** to the editor context menu for Dart files only. The command SHALL resolve the active document and cursor position, validate the Dart language, identify a valid root symbol or present a selection when several are valid, and open the Code Flow area with a new flow. The Command Palette equivalents SHALL be `iKanban: Explore Code Flow` and `iKanban: Open Code Flow Explorer`. When opened without an entry symbol, the feature SHALL offer explicit Dart symbol search and SHALL NOT query workspace symbols automatically. Non-Dart files SHALL NOT show the context-menu entry and SHALL receive a clear unsupported-language message if a command is invoked another way.

#### Scenario: Dart context menu entry

- **WHEN** the user opens the editor context menu on a Dart file
- **THEN** Explore Code Flow is offered

#### Scenario: Non-Dart context menu is clean

- **WHEN** the user opens the editor context menu on a non-Dart file
- **THEN** Explore Code Flow is not offered

#### Scenario: Start from the editor

- **WHEN** the user invokes Explore Code Flow with the cursor on a valid Dart method
- **THEN** the Code Flow area opens with that method as the root and only its direct calls loaded

#### Scenario: Open without an entry

- **WHEN** the user runs `iKanban: Open Code Flow Explorer`
- **THEN** the area opens in the search state without a root graph or automatic workspace-symbol query

### Requirement: Code Flow host authority and limits

The Extension Host SHALL be the source of truth for Code Flow nodes, edges, generation, caches and pending work. The webview SHALL keep only presentation state and SHALL NOT access the filesystem or run semantic analysis. Graph updates SHALL be incremental and SHALL NOT serialize the complete graph or complete files on every change. The host SHALL enforce the configured node, edge, depth, visibility, concurrency, queue, cache, search, history and timeout limits before doing provider work. Requests that exceed a limit SHALL return a structured, user-readable restriction without discarding already loaded results.

#### Scenario: Webview does not analyze

- **WHEN** the webview displays a graph or source
- **THEN** it uses host-provided data and does not read files or call language providers directly

#### Scenario: Limit enforced by the host

- **WHEN** an expansion would exceed a configured limit
- **THEN** the host refuses only that operation and returns the specific restriction

#### Scenario: Source is fetched on demand

- **WHEN** the user selects a node
- **THEN** the host sends only that symbol's source, not the source of every loaded node

### Requirement: Code Flow workspace events and refresh

The extension SHALL observe Dart document changes, saves, file renames, deletions, workspace-folder changes and relevant Dart analysis-configuration changes without creating its own index. It SHALL use open documents, including unsaved changes, for source reads. When an event can affect the active session, the extension SHALL invalidate the affected semantic caches, advance the analysis generation, discard outdated responses, mark affected nodes and edges stale and notify the webview. The MVP SHALL prefer conservative invalidation when indirect impact is uncertain and SHALL NOT rebuild the whole graph automatically after every change. The user SHALL be able to refresh a node, refresh the flow or start a new flow from the selected symbol.

#### Scenario: Document edit

- **WHEN** a Dart document used by the session changes
- **THEN** the host invalidates affected analysis and the webview reports that the flow is outdated

#### Scenario: Unsaved document

- **WHEN** the user has unsaved edits in an open Dart document and selects a symbol
- **THEN** the host reads the current editor content

#### Scenario: File rename or delete

- **WHEN** a file used by the session is renamed or deleted
- **THEN** affected nodes are marked stale and the user is notified without crashing the panel

#### Scenario: Conservative refresh

- **WHEN** the host cannot determine the exact indirect impact of a change
- **THEN** it invalidates conservatively and does not rebuild the entire graph automatically

### Requirement: Code Flow security and read-only isolation

Code Flow SHALL be read-only. It SHALL NOT modify analyzed files, execute project code, run Flutter or Dart commands, run package scripts or execute commands found in comments or configuration. It SHALL NOT send source code to external services, add source-containing telemetry, use a local HTTP server for webview communication or bypass VS Code or Dart extension security restrictions. All webview messages SHALL be validated, including URIs, symbol identifiers, session identifiers, ranges and argument limits. Reads SHALL be restricted to files authorized by the feature policy, with safe handling of symlinks and paths outside the workspace. The webview SHALL use an appropriate Content Security Policy and SHALL render source as text, never as executable HTML. The feature SHALL respect Workspace Trust. This policy SHALL NOT be presented as a guarantee of isolation from other installed VS Code language providers.

#### Scenario: Untrusted workspace

- **WHEN** the workspace is untrusted
- **THEN** Code Flow remains read-only and does not execute code or write files

#### Scenario: Malicious message

- **WHEN** the webview sends an invalid URI, oversized payload or unknown session
- **THEN** the host rejects it without reading files or invoking a provider

#### Scenario: Path outside the workspace

- **WHEN** a provider returns a URI outside the authorized workspace or package roots
- **THEN** the feature handles it according to the external-code policy and does not read arbitrary files

#### Scenario: Source is text

- **WHEN** source contains HTML or script-like content
- **THEN** it is rendered as literal text and cannot execute

#### Scenario: No external transfer

- **WHEN** Code Flow analyzes a symbol
- **THEN** no source is sent to an external service and no HTTP server is started

### Requirement: Code Flow lifecycle and non-regression

Closing the Code Flow area or the iKanban panel, switching workspace, starting a new flow or deactivating the extension SHALL dispose the active Code Flow session, caches, queued requests, timers, document listeners and provider listeners owned by the feature. No Code Flow background analysis SHALL continue without user interaction. Code Flow SHALL NOT modify or regress the Kanban board, task storage, OpenSpec Explorer, agent skill installation, existing commands or existing webview messaging.

#### Scenario: Close the panel

- **WHEN** the iKanban panel is closed with an active Code Flow session
- **THEN** the session, caches, queue, timers and listeners are disposed

#### Scenario: Switch workspace

- **WHEN** the active workspace changes
- **THEN** the previous Code Flow session and caches are not reused

#### Scenario: Start a new flow

- **WHEN** the user starts a new flow while another is active
- **THEN** the previous session is invalidated and its queued responses cannot modify the new one

#### Scenario: Kanban still works

- **WHEN** Code Flow is available but unused
- **THEN** the board, task panels, validation and OpenSpec Explorer continue to operate as before
