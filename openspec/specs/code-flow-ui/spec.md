# code-flow-ui Specification

## Purpose
Defines the Code Flow Explorer webview experience: access point, compact header, resizable panes, tree and graph projections of the same loaded graph, source/details panel, filters, breadcrumbs, history and all loading, error and limit states.

## Requirements

### Requirement: Access, layout and header

The Code Flow Explorer SHALL be available as a third iKanban product area next to Board and OpenSpec, and SHALL also open from the editor and Command Palette entry points. It SHALL use the active VS Code theme in Light, Dark and High Contrast. When a flow is open, the layout SHALL split into a left exploration region and a right source/details region, defaulting to approximately 45% and 55%. The divider SHALL be resizable by pointer and keyboard, and the exploration pane SHALL be collapsible to maximize source reading. The header SHALL remain compact and show the feature name, current workspace, root symbol, **New Flow**, **Refresh**, **Filters**, a Tree/Graph toggle and a discreet loaded-node indicator. The header and layout SHALL remain usable in narrow panels without clipping essential controls.

#### Scenario: Open with a root symbol

- **WHEN** the user starts a flow from a Dart method
- **THEN** the area opens with the header, the root symbol, the split panes and the root's direct calls

#### Scenario: Resize and collapse

- **WHEN** the user drags the divider or activates its keyboard controls
- **THEN** the pane widths change within bounds and the exploration pane can be collapsed

#### Scenario: Theme switch

- **WHEN** the user switches between Light, Dark and High Contrast themes
- **THEN** the explorer updates without losing its loaded graph or selection

### Requirement: Entry and search experience

When the area opens without an entry symbol, it SHALL show a search-first state for Dart functions and methods. It SHALL NOT query workspace symbols automatically, SHALL debounce input for 350 ms, SHALL limit results to 50 and SHALL ignore stale responses. Selecting a result SHALL start a new flow. When the Dart extension or language analysis is unavailable, the area SHALL show a dedicated state instead of an empty tree.

#### Scenario: Open without an entry

- **WHEN** the user opens the Code Flow Explorer from product navigation without a selected symbol
- **THEN** the interface shows search guidance and sends no symbol query until the user types

#### Scenario: Search and start

- **WHEN** the user selects a search result
- **THEN** a new flow starts from that symbol

#### Scenario: Dart unavailable

- **WHEN** the Dart extension is unavailable
- **THEN** the interface states that Dart analysis is required and offers retry

### Requirement: Tree View

The Tree View SHALL be the default projection. Each node SHALL show a symbol-type icon, function or method name, owner class when available, expansion indicator, direct-call count only when known, state indicator and a circular-reference indicator when applicable. The hierarchy SHALL use clear indentation and discreet connector lines. Functions, methods, constructors, interfaces, abstract methods, candidate implementations, external code and circular references SHALL be visually distinguishable without relying on color alone. Activating a node's content SHALL select it and show its source; activating the expansion indicator SHALL load only that node's direct calls. These two actions SHALL be independent. Collapsing SHALL hide descendants, and discarding a branch SHALL be explicit. The tree SHALL virtualize large lists and SHALL NOT offer Expand All.

#### Scenario: Tree renders the initial flow

- **WHEN** the root's direct calls are loaded
- **THEN** the tree shows the root and its children with type, owner and state indicators

#### Scenario: Select versus expand

- **WHEN** the user clicks a node label
- **THEN** source is shown and no calls are loaded; clicking its expansion indicator loads only its direct calls

#### Scenario: Circular reference in the tree

- **WHEN** a path reaches an ancestor
- **THEN** the occurrence is marked circular and its expansion control is disabled

#### Scenario: Large loaded graph

- **WHEN** the tree contains many visible occurrences
- **THEN** rendering is virtualized and the interface remains responsive

### Requirement: Graph View

The Graph View SHALL project the same already-loaded session data without issuing new provider queries when the user switches views. It SHALL use a directed hierarchical layout, preferably left to right, with a visually identifiable root. Nodes SHALL show the function or method name, owner context, symbol-type indicator and an on-demand expansion action. The view SHALL provide zoom in, zoom out, fit to view, pan and node selection. Call edges and implementation-candidate edges SHALL be visually distinct. Cycles SHALL be represented without duplicating nodes indefinitely. Selection and, when possible, existing node positions SHALL be preserved during expansion. The layout SHALL NOT be recomputed continuously, and both full views SHALL NOT be rendered simultaneously when only one is visible.

#### Scenario: Switch views

- **WHEN** the user switches from Tree to Graph with a partially loaded graph
- **THEN** the graph shows the same nodes and edges and no provider query is made

#### Scenario: Expand from the graph

- **WHEN** the user activates expansion on a graph node
- **THEN** only that node's direct calls are loaded and the selection is preserved

#### Scenario: Cycle in the graph

- **WHEN** the loaded data contains a cycle
- **THEN** the graph marks the relationship without duplicating nodes indefinitely

#### Scenario: Zoom and pan

- **WHEN** the user zooms, pans or fits the view
- **THEN** the graph responds without changing the graph data

### Requirement: Source and details panel

