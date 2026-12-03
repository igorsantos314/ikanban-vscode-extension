# Spec Delta

## Purpose

Provides bounded, local observability for the Code Flow Explorer so a developer or test can correlate a user interaction with the provider operation, normalized result and rendered patch without logging source bodies or transmitting data externally.

## ADDED Requirements

### Requirement: Structured local diagnostic events

The Code Flow Explorer SHALL emit structured diagnostic events for session creation, session disposal, hierarchy preparation, symbol search requests and results, call requests and results, implementation requests and results, source requests and results, invalid source ranges, node selection, expansion, collapse, branch discard, graph updates, graph limit events, cycle detection, cache hits, misses and evictions, queued, started, completed, failed and timed-out requests, discarded responses and completed webview renders. Project-navigation and document-selection events are added when the project explorer capability is introduced.

Each event SHALL include a timestamp and, when applicable, the session identifier, request identifier, analysis generation, language, operation, symbol identifier, duration, result count, cache status and error category. Events SHALL be retained in a bounded in-memory buffer and SHALL be emitted only locally. A diagnostic event SHALL NOT contain source text, document contents or credentials.

#### Scenario: Correlated expansion

- **WHEN** the user expands a node
- **THEN** the diagnostics contain one request event, one provider completion event with duration and result count, and one graph update event sharing the same request identifier

#### Scenario: Source never appears in diagnostics

- **WHEN** source code is loaded and logged
- **THEN** the diagnostic entry records the source length and range but not the source text

#### Scenario: Bounded retention

- **WHEN** more diagnostic events are produced than the configured retention limit
- **THEN** the oldest events are discarded and memory does not grow without bound

### Requirement: End-to-end trace correlation

The feature SHALL assign a trace identifier to each webview operation and propagate it through the extension host, provider adapter, flow engine and response patch. It SHALL be possible to correlate the webview message, the extension-host operation, the provider request, the provider response, the flow-engine update, the webview state update and the rendered result for one interaction.

#### Scenario: Identify where information was lost

- **WHEN** a node remains unrendered after a successful expansion
- **THEN** the trace shows whether the provider returned no target, the engine discarded the target, the patch omitted the occurrence or the webview rejected the patch

#### Scenario: Stale response is traceable

- **WHEN** a response from an older generation arrives
- **THEN** the diagnostics record that it was discarded, with both its generation and the active generation

### Requirement: Local diagnostics surface

The extension SHALL expose a local development diagnostics view through a dedicated output channel or the project's existing diagnostic infrastructure. The view SHALL expose loaded nodes, loaded edges, active requests, pending requests, cache entries, estimated cache size, active listeners when measurable, the latest provider response summary and the latest error.

The diagnostics surface SHALL NOT be required for normal production use and SHALL NOT add dashboard cards or technical metrics to the primary exploration interface.

#### Scenario: Inspect an active session

- **WHEN** the developer opens the Code Flow diagnostics output
- **THEN** the output lists the active session, node and edge counts, queued and active requests, cache entries and the latest error

#### Scenario: No diagnostics in the main interface

- **WHEN** the Code Flow Explorer is used normally
- **THEN** no diagnostic panel, metric card or source content is added to the primary exploration layout
