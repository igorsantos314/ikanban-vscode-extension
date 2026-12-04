# openspec-explorer Specification

## Purpose
Provides the dedicated OpenSpec navigation and reading experience: a semantic tree, contextual details, requirement and scenario presentation, change dashboards, comparison access, reading modes, search, filters and theme-aware states that make large specification sets easier to understand and review.

## Requirements

### Requirement: OpenSpec entry and product-area navigation

The iKanban interface SHALL expose a navigation option named `OpenSpec` with a specification, hierarchy or document icon. Activating it SHALL open a dedicated OpenSpec Explorer view. The user SHALL be able to switch between the Board and OpenSpec areas without closing the iKanban webview, and each area's selection, expansion, open tab, filters and reading position SHALL be preserved when it still exists. The same view SHALL also be reachable from a registered VS Code command.

#### Scenario: Switch to OpenSpec

- **WHEN** the user activates the OpenSpec navigation option from the iKanban interface
- **THEN** the OpenSpec Explorer opens in place of the board content

#### Scenario: Return to the board

- **WHEN** the user switches back to the Board area
- **THEN** the previously displayed board state is restored without a full reload when possible

#### Scenario: Command entry

- **WHEN** the user runs the OpenSpec command from the Command Palette
- **THEN** the iKanban webview opens or is revealed in the OpenSpec area

### Requirement: Three-region explorer layout

The OpenSpec Explorer SHALL present a compact persistent toolbar, a resizable Specification Tree on the left and an independently scrolling Details Panel on the right. The tree SHALL initially occupy approximately 32% of the available width and the details panel approximately 68%. The divider SHALL be draggable and keyboard-adjustable, with sensible minimum widths. The toolbar SHALL contain the feature icon, the `OpenSpec Explorer` title, a search field, a filters action, expand-all and collapse-all actions and a refresh action. Secondary actions SHALL use icons with accessible tooltips.

#### Scenario: Initial proportions

- **WHEN** the OpenSpec Explorer opens on a wide viewport
- **THEN** the tree and details panel use approximately 32% and 68% of the available width

#### Scenario: Resize the tree

- **WHEN** the user drags the divider
- **THEN** the panels resize and the details panel keeps independent scrolling

#### Scenario: Keyboard resize

- **WHEN** the divider has focus and receives arrow keys
- **THEN** the panel split adjusts within its minimum and maximum limits

#### Scenario: Toolbar remains available

- **WHEN** the details panel scrolls through a long document
- **THEN** the toolbar remains visible and its actions remain reachable

### Requirement: Semantic specification tree

The tree SHALL represent OpenSpec semantics rather than only physical files. It SHALL provide the groups `Specifications` (capability, requirement, scenario), `Active Changes` (change, proposal, specifications, capability, requirement, scenario, design, tasks), `Archived Changes` (change and related artifacts) and `Project Configuration` when configuration exists. Each level SHALL use consistent indentation, an appropriate icon and an expansion indicator. Kebab-case names SHALL be displayed as readable title-case labels, while the original identifier remains available in a tooltip or details view. Only the presentation SHALL change; files and directories SHALL NOT be renamed.

#### Scenario: Capability hierarchy

- **WHEN** a capability is expanded
- **THEN** its requirements appear and expanding a requirement reveals its scenarios

#### Scenario: Active change hierarchy

- **WHEN** an active change is expanded
- **THEN** Proposal, Specifications, Design and Tasks appear when available, with delta capabilities and requirements nested under Specifications

#### Scenario: Friendly display name

- **WHEN** a capability directory is named `financial-partial-payment`
- **THEN** the tree displays `Financial Partial Payment` while the original identifier remains available in a tooltip or details view

#### Scenario: Collapse all

- **WHEN** the user activates collapse-all
- **THEN** all expandable nodes collapse while the tree groups remain visible

#### Scenario: Selection updates details only

- **WHEN** the user selects a requirement
- **THEN** only the details panel updates and the tree expansion state is preserved

### Requirement: Capability overview and requirement cards

Selecting a capability SHALL show an overview with its display name, original identifier, purpose when available, requirement count, scenario count, review progress, related active changes and a requirement list. Requirements SHALL appear as vertically stacked expandable cards containing a title, original description, scenario count, review state, expand/collapse action and an action to open the source content. Expanding a requirement SHALL reveal its scenarios, and the user SHALL be able to expand or collapse all requirements in the capability.

#### Scenario: Capability overview

- **WHEN** the user selects a capability
- **THEN** the details panel shows its purpose, requirement and scenario counts, review progress and related active changes

