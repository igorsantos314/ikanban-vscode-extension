# openspec-discovery Specification

## Purpose
Discovers and maintains a read-only view of the local OpenSpec workspace so the explorer can present current specifications, active and archived changes, optional artifacts and project configuration without initializing or modifying any source document.

## Requirements

### Requirement: OpenSpec workspace detection

The feature SHALL detect an OpenSpec workspace by locating an `openspec` directory in the selected workspace folder. When the directory exists, the feature SHALL expose its specifications, changes and configuration to the explorer. When it does not exist, the feature SHALL report that no OpenSpec project was found and SHALL NOT create, initialize or repair an OpenSpec structure automatically. In a multi-root workspace, the feature SHALL use the same selected workspace folder as the rest of iKanban and SHALL NOT merge OpenSpec data from different roots.

#### Scenario: Existing OpenSpec project

- **WHEN** the selected workspace folder contains an `openspec` directory with specifications or changes
- **THEN** the explorer reports that OpenSpec was found and exposes the discovered content for navigation

#### Scenario: Missing OpenSpec project

- **WHEN** the selected workspace folder has no `openspec` directory
- **THEN** the explorer shows the `No OpenSpec project found` state and writes no files

#### Scenario: Multiple workspace roots

- **WHEN** more than one workspace root is open and different roots contain different OpenSpec projects
- **THEN** the explorer shows only the project belonging to the selected iKanban workspace folder

### Requirement: Structure classification and partial tolerance

The explorer SHALL classify discovered content into current specifications, active changes, archived changes and project configuration. It SHALL recognize the conventional `specs/{capability}/spec.md` and `changes/{change}/` layout, capabilities nested in subdirectories, optional `proposal.md`, `design.md`, `tasks.md`, delta specifications under `changes/{change}/specs/`, and `archive/`. It SHALL treat every artifact as optional, tolerate empty directories and partially generated changes, and expose additional artifacts from custom schemas as generic artifacts instead of discarding them.

#### Scenario: Complete conventional project

- **WHEN** the workspace contains current capabilities, an active change with proposal, design, tasks and delta specs, and an archived change
- **THEN** each element is classified into Specifications, Active Changes, Archived Changes or Project Configuration

#### Scenario: Partially structured change

- **WHEN** an active change contains only `proposal.md` or only a delta specification
- **THEN** the change is listed with the artifacts that exist and the missing artifacts are not reported as structural errors when the workflow does not require them

#### Scenario: Nested capability

- **WHEN** a specification lives at `openspec/specs/identity/user-auth/spec.md`
- **THEN** the capability path `identity/user-auth` is preserved and shown as a nested tree element

#### Scenario: Additional custom artifact

- **WHEN** a change contains an artifact not defined by the default OpenSpec schema
- **THEN** the artifact is listed as a generic artifact and remains readable in the details panel

#### Scenario: Empty directories

- **WHEN** the OpenSpec directory contains empty folders
- **THEN** the explorer remains usable and does not fail or invent requirements

### Requirement: Read-only source access and containment

The feature SHALL treat OpenSpec documents as the single source of truth and SHALL NOT create, edit, move, rename, archive or delete them. All reads SHALL be restricted to the selected workspace's `openspec` directory and its children, and requests for paths outside that boundary, including traversal or symlink escapes, SHALL be rejected. Markdown content SHALL be handled as untrusted data and SHALL NOT cause scripts, commands or remote resources to execute.

#### Scenario: Source documents stay unchanged

- **WHEN** the user navigates, searches, filters, marks review state or compares specifications
- **THEN** every file under `openspec/` keeps its original bytes

#### Scenario: Outside path rejected

- **WHEN** a source reference resolves outside the selected `openspec` directory
- **THEN** the feature rejects the reference, reports a containment problem and does not read the outside file

#### Scenario: Untrusted workspace

- **WHEN** the workspace is untrusted
- **THEN** the explorer may display discovered documents read-only but SHALL NOT persist review state or write any file

### Requirement: Stable source references

Every discovered document SHALL expose its workspace-relative path, category, owning capability or change when identifiable, and a content digest derived from its current text. Every semantic element derived from a document SHALL retain a reference to that document and its position in the file. Positions and digests SHALL be used for display, review invalidation and `Open Source File`; they SHALL NOT replace stable semantic identifiers.

#### Scenario: Source reference preserved

- **WHEN** a requirement and one of its scenarios are displayed
- **THEN** each can identify its source document and open that document near the corresponding content

#### Scenario: Content digest changes

- **WHEN** a source document changes
- **THEN** its digest and the affected element references are recomputed without changing unrelated documents

### Requirement: Incremental refresh from watched changes

The feature SHALL observe the `openspec` directory for file creation, modification and deletion. Events SHALL be debounced so a burst produces one refresh, and only affected documents, capabilities, changes and tree nodes SHALL be recomputed. The feature SHALL preserve the selected element, expanded nodes, open tab, filters, reading position and review state when those elements still exist, and SHALL report a removed selection without crashing when they no longer exist.

#### Scenario: File modification

- **WHEN** a requirement is edited in an OpenSpec Markdown file outside the explorer
- **THEN** the affected model refreshes after the debounce interval and the details panel shows the new content

#### Scenario: Change created or archived

- **WHEN** a change directory is created or moved under the archive directory
- **THEN** the tree moves the change to the correct group while preserving unrelated state

#### Scenario: Selected element deleted

- **WHEN** the currently selected requirement is removed from its document
- **THEN** the details panel reports that the element no longer exists and the explorer remains usable

#### Scenario: Burst of writes

- **WHEN** several files change within a short interval
- **THEN** the explorer performs one consolidated refresh instead of rebuilding on every event
