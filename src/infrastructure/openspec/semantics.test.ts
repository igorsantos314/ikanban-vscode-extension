import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  dedupeTasksByLine,
  parseArtifactDocument,
  parseCapabilityDocument,
  parseDeltaDocument,
  parseTasksDocument,
} from './semantics';
import {
  CAPABILITY_SPEC,
  CHANGE_DESIGN,
  CHANGE_PROPOSAL,
  CHANGE_TASKS,
  DELTA_SPEC,
  PARTIAL_CAPABILITY,
} from '../../test/helpers/openspecFixtures';

describe('parseCapabilityDocument', () => {
  it('parses purpose, requirements, scenarios, counts and steps', () => {
    const parsed = parseCapabilityDocument(
      'openspec/specs/task-management/spec.md',
      'task-management',
      CAPABILITY_SPEC,
    );
    const capability = parsed.capability;
    expect(capability.title).toBe('Task Management');
    expect(capability.purpose).toContain('tasks are created');
    expect(capability.requirementCount).toBe(2);
    expect(capability.scenarioCount).toBe(2);
    expect(capability.requirements[0]?.title).toBe('Create task');
    expect(capability.requirements[0]?.scenarios[0]?.steps).toEqual([
      { keyword: 'GIVEN', text: 'an empty backlog' },
      { keyword: 'WHEN', text: 'the user creates a task' },
      { keyword: 'THEN', text: 'the task appears in the backlog' },
      { keyword: 'AND', text: 'the task has a creation timestamp' },
    ]);
    expect(capability.requirements[0]?.source.range?.startLine).toBeGreaterThan(0);
  });

  it('keeps a requirement without scenarios and duplicate titles separate', () => {
    const parsed = parseCapabilityDocument(
      'openspec/specs/partial/spec.md',
      'partial',
      `${PARTIAL_CAPABILITY}
### Requirement: Only requirement

Second body.
`,
    );
    expect(parsed.capability.requirements).toHaveLength(2);
    expect(parsed.capability.requirements[0]?.scenarios).toHaveLength(0);
    expect(parsed.capability.requirements[0]?.key).not.toBe(
      parsed.capability.requirements[1]?.key,
    );
    expect(parsed.diagnostics.some((item) => item.code === 'parser/duplicate-requirement')).toBe(
      true,
    );
  });

  it('produces diagnostics for a specification without requirements', () => {
    const parsed = parseCapabilityDocument('spec.md', 'empty', '# Empty\n\nNothing yet.\n');
    expect(parsed.diagnostics.some((item) => item.code === 'parser/no-requirements')).toBe(true);
  });
});

describe('parseDeltaDocument', () => {
  it('classifies added, modified and renamed requirements', () => {
    const parsed = parseDeltaDocument(
      'openspec/changes/add-quick-task/specs/task-management/spec.md',
      'add-quick-task',
      'task-management',
      DELTA_SPEC,
    );
    const requirements = parsed.capability.requirements;
    expect(requirements.map((item) => item.operation)).toEqual([
      'ADDED',
      'MODIFIED',
      'RENAMED',
    ]);
    const renamed = requirements.find((item) => item.operation === 'RENAMED')!;
    expect(renamed.previousTitle).toBe('Move task');
    const modified = requirements.find((item) => item.operation === 'MODIFIED')!;
    expect(modified.scenarios).toHaveLength(2);
    expect(parsed.diagnostics).toHaveLength(0);
  });

  it('reports a delta without recognized requirements', () => {
    const parsed = parseDeltaDocument('delta.md', 'change', 'capability', '# Spec Delta\n');
    expect(parsed.diagnostics.some((item) => item.code === 'parser/no-delta-requirements')).toBe(
      true,
    );
  });
});

describe('parseArtifactDocument and parseTasksDocument', () => {
  it('preserves proposal and design sections', () => {
    const proposal = parseArtifactDocument('proposal.md', 'proposal', 'Proposal', CHANGE_PROPOSAL);
    const design = parseArtifactDocument('design.md', 'design', 'Design', CHANGE_DESIGN);
    expect(proposal.sections[0]?.children.map((section) => section.title)).toContain('Why');
    expect(design.sections[0]?.children.map((section) => section.title)).toContain('Decisions');
    expect(design.blocks.length).toBeGreaterThan(0);
  });

  it('parses groups, checked tasks and nested subtasks', () => {
    const tasks = parseTasksDocument(CHANGE_TASKS);
    expect(tasks.groups).toHaveLength(2);
    expect(tasks.total).toBe(4);
    expect(tasks.completed).toBe(2);
    expect(tasks.pending).toBe(2);
    expect(tasks.groups[0]?.tasks[0]?.subtasks[0]?.text).toContain('Register it');
  });
});

describe('parseTasksDocument idempotence', () => {
  const reported = readFileSync(
    join(process.cwd(), 'src/test/fixtures/openspec/reported-tasks.md'),
    'utf8',
  );

  it('renders each task from the reported change once per source line', () => {
    const tasks = parseTasksDocument(reported);
    const lines = tasks.groups.flatMap((group) =>
      group.tasks.flatMap(function collect(task): number[] {
        return [task.line, ...task.subtasks.flatMap(collect)];
      }),
    );
    expect(tasks.total).toBe(30);
    expect(new Set(lines).size).toBe(tasks.total);
    expect(tasks.groups.flatMap((group) => group.tasks).map((task) => task.text)).toEqual(
      expect.arrayContaining([expect.stringContaining('1.1 Consolidar')]),
    );
  });

  it('does not grow after parsing the same document twice', () => {
    const first = parseTasksDocument(reported);
    const second = parseTasksDocument(reported);
    expect(second.total).toBe(first.total);
    expect(second.groups.map((group) => group.total)).toEqual(
      first.groups.map((group) => group.total),
    );
  });

  it('keeps identical task text on distinct source lines', () => {
    const tasks = parseTasksDocument(
      '# Tasks\n\n## 1. Group\n\n- [ ] 1.1 Same text\n- [ ] 1.2 Same text\n',
    );
    expect(tasks.total).toBe(2);
    expect(tasks.groups[0]?.tasks.map((task) => task.text)).toEqual([
      '1.1 Same text',
      '1.2 Same text',
    ]);
  });

  it('deduplicates tasks that repeat the same source line', () => {
    const task = { text: '1.1 Repeated', completed: false, line: 5, subtasks: [] };
    expect(dedupeTasksByLine([task, { ...task, subtasks: [] }])).toHaveLength(1);
  });
});
