# Tasks

## 1. Graph model and identity

- [ ] 1.1 Add scoped node/edge/scope records and a flat graph container; verify serialization contains no recursive node references.
- [ ] 1.2 Implement deterministic `ScopedNodeId` and `ScopedEdgeId` functions from flow ID, scope path and local ID; verify root, nested, shared and same-local-ID collision tests pass.
- [ ] 1.3 Add canonical document identity and a document cache separate from occurrence identity; verify two occurrences of one subflow share the document entry but keep distinct scoped nodes.
- [ ] 1.4 Add graph insertion that validates all endpoints before mutation and inserts a scope atomically; verify a failed insertion leaves the previous graph unchanged.
- [ ] 1.5 Add versioned serializable snapshots with revision, counts, selected ID, loaded documents, stale markers and diagnostics; verify older snapshots are ignored by the reducer-facing contract.

## 2. Session lifecycle

- [ ] 2.1 Implement one active `BusinessFlowSession` per workspace with root, scopes, selection, viewport, history, generation and cache references; verify a second open replaces the first.
- [ ] 2.2 Implement explicit session disposal that clears graph objects, caches, history, listeners, queued work and timers; verify disposal tests observe no retained session references.
- [ ] 2.3 Add a bounded 50-entry navigation history with back/forward and cycle-safe navigation; verify history bounds and cycle navigation tests pass.
- [ ] 2.4 Add selection and viewport preservation helpers keyed by stable scoped identity; verify a stable node survives a valid update and a removed node falls back to its nearest visible parent.

## 3. Lazy subflow loading

- [ ] 3.1 Implement root opening that loads only the root document and its direct nodes; verify no subflow file is read.
- [ ] 3.2 Implement explicit subflow expansion: validate reference, check cache, read one file, validate, check limits, namespace and insert; verify only the referenced file is read.
- [ ] 3.3 Verify nested subprocesses discovered inside a loaded subflow remain collapsed and no descendant read occurs.
- [ ] 3.4 Implement collapse that hides descendants but keeps the parent and summarized outcomes; verify the parent remains visible and internal nodes are not rendered.
- [ ] 3.5 Implement discard with reference counting for shared subflows; verify shared data survives until the last referencing path releases it.
- [ ] 3.6 Implement **Open Subflow Separately** and **Return to Overview** contexts without mutating the parent definition; verify parent YAML and graph are unchanged.
- [ ] 3.7 Verify no Expand All path exists and a bulk request cannot be constructed through the command or protocol.

## 4. Cycle semantics

- [ ] 4.1 Implement execution-cycle detection over ancestor occurrences; verify self-recursion, two-node and longer loops are marked without infinite expansion.
- [ ] 4.2 Verify a diamond-shaped shared dependency is not classified as a cycle.
- [ ] 4.3 Implement inclusion-cycle detection over ancestor canonical document identities; verify self-inclusion and A→B→A are blocked at the repeated occurrence.
- [ ] 4.4 Verify independent reuse of the same subflow in unrelated branches loads normally.
- [ ] 4.5 Verify deep ancestor traversal is iterative and does not overflow the call stack at the configured depth boundary.

## 5. Limits and recovery

- [ ] 5.1 Add the centralized `BusinessFlowLimits` object with session, root overview, document, loaded graph, depth, file size, concurrency, queue, cache and history values; verify each boundary is independently testable.
- [ ] 5.2 Return structured limit outcomes without mutating the graph; verify node, edge, depth, root-overview, pending and concurrency limits preserve the current graph.
- [ ] 5.3 Expose the recovery actions **Collapse Branch**, **Discard Subflow**, **Explore Subflow Separately** and **Return to Overview** for the applicable limit; verify labels and behavior are not color-dependent.
- [ ] 5.4 Verify a limit report names the exact restriction and does not claim success or silently truncate.

## 6. Caches and scheduling

- [ ] 6.1 Implement the bounded document cache with canonical identity, generation and estimated-size accounting; verify LRU eviction and active-session protection.
- [ ] 6.2 Implement the bounded normalized-graph fragment cache with invalidation and generation keys; verify eviction and reuse tests pass.
- [ ] 6.3 Implement the deduplicating load queue with concurrency 2 and pending limit 20; verify repeated Expand produces one read and excess requests wait.
- [ ] 6.4 Discard results from a replaced session or obsolete generation; verify stale-load tests do not mutate the current graph.
- [ ] 6.5 Isolate one failed subflow from other loaded branches; verify the valid branch remains usable and the failure is reported locally.

## 7. Watching and invalidation

- [ ] 7.1 Add debounced business-flow watching for root, loaded subflow, unloaded subflow and unrelated flow changes; verify each class performs only its allowed work.
- [ ] 7.2 Implement root re-read and validation on change with selection/viewport preservation; verify a valid update preserves stable identities.
- [ ] 7.3 Implement loaded-subflow invalidation and conditional refresh; verify an unloaded subflow is not parsed.
- [ ] 7.4 Preserve the last valid graph and mark it stale on an invalid intermediate update; verify the diagnostic is visible and the graph is not replaced.
- [ ] 7.5 Mark source references potentially outdated when source files change without modifying YAML or invoking a model; verify the source state changes and the diagram remains.

## 8. Code Flow handoff and tests

- [ ] 8.1 Add an explicit host command/request to open a source symbol in a separate Code Flow session; verify no provider analysis starts on selection and the Business Flow session remains intact.
- [ ] 8.2 Add engine unit tests for identity, lazy loading, collapse/discard, cycles, limits, caches, scheduling and invalidation using fake documents.
- [ ] 8.3 Add integration tests against the schema-change fixtures for Dart, TypeScript, React and JavaScript flows, including a shared subflow and an inclusion cycle.
- [ ] 8.4 Add a disposal test that opens, expands, collapses, discards, closes and reopens without continuous retained growth; record one observation without declaring a leak.
- [ ] 8.5 Run `npm run check` and the targeted engine suites; record actual results and any blocked scenario.
