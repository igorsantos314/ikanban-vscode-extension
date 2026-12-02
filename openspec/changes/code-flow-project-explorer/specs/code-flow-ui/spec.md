# Spec Delta

## ADDED Requirements

### Requirement: Project and symbol panel

The left panel of Code Flow Explorer SHALL provide a **Files** section and a **Symbols** section. It SHALL show the active project, workspace selection when several folders exist, a lazy directory tree, a file-name search, file and folder icons, language labels, a selected-file highlight, per-directory refresh and a symbols list for the selected file. Both sections SHALL be collapsible or resizable.

Selecting a file SHALL update the symbols and source preview without destroying the active flow. Selecting a symbol SHALL show its complete source and the symbol actions described by the project-explorer capability. The panel SHALL show explicit loading, empty, excluded, search-limit and provider-unavailable states. It SHALL NOT show a fabricated symbol hierarchy or trigger call analysis on file selection.

#### Scenario: Project and symbols visible

- **WHEN** a flow is open and a file is selected
- **THEN** the left panel shows the project tree, the selected file and its symbols

#### Scenario: Flow preserved while browsing

- **WHEN** the user selects another file
- **THEN** the active graph and its selection remain available and the source panel shows the file's symbol preview

#### Scenario: Symbol selection

- **WHEN** the user selects a method in the Symbols section
- **THEN** the source reader shows its complete source and the symbol actions are available

#### Scenario: Empty symbol list

- **WHEN** the selected file returns no symbols
- **THEN** the Symbols section explains the empty result and offers Open in Editor

#### Scenario: Search limit

- **WHEN** the file search reaches its result limit
- **THEN** the panel reports that the result is partial

#### Scenario: Panel collapse

- **WHEN** the user collapses the project panel
- **THEN** the flow and source panels remain usable and the panel can be restored
