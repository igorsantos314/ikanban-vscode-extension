# Spec Delta

## Purpose

Defines the project-local storage layout, flow discovery, stable identity, portable source/subflow references and version-control rules that let business flows live safely beside the code they describe.

## ADDED Requirements

### Requirement: Project-local flow storage

Business flows SHALL be stored inside the existing project iKanban directory at `.ikanban/business-flows/<flow-id>/flow.yaml`. Each flow SHALL have its own directory and each directory SHALL contain exactly one primary `flow.yaml`; optional independently loadable documents SHALL live under that flow's `subflows/` directory. The extension SHALL NOT store every diagram in one global YAML file and SHALL NOT copy application source code into business-flow documents.

#### Scenario: Create a flow directory

- **WHEN** a developer or agent creates the flow `register-payment`
- **THEN** the definition is written to `.ikanban/business-flows/register-payment/flow.yaml` inside the selected project

#### Scenario: Add a subflow document

- **WHEN** the flow needs an independently loadable persistence subflow
- **THEN** the subflow is stored under `.ikanban/business-flows/register-payment/subflows/` and referenced by a relative path

#### Scenario: No source duplication

- **WHEN** a node describes a function implementation
- **THEN** the document stores a source reference rather than the function body

### Requirement: Lazy flow discovery

The extension SHALL discover flows by listing the immediate directories inside `.ikanban/business-flows` and reading only the metadata needed for the Flow Library. It SHALL NOT recursively parse every YAML file during discovery, extension activation or project opening. A malformed flow SHALL NOT prevent other valid flows from being listed, and discovery SHALL enforce a bounded number of entries.

#### Scenario: List available flows

- **WHEN** the project contains three flow directories
- **THEN** the library lists three flow entries without parsing every subflow document

#### Scenario: Malformed flow is isolated

- **WHEN** one flow directory contains invalid YAML
- **THEN** that flow is reported as invalid and the other valid flows remain listed and openable

#### Scenario: Nested documents are not discovered as flows

- **WHEN** a flow contains files under its `subflows/` directory
- **THEN** discovery does not list those files as independent top-level flows

#### Scenario: No project workspace

- **WHEN** no workspace folder is open
- **THEN** discovery reports that a project is required and reads no business-flow files

### Requirement: Stable identity and version control

Business-flow documents SHALL use stable, human-readable IDs that do not depend on file order, generation time or machine identity. Node and edge IDs SHALL remain stable when unrelated content changes. Documents SHALL be readable in Git diffs, SHALL NOT contain absolute machine-specific paths or generated timestamps by default, and SHALL NOT store transient graph layout coordinates in the canonical YAML unless a later feature explicitly opts in.

#### Scenario: Commit and review a flow

- **WHEN** a flow is added to the repository
- **THEN** its YAML is human-readable, uses relative source paths and produces a meaningful diff

#### Scenario: Absolute source path is rejected

- **WHEN** a source reference contains an absolute filesystem path
- **THEN** validation rejects it and reports that a workspace-relative reference is required

#### Scenario: Layout coordinates are absent

- **WHEN** a flow is generated or saved
- **THEN** the canonical YAML does not contain viewport or node-position fields

### Requirement: Portable source references

A source reference SHALL identify the authorized workspace, a workspace-relative source file, the owner when known, the symbol name and an optional line hint. The feature SHALL support Dart, TypeScript, JavaScript, TSX and JSX files. Absolute paths SHALL NOT be used as portable source identity. When a symbol cannot be uniquely resolved, the reference SHALL expose an ambiguous state rather than silently selecting an unrelated declaration.

#### Scenario: Dart source reference

- **WHEN** a Dart node references `lib/features/payment/payment_cubit.dart` and `PaymentCubit.registerPayment`
- **THEN** the reference can be resolved inside the authorized workspace

#### Scenario: TypeScript and JavaScript source reference

- **WHEN** a node references a Fastify controller or a JavaScript module
- **THEN** the same source-reference contract is used for TypeScript and JavaScript

#### Scenario: Ambiguous symbol

- **WHEN** two declarations match the same owner and symbol in one file
- **THEN** the reference is marked ambiguous and the developer can open the file instead of receiving an unrelated method

#### Scenario: Multi-root workspace

- **WHEN** the workspace contains more than one project folder
- **THEN** the source reference carries an explicit workspace identifier and resolution stays inside that folder

### Requirement: Subflow reference containment

A subflow reference SHALL be a relative path that resolves inside the owning flow directory. The feature SHALL reject absolute paths, parent-directory traversal, unsupported schemes, symbolic-link escapes and references outside the authorized flow directory. A missing subflow SHALL be reported as a validation error without crashing the flow library.

#### Scenario: Valid subflow reference

- **WHEN** a subprocess node references `subflows/validate-payment.yaml`
- **THEN** the reference resolves inside `.ikanban/business-flows/register-payment/`

#### Scenario: Path traversal is rejected

- **WHEN** a subflow reference contains `../` outside the flow directory
- **THEN** loading is prevented and an explicit containment error is reported

#### Scenario: Symbolic-link escape is rejected

- **WHEN** a subflow path resolves through a symbolic link outside the authorized flow directory
- **THEN** the feature refuses to read the file

#### Scenario: Missing subflow file

- **WHEN** a subflow reference points to a file that does not exist
- **THEN** the parent flow remains readable and the missing reference is reported

### Requirement: Version compatibility

Business-flow documents SHALL declare a schema version. The extension SHALL keep the extension version, the Agent Skill version and the YAML schema version as distinct values. An unsupported schema version SHALL produce an explicit compatibility diagnostic. The feature SHALL NOT attempt an unsafe automatic migration of an unknown document.

#### Scenario: Supported schema version

- **WHEN** a document declares `schemaVersion: 1`
- **THEN** the current validator accepts it

#### Scenario: Unsupported schema version

- **WHEN** a document declares a future or unknown schema version
- **THEN** the document is not rendered and the developer receives a compatibility message with migration guidance

#### Scenario: No silent migration

- **WHEN** a document uses an older unsupported structure
- **THEN** the extension reports the incompatibility instead of rewriting the file automatically

### Requirement: Read-only and trust-aware access

Business Flow Explorer SHALL treat business-flow documents and referenced source as untrusted read-only data. It SHALL respect VS Code Workspace Trust, SHALL NOT execute commands or code found in YAML, and SHALL NOT write application source code as part of reading or validating a flow.

#### Scenario: Untrusted workspace

- **WHEN** the workspace is not trusted
- **THEN** the feature reports the trust limitation and does not read or write project files beyond the permitted safe scope

#### Scenario: YAML contains a command-like value

- **WHEN** a description contains text that resembles a shell command
- **THEN** the text is treated as data and is never executed
