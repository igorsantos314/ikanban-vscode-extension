# Spec Delta

## ADDED Requirements

### Requirement: Board reading position persistence

The board SHALL preserve each column's scroll offset and valid loaded page when the iKanban webview is hidden behind another editor tab and shown again, and when the webview is reloaded for the same workspace. A visibility refresh SHALL NOT reset the board to the first page or jump the scroll to the top unless the underlying tasks for that column actually changed. The restored position SHALL be clamped to the available content, and state saved for a different workspace SHALL NOT be applied.

#### Scenario: Return from another editor tab

- **WHEN** the user scrolls a column, opens another editor tab and returns to the iKanban panel
- **THEN** every column keeps its previous scroll offset and loaded pages

#### Scenario: Loaded pages survive a visibility refresh

- **WHEN** the panel becomes visible again and the column task revision is unchanged
- **THEN** the previously loaded pages remain and the board does not jump to the top

#### Scenario: Changed column resets predictably

- **WHEN** the column tasks changed externally while the panel was hidden
- **THEN** only that column returns to its first page and the other columns keep their position

#### Scenario: Reload restores the position

- **WHEN** the webview is reloaded for the same workspace
- **THEN** the board restores the saved per-column offsets and valid page cursors

#### Scenario: Stale or foreign state

- **WHEN** the saved state is malformed, from an older format or from another workspace
- **THEN** the board starts at the top without throwing and replaces the invalid state
