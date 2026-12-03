# Design

## Context

See `proposal.md` for motivation and `specs/business-flow-engine/spec.md` for the behavior contract. The previous change provides discovery, one-document loading and validation. This change adds the graph and session layer between those documents and the future webview. The existing Code Flow engine is a useful precedent for bounded graphs, generations and caches, but Business Flow has different identity, subflow and execution-cycle semantics and SHALL NOT reuse the call-graph data structures directly.

## Goals / Non-Goals

**Goals:**

- Represent a feature as a stable, scoped, serializable directed graph.
- Load only explicitly requested subflows and never recurse automatically.
- Distinguish valid execution cycles from recursive file inclusion.
- Keep every resource bounded and every failure local.
- Preserve the usable diagram across updates and session changes.

**Non-Goals:**

- Webview layout, node visuals, inspector or theme work (next change).
- Agent Skill content or installation (fourth change).
- Full static call-graph analysis or repository indexing.
- Expand All, continuous layout calculation or background preloading.
- A visual diagram editor.

## Decisions

### 1. Flat scoped graph records, not nested diagrams

`BusinessFlowGraph` stores `nodes: Map<ScopedNodeId, NodeRecord>`, `edges: Map<ScopedEdgeId, EdgeRecord>` and `scopes: Map<ScopeId, ScopeRecord>`. A `ScopedNodeId` is a deterministic string built from flow ID, the scope path and the local node ID. A scope record references its parent subprocess occurrence and canonical document identity. The webview receives serializable arrays plus scope/parent metadata, never a recursively nested object.

Alternatives considered: embedding child nodes inside subprocess nodes (duplicates data, makes collapse and shared reuse hard) and a single global node ID based only on local ID (collides across subflows).

### 2. Document identity is separate from scoped occurrence identity

The canonical document identity is `(workspaceId, flowId, relativeDocumentPath)`. Two occurrences of the same subflow share the document cache entry but receive different scope paths, so their nodes remain independently selectable and collapsible. The root document's scope path is empty. This supports the required "same subflow in independent paths" behavior without a global visited set.

Alternatives considered: one occurrence per document (prevents independent reuse) and one node per document (loses occurrence context and selection).

### 3. Expansion is a single bounded pipeline

Expansion runs: validate session and generated token; validate the subflow reference against the owning flow; compute canonical identity; check the document cache; read one file through the document store; parse and validate; check the graph and document limits; namespace the normalized nodes and edges; insert the scope; emit a snapshot; preserve selection and viewport. It stops after the direct children and never queues descendants.

Alternatives considered: background recursive loading (unbounded and surprising) and preloading child metadata from the parent (the parent does not contain child nodes).

### 4. Execution cycles use ancestor occurrences; inclusion cycles use ancestor documents

Execution cycle detection walks the occurrence ancestors of the current path and compares `ScopedNodeId`. It marks the repeating occurrence and blocks expansion of that occurrence only. Inclusion cycle detection walks the subflow ancestor document identities and canonicalizes the referenced file; a repeat of the same document on the current ancestor chain is an inclusion cycle. Independent branches may reuse the document. Both traversals are iterative.

Alternatives considered: one global visited set (would falsely block legitimate reuse) and name-based cycle detection (would merge unrelated symbols).

### 5. Limits return structured outcomes, not exceptions that blank the UI

`BusinessFlowLimits` is a centralized object with the feature defaults. Each expansion returns either a graph patch or a structured `LimitOutcome` containing the limit name, current value, requested value and available actions. The session keeps the previous graph byte-for-byte and the caller decides which recovery action to show. This keeps limit handling testable and prevents partially inserted scopes.

Alternatives considered: throwing and catching at the UI boundary (loses the current graph and makes recovery copy inconsistent) and silently truncating (violates semantic honesty).

### 6. Two bounded LRUs with explicit size estimates

A `BusinessFlowDocumentCache` stores parsed/validated documents keyed by canonical identity plus generation; a `BusinessFlowGraphCache` stores normalized subflow fragments keyed by canonical identity plus normalization version. Both use entry-count and estimated-byte budgets. The active session's graph is not an LRU entry and is never evicted by cache pressure. Invalidation removes the affected document and fragment, increments the relevant generation and leaves unrelated entries intact.

Alternatives considered: one mixed cache (cannot reason about document versus graph pressure) and no cache (repeated reads when collapsing/reopening).

### 7. Scheduling is a small deduplicating queue

`BusinessFlowLoader` owns a queue capped at 20, at most two active reads, a map from request key to in-flight promise and a generation check on completion. Repeating Expand returns the existing promise. A session replacement or document invalidation increments the generation and causes late results to be discarded. Real filesystem cancellation is used only when the API supports it; otherwise the result is ignored after completion.

Alternatives considered: unbounded `Promise.all` (violates concurrency limits) and provider-style complex scheduling (unnecessary for local file reads).

### 8. File watching updates only the affected document class

The watcher distinguishes active root, loaded visible subflow, unloaded subflow and unrelated flow. Root changes re-read and validate the root. Loaded subflows are invalidated and refreshed if visible. Unloaded subflows are only cache-invalidated. Unrelated flows update library metadata. Debouncing uses the existing debounce utility. Stable node IDs let the session restore selection and viewport. Invalid updates keep the last valid graph and set a `stale` marker plus the new diagnostic.

Alternatives considered: reloading the whole session on every event (loses context and causes flicker) and ignoring changes (stale diagrams presented as current).

### 9. Code Flow handoff is a host command, not an engine dependency

A node carries the source reference DTO. The webview asks the host to open Code Flow at that reference. The host starts a separate Code Flow session using the existing command/service. The Business Flow engine does not import provider adapters, does not analyze calls and does not mutate its graph. If resolution fails, the existing Code Flow limitation is reported.

Alternatives considered: embedding Code Flow inside the business-flow graph (couples two products and risks automatic analysis) and linking only to the editor (misses the requested integration).

### 10. Snapshots are versioned and serializable

Every graph mutation increments a session revision. A snapshot contains revision, root metadata, node and edge arrays, scope metadata, selected ID, counts, loaded-document identities, stale markers and diagnostics. The webview reducer applies snapshots idempotently and ignores older revisions. This keeps the host and webview contract testable before the UI exists.

Alternatives considered: sending incremental patches directly (harder to test before UI) and sharing objects (cannot cross the webview boundary).

## Risks / Trade-offs

- **Scope identity bugs cause duplicate or merged nodes** → use pure identity functions with exhaustive tests for root, nested, shared and renamed scopes.
- **Cycle detection can be expensive on large graphs** → ancestor walks are bounded by depth 10 and use sets; test deep graphs iteratively.
- **Caches can retain documents after invalidation** → generation in every key, explicit invalidation events and diagnostics for cache size.
- **Stale file events can overwrite newer content** → debounce plus generation checks and a last-write revision per document.
- **Limit outcomes can leave a half-inserted scope** → validate all limits before mutating and insert the scope atomically.
- **Shared subflow collapse can remove nodes still used elsewhere** → reference counts per canonical document and per scope path; tests cover shared discard.
- **File watching can thrash** → debounce and per-document invalidation; test rapid changes.

## Migration Plan

No persisted data changes. The engine is additive and is constructed only when the Business Flow area opens. Existing Code Flow sessions and board operations are unaffected. If a session must be replaced, dispose its listeners and clear its caches before creating the next one.

## Open Questions

None. The graph identity, cycle semantics, cache boundaries and handoff direction are fixed for the next changes.
