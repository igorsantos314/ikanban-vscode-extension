# Spec Delta

## Purpose

Defines the versioned YAML domain-specific language, canonical JSON Schemas, semantic node and edge vocabulary, evidence classification and analysis-limitation contract shared by the extension, the Agent Skill and all example diagrams.

## ADDED Requirements

### Requirement: Root flow document contract

A root business-flow document SHALL declare `schemaVersion`, `id`, `title`, `description`, `language`, optional `tags`, `entryNode`, an `analysis` object and non-empty `nodes` and `edges` collections. Every node and edge SHALL have a stable string ID. Optional properties SHALL remain optional so that a simple flow stays simple, and the contract SHALL NOT require every explanatory section for every node.

#### Scenario: Minimal valid root document

- **WHEN** a root document declares a supported schema version, a title, an entry node and a connected start-to-end path
- **THEN** structural validation accepts it without requiring optional responsibilities or business rules

#### Scenario: Missing required metadata

- **WHEN** a root document omits `entryNode`
- **THEN** validation rejects the document and identifies the missing property

#### Scenario: Oversized collection

- **WHEN** a root document declares more nodes or edges than the configured document limit
- **THEN** validation reports a resource error instead of accepting the document

### Requirement: Semantic node vocabulary

The schema SHALL support the node types `start`, `end`, `function`, `decision`, `subprocess`, `validation`, `error-handler`, `persistence`, `external-call`, `return`, `event` and `unresolved`. Every node SHALL contain an ID, a supported type, a title and a short summary. Type-specific data SHALL be optional where it is not universally available, and new node types SHALL NOT be introduced merely for decoration.

#### Scenario: Function node

- **WHEN** a node type is `function`
- **THEN** it may declare a source reference, responsibilities, inputs, outputs, business rules, error conditions and evidence

#### Scenario: Decision node

- **WHEN** a node type is `decision`
- **THEN** it communicates a concise question and its outgoing branches have explicit labels or outcomes

#### Scenario: Unresolved node

- **WHEN** behavior cannot be determined reliably
- **THEN** an `unresolved` node or an equivalent evidence state is used instead of inventing a function or handler

#### Scenario: Unsupported node type

- **WHEN** a document uses a node type outside the supported vocabulary
- **THEN** validation reports the unsupported type and does not render the node as a confirmed semantic element

### Requirement: Semantic edge vocabulary

The schema SHALL support the edge types `sequence`, `call`, `conditional`, `failure`, `exception`, `return`, `event`, `loop`, `implementation-candidate`, `manual` and `inferred`. Every edge SHALL contain an ID, a source node ID, a destination node ID and a supported type. Edges MAY declare a label, condition, outcome, source reference, evidence classification and explanation. A sequence edge SHALL NOT be used as a substitute for every relationship, and an inferred relationship SHALL NOT be represented as a confirmed direct call.

#### Scenario: Direct invocation

- **WHEN** one function directly invokes another
- **THEN** a `call` edge represents the relationship

#### Scenario: Conditional branch

- **WHEN** a decision produces a labeled alternative
- **THEN** a `conditional` edge carries the outcome and label

#### Scenario: Manual relationship

- **WHEN** a developer explicitly binds two nodes across project boundaries
- **THEN** the edge type is `manual` and remains distinguishable from a source-observed call

#### Scenario: Inferred relationship

- **WHEN** the destination is likely but not confirmed by source evidence
- **THEN** the edge is `inferred` or the node is `unresolved`, not a confirmed `call`

### Requirement: Evidence classification

Every semantically significant node or edge SHALL be able to declare evidence as `source`, `inferred`, `manual` or `unresolved`. A source-backed claim SHALL include a source reference whenever available. The extension SHALL distinguish an agent's evidence claim from an independently checked source reference, and SHALL expose reference states such as unchecked, found, outdated, ambiguous, missing and unresolved. The feature SHALL NOT label an entire flow as verified merely because referenced files exist.

#### Scenario: Source-backed node

- **WHEN** a node declares evidence `source` and a valid source reference
- **THEN** the inspector can show the source state separately from the node explanation