#### Scenario: Expand requirement

- **WHEN** the user expands a requirement card
- **THEN** its scenarios appear beneath it without navigating away

#### Scenario: Expand all requirements

- **WHEN** the user activates expand-all for a capability
- **THEN** every requirement in that capability reveals its scenarios

#### Scenario: Related change

- **WHEN** an active change contains a delta for the selected capability
- **THEN** that change is listed as related and can be opened from the overview

### Requirement: Requirement and scenario reading presentation

Requirement bodies SHALL be presented as comfortable reading text that preserves paragraphs, lists, emphasis and code. Normative words `SHALL`, `MUST`, `SHALL NOT`, `MUST NOT`, `SHOULD` and `MAY` SHALL receive a discreet visual treatment without changing the original text. Each scenario SHALL be an independent block with a sequential label, title, initial conditions, actions, expected results and review state. When behavior keywords are present, `GIVEN`, `WHEN`, `THEN`, `AND` and `BUT` SHALL each occupy an aligned keyword column with the original order preserved and soft colors distinguishing context, action and result. Color SHALL be paired with the visible keyword. Scenarios that do not use the format SHALL show their full content without invented steps.

#### Scenario: Normative words

- **WHEN** a requirement states `The system SHALL preserve the original content`
- **THEN** `SHALL` is visually highlighted while the sentence text remains unchanged

#### Scenario: Structured scenario

- **WHEN** a scenario contains GIVEN, WHEN, THEN and AND
- **THEN** each step is rendered on its own line with an aligned keyword and soft semantic color

#### Scenario: Free-form scenario

- **WHEN** a scenario has no behavior keywords
- **THEN** its content is shown as readable Markdown without synthetic GIVEN or THEN rows

#### Scenario: Review state visible

- **WHEN** a requirement or scenario is marked as needing revision
- **THEN** its block shows a labeled indicator in addition to any color

### Requirement: Active change dashboard and tabs

Selecting an active change SHALL show a contextual dashboard with the change name, original identifier, `Active Change` indicator, affected capability count, changed requirement counts, task progress and human-review progress. Below the header, tabs SHALL provide `Overview`, `Proposal`, `Specifications`, `Design` and `Tasks`. Additional artifacts SHALL be reachable without breaking the tab organization. Switching tabs SHALL update only the content region and preserve tree state. Missing optional artifacts SHALL NOT be reported as errors when the workflow does not require them.

#### Scenario: Change header

- **WHEN** the user selects an active change
- **THEN** the header shows its name, original identifier, active indicator and capability, requirement, task and review summaries

#### Scenario: Switch tabs

- **WHEN** the user switches from Overview to Tasks
- **THEN** only the content region changes and the selected change and tree expansion remain

#### Scenario: Optional artifact absent

- **WHEN** a change has no design document and the workflow does not require one
- **THEN** the Design tab is absent or explains that the artifact is unavailable without marking the change invalid

#### Scenario: Additional artifact

- **WHEN** a custom schema adds another artifact
- **THEN** it remains accessible as an additional tab or artifact entry

### Requirement: Proposal and design reading sections

The Proposal tab SHALL present recognized proposal sections as organized reading blocks, including Why, What Changes, Capabilities, Impact, Scope and Non-Goals when present. Capabilities referenced by the proposal SHALL link to their specifications when they can be identified unambiguously. The Design tab SHALL present recognized design sections as expandable blocks, including Context, Goals, Non-Goals, Decisions, Alternatives, Risks, Trade-offs, Migration Plan and Open Questions. Decisions SHALL receive visual emphasis and alternatives SHALL remain independent blocks with their original rationale. Unknown sections SHALL remain readable and the feature SHALL NOT generate decisions, risks or alternatives that are absent from the source.

#### Scenario: Proposal capabilities link

- **WHEN** a proposal references an existing capability by its exact path or title
- **THEN** the capability name links to its current specification

#### Scenario: Design decisions and alternatives

- **WHEN** a design contains Decisions and Alternatives sections
- **THEN** decisions are emphasized and each alternative preserves its original justification

#### Scenario: Unknown design section

- **WHEN** a design contains a section the explorer does not recognize
- **THEN** the section is still rendered as generic content

### Requirement: Delta specification presentation

The Specifications tab SHALL group delta requirements by capability and classify them as `ADDED Requirements`, `MODIFIED Requirements`, `REMOVED Requirements` and `RENAMED Requirements`. Added requirements SHALL use green indicators, modified requirements amber, removed requirements red and renamed requirements blue or purple. Each category SHALL also show a text label or icon so color is not the only signal. The explorer SHALL NOT apply the delta to the current specifications.