The details panel SHALL show a header with the qualified symbol name, workspace-relative file path, **Open in Editor**, **Copy Code** and **Explore From Here**. It SHALL provide **Source Code**, **Calls** and **Implementations** tabs. Source Code SHALL show the complete read-only symbol body with Dart syntax highlighting, real line numbers and its own scroll. Calls SHALL show direct calls already loaded and their locations, offer **Load Direct Calls** when not loaded, and allow navigation to a call target; when technically viable, call-site ranges SHALL be highlighted in the source. Implementations SHALL show candidates already discovered, offer Find Implementations when not queried and allow manual binding. Additional owner-class, directly used field or constructor context SHALL load only on demand. The panel SHALL NOT load the entire class, all imports or all transitive dependencies by default and SHALL NOT classify a call list as a complete dependency inventory.

#### Scenario: Read source

- **WHEN** the user selects a symbol
- **THEN** the Source Code tab shows its complete body with line numbers and highlighting

#### Scenario: Calls tab before loading

- **WHEN** a selected node has no direct calls loaded yet
- **THEN** the Calls tab offers Load Direct Calls

#### Scenario: Copy and open

- **WHEN** the user activates Copy Code or Open in Editor
- **THEN** the full source is copied or the editor opens at the symbol's real range

#### Scenario: Implementations tab

- **WHEN** the selected symbol is abstract
- **THEN** the Implementations tab offers Find Implementations and lists candidates when requested

#### Scenario: Large source

- **WHEN** the source exceeds the supported rendering budget
- **THEN** the interface informs the user and offers Open in Editor without silently truncating

### Requirement: Breadcrumbs and history

The area SHALL show the selected occurrence's breadcrumb path, for example `PaymentCubit → RegisterPaymentUseCase → PaymentRepository → PaymentRepositoryImpl`, and SHALL allow clicking any element. For a symbol reachable through multiple paths, the breadcrumbs SHALL represent the selected path. The area SHALL provide back and forward navigation over a history bounded to 50 entries. Navigating to a circular reference SHALL select the referenced symbol without creating an unbounded history loop.

#### Scenario: Breadcrumb navigation

- **WHEN** the user clicks an ancestor in the breadcrumbs
- **THEN** that occurrence becomes selected

#### Scenario: Shared symbol path

- **WHEN** the same symbol is selected through a second path
- **THEN** the breadcrumbs show that second path

#### Scenario: Back and forward

- **WHEN** the user navigates through several nodes and then uses back or forward
- **THEN** the selected occurrence and its source are restored from a bounded history

### Requirement: Filters over loaded data

The explorer SHALL offer filters for workspace code, external packages, Dart and Flutter SDK code and generated code. By default workspace code SHALL be visible, external packages and SDK code SHALL not be expanded and generated files SHALL not be expanded. Generated files SHALL be recognized by configurable criteria including `.g.dart` and `.freezed.dart`. Multi-package workspaces SHALL consider authorized workspace folders and resolved URIs rather than excluding every external directory blindly. When calls are hidden, a discreet indicator SHALL report the hidden count. Toggling a filter SHALL change the projection of already loaded data and SHALL NOT trigger a full graph re-analysis. Filters SHALL be session-scoped.

#### Scenario: Default workspace-only projection

- **WHEN** a flow contains workspace and external-package calls
- **THEN** workspace calls are shown and external calls are hidden behind an indicator

#### Scenario: Show external calls

- **WHEN** the user enables external packages
- **THEN** already loaded external calls appear without new provider queries

#### Scenario: Generated file filter

- **WHEN** a call points to a `.g.dart` or `.freezed.dart` file
- **THEN** it is hidden by default and can be revealed by the generated-code filter

#### Scenario: Multi-package workspace

- **WHEN** the workspace contains several Dart packages
- **THEN** paths under authorized package roots are treated according to their relationship to the workspace

### Requirement: Loading, error and limit states

The interface SHALL provide explicit states for no project selected, no symbol selected, Dart extension unavailable, language analysis unavailable, loading calls, loading source, no calls returned, no implementations found, circular reference, outdated analysis, request timeout, graph limit reached and error loading a symbol. A node-local error SHALL NOT invalidate the rest of the exploration. Loaded results SHALL remain visible when a later operation fails, and retry actions SHALL be offered where meaningful. The interface SHALL NOT freeze or claim success for an operation that failed.

#### Scenario: Loading calls

- **WHEN** an expansion request is pending
- **THEN** only that node shows a loading state and the rest of the tree remains interactive

#### Scenario: Node error

- **WHEN** source loading fails for one symbol
- **THEN** the details panel shows the error and the tree still works

#### Scenario: Outdated analysis

- **WHEN** the analysis generation changes after a document edit
- **THEN** the interface shows that the flow is outdated and offers Refresh Node, Refresh Flow or Explore From Here

#### Scenario: Limit reached

- **WHEN** a graph limit blocks an expansion
- **THEN** the interface reports the limit and keeps the existing graph visible

### Requirement: Accessibility and safe rendering

All interactive controls SHALL have accessible names, keyboard reachability and visible focus indicators. Tree selection and expansion SHALL be independently keyboard operable. The graph SHALL provide a keyboard-accessible node list or equivalent selection path. Source code SHALL be rendered as escaped text, never as executable HTML. The interface SHALL not use color alone to distinguish call edges, implementation candidates, cycles or node states.

#### Scenario: Keyboard exploration

- **WHEN** the user navigates with the keyboard only
- **THEN** they can select nodes, expand them, switch views and reach source actions

#### Scenario: Source contains markup

- **WHEN** source text contains HTML-like characters
- **THEN** they render literally and no executable markup is created

#### Scenario: Non-color distinction

- **WHEN** a cycle or implementation edge is displayed
- **THEN** a label, icon or accessible text distinguishes it in addition to color
