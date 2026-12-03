# Spec Delta

## ADDED Requirements

### Requirement: Language-neutral nodes and provider resolution

A Code Flow session SHALL accept symbols from every supported language and SHALL preserve each node's document language identifier. The engine SHALL resolve the language provider adapter from the symbol's document language rather than from a Dart-only default. Node identity, edge identity, expansion state, cycle detection, scheduling, caching and history SHALL remain language-independent. Cache keys SHALL include the workspace identity, language and analysis generation so results from one language or workspace are not reused for another.

#### Scenario: Mixed-language session

- **WHEN** a Dart flow and a TypeScript flow are started in the same workspace
- **THEN** each session uses the correct adapter and cache namespace

#### Scenario: Language preserved on a node

- **WHEN** a TypeScript call target is inserted into the graph
- **THEN** the node reports `typescript` as its language and the source reader uses that value

#### Scenario: No Dart default

- **WHEN** a non-Dart document is opened
- **THEN** the engine does not route its provider requests through the Dart adapter

#### Scenario: Stale cross-language response

- **WHEN** a response from an older language generation arrives
- **THEN** it is discarded and does not modify the current graph
