import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  VIEW_STATE_MAX_BYTES,
  VIEW_STATE_VERSION,
  createMemoryViewStateStorage,
  createViewStateStore,
  defaultViewState,
  parseViewState,
  workspaceKeyFromDocument,
} from './viewState';

afterEach(() => {
  vi.useRealTimers();
  delete document.body.dataset.workspace;
});

describe('parseViewState', () => {
  it('round-trips a valid workspace state', () => {
    const state = defaultViewState('ws-1');
    state.area = 'openSpec';
    state.scroll['board:column:backlog'] = { top: 120, left: 0 };
    state.pages.backlog = {
      cursor: { position: 1024, taskId: 'task-1' },
      hasMore: true,
      tasksRevision: 'tasks-1',
    };
    state.explorer.selectedKey = 'requirement:doc#create';
    state.explorer.tab = 'tasks';
    state.explorer.splitPercent = 40;

    const parsed = parseViewState(state, 'ws-1');
    expect(parsed).toEqual(state);
  });

  it('ignores a foreign workspace, an old version and malformed values', () => {
    expect(parseViewState(defaultViewState('ws-1'), 'ws-2')).toBeUndefined();
    expect(
      parseViewState({ ...defaultViewState('ws-1'), version: VIEW_STATE_VERSION + 1 }, 'ws-1'),
    ).toBeUndefined();
    expect(parseViewState('not json', 'ws-1')).toBeUndefined();
    expect(parseViewState(null, 'ws-1')).toBeUndefined();
  });

  it('ignores oversized state', () => {
    const state = defaultViewState('ws-1');
    state.scroll = Object.fromEntries(
      Array.from({ length: 4000 }, (_, index) => [
        `board:column:column-${index}-${'x'.repeat(20)}`,
        { top: index, left: 0 },
      ]),
    );
    expect(JSON.stringify(state).length).toBeGreaterThan(VIEW_STATE_MAX_BYTES);
    expect(parseViewState(state, 'ws-1')).toBeUndefined();
  });

  it('falls back to defaults for invalid individual fields', () => {
    const parsed = parseViewState(
      {
        version: VIEW_STATE_VERSION,
        workspaceKey: 'ws-1',
        area: 'nope',
        scroll: { bad: { top: -1, left: 'x' } },
        pages: { bad: { cursor: 'x' } },
        explorer: { tab: 'nope', mode: 'nope', splitPercent: 90 },
      },
      'ws-1',
    );
    expect(parsed?.area).toBe('board');
    expect(parsed?.scroll).toEqual({});
    expect(parsed?.pages).toEqual({});
    expect(parsed?.explorer.tab).toBe('overview');
    expect(parsed?.explorer.mode).toBe('structured');
    expect(parsed?.explorer.splitPercent).toBe(55);
  });
});

describe('createViewStateStore', () => {
  it('persists updates and restores them for the same workspace', () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'ws-1', { debounceMs: 0 });
    store.setScroll('board:column:backlog', { top: 200, left: 0 });
    store.setPage('backlog', {
      cursor: { position: 2048, taskId: 'task-2' },
      hasMore: false,
      tasksRevision: 'tasks-2',
    });
    store.update({ area: 'openSpec', explorer: { tab: 'design' } });

    const restored = createViewStateStore(storage, 'ws-1', { debounceMs: 0 });
    expect(restored.current().area).toBe('openSpec');
    expect(restored.getScroll('board:column:backlog')).toEqual({ top: 200, left: 0 });
    expect(restored.getPage('backlog')?.cursor?.taskId).toBe('task-2');
    expect(restored.current().explorer.tab).toBe('design');
  });

  it('does not restore state from another workspace', () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'ws-1', { debounceMs: 0 });
    store.update({ area: 'openSpec' });

    const other = createViewStateStore(storage, 'ws-2', { debounceMs: 0 });
    expect(other.current().area).toBe('board');
    expect(other.current().workspaceKey).toBe('ws-2');
  });

  it('debounces writes until the timer or a flush runs', () => {
    vi.useFakeTimers();
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'ws-1', { debounceMs: 200 });
    store.update({ area: 'openSpec' });
    expect(storage.get()).toBeUndefined();
    vi.advanceTimersByTime(200);
    expect((storage.get() as { area?: string }).area).toBe('openSpec');

    store.update({ area: 'board' });
    store.flush();
    expect((storage.get() as { area?: string }).area).toBe('board');
  });

  it('clears a page when a column is removed', () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'ws-1', { debounceMs: 0 });
    store.setPage('backlog', { cursor: null, hasMore: false, tasksRevision: 'r' });
    store.clearPage('backlog');
    expect(store.getPage('backlog')).toBeUndefined();
  });
});

describe('workspaceKeyFromDocument', () => {
  it('reads the injected workspace key', () => {
    document.body.dataset.workspace = 'file:///workspace';
    expect(workspaceKeyFromDocument()).toBe('file:///workspace');
  });

  it('falls back to a default key', () => {
    expect(workspaceKeyFromDocument()).toBe('default-workspace');
  });
});
