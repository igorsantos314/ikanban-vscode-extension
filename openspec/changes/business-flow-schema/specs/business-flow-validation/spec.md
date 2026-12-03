# Spec Delta

## Purpose

Defines safe YAML parsing, structural and semantic validation, lazy and complete-flow validation, actionable diagnostics and resource limits for untrusted business-flow documents.

## ADDED Requirements

### Requirement: Safe YAML parsing

Every business-flow YAML file SHALL be treated as untrusted input. The parser SHALL reject duplicate mapping keys, unsupported or executable tags, aliases and anchors that exceed configured limits, excessive nesting and documents larger than the configured maximum. Parsing SHALL prevent prototype pollution and SHALL NOT execute application logic, commands or custom constructors found in the document.

#### Scenario: Duplicate keys

- **WHEN** a document declares the same mapping key twice
- **THEN** parsing fails with a duplicate-key diagnostic

#### Scenario: Executable tag

- **WHEN** a document uses an unsupported executable or custom tag
- **THEN** the tag is rejected and the document is not rendered

#### Scenario: Alias expansion

- **WHEN** aliases and anchors expand beyond the configured limit
- **THEN** parsing is rejected as a resource error

#### Scenario: Oversized document

- **WHEN** a YAML file exceeds 256 KiB
- **THEN** the feature returns a controlled size error and does not allocate the full graph

#### Scenario: Prototype pollution attempt

- **WHEN** a document contains special keys intended to modify object prototypes
- **THEN** the parsed data does not modify global or prototype state

### Requirement: Structural validation

The feature SHALL validate required properties, supported schema versions, supported node and edge types, unique IDs, field types, string length limits, array size limits, valid source-reference shape and valid subflow-reference shape. Structural errors SHALL be distinguished from warnings, and a warning SHALL NOT be treated as a fatal rendering error.

#### Scenario: Missing required field

- **WHEN** a node omits its title
- **THEN** validation reports a structural error at the node

#### Scenario: Duplicate node IDs

- **WHEN** two nodes share the same ID
- **THEN** validation fails and identifies both occurrences

#### Scenario: Unsupported edge type

- **WHEN** an edge declares a type outside the supported vocabulary
- **THEN** validation reports the unsupported type

#### Scenario: Non-fatal warning

- **WHEN** a node omits an optional responsibility list
- **THEN** validation may warn without preventing the flow from being displayed

### Requirement: Semantic validation

The feature SHALL validate that the entry node exists, every edge origin and destination exists, terminal outcomes are reachable or non-termination is explicitly documented, prohibited duplicate connections are rejected, transition outcomes and decision branches are valid, subflow references exist, parent and child outcomes are compatible, inclusion cycles are detected and resource limits are respected.

#### Scenario: Missing entry node

- **WHEN** `entryNode` does not match any node
- **THEN** validation fails with the missing entry-node identifier

#### Scenario: Dangling edge destination

- **WHEN** an edge points to a node that is not declared
- **THEN** validation fails and names the missing destination

#### Scenario: Unreachable terminal outcome

- **WHEN** no terminal outcome is reachable and non-termination is not documented
- **THEN** validation reports the unreachable outcome

#### Scenario: Invalid decision branch

- **WHEN** a decision edge declares an outcome that the decision does not expose
- **THEN** semantic validation reports the invalid branch

#### Scenario: Valid execution loop

- **WHEN** a flow contains a legitimate retry or recursion loop
- **THEN** the loop is accepted and represented without infinite expansion

#### Scenario: Subflow inclusion cycle

- **WHEN** subflow A includes B and B includes A
- **THEN** the inclusion cycle is detected and further expansion is blocked

### Requirement: Lazy and complete validation

The feature SHALL validate the root document when it is opened and SHALL validate a child document only when it is explicitly expanded. It SHALL NOT read all referenced subflows merely to render the root overview. An explicit **Validate Complete Flow** operation SHALL use a bounded iterative traversal with cancellation support, SHALL NOT retain every parsed descendant and SHALL NOT run automatically whenever a YAML file changes.

#### Scenario: Open the root overview

- **WHEN** a root flow is opened
- **THEN** only the root document is parsed and validated

#### Scenario: Expand a subprocess

