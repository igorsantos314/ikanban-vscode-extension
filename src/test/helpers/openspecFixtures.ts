import type { UriLike, WorkspaceFileSystem } from '../../application/ports';

export const CAPABILITY_SPEC = `# Task Management Specification

## Purpose

Defines how tasks are created, moved and completed.

## Requirements

### Requirement: Create task

The system SHALL create tasks in the selected column.

#### Scenario: Create a task

- **GIVEN** an empty backlog
- **WHEN** the user creates a task
- **THEN** the task appears in the backlog
- **AND** the task has a creation timestamp

### Requirement: Move task

The system MUST move tasks between columns.

#### Scenario: Move a task

GIVEN a task in backlog
WHEN the user moves it to done
THEN the task appears in done
`;

export const PARTIAL_CAPABILITY = `# Partial Specification

## Requirements

### Requirement: Only requirement

The system SHOULD support a partial document.
`;

export const CHANGE_PROPOSAL = `# Proposal

## Why

Tasks need a faster entry point.

## What Changes

- Add a command.

## Capabilities

### New Capabilities

- task-management: unchanged current capability.

## Impact

- Extension commands.
`;

export const CHANGE_DESIGN = `# Design

## Context

Current command flow.

## Decisions

Use the existing panel.

### Alternatives

- A separate panel was rejected.

## Risks / Trade-offs

- More state to preserve.

## Open Questions

- None.
`;

export const CHANGE_TASKS = `# Tasks

## 1. Setup

- [x] 1.1 Add command
  - [x] 1.1.1 Register it
- [ ] 1.2 Add tests

## 2. Documentation

- [ ] 2.1 Write docs
`;

export const DELTA_SPEC = `# Spec Delta

## MODIFIED Requirements

### Requirement: Create task

The system SHALL create tasks in any selected column and record the source.

#### Scenario: Create a task

- **GIVEN** an empty backlog
- **WHEN** the user creates a task from the command
- **THEN** the task appears in the backlog

#### Scenario: Create with due date

- **WHEN** the user sets a deadline
- **THEN** the deadline is stored

## RENAMED Requirements

### Requirement: Move task safely

FROM: Move task

The system MUST move tasks between columns without losing content.

## ADDED Requirements

### Requirement: Archive task

The system SHALL archive completed tasks.
`;

export const ARCHIVED_PROPOSAL = `# Proposal

## Why

Historical change.
`;

export async function writeOpenSpecFixture(
  fs: WorkspaceFileSystem,
  rootUri: UriLike,
  overrides: Record<string, string | null> = {},
): Promise<void> {
  const files: Record<string, string> = {
    'openspec/config.yaml': 'schema: spec-driven\n',
    'openspec/specs/task-management/spec.md': CAPABILITY_SPEC,
    'openspec/specs/partial/spec.md': PARTIAL_CAPABILITY,
    'openspec/changes/add-quick-task/proposal.md': CHANGE_PROPOSAL,
    'openspec/changes/add-quick-task/design.md': CHANGE_DESIGN,
    'openspec/changes/add-quick-task/tasks.md': CHANGE_TASKS,
    'openspec/changes/add-quick-task/specs/task-management/spec.md': DELTA_SPEC,
    'openspec/changes/archive/2026-11-20-old-change/proposal.md': ARCHIVED_PROPOSAL,
    'openspec/specs/empty/.keep': '',
  };
  for (const [path, content] of Object.entries({ ...files, ...overrides })) {
    if (content === null) {
      continue;
    }
    const uri = fs.joinPath(rootUri, ...path.split('/'));
    const parent = fs.dirname(uri);
    await fs.createDirectory(parent);
    await fs.writeFile(uri, new TextEncoder().encode(content));
  }
}
