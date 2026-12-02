import '@xyflow/react/dist/style.css';
import dagre from '@dagrejs/dagre';
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import { useMemo, useState } from 'react';
import type { CodeFlowEdge } from '../../shared/codeflow';
import {
  type CodeFlowState,
  filterVisible,
  selectedNode,
} from './state';

type GraphNodeData = {
  label: string;
  owner?: string;
  kind: string;
  expansion: string;
  circular: boolean;
  root: boolean;
  onExpand(occurrenceId: string): void;
  occurrenceId?: string;
};

const NODE_WIDTH = 210;
const NODE_HEIGHT = 64;

export function FlowGraph({
  state,
  onSelectOccurrence,
  onExpand,
}: {
  state: CodeFlowState;
  onSelectOccurrence(nodeId: string): void;
  onExpand(occurrenceId: string): void;
}) {
  const [positions] = useState(() => new Map<string, { x: number; y: number }>());
  const model = useMemo(
    () => buildGraph(state, positions, onExpand),
    [onExpand, positions, state],
  );
  const selected = selectedNode(state);

  return (
    <div className="cf-graph" aria-label="Call graph">
      <ReactFlow
        nodes={model.nodes.map((node) => ({
          ...node,
          className: selected?.id === node.id ? 'cf-graph-node-selected' : undefined,
        }))}
        edges={model.edges}
        nodeTypes={NODE_TYPES}
        fitView
        minZoom={0.2}
        maxZoom={1.8}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnScroll
        onNodeClick={(_event, node) => onSelectOccurrence(node.id)}
      >
        <Background gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

const NODE_TYPES = { codeflow: CodeFlowGraphNode };

function CodeFlowGraphNode({ data }: NodeProps) {
  const node = data as unknown as GraphNodeData;
  return (
    <div
      className={`cf-graph-card cf-graph-kind-${node.kind} ${
        node.root ? 'cf-graph-card-root' : ''
      }`}
    >
      <Handle type="target" position={Position.Left} />
      <div className="cf-graph-card-head">
        <span className="cf-kind" aria-hidden="true">
          {node.kind.charAt(0).toUpperCase()}
        </span>
        <span className="cf-graph-name">{node.label}</span>
      </div>
      {node.owner ? <span className="cf-graph-owner">{node.owner}</span> : null}
      <div className="cf-graph-footer">
        <span className="cf-graph-state">{node.circular ? 'cycle' : node.expansion}</span>
        {node.occurrenceId ? (
          <button
            type="button"
            className="cf-load-more"
            onClick={(event) => {
              event.stopPropagation();
              if (node.occurrenceId) {
                node.onExpand(node.occurrenceId);
              }
            }}
          >
            Expand
          </button>
        ) : null}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

export function buildGraph(
  state: CodeFlowState,
  positions: Map<string, { x: number; y: number }>,
  onExpand: (occurrenceId: string) => void,
): { nodes: Node[]; edges: Edge[] } {
  const visible = Object.values(state.nodes).filter((node) => filterVisible(state, node));
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({ rankdir: 'LR', nodesep: 34, ranksep: 70 });
  for (const node of visible) {
    graph.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  const visibleIds = new Set(visible.map((node) => node.id));
  const edges = Object.values(state.edges).filter(
    (edge) => visibleIds.has(edge.fromNodeId) && visibleIds.has(edge.toNodeId),
  );
  for (const edge of edges) {
    graph.setEdge(edge.fromNodeId, edge.toNodeId);
  }
  dagre.layout(graph);

  const nodes: Node[] = visible.map((node) => {
    const layout = graph.node(node.id) as { x: number; y: number } | undefined;
    const previous = positions.get(node.id);
    const position = previous ?? {
      x: (layout?.x ?? 0) - NODE_WIDTH / 2,
      y: (layout?.y ?? 0) - NODE_HEIGHT / 2,
    };
    positions.set(node.id, position);
    return {
      id: node.id,
      type: 'codeflow',
      position,
      data: {
        label: node.name,
        ...(node.ownerName ? { owner: node.ownerName } : {}),
        kind: node.kind,
        expansion: node.expansion,
        circular: false,
        root: node.id === state.rootNodeId,
        ...(firstOccurrenceFor(state, node.id)
          ? { occurrenceId: firstOccurrenceFor(state, node.id) }
          : {}),
        onExpand,
      } satisfies GraphNodeData,
    };
  });

  return {
    nodes,
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.fromNodeId,
      target: edge.toNodeId,
      label: edgeLabel(edge),
      animated: edge.kind !== 'calls',
      style: {
        stroke:
          edge.kind === 'calls'
            ? 'var(--vscode-charts-blue, #60a5fa)'
            : edge.kind === 'manualImplementationBinding'
              ? 'var(--vscode-charts-orange, #d18616)'
              : 'var(--vscode-charts-green, #4ade80)',
        strokeDasharray: edge.kind === 'calls' ? undefined : '4 3',
      },
      labelStyle: { fill: 'var(--vscode-foreground)' },
    })),
  };
}

function firstOccurrenceFor(state: CodeFlowState, nodeId: string): string {
  const selected = state.selectedOccurrenceId
    ? state.occurrences[state.selectedOccurrenceId]
    : undefined;
  if (selected?.nodeId === nodeId) {
    return selected.id;
  }
  return Object.values(state.occurrences).find((occurrence) => occurrence.nodeId === nodeId)?.id ?? '';
}

function edgeLabel(edge: CodeFlowEdge): string {
  if (edge.kind === 'calls') {
    return edge.callSites.length > 1 ? `${edge.callSites.length} calls` : 'calls';
  }
  if (edge.kind === 'manualImplementationBinding') {
    return 'manual';
  }
  return 'candidate';
}
