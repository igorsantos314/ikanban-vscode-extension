# Spec Delta

## MODIFIED Requirements

### Requirement: Tree View

The Tree View SHALL be the default projection. Each node SHALL show a symbol-type icon, function or method name, owner class when available, expansion indicator, direct-call count only when known, state indicator and a circular-reference indicator when applicable. The hierarchy SHALL use clear indentation and discreet connector lines. Functions, methods, constructors, interfaces, abstract methods, candidate implementations, external code and circular references SHALL be visually distinguishable without relying on color alone. Activating a node's content SHALL select it and show its source; activating the expansion indicator SHALL load only that node's direct calls. These two actions SHALL be independent. Collapsing SHALL hide descendants, and discarding a branch SHALL be explicit. Sibling occurrences SHALL use a deterministic order derived from provider result order where available and from a stable symbol key otherwise; they SHALL NOT be ordered by generated occurrence identifiers. The tree SHALL virtualize large lists and SHALL NOT offer Expand All. After an incremental expansion or collapse, the selected occurrence and the scroll position SHALL be preserved.

#### Scenario: Tree renders the initial flow

- **WHEN** the root's direct calls are loaded
- **THEN** the tree shows the root and its children with type, owner and state indicators

#### Scenario: Select versus expand

- **WHEN** the user clicks a node label
- **THEN** source is shown and no calls are loaded; clicking its expansion indicator loads only its direct calls

#### Scenario: Circular reference in the tree

- **WHEN** a path reaches an ancestor
- **THEN** the occurrence is marked circular and its expansion control is disabled

#### Scenario: Deterministic sibling order

- **WHEN** the same provider result is loaded twice
- **THEN** sibling occurrences appear in the same order both times

#### Scenario: Selection survives expansion

- **WHEN** the user expands another branch while a node is selected
- **THEN** the selected node remains selected and the tree scroll position does not jump

#### Scenario: Large loaded graph

- **WHEN** the tree contains many visible occurrences
- **THEN** rendering is virtualized and the interface remains responsive

### Requirement: Graph View

The Graph View SHALL project the same already-loaded session data without issuing new provider queries when the user switches views. It SHALL use a directed hierarchical layout, preferably left to right, with a visually identifiable root. Nodes SHALL show the function or method name, owner context, symbol-type indicator and an on-demand expansion action. The view SHALL provide zoom in, zoom out, fit to view, pan and node selection. Call edges and implementation-candidate edges SHALL be visually distinct. Cycles SHALL be represented without duplicating nodes indefinitely. Selection and, when possible, existing node positions SHALL be preserved during expansion. The layout SHALL NOT be recomputed continuously, and both full views SHALL NOT be rendered simultaneously when only one is visible.

The graph SHALL project occurrences rather than bare node identities so a circular occurrence and a shared non-circular occurrence are distinguishable. Implementation candidates with no occurrence in the current session SHALL NOT appear as floating nodes; they SHALL appear only when bound or otherwise added to a path, or in the dedicated implementation list. The root SHALL remain visible when a filter would otherwise hide it, with its filtered state explained. Manual bindings and provider candidates SHALL be distinguishable by label or line style in addition to color.

#### Scenario: Switch views

- **WHEN** the user switches from Tree to Graph with a partially loaded graph
- **THEN** the graph shows the same nodes and edges and no provider query is made

#### Scenario: Expand from the graph

- **WHEN** the user activates expansion on a graph node
- **THEN** only that node's direct calls are loaded and the selection is preserved

#### Scenario: Cycle in the graph

- **WHEN** the loaded data contains a cycle
- **THEN** the graph marks the relationship without duplicating nodes indefinitely

#### Scenario: Shared symbol is not a cycle

- **WHEN** the same function is reached through two independent non-circular paths
- **THEN** the graph does not label either occurrence as circular

#### Scenario: Candidate is not a floating node

- **WHEN** implementations have been listed but none has been bound or added to a path
- **THEN** the graph does not render those candidates as disconnected nodes

#### Scenario: Root remains visible under filters

- **WHEN** filters hide the root's category
- **THEN** the root remains visible and the interface explains that the root is shown regardless of the filter

#### Scenario: Zoom and pan

- **WHEN** the user zooms, pans or fits the view
- **THEN** the graph responds without changing the graph data

## ADDED Requirements

### Requirement: Render completion and explicit empty states

The webview SHALL report a render-completion event after a patch has been applied and the visible projection has updated, and SHALL distinguish an empty projection caused by filters from an empty provider result. When a patch would remove the selected occurrence, the webview SHALL fall back to the nearest retained ancestor or the root and SHALL NOT display a blank details panel.

#### Scenario: Filter hides every child

- **WHEN** active filters hide every child of the selected node
- **THEN** the tree explains that calls are hidden by filters and reports the hidden count instead of claiming that no calls exist

#### Scenario: Selected occurrence removed

- **WHEN** a patch removes the selected occurrence
- **THEN** the nearest retained ancestor becomes selected and its source is displayed

#### Scenario: Render completion is recorded

- **WHEN** an expansion patch is applied
- **THEN** a render-completion event is recorded for the same trace after the graph update
