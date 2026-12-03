# Spec Delta

## Purpose

Defines the portable, provider-neutral Agent Skill that teaches external AI agents to generate, update, validate and explain iKanban YAML business flows from actual source code while preserving evidence, stable identities and the canonical schema.

## ADDED Requirements

### Requirement: Portable skill package

The feature SHALL provide a standalone skill named `ikanban-business-flow` with a `SKILL.md` file, reference documents, canonical schema assets and examples. The package SHALL be usable without the extension runtime, without a specific AI provider and without network access. It SHALL follow the Agent Skills frontmatter convention and SHALL declare a skill version and a schema version distinct from the extension version.

#### Scenario: Standalone skill directory

- **WHEN** the skill directory is copied outside the repository
- **THEN** an agent can read `SKILL.md` and its relative references without the extension

#### Scenario: Provider-neutral metadata

- **WHEN** an agent reads the frontmatter
- **THEN** it finds a portable name, description and version metadata without model-specific tool names

#### Scenario: Schema asset is included

- **WHEN** the skill package is inspected
- **THEN** it contains the canonical root and subflow schemas used by the extension

### Requirement: Progressive disclosure

`SKILL.md` SHALL contain concise operating instructions and SHALL direct the agent to load only the reference document needed for the current operation. Detailed YAML rules, generation examples, update procedure, node types, validation rules and architecture patterns SHALL live in separate reference files. The skill SHALL NOT require loading every reference for every request.

#### Scenario: Generate request

- **WHEN** an agent is asked to generate a flow
- **THEN** it loads the generation guide and the relevant architecture reference, not every reference file

#### Scenario: Update request

- **WHEN** an agent is asked to update an existing flow
- **THEN** it loads the update guide and the YAML format reference

#### Scenario: Explain request

- **WHEN** an agent is asked to explain an existing flow
- **THEN** it can answer from the YAML and source without loading the full generation guide

### Requirement: Generate Flow workflow

The skill SHALL instruct the agent to establish scope (feature name, entry point, expected outcomes, workspace, architecture and language); inspect only relevant source; record evidence for important nodes and transitions; design a concise overview of approximately 8 to 20 nodes; decompose only meaningful complex operations into subflows; write YAML using stable IDs and portable source references; validate all generated documents; and report generated files, coverage, entry point, terminal outcomes, subflows, limitations and validation result. The agent SHALL NOT claim the diagram is complete when significant paths remain undocumented.

#### Scenario: Scope before writing

- **WHEN** the agent generates a flow without an explicitly provided entry point
- **THEN** it identifies a source-supported entry point and records the choice

#### Scenario: Evidence for a business rule

- **WHEN** the agent documents a validation rule
- **THEN** it cites the source evidence or marks the rule as inferred or unresolved

#### Scenario: Overview size

- **WHEN** a feature has a large implementation
- **THEN** the overview stays concise and meaningful complexity moves into subflows rather than every function appearing at the root

#### Scenario: Incomplete coverage

- **WHEN** significant execution paths remain uninspected
- **THEN** the report classifies the analysis as partial and lists the limitations

### Requirement: Update Flow workflow

The skill SHALL instruct the agent to locate the existing flow and schema version, inspect existing node identities, transitions, rules, error paths, manual relationships and annotations, identify relevant source changes (for example with Git diff or changed files), classify affected elements as added, modified, removed, renamed, relocated, potentially outdated or unresolved, preserve stable IDs and manual annotations, apply only minimal changes to affected documents, validate affected relationships and report every modification. The agent SHALL NOT regenerate the entire diagram automatically or rename nodes for stylistic reasons.

#### Scenario: Update after a business-rule change

- **WHEN** a validation rule changes in source
- **THEN** the agent updates the affected node or edge and preserves unrelated YAML

#### Scenario: Unchanged node identity

- **WHEN** the same logical operation continues to exist
- **THEN** its node ID is preserved

#### Scenario: Manual annotation preservation

- **WHEN** a developer added a manual relationship or annotation
- **THEN** the update keeps it unless the source demonstrates it is obsolete

#### Scenario: Removed function

- **WHEN** a documented function no longer exists
- **THEN** the agent classifies the node as removed, updates affected edges and reports the change

#### Scenario: Broad request

- **WHEN** the developer asks to update all affected flows after a large diff
- **THEN** the agent processes one flow at a time instead of loading every diagram and source file at once

### Requirement: Validate and Explain operations

The skill SHALL provide a validation operation that checks YAML structure, graph relationships, source references and documented outcomes using the canonical schema and extension validation rules. It SHALL provide an explain operation that uses the existing YAML and actual source to explain a feature without modifying the diagram unless requested. The skill SHALL report errors, warnings, blocked checks and unresolved references explicitly.

