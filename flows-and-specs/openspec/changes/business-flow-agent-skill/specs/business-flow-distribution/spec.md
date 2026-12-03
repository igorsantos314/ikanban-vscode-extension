# Spec Delta

## Purpose

Defines packaging, installation, update, export and compatibility behavior for the portable Business Flow Agent Skill so it can be distributed with iKanban or used independently without overwriting developer modifications.

## ADDED Requirements

### Requirement: Standalone and bundled distribution

The canonical skill SHALL be maintained outside the extension runtime source and SHALL be distributable as a standalone directory or release artifact. The build SHALL copy that canonical package into the VSIX rather than maintaining a second hand-edited copy. The packaged extension SHALL include `SKILL.md`, the reference documents, the canonical schemas and the example YAML files, with valid relative paths.

#### Scenario: Standalone export

- **WHEN** the developer exports the skill
- **THEN** the destination contains the complete portable package

#### Scenario: VSIX packaging

- **WHEN** the packaged VSIX is inspected
- **THEN** the skill files, schemas and examples are present and no required file is excluded by `.vscodeignore`

#### Scenario: No duplicate source

- **WHEN** the build copies the skill
- **THEN** it uses the canonical `skills/ikanban-business-flow/` source rather than a manually edited copy

### Requirement: Installation commands and destinations

The extension SHALL provide **Install Business Flow Skill**, **Update Business Flow Skill**, **Open Business Flow Skill** and **Export Business Flow Skill**. Installation SHALL support project-level `.agents/skills/ikanban-business-flow/` and OpenCode `.opencode/skills/ikanban-business-flow/`, SHALL use platform-independent filesystem APIs and SHALL offer global installation only when explicitly requested. The flow library's empty state and install/update actions SHALL use the same commands.

#### Scenario: Install for a project

- **WHEN** the developer installs the skill at project scope
- **THEN** the selected destination contains the complete skill package

#### Scenario: Install for OpenCode

- **WHEN** the developer selects the OpenCode project destination
- **THEN** the skill is available under `.opencode/skills/ikanban-business-flow/`

#### Scenario: Global installation

- **WHEN** the developer does not explicitly request global scope
- **THEN** the extension does not write to a global agent directory

#### Scenario: Open and export

- **WHEN** the developer opens or exports the skill
- **THEN** the installed or standalone package is opened or written without changing the extension

### Requirement: Safe first installation

Before installing, the extension SHALL validate the destination, detect existing skill files and identify the installed version when possible. A first installation SHALL create only the selected skill directory and its required files. A failure SHALL report an actionable error and SHALL NOT delete or truncate unrelated content.

#### Scenario: First installation

- **WHEN** the destination has no skill
- **THEN** the complete package is created and the command reports the written path

#### Scenario: Invalid destination

- **WHEN** the destination is outside the authorized project or cannot be written
- **THEN** the command reports the problem and writes no files

#### Scenario: Write failure

- **WHEN** writing one required file fails
- **THEN** the command reports the failure and does not silently leave a partial skill presented as installed

### Requirement: Idempotent installation

Installing the same unchanged version twice SHALL NOT create duplicate files, duplicate skills or duplicate directory trees. Re-running the command SHALL be safe and SHALL report that the installed version is already current.

#### Scenario: Install twice

- **WHEN** the same version is installed twice
- **THEN** the resulting skill tree is byte-identical and no duplicate skill is registered

#### Scenario: Re-run after no changes

- **WHEN** the developer repeats the installation
- **THEN** the command reports that no update was needed

### Requirement: Update and modification protection

When an existing skill is present, the extension SHALL NOT silently overwrite it. It SHALL present the installed version, the bundled version and the detected modification state, and SHALL offer update, preserve or cancel. If update is chosen, local modifications SHALL be protected through an explicit review or backup mechanism. If preserve or cancel is chosen, the existing files SHALL remain unchanged.

#### Scenario: Older unmodified version

- **WHEN** an older unmodified skill is present
- **THEN** the extension offers a controlled update to the bundled version

#### Scenario: Locally modified skill

- **WHEN** installed files differ from the recorded version
- **THEN** the extension identifies the modifications and does not overwrite them without an explicit choice

#### Scenario: Cancel

- **WHEN** the developer cancels the update
- **THEN** no skill file changes

#### Scenario: Backup before update

- **WHEN** the developer chooses to update a modified skill
- **THEN** the previous content is preserved in a clearly identified backup or review location

### Requirement: Unrelated skills remain unchanged

Installation and update SHALL modify only the selected `ikanban-business-flow` skill directory. They SHALL NOT modify the board `ikanban` skill, other agent skills, `AGENTS.md` content outside an explicitly managed block or unrelated project files.

#### Scenario: Board skill present

- **WHEN** the project already contains the board skill
- **THEN** the Business Flow installation leaves it unchanged

#### Scenario: Other agent skills present

- **WHEN** other skills exist in the same destination root
- **THEN** they remain byte-identical

### Requirement: Version compatibility diagnostics

The extension SHALL keep extension, skill and schema versions distinct and SHALL document their compatibility. It SHALL report the installed skill version and the supported schema version. An incompatible schema SHALL produce a meaningful diagnostic and SHALL NOT be silently migrated.

#### Scenario: Compatible install

- **WHEN** the bundled skill and extension share a supported schema version
- **THEN** the command reports compatibility

#### Scenario: Incompatible skill

- **WHEN** an installed skill requires an unsupported schema version
- **THEN** the extension reports the incompatibility and does not claim the skill is current

### Requirement: Destination and trust safety

The extension SHALL resolve destinations with platform-independent APIs, reject paths outside the selected project or explicit global location, prevent traversal and symbolic-link escapes, and respect Workspace Trust before writing project files. It SHALL NOT install into every discovered agent directory automatically.

#### Scenario: Path traversal destination

- **WHEN** a destination attempts to escape the authorized root
- **THEN** installation is rejected

#### Scenario: Untrusted workspace

- **WHEN** the workspace is untrusted
- **THEN** project-scoped installation is refused with an actionable message

#### Scenario: Multiple agent directories

- **WHEN** several agent directories exist
- **THEN** only the explicitly selected destination is written

### Requirement: Verification and discovery

The feature SHALL include automated tests that install into an isolated workspace, verify required directories and metadata, validate every example, inspect the packaged VSIX, repeat installation for idempotence, exercise an older modified version, cancel an update, export a standalone package and verify discovery in an isolated OpenCode configuration. A skipped installation test SHALL NOT be reported as passed.

#### Scenario: Isolated OpenCode discovery

- **WHEN** the skill is installed into an isolated OpenCode configuration
- **THEN** the agent discovery location contains a valid `SKILL.md` and references

#### Scenario: Packaged asset test

- **WHEN** the VSIX inspection test runs
- **THEN** it fails if any required skill asset is missing

#### Scenario: Blocked installation environment

- **WHEN** the test environment cannot run the installation
- **THEN** the result is classified blocked, not passed
