import { describe, expect, it } from 'vitest';
import type {
  CodeFlowEdge,
  CodeFlowNode,
  CodeFlowOccurrence,
  CodeFlowStartResult,
} from '../../shared/codeflow';
import {
  breadcrumbFor,
  codeFlowReducer,
  filterVisible,
  initialCodeFlowState,
  visibleChildren,
} from './state';

function node(id: string, name = id, overrides: Partial<CodeFlowNode> = {}): CodeFlowNode {
  return {
    id,
    sessionId: 'flow-1',
    name,
    qualifiedName: `Owner.${name}`,
    ownerName: 'Owner',
    kind: 'method',
    uri: 'file:///workspace/lib/a.dart',
    relativePath: 'lib/a.dart',
    language: 'dart',
    range: { startLine: 1, startCharacter: 0, endLine: 2, endCharacter: 1 },
    selectionRange: { startLine: 1, startCharacter: 2, endLine: 1, endCharacter: 10 },
    snapshot: '1',
    external: false,
    sdk: false,
    generated: false,
    expansion: 'loaded',
    ...overrides,
  };
}

function occurrence(
  id: string,
  nodeId: string,
  parentOccurrenceId: string | null,
  depth: number,
  overrides: Partial<CodeFlowOccurrence> = {},
): CodeFlowOccurrence {
  return {
    id,
    sessionId: 'flow-1',
    nodeId,
    parentOccurrenceId,
    edgeId: parentOccurrenceId ? `edge-${id}` : null,
    depth,
    circular: false,
    collapsed: false,
    childrenLoaded: true,
    ...overrides,
  };
}

function edge(id: string, from: string, to: string): CodeFlowEdge {
  return {
    id,
    sessionId: 'flow-1',
    fromNodeId: from,
    toNodeId: to,
    kind: 'calls',
    callSites: [],
    evidence: 'test',
    manual: false,
  };
}

function start(): CodeFlowStartResult {
  return {
    sessionId: 'flow-1',
    workspaceName: 'Workspace',
    generation: 1,
    rootNodeId: 'root',
    rootOccurrenceId: 'occ-root',
    nodes: [node('root'), node('child')],
    occurrences: [occurrence('occ-root', 'root', null, 0), occurrence('occ-child', 'child', 'occ-root', 1)],
    edges: [edge('edge-child', 'root', 'child')],
    filters: { workspace: true, external: false, sdk: false, generated: false },
    status: { kind: 'ready' },
  };
}

describe('codeFlowReducer', () => {
  it('starts a session with the root selected and history initialized', () => {
    const state = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    expect(state.sessionId).toBe('flow-1');
    expect(state.selectedOccurrenceId).toBe('occ-root');
    expect(state.history).toEqual(['occ-root']);
    expect(state.nodes.child?.name).toBe('child');
  });

  it('applies incremental patches and drops older generations', () => {
    const started = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const next = codeFlowReducer(started, {
      type: 'patch',
      patch: {
        sessionId: 'flow-1',
        generation: 2,
        addedNodes: [node('grandchild')],
        addedOccurrences: [occurrence('occ-grandchild', 'grandchild', 'occ-child', 2)],
        addedEdges: [edge('edge-grand', 'child', 'grandchild')],
      },
    });
    expect(next.nodes.grandchild).toBeDefined();
    expect(next.generation).toBe(2);
    const older = codeFlowReducer(next, {
      type: 'patch',
      patch: { sessionId: 'flow-1', generation: 1, addedNodes: [node('stale')] },
    });
    expect(older.nodes.stale).toBeUndefined();
  });

  it('ignores patches from another session', () => {
    const started = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const next = codeFlowReducer(started, {
      type: 'patch',
      patch: { sessionId: 'flow-2', generation: 2, addedNodes: [node('foreign')] },
    });
    expect(next.nodes.foreign).toBeUndefined();
    expect(next.sessionId).toBe('flow-1');
  });

  it('tracks selection, back and forward with a bounded history', () => {
    let state = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    state = codeFlowReducer(state, { type: 'select', occurrenceId: 'occ-child' });
    expect(state.history).toEqual(['occ-root', 'occ-child']);
    state = codeFlowReducer(state, { type: 'back' });
    expect(state.selectedOccurrenceId).toBe('occ-root');
    state = codeFlowReducer(state, { type: 'forward' });
    expect(state.selectedOccurrenceId).toBe('occ-child');
  });

  it('selects a patch-selected occurrence and pushes history', () => {
    const started = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const next = codeFlowReducer(started, {
      type: 'patch',
      patch: { sessionId: 'flow-1', generation: 2, selectedOccurrenceId: 'occ-child' },
    });
    expect(next.selectedOccurrenceId).toBe('occ-child');
    expect(next.history).toEqual(['occ-root', 'occ-child']);
  });

  it('projects filters without changing loaded nodes', () => {
    const started = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const external = node('external', 'external', { external: true });
    const next = codeFlowReducer(started, {
      type: 'patch',
      patch: { sessionId: 'flow-1', generation: 2, addedNodes: [external] },
    });
    expect(filterVisible(next, next.nodes.external!)).toBe(false);
    const filtered = codeFlowReducer(next, {
      type: 'filters',
      filters: { ...next.filters, external: true },
    });
    expect(filterVisible(filtered, filtered.nodes.external!)).toBe(true);
    expect(filtered.nodes.external?.name).toBe('external');
  });

  it('builds breadcrumbs for the selected path', () => {
    const started = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const selected = codeFlowReducer(started, { type: 'select', occurrenceId: 'occ-child' });
    expect(breadcrumbFor(selected).map((entry) => entry.node.name)).toEqual(['root', 'child']);
  });

  it('paginates visible children locally', () => {
    let state = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const nodes: CodeFlowNode[] = [];
    const occurrences: CodeFlowOccurrence[] = [];
    for (let index = 0; index < 60; index += 1) {
      nodes.push(node(`child-${index}`));
      occurrences.push(occurrence(`occ-${index}`, `child-${index}`, 'occ-root', 1));
    }
    state = codeFlowReducer(state, {
      type: 'patch',
      patch: {
        sessionId: 'flow-1',
        generation: 2,
        addedNodes: nodes,
        addedOccurrences: occurrences,
      },
    });
    expect(visibleChildren(state, 'occ-root').length).toBe(50);
    state = codeFlowReducer(state, { type: 'load-more', occurrenceId: 'occ-root' });
    expect(visibleChildren(state, 'occ-root').length).toBe(61);
  });

  it('bounds navigation history to 50 entries', () => {
    let state = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const occurrences = { ...state.occurrences };
    for (let index = 0; index < 60; index += 1) {
      occurrences[`occ-${index}`] = occurrence(`occ-${index}`, 'child', 'occ-root', 1);
    }
    state = { ...state, occurrences };
    for (let index = 0; index < 60; index += 1) {
      state = codeFlowReducer(state, { type: 'select', occurrenceId: `occ-${index}` });
    }
    expect(state.history).toHaveLength(50);
    expect(state.historyIndex).toBe(49);
  });

  it('resets the session', () => {
    const started = codeFlowReducer(initialCodeFlowState, { type: 'start', result: start() });
    const reset = codeFlowReducer(started, { type: 'reset' });
    expect(reset.sessionId).toBeUndefined();
    expect(reset.nodes).toEqual({});
  });
});
