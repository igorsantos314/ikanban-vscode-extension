# Spec Delta

## REMOVED Requirements

### Requirement: Command registration

**Reason**: The Code Flow commands are retired and the remaining command set is smaller.

**Migration**: Use the replacement requirement `Command registration after flow retirement`; history is preserved in `flows-and-specs/`.

### Requirement: Webview panel lifecycle

**Reason**: The Code Flow panel area is retired and the panel now hosts only Board and OpenSpec.

**Migration**: Use the replacement requirement `Webview panel lifecycle after flow retirement`; history is preserved in `flows-and-specs/`.

### Requirement: Typed webview messaging

**Reason**: The `codeflow/*` protocol types and graph pushes are retired.

**Migration**: Use the replacement requirement `Typed webview messaging after flow retirement`; history is preserved in `flows-and-specs/`.

### Requirement: Remembered active area

**Reason**: The `codeFlow` area no longer exists, so the persisted area set is reduced and legacy values must fall back safely.

**Migration**: Use the replacement requirement `Remembered active area after flow retirement`; history is preserved in `flows-and-specs/`.

### Requirement: Code Flow editor entry points

**Reason**: Code Flow Explorer is retired from the product.

**Migration**: The command and editor context-menu entry are removed. Historical behavior and specifications are preserved in `flows-and-specs/`.

### Requirement: Code Flow host authority and limits

**Reason**: Code Flow Explorer is retired from the product.

**Migration**: The host no longer owns Code Flow nodes, edges, generations, caches or pending work. The historical requirement is preserved in `flows-and-specs/`.

### Requirement: Code Flow workspace events and refresh

**Reason**: Code Flow Explorer is retired from the product.

**Migration**: Code Flow document, workspace and analysis invalidation listeners are removed. Board and OpenSpec watchers remain.

### Requirement: Code Flow security and read-only isolation

**Reason**: Code Flow Explorer is retired from the product.

**Migration**: The Code Flow filesystem/provider surface is removed, reducing the extension's attack surface. The historical security policy is preserved in `flows-and-specs/`.

### Requirement: Code Flow lifecycle and non-regression

**Reason**: Code Flow Explorer is retired from the product.

**Migration**: Code Flow session, cache, queue, timer and provider disposal is removed with the feature. Board and OpenSpec lifecycle behavior remains.

## ADDED Requirements

### Requirement: Command registration after flow retirement

The extension SHALL register exactly the commands `ikanban.initialize`, `ikanban.open`, `ikanban.openSpecExplorer`, `ikanban.createTask`, `ikanban.validate`, `ikanban.refresh` and `ikanban.installAgentSkill`. The retired Code Flow commands `ikanban.exploreCodeFlow`, `ikanban.openCodeFlowExplorer` and `ikanban.showCodeFlowDiagnostics` SHALL NOT be registered or contributed. The scaffold `ikanban.helloWorld` command SHALL be removed. Commands SHALL appear in the Command Palette with clear titles. Activation SHALL occur when one of the contributed commands is invoked or when an iKanban webview needs to be restored.

#### Scenario: Commands available

- **WHEN** the extension is activated
- **THEN** all seven remaining iKanban commands are registered and visible in the Command Palette

#### Scenario: OpenSpec command is available

- **WHEN** the user searches the Command Palette for the OpenSpec Explorer
- **THEN** `iKanban: Open OpenSpec Explorer` is offered and opens the webview in the OpenSpec area

#### Scenario: Code Flow commands are absent

- **WHEN** the user searches the Command Palette for Code Flow
- **THEN** no Code Flow command is offered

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

### Requirement: Webview panel lifecycle after flow retirement

`ikanban.open` SHALL open the Kanban interface in a webview panel in the editor area. `ikanban.openSpecExplorer` SHALL open or reveal the same iKanban webview in the OpenSpec area. The extension SHALL prevent unnecessary duplicate panels, reuse the existing panel and reveal it when requested. The user SHALL be able to switch between the Board and OpenSpec areas without closing the panel, and each area's applicable state SHALL be preserved while its element still exists. When the panel is reopened or revealed, the extension SHALL refresh the active area from disk. The panel SHALL display meaningful empty, initialization, no-OpenSpec and error states without crashing or closing, and SHALL use the active VS Code theme. The retired Code Flow area SHALL NOT be created, restored or reachable.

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

