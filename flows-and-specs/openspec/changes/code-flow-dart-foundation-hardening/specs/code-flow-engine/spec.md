# Spec Delta

## MODIFIED Requirements

### Requirement: Session graph and symbol identity

The engine SHALL keep one active Code Flow session per workspace, with a root node, discovered nodes, discovered edges, the current expansion state, the selected node, active filters, a bounded navigation history and the current analysis generation. A node SHALL be identified within the snapshot by normalized document URI, workspace folder identity, symbol kind, declaration selection position and the available qualified name, and SHALL NOT be identified by function name alone or by a call-site range. The same symbol reached through different paths SHALL reuse one node while each path remains representable. A node SHALL carry a session identifier, name, qualified name, owner context, symbol kind, document URI, workspace-relative path, language, symbol range, selection range, snapshot identifier, external/generated/abstract indicators when known, and expansion state. A node SHALL NOT carry the full source body until the user selects it. Information the provider does not supply SHALL be treated as unknown, not as a negative fact. Starting a new flow SHALL create a new session and invalidate the previous one.

#### Scenario: Same method name in different owners

- **WHEN** two classes in different files both declare `register()`
- **THEN** the engine creates two distinct nodes and does not merge them by name

#### Scenario: Shared symbol reached by two paths

- **WHEN** two different callers both call the same `updateBalance()` method
- **THEN** the engine reuses one node for that method and represents both incoming paths

#### Scenario: Identity is snapshot-scoped

- **WHEN** the same declaration is discovered before and after a document edit that keeps the same position
- **THEN** the identity is valid for the current snapshot but is not treated as a permanent identifier

#### Scenario: Same line in different workspaces

- **WHEN** two workspace folders contain a declaration with the same relative path, name and line
- **THEN** the engine keeps two distinct nodes because workspace identity is part of the key

#### Scenario: Declaration identity outranks coarse line position

- **WHEN** two different declarations start on the same line but have different declaration selection positions
- **THEN** the engine creates distinct nodes instead of merging them by line

#### Scenario: New root starts a new session

- **WHEN** the user starts a flow from a different symbol
- **THEN** the engine creates a new session and does not merge the previous session graph into it

### Requirement: Lazy graph expansion

The engine SHALL load only the root node and its direct outgoing calls when a flow starts. It SHALL NOT load outgoing calls of any child during the initial load. Expanding a node SHALL require an explicit user action and SHALL run only that node's direct-call lookup plus normalization, deduplication and graph insertion. Expansion SHALL NOT cascade into other nodes, SHALL NOT prefetch descendants, SHALL NOT load source bodies and SHALL NOT scan the whole workspace. Collapsing a branch SHALL hide its descendants while retaining loaded data that remains valid. Reopening a loaded branch SHALL reuse retained data. Re-expanding a node marked stale SHALL replace its previous direct-call occurrence set with the current provider result instead of merging old and new children. Discarding a branch SHALL release data that is not referenced by another path. Shared nodes SHALL NOT be removed while another path still needs them. The MVP SHALL NOT provide Expand All.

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

#### Scenario: Re-expand a stale node

- **WHEN** a node is marked stale and the user expands it again
- **THEN** the previous direct-call occurrences for that node are removed unless shared by another path, and only the current provider result remains

#### Scenario: Discard a shared branch

- **WHEN** the user discards a branch whose nodes are also used by another loaded path
- **THEN** the engine keeps the shared nodes and releases only data no other path references

## ADDED Requirements

### Requirement: Selection repair and bounded lifecycle state

Discarding a branch that contains the selected occurrence SHALL select the nearest remaining ancestor or the root occurrence and SHALL NOT leave the session pointing at a removed occurrence. Session disposal SHALL clear its nodes, edges, occurrences, queued work, caches, navigation history and diagnostics entries owned by that session. Reopening the feature SHALL NOT create duplicate engine listeners, sessions or scheduler queues.

#### Scenario: Discard the selected branch

- **WHEN** the user discards the branch containing the selected occurrence
- **THEN** the nearest remaining ancestor becomes selected and its source can be shown

#### Scenario: Dispose a session

- **WHEN** the user closes the Code Flow Explorer or starts a new flow
- **THEN** the previous session's nodes, edges, occurrences, queued requests, caches and history are released

#### Scenario: Reopen without duplication

- **WHEN** the feature is closed and reopened repeatedly
- **THEN** no duplicate sessions, scheduler queues or listener registrations accumulate

### Requirement: Exact limit accounting

The engine SHALL apply the configured unique-node, edge, occurrence, depth, batch, concurrent-request, queued-request, cache and history limits exactly. An operation that would exceed a limit SHALL be refused before the excess is inserted, and the session SHALL report which limit blocked it. A limit SHALL NOT be exceeded temporarily and then repaired by deleting an inserted element.

#### Scenario: Edge limit is not exceeded

- **WHEN** a node has more direct calls than the remaining edge budget
- **THEN** only the calls that fit are inserted, the view is marked partial and the existing graph remains intact

#### Scenario: Occurrence limit is not exceeded

- **WHEN** the remaining occurrence budget is smaller than the direct-call result
- **THEN** only the occurrences that fit are inserted and the limit is reported

#### Scenario: Limit does not corrupt graph references

- **WHEN** a limit prevents a node, edge or occurrence from being inserted
- **THEN** no edge references a node that was not inserted and no occurrence references a missing edge