#### Scenario: Inferred behavior

- **WHEN** the runtime implementation of an interface cannot be confirmed
- **THEN** the relationship is not displayed as a confirmed call and the limitation is visible

#### Scenario: Manual annotation

- **WHEN** a developer adds a relationship not observed in source
- **THEN** it is stored and displayed as `manual`

#### Scenario: Whole-flow verification is not implied

- **WHEN** every referenced file exists
- **THEN** the feature still reports that the semantic explanation and runtime behavior were not automatically verified

### Requirement: Canonical JSON Schema

The feature SHALL publish machine-readable JSON Schemas for root flows and subflows. The same schema files SHALL be the canonical structural contract used by extension validation, the Agent Skill and the shipped examples. The root and subflow schemas SHALL be versioned and SHALL reject documents that do not conform. Documentation or examples SHALL NOT define a different incompatible format.

#### Scenario: Shipped example validates

- **WHEN** an example Dart, TypeScript, React or JavaScript flow is checked against the canonical schema
- **THEN** it validates successfully

#### Scenario: Invalid example is rejected

- **WHEN** an example omits a required edge destination
- **THEN** schema validation fails with an actionable message

#### Scenario: Schema is packaged with the skill

- **WHEN** the Agent Skill package is inspected
- **THEN** it contains the same canonical schema version used by the extension

### Requirement: Subflow document contract

A subflow document SHALL declare a supported schema version, its own `id`, the `parentNode` it belongs to, an `entryNode` and its own nodes and edges. A subprocess node SHALL declare the subflow path and its possible outcomes. Every subflow outcome SHALL correspond to a valid outcome declared by the parent node, and the parent diagram SHALL remain understandable while the subflow is collapsed.

#### Scenario: Valid subflow

- **WHEN** a persistence subflow declares `success` and `failure` outcomes that the parent subprocess also declares
- **THEN** the relationship is valid

#### Scenario: Outcome mismatch

- **WHEN** a subflow declares an outcome that the parent does not expose
- **THEN** semantic validation reports the incompatible outcome

#### Scenario: Missing parent node

- **WHEN** a subflow omits `parentNode`
- **THEN** structural validation rejects the document

### Requirement: Analysis limitations and language coverage

Every root document SHALL describe its analysis kind and coverage, and SHALL list known limitations when coverage is partial. The schema SHALL support Dart, TypeScript, JavaScript, TSX and JSX flows. A document SHALL NOT present intended behavior, OpenSpec requirements or assumptions as confirmed implementation behavior.

#### Scenario: Partial Dart analysis

- **WHEN** runtime dependency-injection bindings were not verified
- **THEN** the analysis section records that limitation

#### Scenario: TypeScript flow

- **WHEN** a Fastify request lifecycle is documented
- **THEN** the flow records the TypeScript language and the known provider limitations

#### Scenario: JavaScript flow

- **WHEN** a dynamic call cannot be resolved
- **THEN** the limitation is explicit and the destination is not invented

### Requirement: Semantic honesty

Business-flow documents SHALL NOT invent functions, business rules, exception handlers, transaction boundaries or execution order. The schema and its documentation SHALL require evidence for implementation-based rules and SHALL distinguish asynchronous scheduling from sequential execution, callback registration from callback execution, and intended behavior from implemented behavior. When an error is not handled by the analyzed feature, the document SHALL state that fact instead of creating a fictional error-handling node.

#### Scenario: Unhandled error

- **WHEN** the analyzed feature does not handle a possible failure
- **THEN** the limitation is documented and no error-handler node is fabricated

#### Scenario: Callback registration

- **WHEN** source registers a callback but does not show its later execution
- **THEN** the diagram represents registration and does not claim that the callback ran

#### Scenario: Async operation

- **WHEN** two operations are scheduled asynchronously
- **THEN** the diagram does not draw them as a confirmed sequential execution unless the source supports that order

#### Scenario: Intended behavior

- **WHEN** an OpenSpec requirement describes a desired behavior that is not implemented
- **THEN** the flow does not present the requirement as an implemented step
