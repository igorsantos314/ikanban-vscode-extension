# Proposal

## Why

The schema change can parse and validate one document, but it cannot represent a feature as a navigable graph. The extension needs a normalized, session-scoped engine that loads only requested subflows, preserves semantic node identity across scopes, handles both legitimate execution cycles and recursive file inclusion, enforces bounded resources and stays correct when YAML changes while a diagram is open.

This is the second of five sequential changes. It depends on `business-flow-schema` being complete and does not depend on the still-pending `code-flow-instrumented-validation` change. The sequence is: **schema → engine → interface → Agent Skill distribution → instrumented validation**.

## What Changes

- Add a normalized directed graph with independently addressable node and edge collections. A node identity SHALL combine flow ID, subflow scope and local node ID so equal local IDs in different subflows do not collide.
- Add one active diagram session per workspace with a root document, loaded documents, expanded scopes, selection, viewport, navigation history, cache references and a disposal lifecycle. Opening another flow replaces the session explicitly.
- Load only the root document and its direct nodes when a flow opens. Expand a subprocess only on explicit request, reading only its directly referenced YAML file. Collapse SHALL remove the expanded visual representation while retaining the parent node and its summarized outcomes. Discard SHALL release data not referenced by another path. Offer **Open Subflow Separately** and **Return to Overview**.
- Detect two distinct cycle categories: execution cycles (loops, retries, recursion, repeated events) are valid semantic relationships and are represented without infinite expansion; subflow inclusion cycles are detected from the current ancestor chain and canonical file identity, and block further expansion of that occurrence with an explicit diagnostic. Do not use a global visited set that prevents legitimate reuse of a subflow in independent paths.
- Add independent but centrally configured limits for active sessions, root overview nodes, document nodes and edges, simultaneously loaded graph nodes and edges, expansion depth, file size, concurrent loads, pending operations, cached documents, estimated cache budget and navigation history. On a limit, preserve the current diagram, report the exact restriction and offer **Collapse Branch**, **Discard Subflow**, **Explore Subflow Separately** or **Return to Overview**.
- Add bounded caches for parsed YAML documents and normalized subflow graphs, keyed by workspace, flow, canonical document identity and analysis generation. Cache entries SHALL be an optimization, never the source of truth. Releases SHALL be observable in diagnostics.
- Add request scheduling for file loads and source resolutions: deduplicate equivalent in-flight work, cap concurrency and queue size, discard results for a replaced session or obsolete generation and isolate one failed subflow from the rest of the diagram.
- Add file watching and debounce for business-flow documents. A changed root SHALL be re-read and validated; a changed loaded subflow SHALL be invalidated and refreshed when visible; an unloaded subflow SHALL NOT be parsed automatically; an unrelated flow SHALL update only library metadata. Preserve selection and viewport when stable IDs still exist. If an intermediate update is invalid, preserve the last valid graph and mark it stale.
- Mark source references potentially outdated when their source files change. Do not regenerate YAML, invoke an LLM or assume synchronization.
- Integrate on demand with Code Flow Explorer: a node with a source symbol can open a separate static exploration session without replacing or automatically analyzing the Business Flow diagram. Resolve source symbols only when requested.
- Add engine unit, integration and real-provider tests for lazy loading, identity, cycles, limits, cancellation, cache invalidation and session disposal.

## Capabilities

### New Capabilities

- `business-flow-engine`: normalized graph, lazy subflow engine, session lifecycle, execution/inclusion cycle semantics, resource limits, caches, scheduling, file-watch invalidation and Code Flow handoff.

### Modified Capabilities

- None. The engine consumes the storage, schema and validation contracts without changing them.

## Impact

- **Application**: business-flow graph engine, session manager, subflow loader, cache and request scheduler.
- **Infrastructure**: YAML document cache, normalized graph cache, file watcher/debounce integration, canonical document identity and generation tracking.
- **VS Code host**: explicit open/expand/collapse/discard commands and source-resolution handoff; no automatic project-wide analysis.
- **Webview-neutral contract**: graph snapshots and limit/diagnostic events consumed by the next change.
- **Tests**: unit and integration coverage for identity, lazy loading, recursion versus inclusion cycles, limits, cancellation, invalidation, stale results, cache bounds and disposal.
- **Security and performance**: no recursive file scan, no unbounded graph, no unbounded cache and no source read until requested.
- **Compatibility**: additive. Existing Code Flow Explorer sessions, board data and OpenSpec Explorer are untouched.
