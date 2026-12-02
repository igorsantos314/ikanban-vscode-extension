# code-flow-engine Specification

## Purpose
Defines the session-scoped directed graph engine that stores Code Flow nodes and edges, expands calls lazily, detects cycles, enforces limits, schedules provider work, caches normalized results and invalidates stale analysis without depending on React.

## Requirements

### Requirement: Session graph and symbol identity

The engine SHALL keep one active Code Flow session per workspace, with a root node, discovered nodes, discovered edges, the current expansion state, the selected node, active filters, a bounded navigation history and the current analysis generation. A node SHALL be identified within the snapshot by normalized document URI, symbol kind, declaration position and the available qualified name, and SHALL NOT be identified by function name alone. The same symbol reached through different paths SHALL reuse one node while each path remains representable. A node SHALL carry a session identifier, name, qualified name, owner context, symbol kind, document URI, workspace-relative path, language, symbol range, selection range, snapshot identifier, external/generated/abstract indicators when known, and expansion state. A node SHALL NOT carry the full source body until the user selects it. Information the provider does not supply SHALL be treated as unknown, not as a negative fact. Starting a new flow SHALL create a new session and invalidate the previous one.

#### Scenario: Same method name in different owners

- **WHEN** two classes in different files both declare `register()`
- **THEN** the engine creates two distinct nodes and does not merge them by name

#### Scenario: Shared symbol reached by two paths

- **WHEN** two different callers both call the same `updateBalance()` method
- **THEN** the engine reuses one node for that method and represents both incoming paths

#### Scenario: Identity is snapshot-scoped

- **WHEN** the same declaration is discovered before and after a document edit that keeps the same position
- **THEN** the identity is valid for the current snapshot but is not treated as a permanent identifier

#### Scenario: New root starts a new session

- **WHEN** the user starts a flow from a different symbol
- **THEN** the engine creates a new session and does not merge the previous session graph into it

### Requirement: Lazy graph expansion

The engine SHALL load only the root node and its direct outgoing calls when a flow starts. It SHALL NOT load outgoing calls of any child during the initial load. Expanding a node SHALL require an explicit user action and SHALL run only that node's direct-call lookup plus normalization, deduplication and graph insertion. Expansion SHALL NOT cascade into other nodes, SHALL NOT prefetch descendants, SHALL NOT load source bodies and SHALL NOT scan the whole workspace. Collapsing a branch SHALL hide its descendants while retaining loaded data that remains valid. Reopening a loaded branch SHALL reuse retained data. Discarding a branch SHALL release data that is not referenced by another path. Shared nodes SHALL NOT be removed while another path still needs them. The MVP SHALL NOT provide Expand All.

#### Scenario: Start a flow

- **WHEN** the user selects a Dart method as the root
- **THEN** the engine creates the root node and exactly its direct outgoing calls, without expanding those calls

#### Scenario: Expand one node

- **WHEN** the user explicitly expands a node
- **THEN** only that node's direct calls are queried and added

#### Scenario: Selecting does not expand

- **WHEN** the user selects a node to read its source
- **THEN** the engine retrieves source only and does not load its outgoing calls

#### Scenario: Reopen a collapsed branch

- **WHEN** the user collapses and then reopens a loaded branch before invalidation
- **THEN** the engine reuses the retained nodes and edges without another provider query

#### Scenario: Discard a shared branch

- **WHEN** the user discards a branch whose nodes are also used by another loaded path
- **THEN** the engine keeps the shared nodes and releases only data no other path references

### Requirement: Cycle and shared-path detection

The engine SHALL support directed graphs with circular references. Cycle detection SHALL consider the ancestors of the current path, not a single global visited set. Direct recursion, two-node cycles, longer cycles and diamond-shaped sharing SHALL be represented without duplicating nodes indefinitely. A cycle occurrence SHALL be marked on the current path, SHALL NOT be expanded further, and SHALL remain navigable to the referenced symbol. A symbol shared by independent paths that do not form a cycle SHALL NOT be labeled circular. Deep traversals SHALL use iterative algorithms and SHALL NOT risk stack overflow.

#### Scenario: Self recursion

- **WHEN** a function calls itself
- **THEN** the occurrence is marked circular and cannot be expanded again in that path

#### Scenario: Indirect cycle

- **WHEN** A calls B, B calls C and C calls A
- **THEN** the A occurrence under C is marked circular without duplicating the graph indefinitely

#### Scenario: Diamond sharing is not a cycle

- **WHEN** A calls B and C, and both B and C call D
- **THEN** D is shared without being classified as circular

#### Scenario: Deep graph

- **WHEN** the loaded graph is deeper than the traversal stack
- **THEN** internal traversal completes iteratively without a stack overflow

### Requirement: Graph limits and local pagination

The engine SHALL enforce centralized defaults of one active session, 300 unique nodes, 1000 edges, 500 visible tree occurrences, depth 20 per path, 50 calls per presentation batch, 2 concurrent provider requests, 20 queued requests, 100 expansion-cache entries, 50 source-cache entries, an estimated combined cache budget of 8 MiB, 50 history entries, 50 search results, 350 ms search debounce and a 15 s logical query timeout. These limits SHALL be tunable internal feature settings and SHALL be treated as initial engineering values. When a limit is reached, the engine SHALL preserve already loaded results, refuse only operations that would exceed the limit, report the specific restriction and allow the user to collapse, discard, start a new flow or open the source in the editor. The engine SHALL NOT freeze the interface or continue expanding silently. A node with more direct calls than one batch SHALL expose local Load More Calls behavior when the provider returned the full result at once. The engine SHALL NOT invent pagination parameters unsupported by a provider and SHALL flag a partial view when the provider response exceeds the supported limit.

