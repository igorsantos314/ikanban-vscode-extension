import { describe, expect, it } from 'vitest';
import type { BoardSnapshot } from '../shared/board';
import { boardPanelOptions, shouldReusePanel, snapshotFingerprint } from './panelOptions';

function snapshot(overrides: Partial<BoardSnapshot> = {}): BoardSnapshot {
  return {
    workspaceName: 'Workspace',
    board: { version: 1, name: 'Board', columnIds: ['backlog'], revision: 'board-1' },
    columns: [
      {
        id: 'backlog',
        title: 'Backlog',
        color: '#64748b',
        revision: 'col-1',
        taskCount: 1,
        tasksRevision: 'tasks-1',
        hasMore: false,
        nextCursor: null,
      },
    ],
    tasks: [
      {
        id: 'task-1',
        title: 'Task',
        description: '',
        columnId: 'backlog',
        tags: [],
        priority: 'medium',
        position: 1024,
        checklists: [],
        createdAt: '2026-11-18T10:00:00.000Z',
        updatedAt: '2026-11-18T10:00:00.000Z',
        revision: 'rev-1',
      },
    ],
    issues: [],
    canInitialize: false,
    ...overrides,
  };
}

describe('panel options', () => {
  it('keeps the webview context while it is hidden', () => {
    const options = boardPanelOptions(['root']);
    expect(options.enableScripts).toBe(true);
    expect(options.retainContextWhenHidden).toBe(true);
    expect(options.localResourceRoots).toEqual(['root']);
  });

  it('reuses a panel only for the same workspace root', () => {
    expect(shouldReusePanel('file:///a', 'file:///a')).toBe(true);
    expect(shouldReusePanel('file:///a', 'file:///b')).toBe(false);
    expect(shouldReusePanel(undefined, 'file:///a')).toBe(false);
  });
});

describe('snapshotFingerprint', () => {
  it('is stable for unchanged data', () => {
    expect(snapshotFingerprint(snapshot())).toBe(snapshotFingerprint(snapshot()));
  });

  it('changes when a task revision changes', () => {
    const changed = snapshot();
    changed.tasks = [{ ...changed.tasks[0]!, revision: 'rev-2' }];
    expect(snapshotFingerprint(changed)).not.toBe(snapshotFingerprint(snapshot()));
  });

  it('changes when a column revision changes', () => {
    const changed = snapshot();
    changed.columns = [{ ...changed.columns[0]!, revision: 'col-2' }];
    expect(snapshotFingerprint(changed)).not.toBe(snapshotFingerprint(snapshot()));
  });
});
