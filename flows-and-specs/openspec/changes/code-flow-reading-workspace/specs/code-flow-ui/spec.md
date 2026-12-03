# Spec Delta

## MODIFIED Requirements

### Requirement: Access, layout and header

The Code Flow Explorer SHALL be available as a third iKanban product area next to Board and OpenSpec, and SHALL also open from the editor and Command Palette entry points. It SHALL use the active VS Code theme in Light, Dark and High Contrast. The workspace SHALL be organized into three resizable panels: Project and Symbols on the left, Flow Explorer in the center and Source Reader on the right, initially approximately 22%, 33% and 45% wide. Both lateral panels SHALL be collapsible. A **Reset Layout** action SHALL restore the default proportions and visibility. Dividers SHALL be resizable by pointer and keyboard. Narrow windows SHALL adapt by collapsing or stacking panels while keeping source readable; essential controls SHALL NOT overlap or clip.

The header SHALL remain compact and show the feature name, active project, current entry point, **Back**, **Forward**, **Refresh**, **New Flow**, **Filters**, **Reading** and **Focus Mode**, with the Tree/Graph toggle in the Flow Explorer region. A discreet loaded-node indicator MAY be shown. Dashboard-style cards, decorative metrics and oversized headings SHALL NOT be introduced.

#### Scenario: Open with a root symbol

- **WHEN** the user starts a flow from a symbol
- **THEN** the three panels, compact header, root symbol and root's direct calls are visible

#### Scenario: Resize panels

- **WHEN** the user drags a divider or uses its keyboard controls
- **THEN** the adjacent panel widths change within bounds and the layout remains usable

#### Scenario: Collapse and reset

- **WHEN** the user collapses a lateral panel and later activates Reset Layout
- **THEN** the default panel visibility and proportions are restored

#### Scenario: Resize and collapse

- **WHEN** the user resizes a divider or collapses a lateral panel
- **THEN** the pane widths change within bounds and the remaining panels stay usable

#### Scenario: Narrow window

- **WHEN** the window is narrow
- **THEN** secondary panels collapse or stack, source remains readable and no essential control overlaps

#### Scenario: Theme switch

- **WHEN** the user switches between Light, Dark and High Contrast themes
- **THEN** the explorer updates without losing its loaded graph, selection or layout state

### Requirement: Source and details panel

The details panel SHALL show a header with the qualified symbol name, owning class, function name, workspace-relative file path, signature when available, language and a stale-source indicator when applicable. It SHALL provide **Open in Editor**, **Copy Code**, **Pin Function**, **Explore Calls**, **Find Callers** and **Explore From Here**. It SHALL provide **Source Code**, **Calls**, **Implementations** and **Dependencies** views.

Source Code SHALL show the complete read-only symbol body with language-appropriate syntax highlighting, original indentation, real line numbers and its own scroll. It SHALL NOT display only a declaration line or a call-site line and SHALL NOT silently truncate large source; when a technical limit prevents complete display, it SHALL state the limit and offer Open in Editor. Calls SHALL show direct calls already loaded and their locations, offer **Load Direct Calls** when not loaded, and allow navigation to a call target. When the provider reports call-site ranges, they SHALL be highlighted and interactive. Implementations SHALL show candidates already discovered, offer Find Implementations when not queried and allow manual binding. Dependencies SHALL show the direct dependency information described by the reading-workspace capability. Additional owner-class, field or constructor context SHALL load only on demand. The panel SHALL NOT load the entire class, all imports or all transitive dependencies by default and SHALL NOT classify a call list as a complete dependency inventory.

#### Scenario: Read source

- **WHEN** the user selects a symbol
- **THEN** the Source Code view shows its complete body with line numbers, indentation and highlighting

#### Scenario: Header context

- **WHEN** a method is selected
- **THEN** its owner class, file, signature and language are visible without opening the editor

#### Scenario: Calls before loading

- **WHEN** a selected node has no direct calls loaded yet
- **THEN** the Calls view offers Load Direct Calls

#### Scenario: Calls tab before loading

- **WHEN** a selected node has no direct calls loaded yet
- **THEN** the Calls tab offers Load Direct Calls

#### Scenario: Copy and open

- **WHEN** the user activates Copy Code or Open in Editor
- **THEN** the full displayed source is copied or the editor opens at the symbol's real range

#### Scenario: Implementations tab

- **WHEN** the selected symbol is abstract
- **THEN** the Implementations tab offers Find Implementations and lists candidates when requested

#### Scenario: Copy, pin and open

- **WHEN** the user activates Copy Code, Pin Function or Open in Editor
- **THEN** the exact displayed source is copied, the function is pinned or the editor opens at the symbol's real range

#### Scenario: Implementations

- **WHEN** the selected symbol is abstract or declared in an interface
- **THEN** the Implementations view offers Find Implementations and lists candidates when requested

