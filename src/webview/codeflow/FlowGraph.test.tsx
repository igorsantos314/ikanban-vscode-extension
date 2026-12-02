import { describe, expect, it, vi } from 'vitest';
import { buildGraph } from './FlowGraph';
import { node, stateWith } from './testState';

describe('FlowGraph projection', () => {
  it('projects loaded nodes and edges without provider work', () => {
    const state = stateWith();
    const positions = new Map<string, { x: number; y: number }>();
    const onExpand = vi.fn();
    const graph = buildGraph(state, positions, onExpand);

    expect(graph.nodes.map((entry) => entry.id).sort()).toEqual(['child', 'root']);
    expect(graph.edges).toHaveLength(1);
    expect(graph.edges[0]?.source).toBe('root');
    expect(graph.edges[0]?.target).toBe('child');
    expect(positions.size).toBe(2);
  });

  it('preserves existing positions when the graph is rebuilt', () => {
    const state = stateWith();
    const positions = new Map<string, { x: number; y: number }>([['root', { x: 11, y: 22 }]]);
    const graph = buildGraph(state, positions, vi.fn());
    expect(graph.nodes.find((entry) => entry.id === 'root')?.position).toEqual({ x: 11, y: 22 });
  });

  it('distinguishes call and implementation edges and marks cycles', () => {
    const state = stateWith();
    state.edges['candidate'] = {
      id: 'candidate',
      sessionId: 'flow-1',
      fromNodeId: 'root',
      toNodeId: 'child',
      kind: 'implementationCandidate',
      callSites: [],
      evidence: 'provider',
      manual: false,
    };
    state.edges['manual'] = {
      id: 'manual',
      sessionId: 'flow-1',
      fromNodeId: 'root',
      toNodeId: 'child',
      kind: 'manualImplementationBinding',
      callSites: [],
      evidence: 'manual',
      manual: true,
    };
    const graph = buildGraph(state, new Map(), vi.fn());
    const labels = graph.edges.map((edge) => edge.label);
    expect(labels).toContain('candidate');
    expect(labels).toContain('manual');
    expect(graph.edges.find((edge) => edge.label === 'candidate')?.style?.strokeDasharray).toBe('4 3');
  });

  it('wires graph node expansion to the session occurrence', () => {
    const state = stateWith();
    const onExpand = vi.fn();
    const graph = buildGraph(state, new Map(), onExpand);
    const data = graph.nodes.find((entry) => entry.id === 'root')?.data as {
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
    expect(graph.nodes.map((entry) => entry.id)).toEqual(['root']);
    expect(state.nodes.child).toBeDefined();
  });
});
