# Spec Delta

## Purpose

Defines the Business Flow Explorer experience: a three-region workspace with a Flow Library, a BPMN-inspired canvas and a Node Inspector that reveals a feature progressively, preserves context and remains readable across themes and window sizes.

## ADDED Requirements

### Requirement: Access and non-destructive integration

Business Flow Explorer SHALL be available as an additional iKanban product area next to Board, OpenSpec and Code Flow, and SHALL also open from a Command Palette entry point. It SHALL NOT remove, replace or compromise the existing product areas, task data, settings or persistence. Opening it without a project or flow SHALL show a meaningful state rather than an empty canvas.

#### Scenario: Open from product navigation

- **WHEN** the developer selects Business Flow Explorer in iKanban
- **THEN** the area opens with the flow library and no loss of the current board or OpenSpec state

#### Scenario: Open from the Command Palette

- **WHEN** the developer runs the Business Flow command
- **THEN** the same area opens with the same project context

#### Scenario: Existing features remain available

- **WHEN** the Business Flow area is open or closed
- **THEN** the board, OpenSpec Explorer and Code Flow Explorer continue to work independently

### Requirement: Three-region layout and focus

The interface SHALL organize the workspace into a left Flow Library, a center Flow Canvas and a right Node Inspector. The default proportions SHALL be approximately 20% / 50% / 30%. All regions SHALL be resizable by pointer and keyboard within usable bounds, both lateral regions SHALL be collapsible, and Focus Mode SHALL maximize the canvas or the inspector while preserving the current graph and selection. The layout SHALL remain usable in a narrow webview without clipping essential controls.

#### Scenario: Default layout

- **WHEN** a flow opens
- **THEN** the library, canvas and inspector are visible with approximately 20/50/30 proportions

#### Scenario: Resize a region

- **WHEN** the developer drags a divider or uses its keyboard controls
- **THEN** the adjacent regions resize within bounds and remain readable

#### Scenario: Collapse a lateral region

- **WHEN** the developer collapses the library or inspector
- **THEN** the canvas gains space and the hidden region can be restored

#### Scenario: Focus Mode

- **WHEN** the developer enters Focus Mode
- **THEN** the chosen canvas or inspector is maximized and the selection, graph and scroll context are preserved

#### Scenario: Narrow window

- **WHEN** the webview is narrow
- **THEN** essential controls remain reachable and content does not clip vertically or horizontally without a recovery path

### Requirement: Flow Library

The Flow Library SHALL display available business flows with title, short description when space permits, tags or categories, language or project context and validation state. It SHALL provide search, refresh and recently opened flows, and SHALL NOT load every graph when rendering the list. When no diagrams exist, it SHALL show instructions for installing the Agent Skill, an example generation request and an action to open the local skill documentation.

#### Scenario: List flows

- **WHEN** the project contains several business flows
- **THEN** the library lists them with title and validation state without loading their full graphs

#### Scenario: Search flows

- **WHEN** the developer types a query
- **THEN** the list filters locally or through bounded metadata search and keeps the current flow selection stable

#### Scenario: Malformed flow in the library

- **WHEN** one flow is invalid
- **THEN** its entry shows the invalid state and the other entries remain selectable

#### Scenario: Empty library

- **WHEN** no business flows exist
- **THEN** the library explains how to install the Agent Skill, shows an example request and offers the skill documentation action

### Requirement: BPMN-inspired visual language

The canvas SHALL use the reference design's visual semantics without claiming BPMN 2.0 compatibility. Start SHALL be a compact pill or circular element. End SHALL be a clearly distinguishable terminal element, with success and failure differentiated by labels and icons rather than color alone. Function SHALL be a rounded rectangular card showing title, short responsibility and owner/symbol when available. Decision SHALL be a diamond or otherwise clearly distinguishable element showing a concise question. Subprocess SHALL be a rectangular card with title, short description, collapsed/expanded state and outcomes. Error-handler SHALL use a restrained error indicator. Persistence and external-call SHALL use recognizable database and integration indicators. Unresolved SHALL use a dashed outline or equivalent uncertainty marker.