#### Scenario: Node limit reached

- **WHEN** the session already has 300 unique nodes and the user expands another node
- **THEN** the existing graph remains intact and the interface reports the node limit

#### Scenario: Depth limit reached

- **WHEN** a path reaches depth 20 and the user tries to expand it
- **THEN** that occurrence stops expanding and the restriction is shown

#### Scenario: Large direct-call result

- **WHEN** a node has more than 50 direct calls returned in one provider response
- **THEN** the first batch is shown and Load More Calls reveals the rest locally

#### Scenario: Provider returns too much

- **WHEN** a provider response exceeds the supported normalized result limit
- **THEN** the view is marked partial and the excess is not kept in unlimited structures

### Requirement: Request scheduling and stale-response handling

Every provider operation SHALL carry a request identifier, session identifier, analysis generation, operation type and symbol identity. The scheduler SHALL deduplicate equivalent in-flight requests, including repeated Expand clicks, enforce the concurrency and queue limits, apply the logical timeout and discard responses from an invalidated session or older generation. Changing the root SHALL invalidate the previous session, clear its queued requests and free unneeded references. A request still running after a logical timeout SHALL continue to count against concurrency until it actually finishes, and real cancellation SHALL be used only when the provider supports it. The scheduler SHALL NOT retry indefinitely, spawn workers or processes to bypass pending requests, and SHALL isolate a failed provider operation so other loaded nodes remain usable.

#### Scenario: Repeated expand click

- **WHEN** the user clicks Expand several times while one equivalent request is pending
- **THEN** only one provider request is made

#### Scenario: Stale response after root change

- **WHEN** a response arrives for a session that was replaced
- **THEN** the engine discards it and does not modify the current session

#### Scenario: Timeout does not cancel provider work

- **WHEN** a logical query timeout fires while the provider is still running
- **THEN** the interface reports the timeout and the pending work still counts against concurrency until it settles

#### Scenario: One provider failure is isolated

- **WHEN** expanding one node fails
- **THEN** the rest of the loaded graph remains usable and the failed node can be retried

### Requirement: Cache, invalidation and disposal

The engine SHALL use separate in-memory LRU caches for outgoing calls, implementation candidates and source code. Cache entries SHALL be keyed by workspace, symbol identity and analysis generation, SHALL store normalized data instead of raw provider payloads where possible, and SHALL respect both entry-count and estimated-memory limits. The caches SHALL be an optimization and never the source of truth. A relevant Dart document change, save, rename, delete, workspace-folder change or Dart analysis-configuration change SHALL conservatively invalidate affected semantic caches, increment the analysis generation, discard stale responses, mark affected nodes and edges stale and notify the user. The MVP SHALL prefer conservative invalidation when indirect impact cannot be determined. The engine SHALL NOT rebuild the whole graph automatically after every change. Closing the feature, switching workspace or disposing the session SHALL clear the session, caches, history, queued requests, timers and listeners.

#### Scenario: Source change marks analysis stale

- **WHEN** a Dart document used by the session changes
- **THEN** affected semantic caches and nodes are marked stale, the generation advances and the interface reports outdated analysis

#### Scenario: Cache eviction

- **WHEN** the expansion cache exceeds its entry or memory budget
- **THEN** the least recently used entries are evicted and shared paths still resolve through provider data when needed

#### Scenario: Close the feature

- **WHEN** the Code Flow Explorer is closed
- **THEN** session state, caches, queued requests, timers and listeners are released

#### Scenario: Workspace isolation

- **WHEN** the active workspace changes
- **THEN** cached entries from the previous workspace are not reused

### Requirement: Selection, breadcrumbs and navigation history

Selecting a node SHALL retrieve only its source and detail information and SHALL NOT expand it. The engine SHALL expose a breadcrumb path for the selected occurrence, allowing navigation to any ancestor. When the same symbol is reachable through multiple paths, the breadcrumbs SHALL represent the path actually selected. Navigation history SHALL be bounded to 50 entries and SHALL support back and forward. Navigating to a cycle reference SHALL jump to the referenced symbol without creating an unbounded loop. Manual implementation bindings SHALL be recorded as a distinct edge kind and SHALL remain visible as manual for the current session only; the engine SHALL NOT modify source code or dependency-injection registrations.

#### Scenario: Select and navigate back

- **WHEN** the user selects a deep node and then navigates back
- **THEN** the previous selected occurrence is restored without expanding new calls

#### Scenario: Breadcrumbs for a shared symbol

- **WHEN** a shared symbol is selected through the second of two paths
- **THEN** the breadcrumbs show the second path, not an arbitrary first discovery

#### Scenario: Manual implementation binding

- **WHEN** the user binds a concrete implementation to an abstract symbol
- **THEN** the relationship is marked manual and exists only in the current session

#### Scenario: Navigate to a cycle reference

- **WHEN** the user follows a circular reference
- **THEN** the referenced symbol becomes selected without recursively expanding the same path
