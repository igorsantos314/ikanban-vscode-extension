# openspec-semantics Specification

## Purpose
Turns OpenSpec Markdown into a line-aware semantic model of capabilities, requirements, scenarios, change artifacts, deltas, tasks and diagnostics so the explorer can present and compare documented behavior without rewriting or summarizing the source.

## Requirements

### Requirement: AST-based Markdown interpretation

The feature SHALL parse Markdown using a syntax tree or an equivalent structured parser rather than relying exclusively on regular expressions. It SHALL correctly interpret headings, paragraphs, lists, checklists, block quotes, tables, links, emphasis, inline code and fenced code blocks. Headings inside fenced code blocks SHALL NOT create semantic sections. When a section cannot be interpreted semantically, its original content SHALL be preserved for document view and fallback rather than silently discarded. Every interpreted element SHALL retain its source document and, when available, its start and end line.

#### Scenario: Fenced code with headings

- **WHEN** a requirement contains a fenced code block whose lines start with `#`
- **THEN** those lines are treated as code content and do not create sections or requirements

#### Scenario: Unrecognized section

- **WHEN** a document contains a section that does not match an OpenSpec convention
- **THEN** the section is preserved as generic content and remains visible in document view

#### Scenario: Source position

- **WHEN** a requirement is parsed
- **THEN** it records its source document and the line range that contains its heading and body

### Requirement: Capability, requirement and scenario model

The parser SHALL identify a capability's name, original path, purpose and requirement list from its `spec.md`. Each requirement SHALL expose its title, body content, ordered scenarios and counts. A scenario SHALL expose its title, complete original content and ordered behavior steps. The parser SHALL preserve requirement and scenario order from the source, SHALL handle duplicate titles without merging them, and SHALL not invent missing requirements or scenarios.

#### Scenario: Capability overview model

- **WHEN** a capability contains a Purpose section and three requirements with two scenarios each
- **THEN** the model exposes the purpose, three requirements and six scenarios with accurate counts

#### Scenario: Requirement without scenarios

- **WHEN** a requirement exists without any scenario
- **THEN** it is still listed and is marked as having no scenarios rather than being dropped

#### Scenario: Duplicate requirement titles

- **WHEN** two requirements in one capability have the same title
- **THEN** both are represented separately and remain individually selectable

#### Scenario: Scenario without a title

- **WHEN** a scenario heading is missing or malformed
- **THEN** its content is preserved under a generated display label and a parser warning is recorded

### Requirement: Scenario step interpretation

When a scenario follows a GIVEN/WHEN/THEN/AND/BUT behavior format, the parser SHALL preserve the original order and associate each line with its keyword and text. The explorer SHALL be able to render each step on its own line with an aligned keyword column. When a scenario does not follow that format, the parser SHALL preserve its full content as ordinary Markdown and SHALL NOT create steps that do not exist.

#### Scenario: Behavior steps

- **WHEN** a scenario contains GIVEN, WHEN, THEN, AND and BUT entries
- **THEN** five ordered steps are produced with their original keywords and texts

#### Scenario: Free-form scenario

- **WHEN** a scenario contains paragraphs and bullets without behavior keywords
- **THEN** no synthetic steps are created and the full original content remains readable

#### Scenario: Multiple AND steps

- **WHEN** a scenario contains several AND entries between other keywords
- **THEN** their original order is preserved

### Requirement: Change artifact interpretation

The parser SHALL interpret proposal and design documents as ordered sections with their original headings and content. It SHALL recognize common proposal sections such as Why, What Changes, Capabilities, Impact, Scope and Non-Goals, and common design sections such as Context, Goals, Non-Goals, Decisions, Alternatives, Risks, Trade-offs, Migration Plan and Open Questions. Unknown sections SHALL remain available as generic sections. The parser SHALL interpret `tasks.md` checklists into ordered task groups, tasks and nested subtasks with their real completion state and SHALL treat task presentation as read-only.

#### Scenario: Proposal sections

- **WHEN** a proposal contains Why, What Changes, Capabilities and Impact
- **THEN** each is represented as a reading section with its original content and order

#### Scenario: Design decision

