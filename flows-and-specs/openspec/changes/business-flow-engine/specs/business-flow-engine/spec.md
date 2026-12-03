# Spec Delta

## Purpose

Defines the normalized, session-scoped business-flow graph that loads subflows lazily, distinguishes execution cycles from file-inclusion cycles, enforces resource limits, caches bounded data, schedules requests and preserves a usable diagram across updates.

## ADDED Requirements

### Requirement: Normalized graph and identity

The engine SHALL store nodes and edges in independently addressable collections and SHALL NOT represent the graph as recursively nested object references. Node identity SHALL combine the flow ID, subflow scope and local node ID. Edges SHALL reference node identities rather than embedded node objects. Different subflows MAY contain the same local node IDs without collision.

#### Scenario: Same local ID in two subflows

- **WHEN** two subflows both declare a node `start`
- **THEN** the engine creates two distinct scoped nodes and does not merge them

#### Scenario: Shared subflow used twice

- **WHEN** the same subflow is expanded through two independent parent occurrences
- **THEN** the engine can represent both scopes without duplicating the underlying document identity

#### Scenario: Edge references a scoped node

- **WHEN** an edge is loaded from a subflow
- **THEN** its endpoints resolve to the correct scoped identities

### Requirement: Session lifecycle

The engine SHALL keep at most one active business-flow diagram session per workspace. A session SHALL contain the root flow, loaded document identities, expanded scopes, selected node, viewport, bounded history, cache references and an analysis generation. Opening another flow SHALL explicitly replace the previous session and release its graph objects, source snippets, listeners, queued work and session-specific caches. Closing the feature SHALL dispose the active session.

#### Scenario: Open a flow

- **WHEN** the developer opens `register-payment`
- **THEN** a new session is created with that root document and no other flow graph

#### Scenario: Replace the session

- **WHEN** the developer opens a different flow while one is active
- **THEN** the previous session is disposed and the new session starts from its own root

#### Scenario: Close the feature

- **WHEN** the Business Flow Explorer is closed
- **THEN** the session, caches, listeners and pending operations are released

### Requirement: Lazy root loading and explicit expansion

Opening a flow SHALL load the root document and render its overview without loading referenced subflows. A subprocess SHALL expand only after an explicit user action and SHALL read only its directly referenced YAML file. Expansion SHALL NOT cascade into subprocesses discovered inside the newly loaded document, SHALL NOT prefetch descendants and SHALL NOT implement Expand All.

#### Scenario: Open the overview

- **WHEN** the root flow contains three subprocess references
- **THEN** the root overview displays them collapsed and reads none of the three files

#### Scenario: Expand one subprocess

- **WHEN** the developer expands the persistence subprocess
- **THEN** only `subflows/persist-payment.yaml` is read and added

#### Scenario: Nested subprocess remains collapsed

- **WHEN** the expanded subflow contains its own subprocess
- **THEN** that descendant remains collapsed until explicitly expanded

#### Scenario: Expand All is unavailable

- **WHEN** the developer looks for a bulk expansion action
- **THEN** no Expand All action exists

### Requirement: Collapse, discard and shared nodes

Collapsing a subprocess SHALL hide its expanded descendants, preserve the parent node and its summarized outcomes and release unnecessary render objects. Reopening a still-valid cached subflow SHALL reuse normalized data without another read. Discarding a subflow SHALL release data not referenced by another loaded path; shared data SHALL remain until every referencing path releases it. Opening a subflow separately SHALL create an explicit navigation context without changing the parent definition.

#### Scenario: Collapse a branch

- **WHEN** the developer collapses the persistence subprocess
- **THEN** its internal nodes disappear and the parent node remains visible with its outcomes

#### Scenario: Reopen a cached branch

- **WHEN** the developer reopens a collapsed branch before invalidation
- **THEN** the engine reuses the cached normalized data

#### Scenario: Discard a shared subflow

- **WHEN** a subflow occurrence is discarded but another loaded path still uses the same document
- **THEN** the engine keeps the shared normalized data

#### Scenario: Open subflow separately

- **WHEN** the developer chooses **Open Subflow Separately**
- **THEN** the subflow gets its own navigation context and the parent diagram definition is unchanged

### Requirement: Execution cycles

The engine SHALL support directed execution cycles such as loops, retries, recursion and repeated events. Cycle detection SHALL use the ancestors of the current path, not a single global visited set. A cycle occurrence SHALL be marked, SHALL NOT be expanded indefinitely and SHALL remain navigable to the referenced symbol. A diamond-shaped shared dependency that does not form a cycle SHALL NOT be labeled circular.

#### Scenario: Self recursion

- **WHEN** a node reaches itself through an execution path
- **THEN** the occurrence is marked circular and cannot expand again in that path

#### Scenario: Indirect loop

- **WHEN** A reaches B, B reaches C and C reaches A
- **THEN** the return to A is marked without duplicating the graph indefinitely

#### Scenario: Retry loop

- **WHEN** a flow explicitly retries an operation
- **THEN** the loop is represented as a valid relationship

#### Scenario: Diamond sharing

- **WHEN** two branches converge on the same node without returning to an ancestor
- **THEN** the node is shared and is not labeled circular

### Requirement: Subflow inclusion cycles

The engine SHALL detect recursive file inclusion from the current ancestor chain and canonical document identity. When a subflow includes itself, or A includes B and B includes A, the engine SHALL show an explicit inclusion diagnostic and block further expansion of that occurrence. It SHALL NOT use a global visited set that prevents legitimate reuse of the same subflow in independent paths.

#### Scenario: Self inclusion

- **WHEN** a subflow references its own file
- **THEN** the occurrence is marked as an inclusion cycle and cannot expand