#### Scenario: Large source

- **WHEN** the source exceeds the supported rendering budget
- **THEN** the interface informs the user and offers Open in Editor without silently truncating

### Requirement: Breadcrumbs and history

The area SHALL show the selected occurrence's breadcrumb path, for example `PaymentCubit → RegisterPaymentUseCase → PaymentRepository → PaymentRepositoryImpl`, and SHALL allow clicking any element. For a symbol reachable through multiple paths, the breadcrumbs SHALL represent the path actually selected. The area SHALL provide back and forward navigation over a history bounded to 50 entries. Navigating to a circular reference SHALL select the referenced symbol without creating an unbounded history loop. Navigating back or forward SHALL preserve previously expanded branches. When a history entry no longer exists, navigation SHALL skip it or fall back to the nearest retained occurrence without showing a blank state.

#### Scenario: Breadcrumb navigation

- **WHEN** the user clicks an ancestor in the breadcrumbs
- **THEN** that occurrence becomes selected and its source is shown

#### Scenario: Shared symbol path

- **WHEN** the same symbol is selected through a second path
- **THEN** the breadcrumbs show that second path

#### Scenario: Back and forward

- **WHEN** the user navigates through several nodes and then uses back or forward
- **THEN** the selected occurrence and its source are restored from a bounded history

#### Scenario: Removed history entry

- **WHEN** a back or forward entry was removed by a branch discard
- **THEN** navigation falls back safely and does not display a blank details panel

## ADDED Requirements

### Requirement: Graph navigation controls

The Graph View SHALL provide pan, zoom in, zoom out, fit to view, reset zoom, center selected node and focus selected branch. Focus selected branch SHALL project only the selected occurrence and its descendants without deleting loaded data and without provider calls. Adding nodes SHALL preserve the existing visual context where possible, SHALL avoid abrupt layout changes, SHALL avoid continuously recalculating every node position and SHALL avoid long animations. Switching to the graph SHALL NOT issue provider requests.

#### Scenario: Fit to view

- **WHEN** the user activates Fit to View
- **THEN** all currently discovered visible nodes are framed in the viewport

#### Scenario: Center selected

- **WHEN** the user activates Center Selected
- **THEN** the viewport centers the selected node without changing the graph data

#### Scenario: Focus branch

- **WHEN** the user activates Focus Selected Branch
- **THEN** only that occurrence and its loaded descendants are shown and loaded data outside the branch is retained

#### Scenario: Reset zoom

- **WHEN** the user activates Reset Zoom
- **THEN** the zoom returns to the default level without losing node positions or selection

### Requirement: Visual hierarchy, themes and comfort

The interface SHALL use the iKanban design system and VS Code theme variables, with clear typography hierarchy, consistent spacing, discreet borders, recognizable selection states, small consistent icons, low visual noise, localized loading indicators, appropriate contrast, independent panel scrolling and visible focus indicators. Source code SHALL remain the primary visual element.

The interface SHALL support Light, Dark and High Contrast themes. It SHALL NOT rely on color alone to distinguish calls, candidates, manual bindings, cycles or unresolved relationships. It SHALL avoid excessive saturated colors, decorative gradients, oversized cards or headings, excessive shadows, constant animations, unnecessary modal dialogs, duplicated information, unnecessary horizontal scrolling and essential information available only through tooltips.

#### Scenario: Dark theme

- **WHEN** the Dark theme is active
- **THEN** text, source, selection and relationship indicators meet the contrast and remain distinguishable

#### Scenario: Light theme

- **WHEN** the Light theme is active
- **THEN** the interface has appropriate contrast and no washed-out source text

#### Scenario: High contrast

- **WHEN** a High Contrast theme is active
- **THEN** selection, focus and relationship states remain distinguishable without relying on hue

#### Scenario: Localized loading

- **WHEN** one node or one panel is loading
- **THEN** only that area shows a loading state and the rest remains readable

### Requirement: Keyboard navigation and accessible interactions

All interactive controls SHALL have accessible names, keyboard reachability and visible focus indicators. Tree selection and expansion SHALL be independently keyboard operable. The graph SHALL provide a keyboard-accessible node list or equivalent selection path. Reading Mode pins SHALL be reorderable and removable from the keyboard. Focus Mode SHALL remain exit-able from the keyboard. Source code SHALL be rendered as escaped text, never as executable HTML.

#### Scenario: Keyboard tree exploration

- **WHEN** the user navigates with the keyboard only
- **THEN** they can select nodes, expand them, switch views and reach source actions

#### Scenario: Keyboard reading

- **WHEN** Reading Mode is active
- **THEN** pins can be focused, reordered and removed without a pointer

#### Scenario: Safe source rendering

- **WHEN** source text contains HTML-like characters
- **THEN** they render literally and no executable markup is created