#### Scenario: Delta grouping

- **WHEN** a change contains deltas for two capabilities
- **THEN** the Specifications tab groups requirements by capability and then by operation

#### Scenario: Operation indicators

- **WHEN** a requirement is marked as REMOVED
- **THEN** it shows a red indicator and an explicit `REMOVED` label

#### Scenario: Renamed display

- **WHEN** a requirement is renamed from `Old title` to `New title`
- **THEN** both names are shown in the rename presentation

#### Scenario: No automatic application

- **WHEN** the user reads a delta specification
- **THEN** the current specification files are not modified

### Requirement: Tasks presentation

The Tasks tab SHALL show total progress, completed task count, pending task count, implementation groups and nested subtasks when present. Each group SHALL show a compact progress bar. Checkboxes and indicators SHALL reflect the real state of the Markdown checklist. Task viewing SHALL be read-only in this release; the user SHALL NOT change task completion from the explorer. Human review state SHALL never be presented as task completion and vice versa. The Tasks tab SHALL render each source task exactly once per document load; loading, re-sending or refreshing the same change SHALL NOT append or repeat task rows. Two distinct source lines with identical text SHALL remain two distinct tasks, and a missing or duplicate view key SHALL NOT collapse unrelated tasks.

#### Scenario: Group progress

- **WHEN** a task group has three completed items out of four
- **THEN** the group shows three of four completed and a seventy-five percent progress bar

#### Scenario: Nested subtasks

- **WHEN** a task contains nested checklist items
- **THEN** the subtasks are shown under their parent with their own completion state

#### Scenario: Read-only tasks

- **WHEN** the user attempts to toggle a task checkbox in the explorer
- **THEN** no file is modified and the displayed state remains the source state

#### Scenario: Reported task list renders once

- **WHEN** a change whose `tasks.md` contains `1.1`–`1.4` and `2.1` exactly once is loaded
- **THEN** each of those tasks appears once in the Tasks tab and the total equals the source count

#### Scenario: Refresh does not append tasks

- **WHEN** the same change is loaded again or its index is refreshed without a source change
- **THEN** the task count and the rendered rows stay the same instead of growing

#### Scenario: Identical text on distinct lines

- **WHEN** two different source lines contain the same task text
- **THEN** both tasks are shown because they are distinct source tasks

### Requirement: Explorer reading position persistence

The OpenSpec Explorer SHALL preserve the user's reading position when the iKanban webview is hidden behind another editor tab and shown again, and when the webview is reloaded for the same workspace. The preserved position SHALL include the selected element, the expanded tree nodes, the active change tab, the reading mode and the scroll offset of the tree and details panes. A selection that no longer exists SHALL fall back to the project overview without repeating tasks or crashing.

#### Scenario: Return from another editor tab

- **WHEN** the user scrolls and selects an OpenSpec element, opens another editor tab and returns to the iKanban panel
- **THEN** the same element is still selected, the same tree nodes are expanded and the panes keep their scroll offsets

#### Scenario: Reload restores the selection

- **WHEN** the webview is reloaded and the saved selection still exists in the project
- **THEN** the Explorer restores the element, tab, mode and reading position

#### Scenario: Saved selection disappeared

- **WHEN** the saved selection no longer exists after an external edit
- **THEN** the Explorer shows the project overview and remains usable

#### Scenario: Workspace change discards old position

- **WHEN** the active workspace changes
- **THEN** the Explorer does not restore a position saved for the previous workspace

### Requirement: Reading modes and source file action

The Explorer SHALL provide `Structured View` as the default, a `Document View` that renders the complete original Markdown with preserved unknown content, and a `Focus Mode` that hides the tree and expands the reading area. Focus Mode SHALL keep element navigation, review actions and a return to the conventional layout available. Every selected requirement, scenario, change or artifact SHALL offer `Open Source File`, opening the original Markdown in the VS Code editor at the corresponding line when available.

#### Scenario: Document view completeness

- **WHEN** the user switches to Document View
- **THEN** the complete source document is rendered, including content the semantic parser did not recognize

#### Scenario: Focus mode

- **WHEN** the user activates Focus Mode
- **THEN** the tree is hidden and the reading area expands while review and navigation actions remain available

#### Scenario: Open source file

- **WHEN** the user activates Open Source File on a scenario
- **THEN** the source Markdown opens in the editor with the cursor near that scenario

### Requirement: Search and filters