- **WHEN** the developer expands one subprocess
- **THEN** only that referenced document is loaded and validated

#### Scenario: Complete-flow validation is cancelled

- **WHEN** the developer cancels **Validate Complete Flow**
- **THEN** traversal stops, partial results are reported and no further files are read

#### Scenario: YAML change does not trigger global validation

- **WHEN** one business-flow file changes
- **THEN** the feature does not automatically validate every flow in the project

### Requirement: Actionable diagnostics

When a document is invalid, the feature SHALL present the file path, error category, relevant line or location, validation message and a suggested correction when available. It SHALL provide **Open YAML** and **Retry** actions. An invalid document SHALL NOT be silently displayed as a correct diagram. When an update is invalid, the previous valid representation SHALL be preserved and explicitly identified as the last valid version.

#### Scenario: Syntax error

- **WHEN** a file contains invalid YAML syntax
- **THEN** the diagnostic names the file, line and parser message

#### Scenario: Semantic error

- **WHEN** an edge references an unknown node
- **THEN** the diagnostic identifies the edge and the missing node

#### Scenario: Invalid intermediate update

- **WHEN** an agent temporarily writes an incomplete document
- **THEN** the previous valid representation remains visible and is marked as stale

#### Scenario: Retry after correction

- **WHEN** the developer corrects the YAML and activates **Retry**
- **THEN** the document is parsed and validated again without restarting the extension

### Requirement: Centralized resource limits

Business Flow validation SHALL use centralized, testable limits: one active diagram session, 40 root overview nodes, 100 nodes per YAML document, 300 edges per document, 300 simultaneously loaded graph nodes, 1,000 loaded edges, maximum expanded subflow depth 10, maximum YAML file size 256 KiB, 2 concurrent file-loading operations, 20 pending operations, 20 cached YAML documents, an estimated 8 MiB YAML cache budget and 50 navigation-history entries. A reached limit SHALL preserve the current document, report the specific restriction and offer a safe next action. The limits SHALL NOT be described as absolute process-memory guarantees.

#### Scenario: Node limit

- **WHEN** a document declares more than 100 nodes
- **THEN** validation reports the node limit and does not build an unbounded graph

#### Scenario: Depth limit

- **WHEN** expansion would exceed depth 10
- **THEN** further expansion is prevented and the limit is shown

#### Scenario: Concurrency limit

- **WHEN** more than two file-loading operations are requested
- **THEN** excess requests wait in the bounded queue rather than starting unlimited reads

#### Scenario: Cache limit

- **WHEN** the YAML cache reaches its entry or estimated-size budget
- **THEN** least-recently-used entries are released without losing the current document

### Requirement: Path and workspace containment

Validation SHALL reject subflow paths that escape the authorized flow directory and source references that escape explicitly authorized workspace folders. It SHALL reject absolute paths, parent-directory traversal, unsupported URI schemes and symbolic-link escapes. Workspace Trust SHALL be respected before reading project files.

#### Scenario: Subflow traversal

- **WHEN** a subflow path contains `../` outside the flow directory
- **THEN** validation rejects the reference

#### Scenario: Source outside the workspace

- **WHEN** a source reference resolves outside every authorized workspace folder
- **THEN** validation rejects the reference

#### Scenario: Symbolic-link source

- **WHEN** a source path resolves through a symbolic link outside the workspace
- **THEN** the file is not read

### Requirement: Validation result classification

Every validation run SHALL produce a result classified as passed, warning, failed or blocked. A skipped or unavailable validation SHALL NOT be reported as passed. Results SHALL record the document identity, schema version, error and warning counts and the evidence needed by the QA matrix.

#### Scenario: Passed validation

- **WHEN** a document has no structural or semantic errors
- **THEN** the result is classified passed with its warning count

#### Scenario: Warning-only validation

- **WHEN** a document has warnings but no errors
- **THEN** the result is classified warning and the document may still be displayed

#### Scenario: Failed validation

- **WHEN** a document has at least one structural or semantic error
- **THEN** the result is classified failed and the error is actionable

#### Scenario: Unavailable provider or workspace

- **WHEN** validation cannot run because the workspace or required capability is unavailable
- **THEN** the result is classified blocked, never passed
