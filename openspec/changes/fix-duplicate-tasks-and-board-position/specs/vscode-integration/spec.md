# Spec Delta

## MODIFIED Requirements

### Requirement: Webview panel lifecycle after flow retirement

`ikanban.open` SHALL open the Kanban interface in a webview panel in the editor area. `ikanban.openSpecExplorer` SHALL open or reveal the same iKanban webview in the OpenSpec area. The extension SHALL prevent unnecessary duplicate panels, reuse the existing panel and reveal it when requested. The user SHALL be able to switch between the Board and OpenSpec areas without closing the panel, and each area's applicable state SHALL be preserved while its element still exists. The panel SHALL keep its webview context alive while it is hidden behind another editor tab, so that switching tabs and returning does not reset the board or the OpenSpec Explorer. When the panel is reopened or revealed, the extension SHALL refresh the active area from disk without discarding a valid reading position; a refresh that returns unchanged data SHALL NOT reset scroll, loaded pages or the selected element. The panel SHALL display meaningful empty, initialization, no-OpenSpec and error states without crashing or closing, and SHALL use the active VS Code theme. The retired Code Flow area SHALL NOT be created, restored or reachable.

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

#### Scenario: Switch editor tabs preserves position

- **WHEN** the user views a file in another editor tab and then returns to the iKanban panel
- **THEN** the webview context is still alive and the board or Explorer keeps its previous position

#### Scenario: Visibility refresh does not reset

- **WHEN** the panel becomes visible again and the active area's data is unchanged
- **THEN** the extension does not push a state reset and the user's position is unchanged

#### Scenario: Reload restores the saved position

- **WHEN** the webview context is recreated after a reload
- **THEN** the extension provides the saved view state and the active area restores its position

#### Scenario: Code Flow is unreachable

- **WHEN** the webview is opened or restored
- **THEN** no Code Flow area, command or persisted session is restored

## ADDED Requirements

### Requirement: Versioned webview view state

The webview SHALL persist a compact, versioned view state for the active workspace. The state SHALL be limited to UI concerns such as the active area, scroll offsets, loaded page cursors, selected OpenSpec element, expanded nodes, active tab, reading mode and split position. It SHALL NOT contain task bodies, OpenSpec document text, credentials or file contents. Writes SHALL be debounced, invalid or older-format state SHALL be ignored and replaced, and state saved for a different workspace SHALL be discarded. Losing the state SHALL degrade to the current default position, never to an error.

#### Scenario: State is saved while the user works

- **WHEN** the user scrolls or changes area, selection, tab, mode or split position
- **THEN** the compact view state is saved after a short debounce and without a host request per event

#### Scenario: Invalid state is ignored

- **WHEN** the persisted value is malformed, too large or from an unknown version
- **THEN** the webview starts from its default position and does not throw

#### Scenario: Foreign workspace state

- **WHEN** the persisted state belongs to a different workspace identifier
- **THEN** it is not applied and is replaced by state for the current workspace

#### Scenario: Storage is unavailable

- **WHEN** the webview cannot read or write persisted state
- **THEN** the board and Explorer remain usable with in-memory position only