#### Scenario: Start and end nodes

- **WHEN** the overview is displayed
- **THEN** the entry point and terminal outcomes are immediately identifiable

#### Scenario: Decision node

- **WHEN** a decision node is displayed
- **THEN** its question and outgoing branch labels are readable

#### Scenario: Subprocess card

- **WHEN** a subprocess is collapsed
- **THEN** its title, description, outcomes and expand control are visible

#### Scenario: Unresolved node

- **WHEN** a node represents undetermined behavior
- **THEN** its uncertainty is conveyed by shape or outline as well as text

### Requirement: Edge semantics

The canvas SHALL distinguish normal sequence, function call, conditional branch, expected failure, exception handling, return, loop, manual and inferred relationships through line style and explicit labels as well as color. A masked or inferred relationship SHALL NOT be shown as a confirmed direct call. Labels SHALL remain readable when multiple paths cross.

#### Scenario: Conditional branch

- **WHEN** a decision has a valid and an invalid outgoing path
- **THEN** both labels and line styles distinguish the branches

#### Scenario: Manual relationship

- **WHEN** an edge is `manual`
- **THEN** the canvas labels it as manually established

#### Scenario: Inferred relationship

- **WHEN** an edge is `inferred`
- **THEN** the canvas distinguishes it from a source-observed call

#### Scenario: Loop

- **WHEN** an execution loop is displayed
- **THEN** the return path is visible without duplicating the target node indefinitely

### Requirement: Canvas interaction and layout stability

The canvas SHALL support pan, zoom, fit to view, reset zoom, center selected node, expand subprocess, collapse subprocess, open subflow separately, return to overview, select node and follow a transition. It SHALL maintain stable positions whenever practical, SHALL NOT recompute layout continuously and SHALL NOT reposition the entire diagram after every interaction without necessity. It SHALL NOT expose Expand All.

#### Scenario: Pan and zoom

- **WHEN** the developer pans, zooms, fits or resets the view
- **THEN** the graph responds without changing the underlying data

#### Scenario: Expand from the canvas

- **WHEN** the developer activates a subprocess expand control
- **THEN** only that subflow is requested and the selection and viewport are preserved when possible

#### Scenario: Stable positions

- **WHEN** a node is selected or another branch is expanded
- **THEN** existing nodes do not jump to unrelated positions

#### Scenario: No Expand All

- **WHEN** the developer inspects canvas actions
- **THEN** no bulk expansion action is present

### Requirement: Node Inspector

Selecting a node SHALL update the right-side Node Inspector without automatically expanding the node or loading all related source files. The inspector SHALL show title, type, short summary, detailed description, evidence status, owner class, associated function and relative source path when available; responsibilities; inputs and outputs; business rules; error handling; and related incoming and outgoing paths already loaded. Empty sections SHALL be hidden. Information belonging to a previously selected node SHALL be cleared before the new node is shown.

#### Scenario: Select a function node

- **WHEN** the developer selects a function card
- **THEN** the inspector shows its responsibility, evidence, owner and source reference

#### Scenario: Select a decision node

- **WHEN** the developer selects a decision
- **THEN** the inspector shows the condition and the possible branches

#### Scenario: Select an error node

- **WHEN** the developer selects an error-handler node
- **THEN** the inspector shows the trigger, whether the error is handled or propagated and the resulting behavior

#### Scenario: Empty sections

- **WHEN** a node has no business rules or inputs
- **THEN** those sections are not rendered as empty placeholders

#### Scenario: Selection does not expand

- **WHEN** a node is selected
- **THEN** no child subflow, call hierarchy or source body is loaded automatically

### Requirement: Source and Code Flow integration

The Node Inspector SHALL offer **View Source Code**, **Open in Editor**, **Copy Code**, **Explore in Code Flow Explorer** and **Open YAML**. View Source SHALL resolve the source reference only when requested, retrieve the complete function implementation, preserve formatting, show syntax highlighting and real line numbers, and reuse the existing source reader. Missing, outdated, ambiguous and unresolved references SHALL be explicit. Explore in Code Flow SHALL open a separate static session and SHALL NOT replace or automatically analyze the Business Flow diagram.