- **WHEN** a design document contains a Decisions section and an Alternatives section
- **THEN** decisions and alternatives are separated into their own blocks without inventing or rewriting content

#### Scenario: Task groups and subtasks

- **WHEN** `tasks.md` contains multiple checklist groups with nested checklist items
- **THEN** the model exposes group order, task completion, subtask completion and total and pending counts

#### Scenario: Missing artifact

- **WHEN** an active change has no design document
- **THEN** the change model reports the artifact as unavailable without treating the change as invalid

### Requirement: Delta operation classification

The parser SHALL classify delta requirements by the OpenSpec operation sections `ADDED Requirements`, `MODIFIED Requirements`, `REMOVED Requirements` and `RENAMED Requirements`. Each delta element SHALL retain its operation, capability path, title and source content. Renames SHALL respect `FROM:`/`TO:` conventions or an equivalent explicit rename declaration. The feature SHALL NOT apply a delta to current specifications or alter source documents.

#### Scenario: Added and modified deltas

- **WHEN** a delta spec contains ADDED and MODIFIED requirements
- **THEN** each requirement is labeled with its operation and remains grouped under its capability

#### Scenario: Renamed requirement

- **WHEN** a delta declares a rename from an existing requirement title to a new title
- **THEN** the model records both titles for display and comparison

#### Scenario: Delta never applied

- **WHEN** the explorer displays a delta specification
- **THEN** the current specification files remain unchanged

### Requirement: Derived counts and progress

The feature SHALL derive requirement and scenario counts, change capability counts, delta operation counts and implementation progress from the parsed content. Implementation progress SHALL be computed from checked and unchecked tasks in `tasks.md` and SHALL remain visually and semantically independent from human review progress.

#### Scenario: Change overview counts

- **WHEN** a change affects two capabilities with three added and one modified requirement and has ten tasks with four checked
- **THEN** the overview reports the affected capabilities, delta counts and forty percent task progress

#### Scenario: Review is not implementation

- **WHEN** every requirement of a change is marked as reviewed but its tasks are unchecked
- **THEN** implementation progress remains zero and review progress is separate

### Requirement: Parser diagnostics and resilience

The feature SHALL produce diagnostics for malformed Markdown, missing required structure, duplicate identifiers, unreadable files and ambiguous deltas. Each diagnostic SHALL include the workspace-relative file path, a description and a line when identifiable. A diagnostic SHALL NOT prevent the rest of the project from being navigated, and parser diagnostics SHALL be presented separately from official OpenSpec validation results.

#### Scenario: Malformed document

- **WHEN** one specification file contains malformed structure
- **THEN** a diagnostic identifies the file and line and other specifications remain navigable

#### Scenario: Unreadable file

- **WHEN** a document cannot be read
- **THEN** the explorer reports the affected path without hiding unaffected documents

#### Scenario: Not official validation

- **WHEN** a document is parsed successfully but has not been validated by the OpenSpec CLI
- **THEN** the explorer does not claim that the document is officially valid

### Requirement: Current and proposed requirement comparison

The feature SHALL compare a modified or renamed requirement's current specification with its proposed delta using the parsed source content, without AI or external services. The comparison SHALL identify added, removed and modified text and added, removed and modified scenarios. It SHALL use OpenSpec identifiers, requirement titles and explicit rename declarations to establish correspondence. When the original requirement cannot be found or more than one plausible match exists, the feature SHALL show a warning instead of presenting a potentially incorrect comparison.

#### Scenario: Modified requirement comparison

- **WHEN** a delta modifies an existing requirement's body and adds a scenario
- **THEN** the comparison shows the current and proposed versions and highlights the changed text and new scenario

#### Scenario: Renamed requirement comparison

- **WHEN** a delta renames a requirement with an explicit FROM/TO declaration
- **THEN** the current requirement is matched through the rename and compared with the proposed version

#### Scenario: Ambiguous match

- **WHEN** a modified requirement title matches multiple current requirements
- **THEN** the comparison reports an ambiguity warning and does not choose one silently

#### Scenario: No external service

- **WHEN** the user requests a comparison
- **THEN** the result is produced entirely from local files