- **WHEN** loading board or OpenSpec data fails
- **THEN** the panel remains open and displays the error with a retry action

#### Scenario: OpenSpec reuses the panel

- **WHEN** the board panel is already open and the user runs the OpenSpec command
- **THEN** the existing iKanban panel is revealed in the OpenSpec area instead of creating a second panel

#### Scenario: Area switch preserves state

- **WHEN** the user switches between Board and OpenSpec while both areas are available
- **THEN** each area's loaded data and applicable reading position are preserved

#### Scenario: Code Flow is unreachable

- **WHEN** the webview is opened or restored
- **THEN** no Code Flow area, command or persisted session is restored

### Requirement: Typed webview messaging after flow retirement

React and the extension host SHALL communicate only through a centralized typed messaging protocol. Every request SHALL include a message type, a request ID when a response is expected, and a payload. Every response SHALL include the request ID and either validated data or a structured error containing a code and a user-readable message. The protocol SHALL include the board types `board/load`, `board/initialize`, `board/validate`, `column/create`, `column/update`, `column/delete`, `column/reorder`, `task/create`, `task/update`, `task/delete`, `task/move`, `checklist/create`, `checklist/update`, `checklist/delete`, `checklistItem/create`, `checklistItem/update`, `checklistItem/delete`, `checklistItem/toggle`; the OpenSpec types `openspec/load`, `openspec/element`, `openspec/compare`, `openspec/review/update`, `openspec/review/load`; and `file/open`. The retired `codeflow/*` request types and incremental Code Flow graph pushes SHALL NOT be part of the protocol. The host SHALL push `openspec/updated` after a debounced OpenSpec change. Every incoming message SHALL be validated against a runtime schema. Unknown message types, malformed payloads and missing request IDs where required SHALL be rejected with structured errors.

#### Scenario: Valid request receives a response

- **WHEN** the webview sends `task/update` with a request ID and a valid payload
- **THEN** the host replies with the same request ID and the update result or a structured error

#### Scenario: OpenSpec request receives a response

- **WHEN** the webview sends `openspec/review/update` with a request ID and a valid payload
- **THEN** the host persists the review update and replies with the authoritative review result or a structured error

#### Scenario: Code Flow message is rejected

- **WHEN** the webview sends a retired `codeflow/*` message
- **THEN** the host rejects it as an unknown message and performs no filesystem or provider operation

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

### Requirement: Remembered active area after flow retirement

The webview SHALL persist the last active iKanban area (`board` or `openSpec`) in local storage so hiding or recreating the webview does not force the Board area. When the webview loads, it SHALL choose the area in this order: an explicit area supplied by the host or an explicit area activation message, then the persisted area for the workspace, then `board`. User navigation between Board and OpenSpec SHALL update the persisted area immediately. Explicit commands SHALL continue to activate their stated area and SHALL update the remembered area. A persisted `codeFlow` value from an older installation SHALL be treated as invalid and SHALL fall back to `board`; the removed Code Flow area SHALL NOT be restored.

#### Scenario: Return to OpenSpec

- **WHEN** the user was in OpenSpec and the webview is recreated
- **THEN** the webview opens in the OpenSpec area and loads the OpenSpec index

#### Scenario: Explicit command wins

- **WHEN** the user runs `iKanban: Open Board` while the remembered area is OpenSpec
- **THEN** the webview opens Board and remembers Board for the next restore

#### Scenario: First visit defaults to Board

- **WHEN** no area has been persisted and the host supplies no explicit area
- **THEN** the webview opens Board

#### Scenario: Area navigation persists

- **WHEN** the user switches from Board to OpenSpec through the product navigation
- **THEN** the OpenSpec area becomes active and is remembered for the next webview recreation

#### Scenario: Legacy Code Flow value falls back

- **WHEN** local storage contains the retired `codeFlow` area value
- **THEN** the webview ignores it and opens the Board area
