import { describe, expect, it } from 'vitest';
import { emptyOpenSpecIndex, type OpenSpecIndex, type OpenSpecSearchEntry } from '../../shared/openspec';
import {
  entryMatchesFilters,
  explorerReducer,
  initialExplorerState,
  reviewStateOf,
} from './state';

function indexWith(entries: OpenSpecSearchEntry[]): OpenSpecIndex {
  return {
    ...emptyOpenSpecIndex('Workspace'),
    found: true,
    search: entries,
  };
}

const requirementEntry: OpenSpecSearchEntry = {
  key: 'requirement:doc#one',
  kind: 'requirement',
  title: 'One',
  context: 'Capability',
  text: 'The system SHALL work',
  path: 'openspec/specs/capability/spec.md',
  capabilityPath: 'capability',
  contentHash: 'hash',
  reviewable: true,
};

const deltaEntry: OpenSpecSearchEntry = {
  ...requirementEntry,
  key: 'delta:change:capability#added',
  kind: 'delta-requirement',
  title: 'Added',
  changeName: 'change',
  changeActive: true,
  operation: 'ADDED',
  reviewable: false,
};

describe('explorerReducer', () => {
  it('preserves selection when it still exists after an index update', () => {
    const selected = explorerReducer(initialExplorerState, {
      type: 'select',
      key: requirementEntry.key,
    });
    const updated = explorerReducer(selected, {
      type: 'index-updated',
      index: indexWith([requirementEntry]),
    });
    expect(updated.selectedKey).toBe(requirementEntry.key);
  });

  it('clears a selection that no longer exists', () => {
    const selected = explorerReducer(initialExplorerState, {
      type: 'select',
      key: requirementEntry.key,
    });
    const updated = explorerReducer(selected, {
      type: 'index-updated',
      index: indexWith([deltaEntry]),
    });
    expect(updated.selectedKey).toBeUndefined();
    expect(updated.elementStatus).toBe('idle');
  });

  it('updates filters, reading mode and tab state', () => {
    let state = explorerReducer(initialExplorerState, {
      type: 'toggle-filter',
      filter: 'not-reviewed',
    });
    state = explorerReducer(state, { type: 'mode', mode: 'focus' });
    state = explorerReducer(state, { type: 'tab', tab: 'tasks' });
    expect(state.filters).toEqual(['not-reviewed']);
    expect(state.mode).toBe('focus');
    expect(state.tab).toBe('tasks');
  });

  it('keeps the reading state when the index refreshes', () => {
    let state = explorerReducer(initialExplorerState, {
      type: 'select',
      key: requirementEntry.key,
    });
    state = {
      ...state,
      expanded: { 'capability:task': true },
      tab: 'tasks',
      tabTouched: true,
      mode: 'focus',
      splitPercent: 44,
    };
    const updated = explorerReducer(state, {
      type: 'index-updated',
      index: indexWith([requirementEntry]),
    });
    expect(updated.expanded).toEqual({ 'capability:task': true });
    expect(updated.tab).toBe('tasks');
    expect(updated.tabTouched).toBe(true);
    expect(updated.mode).toBe('focus');
    expect(updated.splitPercent).toBe(44);
    expect(updated.selectedKey).toBe(requirementEntry.key);
  });
});

describe('filtering and review state', () => {
  it('filters by operation and review state', () => {
    expect(entryMatchesFilters(deltaEntry, ['added'], {})).toBe(true);
    expect(entryMatchesFilters(deltaEntry, ['modified'], {})).toBe(false);
    expect(entryMatchesFilters(requirementEntry, ['not-reviewed'], {})).toBe(true);
    expect(
      entryMatchesFilters(requirementEntry, ['reviewed'], {
        [requirementEntry.key]: {
          workspace: 'ws',
          document: requirementEntry.path,
          elementKey: requirementEntry.key,
          kind: 'requirement',
          state: 'reviewed',
          contentHash: 'hash',
          reviewedAt: '2026-12-01T00:00:00.000Z',
        },
      }),
    ).toBe(true);
  });

  it('reports content-updated when the stored hash differs', () => {
    expect(
      reviewStateOf(requirementEntry, {
        [requirementEntry.key]: {
          workspace: 'ws',
          document: requirementEntry.path,
          elementKey: requirementEntry.key,
          kind: 'requirement',
          state: 'reviewed',
          contentHash: 'old-hash',
          reviewedAt: '2026-12-01T00:00:00.000Z',
        },
      }),
    ).toBe('content-updated');
  });
});