#### Scenario: View source

- **WHEN** the developer activates View Source Code
- **THEN** the complete current function is displayed with real line numbers

#### Scenario: Ambiguous source

- **WHEN** a reference cannot be uniquely resolved
- **THEN** the inspector reports ambiguity and allows opening the file instead of silently choosing a method

#### Scenario: Explore in Code Flow

- **WHEN** the developer activates Explore in Code Flow Explorer
- **THEN** a separate Code Flow session opens for the symbol and the diagram remains unchanged

#### Scenario: Open YAML

- **WHEN** the developer activates Open YAML
- **THEN** the definition opens read-only in the conventional editor

### Requirement: Navigation, breadcrumbs and updates

The interface SHALL show the selected node's breadcrumb path and allow clicking any ancestor. It SHALL support following transitions, returning to the parent flow, back/forward history, selection recovery after collapse or update and viewport preservation when stable identities remain. When a flow document changes, only affected content SHALL refresh. When an invalid intermediate update occurs, the last valid graph SHALL remain visible and be explicitly marked stale, with a diagnostic and retry path.

#### Scenario: Breadcrumb navigation

- **WHEN** the developer clicks an ancestor in the breadcrumb path
- **THEN** that occurrence becomes selected and its details are shown

#### Scenario: Return to parent

- **WHEN** the developer returns from an expanded subflow
- **THEN** the previous viewport and context are preserved when possible

#### Scenario: Valid update

- **WHEN** the active flow YAML changes to a valid document
- **THEN** the affected content refreshes and stable selection is preserved

#### Scenario: Invalid update

- **WHEN** the active flow YAML becomes invalid
- **THEN** the previous graph remains visible, marked as the last valid version, with the validation error and retry action

### Requirement: Themes, accessibility and safe rendering

The interface SHALL use the active VS Code theme and support Light, Dark and High Contrast. All interactive controls SHALL have accessible names, keyboard reachability and visible focus. The canvas SHALL provide a keyboard-accessible node list or equivalent selection path. Node and edge semantics SHALL NOT rely on color alone. YAML text SHALL be rendered as escaped text or restricted sanitized Markdown; it SHALL NOT create executable HTML or run commands. Animation SHALL be minimal and respect reduced-motion preferences.

#### Scenario: Theme switch

- **WHEN** the developer switches between Light, Dark and High Contrast
- **THEN** the interface updates without losing the graph or selection

#### Scenario: Keyboard exploration

- **WHEN** the developer uses only the keyboard
- **THEN** they can reach the library, select nodes, expand a subprocess, switch focus and reach source actions

#### Scenario: Markup in a description

- **WHEN** a YAML description contains HTML-like text
- **THEN** it renders literally and no executable markup is created

#### Scenario: Non-color distinction

- **WHEN** an edge type or node state is displayed
- **THEN** a label, icon, outline or accessible text distinguishes it in addition to color

### Requirement: Loading, empty, error and limit states

The interface SHALL provide explicit states for no project, no flow selected, no flows, loading a flow, loading a subflow, loading source, invalid YAML, missing subflow, unresolved source, circular inclusion, limit reached, stale content and request failure. A node-local error SHALL NOT invalidate the rest of the diagram. Loaded content SHALL remain visible when a later operation fails, and retry actions SHALL be offered where meaningful.

#### Scenario: Loading a subflow

- **WHEN** a subflow expansion is pending
- **THEN** only that subprocess shows a loading state and the rest of the canvas remains interactive

#### Scenario: Missing subflow

- **WHEN** a referenced subflow file is missing
- **THEN** the parent remains visible and the inspector or canvas shows an actionable diagnostic

#### Scenario: Limit reached

- **WHEN** a resource limit blocks an expansion
- **THEN** the current diagram remains visible and the recovery actions are offered

#### Scenario: Node-local failure

- **WHEN** source loading fails for one node
- **THEN** the inspector shows the error and the rest of the diagram remains usable