#### Scenario: Mutual inclusion

- **WHEN** A includes B and B includes A
- **THEN** the engine reports the cycle at the repeated occurrence and preserves the already loaded graph

#### Scenario: Independent reuse

- **WHEN** the same subflow is expanded in two unrelated branches
- **THEN** both occurrences load normally

### Requirement: Resource limits and recovery actions

The engine SHALL enforce the centralized business-flow limits for one active session, 40 root overview nodes, 100 nodes per document, 300 edges per document, 300 loaded graph nodes, 1,000 loaded graph edges, expansion depth 10, 256 KiB per file, 2 concurrent file loads, 20 pending operations, 20 cached documents, an estimated 8 MiB cache budget and 50 history entries. When a limit is reached, the engine SHALL preserve the current diagram, refuse only the operation that would exceed the limit and report the specific restriction. It SHALL offer **Collapse Branch**, **Discard Subflow**, **Explore Subflow Separately** and **Return to Overview** where applicable. It SHALL NOT freeze the interface or silently drop important nodes.

#### Scenario: Loaded-node limit

- **WHEN** an expansion would exceed 300 loaded graph nodes
- **THEN** the existing graph remains intact and the node limit is reported

#### Scenario: Depth limit

- **WHEN** an expansion would exceed depth 10
- **THEN** that occurrence stops expanding and the restriction is shown

#### Scenario: Concurrent-load limit

- **WHEN** more than two subflow loads are requested at once
- **THEN** excess loads wait in the bounded queue

#### Scenario: Root overview limit

- **WHEN** a root document exceeds 40 overview nodes
- **THEN** the engine reports the overview limit instead of rendering an unbounded root

### Requirement: Bounded caches and scheduling

The engine SHALL use bounded caches for parsed YAML documents and normalized subflow graphs. Cache keys SHALL include workspace, flow, canonical document identity and analysis generation. The engine SHALL deduplicate equivalent in-flight loads, enforce concurrency and queue limits, support cancellation where the filesystem API permits it, and discard results from a replaced session or an obsolete generation. A failed subflow load SHALL NOT invalidate unrelated loaded nodes.

#### Scenario: Repeated expand click

- **WHEN** the developer activates Expand several times while one load is pending
- **THEN** only one read and one validation run occur

#### Scenario: Stale load after session replacement

- **WHEN** a load completes for a session that was replaced
- **THEN** the result is discarded

#### Scenario: Cache eviction

- **WHEN** the document cache reaches its entry or estimated-size budget
- **THEN** least-recently-used entries are released while the active graph remains usable

#### Scenario: Isolated failure

- **WHEN** one subflow is invalid while another is valid
- **THEN** the valid branch remains usable and the invalid branch reports its diagnostic

### Requirement: File watching and invalidation

The engine SHALL debounce business-flow file events and update only relevant documents. A changed root SHALL be re-read, validated and normalized; a changed loaded subflow SHALL be invalidated and refreshed when visible; an unloaded subflow SHALL NOT be parsed automatically; an unrelated flow SHALL update only library metadata. The engine SHALL preserve selection and viewport when stable node identities still exist. If an updated document is invalid, the last valid graph SHALL remain visible and be explicitly marked stale.

#### Scenario: Change the visible root

- **WHEN** the active root YAML changes to a valid document
- **THEN** only that flow is re-read and its graph is updated

#### Scenario: Change an unloaded subflow

- **WHEN** a subflow that is not loaded changes
- **THEN** the engine does not parse it

#### Scenario: Invalid intermediate update

- **WHEN** an agent writes an incomplete root document
- **THEN** the previous valid graph remains visible and is marked as the last valid version

#### Scenario: Rapid changes

- **WHEN** several file events arrive in a short interval
- **THEN** debouncing produces a consistent final update rather than one update per event

### Requirement: Source freshness and Code Flow handoff

When a referenced source file changes, the engine SHALL mark the affected source references as potentially outdated without modifying the YAML or invoking a model. A node with a source symbol SHALL be able to open a separate Code Flow Explorer session on explicit request. The handoff SHALL NOT replace the Business Flow session, SHALL NOT start a full static analysis automatically and SHALL keep the semantic diagram independent.

#### Scenario: Source file changes

- **WHEN** a referenced function file changes
- **THEN** the node's source state becomes potentially outdated and the diagram remains available

#### Scenario: Explore in Code Flow

- **WHEN** the developer chooses **Explore in Code Flow Explorer**
- **THEN** a separate static session opens for the symbol and the Business Flow diagram remains intact

#### Scenario: No automatic analysis

- **WHEN** a business-flow node is selected
- **THEN** no provider call hierarchy or repository-wide analysis starts automatically

### Requirement: Selection, viewport and history

Selecting a node SHALL display its details and SHALL NOT expand it or read its source body. The engine SHALL preserve the selected node and viewport during layout changes and subflow updates when stable identities remain. When a selected node disappears because its parent collapsed, the engine SHALL select the nearest visible parent or report a clear recovery state. Navigation history SHALL be bounded to 50 entries and SHALL support back and forward without creating an unbounded loop on a cycle.

#### Scenario: Select without expanding

- **WHEN** the developer selects a function node
- **THEN** its details are available and its subflow or calls are not loaded

#### Scenario: Preserve selection after update

- **WHEN** a stable node still exists after a valid YAML update
- **THEN** the same node remains selected and the viewport is preserved when possible

#### Scenario: Selected node disappears

- **WHEN** a collapsed parent removes the selected descendant
- **THEN** the parent becomes selected or a clear recovery state is shown

#### Scenario: Bounded history

- **WHEN** the developer navigates through more than 50 nodes
- **THEN** older history entries are discarded and back/forward remain usable