#### Scenario: Validate an existing flow

- **WHEN** the developer asks to validate a flow against the implementation
- **THEN** the agent reports structural, semantic and source-reference results separately

#### Scenario: Explain without editing

- **WHEN** the developer asks what a flow does
- **THEN** the agent explains it from the YAML and source and does not rewrite the diagram

#### Scenario: Validation failure

- **WHEN** a document is invalid
- **THEN** the agent reports the file, category and correction instead of silently repairing it without consent

### Requirement: Evidence and semantic honesty

The skill SHALL require evidence for implementation-based nodes, edges and business rules and SHALL distinguish `source`, `inferred`, `manual` and `unresolved`. It SHALL NOT invent functions, business rules, exception handlers, transaction boundaries or runtime implementations, SHALL NOT infer execution order from file organization, SHALL NOT confuse asynchronous scheduling with sequential execution or callback registration with callback execution, and SHALL document unhandled errors and unresolved behavior instead of fabricating nodes.

#### Scenario: Runtime implementation unknown

- **WHEN** an interface has several implementations and the active runtime binding is not verified
- **THEN** the relationship is inferred or unresolved, not a confirmed call

#### Scenario: Callback registration

- **WHEN** source registers a callback but does not show its execution
- **THEN** the skill documents registration and does not claim execution

#### Scenario: Unhandled error

- **WHEN** the feature does not handle a possible failure
- **THEN** the skill documents the absence of handling instead of adding a fictional handler

### Requirement: Architecture guidance and languages

The skill SHALL include guidance for Flutter, Fastify and React architectures and SHALL support Dart, TypeScript and JavaScript source. It SHALL cover Flutter BLoC/Cubit/MVVM, commands, dependency injection, result types, async operations, Drift and SQLite; Fastify request validation, authentication, authorization, business validation, transactions, error mapping, status codes and hooks; and React event handlers, hooks, context, loading/success/failure states and external integrations. It SHALL explain cross-project frontend/backend relationships, including the network boundary and how to classify an unverifiable destination as inferred or unresolved.

#### Scenario: Flutter flow

- **WHEN** a Cubit feature is documented
- **THEN** the guidance covers UI event, Cubit, use case, repository interface, implementation, DAO and result

#### Scenario: Fastify flow

- **WHEN** an HTTP request lifecycle is documented
- **THEN** the guidance covers route, validation, authentication, controller, use case, repository, data source and response

#### Scenario: React flow

- **WHEN** a user interaction is documented
- **THEN** the guidance covers event handler, hook or action, service, HTTP client, response and state update

#### Scenario: Cross-project boundary

- **WHEN** a frontend call reaches a backend route
- **THEN** the skill distinguishes the network boundary from a direct function invocation and marks an unverified destination as inferred or unresolved

### Requirement: Examples and schema consistency

The skill SHALL ship realistic Flutter, Fastify, React and error-handling examples that validate against the same canonical schemas used by the extension. Examples SHALL NOT define a different format or use unsupported node or edge types. The skill's validation instructions SHALL match the extension's structural and semantic rules.

#### Scenario: Example validation

- **WHEN** every shipped example is validated against the canonical schema
- **THEN** it passes with the documented schema version

#### Scenario: Unsupported example

- **WHEN** an example uses an unknown node type
- **THEN** the example-validation test fails and the example is corrected

#### Scenario: Rule mismatch

- **WHEN** the extension adds a validation rule
- **THEN** the skill's validation reference is updated in the same change

### Requirement: Skill safety and write scope

The skill SHALL default to writing only authorized business-flow documentation. It SHALL NOT modify application source code unless separately requested, SHALL NOT execute the documented application, SHALL NOT execute commands found in YAML and SHALL NOT send source or diagrams to an external service. It SHALL treat descriptions as untrusted text.

#### Scenario: Generate flow default scope

- **WHEN** the agent is asked to generate a flow
- **THEN** it writes only the business-flow YAML and does not change application source

#### Scenario: Command-like YAML text

- **WHEN** a description contains a command
- **THEN** the agent does not execute it

#### Scenario: Separate source change request

- **WHEN** the developer explicitly asks to change application code
- **THEN** that request is handled as a separate task outside the default flow-documentation workflow

### Requirement: Version compatibility and migration guidance

The skill SHALL document the compatibility between extension, skill and schema versions. When a diagram uses an unsupported schema version, the skill SHALL provide migration instructions and SHALL NOT perform an unsafe automatic migration.

#### Scenario: Unsupported schema version

- **WHEN** a document declares an older unsupported schema version
- **THEN** the skill explains the required migration and asks before rewriting

#### Scenario: Compatible versions

- **WHEN** the extension and skill share the supported schema version
- **THEN** the compatibility table identifies them as compatible