The Explorer SHALL provide global search over loaded capability names, change names, requirement titles and descriptions, scenarios, proposals, design documents and tasks. Results SHALL preserve their hierarchical context and show highlighted matching terms. Selecting a result SHALL expand the required tree nodes and show the element in the details panel. Search SHALL be debounced and SHALL avoid reprocessing on every keystroke. Filters SHALL cover active changes, archived changes, current specifications, added, modified, removed and renamed requirements, not reviewed, reviewed, needs revision, content updated and parsing warnings. Active filters SHALL be visible and clearable.

#### Scenario: Search content

- **WHEN** the user searches for a phrase present in a scenario
- **THEN** the matching scenario appears with its capability and requirement context and the phrase is highlighted

#### Scenario: Search debounce

- **WHEN** the user types quickly into the search field
- **THEN** the explorer processes the settled query after a short delay instead of once per character

#### Scenario: Filter not reviewed

- **WHEN** the user enables the not-reviewed filter
- **THEN** only requirements and scenarios without a reviewed state remain in the tree and results

#### Scenario: Clear filters

- **WHEN** the user clears all filters
- **THEN** the full tree is restored and the no-results state disappears

#### Scenario: No results

- **WHEN** a search or filter combination matches nothing
- **THEN** the explorer shows a contextual no-results message and an action to clear the filters

### Requirement: Archived changes

Archived changes SHALL appear in a separate group that is collapsed initially. Each archived change SHALL show its name, archival date when identifiable, available artifacts, affected capabilities and documentary history. Archived changes SHALL use a more neutral visual identity than active changes and SHALL be readable and navigable. The Explorer SHALL NOT offer actions to restore, re-archive or modify an archived change automatically.

#### Scenario: Collapsed by default

- **WHEN** the Explorer opens
- **THEN** the Archived Changes group is collapsed

#### Scenario: Archived details

- **WHEN** the user selects an archived change
- **THEN** its name, available artifacts, capabilities and identifiable archival date are shown

#### Scenario: No archive actions

- **WHEN** an archived change is displayed
- **THEN** no restore, re-archive or automatic modification action is offered

### Requirement: Explorer states and resilience

When no OpenSpec project exists, the Explorer SHALL show a documentation icon, the title `No OpenSpec project found`, an explanation and a `Refresh` action. When nothing is selected, it SHALL show a project overview with capability, requirement, scenario, active change, archived change, pending review and parsing-warning counts when available. When a document has structural problems, the Explorer SHALL show a discreet warning with the file path, description, line when identifiable and an action to open the source file. A malformed document SHALL NOT block navigation of unaffected specifications.

#### Scenario: No OpenSpec project

- **WHEN** the selected workspace has no OpenSpec structure
- **THEN** the Explorer shows `No OpenSpec project found` with a Refresh action and creates nothing

#### Scenario: Nothing selected

- **WHEN** the Explorer opens with valid data and no selection
- **THEN** the details panel shows the project-level counts overview

#### Scenario: Structural warning

- **WHEN** a document has a parser problem
- **THEN** a warning shows its path, description and line and offers to open the file

#### Scenario: Other documents remain usable

- **WHEN** one document is malformed
- **THEN** the user can still navigate and read the remaining specifications and changes

### Requirement: Theme-aware visual system and accessibility

The Explorer SHALL adapt to the active light, dark and high-contrast themes without restarting and SHALL use theme-derived colors for surfaces, text, borders, focus and status. It SHALL use a sans-serif reading typeface and reserve monospace for code, commands, paths and technical identifiers. The visual hierarchy SHALL provide clear separation between requirements, scenarios, sections and secondary information without excessive borders, shadows, gradients or badges. Paragraph width SHALL be limited on large screens. Blue, green, amber, red, purple and gray SHALL be reserved for their documented meanings, and every color signal SHALL be paired with an icon or label. Controls SHALL have accessible names, tooltips, visible focus and keyboard operation; the tree SHALL support keyboard navigation and panels SHALL remain usable in narrow layouts.

#### Scenario: Theme switch

- **WHEN** the user switches between light and dark themes
- **THEN** the Explorer updates surfaces, text and status colors without losing selection or reading state

#### Scenario: Color-independent status

- **WHEN** a requirement is added, removed or needs revision
- **THEN** its color is accompanied by a text label or icon

#### Scenario: Keyboard navigation

- **WHEN** the tree has focus and the user presses arrow keys, Enter or Space
- **THEN** focus moves, nodes expand or collapse and the focused element is selected

#### Scenario: Long paragraph

- **WHEN** a requirement contains a long paragraph on a wide screen
- **THEN** the text width is limited for comfortable reading
