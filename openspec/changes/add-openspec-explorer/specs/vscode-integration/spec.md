# Spec Delta

## MODIFIED Requirements

### Requirement: Command registration

The extension SHALL register exactly the commands `ikanban.initialize`, `ikanban.open`, `ikanban.openSpecExplorer`, `ikanban.createTask`, `ikanban.validate`, `ikanban.refresh` and `ikanban.installAgentSkill`. The scaffold `ikanban.helloWorld` command SHALL be removed. Commands SHALL appear in the Command Palette with clear titles. Activation SHALL occur when one of the contributed commands is invoked or when an iKanban webview needs to be restored.

#### Scenario: Commands available

- **WHEN** the extension is activated
- **THEN** all seven iKanban commands are registered and visible in the Command Palette

#### Scenario: OpenSpec command is available

- **WHEN** the user searches the Command Palette for the OpenSpec Explorer
- **THEN** `iKanban: Open OpenSpec Explorer` is offered and opens the webview in the OpenSpec area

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

`ikanban.open` SHALL open the Kanban interface in a webview panel in the editor area, and `ikanban.openSpecExplorer` SHALL open or reveal the same iKanban webview in the OpenSpec area. The extension SHALL prevent unnecessary duplicate panels, reuse the existing panel, and reveal it when requested. The user SHALL be able to switch between Board and OpenSpec areas without closing the panel, and each area's applicable state SHALL be preserved while its element still exists. When the panel is reopened or revealed, the extension SHALL refresh the active area from disk. The panel SHALL display meaningful empty, initialization, no-OpenSpec or error states without crashing or closing, and SHALL use the active VS Code theme.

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

- **WHEN** loading the board or OpenSpec data fails
- **THEN** the panel remains open and displays the error with a retry action

#### Scenario: OpenSpec reuses the panel

- **WHEN** the board panel is already open and the user runs the OpenSpec command
- **THEN** the existing iKanban panel is revealed in the OpenSpec area instead of creating a second panel

#### Scenario: Area switch preserves state

- **WHEN** the user switches from OpenSpec back to the board
- **THEN** the board content is shown again with its prior state when it still exists

### Requirement: Typed webview messaging

React and the extension host SHALL communicate only through a centralized typed messaging protocol. Every request SHALL include a message type, a request ID when a response is expected, and a payload. Every response SHALL include the request ID and either validated data or a structured error containing a code and a user-readable message. The protocol SHALL include the board types `board/load`, `board/initialize`, `board/validate`, `column/create`, `column/update`, `column/delete`, `column/reorder`, `task/create`, `task/update`, `task/delete`, `task/move`, `checklist/create`, `checklist/update`, `checklist/delete`, `checklistItem/create`, `checklistItem/update`, `checklistItem/delete`, `checklistItem/toggle`; the OpenSpec types `openspec/load`, `openspec/element`, `openspec/compare`, `openspec/review/update`, `openspec/review/load`; and `file/open`. The host SHALL push `openspec/updated` after a debounced OpenSpec change. Every incoming message SHALL be validated against a runtime schema. Unknown message types, malformed payloads and missing request IDs where required SHALL be rejected with structured errors.

#### Scenario: Valid request receives a response

- **WHEN** the webview sends `task/update` with a request ID and a valid payload
- **THEN** the host replies with the same request ID and the update result or a structured error

#### Scenario: OpenSpec request receives a response

- **WHEN** the webview sends `openspec/review/update` with a request ID and a valid payload
- **THEN** the host persists the review update and replies with the authoritative review result or a structured error

#### Scenario: Unknown message rejected

- **WHEN** the webview sends an unregistered message type
- **THEN** the host replies with an unsupported-message error and performs no filesystem operation

#### Scenario: Malformed payload rejected

- **WHEN** a message payload fails schema validation
- **THEN** the host replies with a validation error and does not trust any client-side validation

#### Scenario: Structured error response

- **WHEN** an application use case fails
- **THEN** the response contains an error code and an actionable message without a raw stack trace

#### Scenario: Request ID correlation

- **WHEN** multiple requests are in flight
- **THEN** each response is correlated to its request by ID and cannot resolve a different request

### Requirement: External change integration

The board host SHALL observe `.ikanban/**/*.yaml` through a filesystem watcher and SHALL push refreshed state to the open webview after debounced changes. The OpenSpec host SHALL observe the selected project's `openspec/**/*.md` and `openspec/config.yaml`, SHALL debounce bursts and SHALL push only the affected OpenSpec models to the open webview. Events for the extension's own writes SHALL be suppressed so they do not cause redundant reload loops. Unsaved dialog input in the webview SHALL not be overwritten by a board refresh; instead, the next save SHALL produce a conflict error that the user can resolve by reloading. An OpenSpec refresh SHALL preserve selection, expansion, tab, filters and review state when the referenced elements still exist.

#### Scenario: External change updates the open panel

- **WHEN** a YAML file changes outside iKanban
- **THEN** the open panel receives refreshed board state after the debounce interval

#### Scenario: Own write does not echo

- **WHEN** the extension persists a task
- **THEN** the watcher event for that write does not trigger an additional refresh cycle

#### Scenario: Dialog conflict surfaced

- **WHEN** the webview has unsaved task edits and a refresh reveals changed persisted content
- **THEN** the subsequent save fails with a conflict message and the dialog stays open

#### Scenario: OpenSpec document changes externally

- **WHEN** a Markdown file under `openspec/` is created, changed or deleted
- **THEN** the OpenSpec area receives refreshed affected models after the debounce interval without reloading the board

#### Scenario: Review write does not echo

- **WHEN** the extension persists local review data under `.ikanban`
- **THEN** the OpenSpec watcher does not treat it as a source-document change

### Requirement: Lifecycle and resource disposal

All registered commands, the webview panel, the board filesystem watcher, the OpenSpec filesystem watcher, parser caches, the diagnostic collection, the output channel and debounce timers SHALL be disposed when the extension deactivates or the panel is closed. No watcher or timer SHALL continue running after disposal.

#### Scenario: Deactivation releases resources

- **WHEN** the extension deactivates
- **THEN** its commands, watchers, parser caches, diagnostics, panel and timers are disposed

#### Scenario: Closing the panel stops panel work

- **WHEN** the board panel is closed
- **THEN** pending panel-specific timers and watchers are cleared and reopening starts from persisted state
