import { describe, expect, it, vi } from 'vitest';
import { buildGraph } from './FlowGraph';
import { edge, node, occurrence, stateWith } from './testState';

describe('FlowGraph projection', () => {
  it('projects loaded occurrences and edges without provider work', () => {
    const state = stateWith();
    const positions = new Map<string, { x: number; y: number }>();
    const onExpand = vi.fn();
    const graph = buildGraph(state, positions, onExpand);

    expect(graph.nodes.map((entry) => entry.id).sort()).toEqual([
      'occ-child',
      'occ-root',
    ]);
    expect(graph.edges).toHaveLength(1);
    expect(graph.edges[0]?.source).toBe('occ-root');
    expect(graph.edges[0]?.target).toBe('occ-child');
    expect(positions.size).toBe(2);
  });

  it('preserves existing positions when the graph is rebuilt', () => {
    const state = stateWith();
    const positions = new Map<string, { x: number; y: number }>([
      ['occ-root', { x: 11, y: 22 }],
    ]);
    const graph = buildGraph(state, positions, vi.fn());
    expect(
      graph.nodes.find((entry) => entry.id === 'occ-root')?.position,
    ).toEqual({ x: 11, y: 22 });
  });

  it('distinguishes manual bindings and excludes unbound candidates', () => {
    const state = stateWith();
    state.edges.candidate = {
      id: 'candidate',
      sessionId: 'flow-1',
      fromNodeId: 'root',
      toNodeId: 'child',
      kind: 'implementationCandidate',
      callSites: [],
      evidence: 'provider',
      manual: false,
    };
    state.edges.manual = {
      id: 'manual',
      sessionId: 'flow-1',
      fromNodeId: 'root',
      toNodeId: 'child',
      kind: 'manualImplementationBinding',
      callSites: [],
      evidence: 'manual',
      manual: true,
    };
    state.occurrences['occ-child'] = {
      ...state.occurrences['occ-child']!,
      edgeId: 'manual',
    };
    state.occurrences['occ-candidate'] = occurrence(
      'occ-candidate',
      'child',
      'occ-root',
      1,
      { edgeId: null },
    );
    const graph = buildGraph(state, new Map(), vi.fn());
    expect(graph.edges.map((entry) => entry.label)).toContain('manual');
    expect(graph.edges.map((entry) => entry.label)).not.toContain('candidate');
    expect(
      graph.edges.find((entry) => entry.label === 'manual')?.style
        ?.strokeDasharray,
    ).toBe('1 4');
  });

  it('marks circular occurrences', () => {
    const state = stateWith();
    state.occurrences['occ-child'] = {
      ...state.occurrences['occ-child']!,
      circular: true,
    };
    const graph = buildGraph(state, new Map(), vi.fn());
    expect(
      graph.nodes.find((entry) => entry.id === 'occ-child')?.data,
    ).toMatchObject({ circular: true });
  });

  it('wires graph node expansion to the session occurrence', () => {
    const state = stateWith();
    const onExpand = vi.fn();
    const graph = buildGraph(state, new Map(), onExpand);
    const data = graph.nodes.find((entry) => entry.id === 'occ-root')?.data as {
      occurrenceId?: string;
      onExpand(occurrenceId: string): void;
    };
    expect(data.occurrenceId).toBe('occ-root');
    data.onExpand('occ-root');
    expect(onExpand).toHaveBeenCalledWith('occ-root');
  });

  it('omits nodes hidden by filters while keeping loaded data intact', () => {
    const state = stateWith();
    state.nodes.child = node('child', { name: 'external', external: true });
    const graph = buildGraph(state, new Map(), vi.fn());
    expect(graph.nodes.map((entry) => entry.id)).toEqual(['occ-root']);
    expect(state.nodes.child).toBeDefined();
  });

  it('keeps the root visible when a filter would hide it', () => {
    const state = stateWith();
    state.nodes.root = node('root', { external: true });
    state.filters.workspace = false;
    const graph = buildGraph(state, new Map(), vi.fn());
    const root = graph.nodes.find((entry) => entry.id === 'occ-root');
    expect(root).toBeDefined();
    expect(root?.data).toMatchObject({ rootPinned: true });
  });

  it('focuses a selected branch without deleting loaded data', () => {
    const state = stateWith();
    state.nodes.grandchild = node('grandchild', { name: 'grandchild' });
    state.occurrences['occ-grandchild'] = occurrence(
      'occ-grandchild',
      'grandchild',
      'occ-child',
      2,
    );
    state.edges['edge-grand'] = edge('edge-grand', 'child', 'grandchild');
    state.occurrences['occ-grandchild']!.edgeId = 'edge-grand';

    const graph = buildGraph(state, new Map(), vi.fn(), 'occ-child');

    expect(graph.nodes.map((entry) => entry.id).sort()).toEqual([
      'occ-child',
      'occ-grandchild',
    ]);
    expect(state.nodes.root).toBeDefined();
    expect(graph.nodes.map((entry) => entry.id)).not.toContain('occ-root');
  });

  it('creates a manual edge only when an occurrence supports it', () => {
    const state = stateWith();
    state.edges.manual = edge('manual', 'root', 'child', {
      kind: 'manualImplementationBinding',
      manual: true,
    });
    state.occurrences['occ-child'] = {
      ...state.occurrences['occ-child']!,
      edgeId: 'manual',
    };
    const graph = buildGraph(state, new Map(), vi.fn());
    expect(graph.edges.map((entry) => entry.label)).toContain('manual');
  });
});
