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
  type ReactFlowInstance,
} from '@xyflow/react';
import { useMemo, useState } from 'react';
import type { CodeFlowEdge, CodeFlowOccurrence } from '../../shared/codeflow';
import {
  type CodeFlowState,
  filterVisible,
  selectedNode,
  visibleOccurrenceRows,
} from './state';

type GraphNodeData = {
  label: string;
  owner?: string;
  kind: string;
  expansion: string;
  circular: boolean;
  childrenLoaded: boolean;
  root: boolean;
  rootPinned: boolean;
  locationOnly?: boolean;
  nodeId: string;
  occurrenceId: string;
  onExpand(occurrenceId: string): void;
};

const NODE_WIDTH = 210;
const NODE_HEIGHT = 64;

export function FlowGraph({
  state,
  positions,
  onSelectOccurrence,
  onExpand,
}: {
  state: CodeFlowState;
  positions: Map<string, { x: number; y: number }>;
  onSelectOccurrence(occurrenceId: string): void;
  onExpand(occurrenceId: string): void;
}) {
  const [flowInstance, setFlowInstance] = useState<ReactFlowInstance>();
  const [focusBranch, setFocusBranch] = useState<string | undefined>(undefined);
  const model = useMemo(
    () => buildGraph(state, positions, onExpand, focusBranch),
    [focusBranch, onExpand, positions, state],
  );
  const selected = selectedNode(state);
  const selectedGraphNode = model.nodes.find(
    (entry) => entry.id === state.selectedOccurrenceId,
  );

  return (
    <div className="cf-graph" aria-label="Call graph">
      <div className="cf-graph-toolbar" role="group" aria-label="Graph controls">
        <button type="button" className="btn" onClick={() => flowInstance?.zoomIn()}>
          Zoom in
        </button>
        <button type="button" className="btn" onClick={() => flowInstance?.zoomOut()}>
          Zoom out
        </button>
        <button type="button" className="btn" onClick={() => flowInstance?.fitView()}>
          Fit to View
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => flowInstance?.setViewport({ x: 0, y: 0, zoom: 1 })}
        >
          Reset Zoom
        </button>
        <button
          type="button"
          className="btn"
          disabled={!selectedGraphNode}
          onClick={() => {
            if (!selectedGraphNode) {
              return;
            }
            flowInstance?.setCenter(
              selectedGraphNode.position.x + NODE_WIDTH / 2,
              selectedGraphNode.position.y + NODE_HEIGHT / 2,
              { zoom: 1, duration: 0 },
            );
          }}
        >
          Center Selected
        </button>
        <button
          type="button"
          className="btn"
          disabled={!state.selectedOccurrenceId}
          onClick={() =>
            setFocusBranch((current) =>
              current ? undefined : state.selectedOccurrenceId,
            )
          }
        >
          {focusBranch ? 'Clear Branch Focus' : 'Focus Selected Branch'}
        </button>
        <select
          className="cf-graph-node-select"
          aria-label="Graph nodes"
          value={state.selectedOccurrenceId ?? ''}
          onChange={(event) => onSelectOccurrence(event.target.value)}
        >
          <option value="">Select a node</option>
          {model.nodes.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {String((entry.data as GraphNodeData).label)}
            </option>
          ))}
        </select>
      </div>
      <ReactFlow
        nodes={model.nodes.map((node) => ({
          ...node,
          className:
            state.selectedOccurrenceId === node.id
              ? 'cf-graph-node-selected'
              : undefined,
        }))}
        edges={model.edges}
        nodeTypes={NODE_TYPES}
        fitView
        minZoom={0.2}
        maxZoom={1.8}
        nodesDraggable={false}
        nodesConnectable={false}
        panOnScroll
        onInit={(instance) =>
          setFlowInstance(instance as unknown as ReactFlowInstance)
        }
        onNodeClick={(_event, node) => onSelectOccurrence(node.id)}
      >
        <Background gap={18} />
        <Controls showInteractive={false} />
      </ReactFlow>
      {selected ? (
        <span className="cf-visually-hidden" aria-live="polite">
          Selected {selected.qualifiedName}
        </span>
      ) : null}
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
      } ${node.circular ? 'cf-graph-card-cycle' : ''} ${
        node.locationOnly ? 'cf-graph-card-location-only' : ''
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
        <span className="cf-graph-state">
          {node.circular
            ? 'cycle'
            : node.locationOnly
              ? 'location only'
              : node.rootPinned
                ? 'root visible despite filters'
                : node.expansion}
        </span>
        {node.occurrenceId && !node.circular && !node.childrenLoaded ? (
          <button
            type="button"
            className="cf-load-more"
            aria-label={`Expand ${node.label}`}
            onClick={(event) => {
              event.stopPropagation();
              node.onExpand(node.occurrenceId);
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
  focusBranchId?: string,
): { nodes: Node[]; edges: Edge[] } {
  const allRows = visibleOccurrenceRows(state);
  const rows = focusBranchId
    ? allRows.filter((row) =>
        isOccurrenceInBranch(state, row.occurrence.id, focusBranchId),
      )
    : allRows;
  const graph = new dagre.graphlib.Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({ rankdir: 'LR', nodesep: 34, ranksep: 70 });
  for (const row of rows) {
    graph.setNode(row.occurrence.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  const rowById = new Map(rows.map((row) => [row.occurrence.id, row]));
  const graphEdges: Array<{
    edge: CodeFlowEdge;
    occurrence: CodeFlowOccurrence;
    parentId: string;
  }> = [];
  for (const row of rows) {
    const parentId = row.occurrence.parentOccurrenceId;
    if (!parentId || !row.occurrence.edgeId) {
      continue;
    }
    const edge = state.edges[row.occurrence.edgeId];
    if (!edge || !rowById.has(parentId)) {
      continue;
    }
    graph.setEdge(parentId, row.occurrence.id);
    graphEdges.push({ edge, occurrence: row.occurrence, parentId });
  }
  dagre.layout(graph);

  const rootNode = state.rootNodeId ? state.nodes[state.rootNodeId] : undefined;
  const rootPinned = rootNode ? !filterVisible(state, rootNode) : false;
  const nodes: Node[] = rows.map((row) => {
    const layout = graph.node(row.occurrence.id) as
      | { x: number; y: number }
      | undefined;
    const previous = positions.get(row.occurrence.id);
    const position = previous ?? {
      x: (layout?.x ?? 0) - NODE_WIDTH / 2,
      y: (layout?.y ?? 0) - NODE_HEIGHT / 2,
    };
    positions.set(row.occurrence.id, position);
    return {
      id: row.occurrence.id,
      type: 'codeflow',
      position,
      data: {
        label: row.node.name,
        ...(row.node.ownerName ? { owner: row.node.ownerName } : {}),
        kind: row.node.kind,
        expansion: row.node.expansion,
        circular: row.occurrence.circular,
        childrenLoaded: row.occurrence.childrenLoaded,
        root: row.occurrence.id === state.rootOccurrenceId,
        rootPinned,
        ...(row.node.locationOnly ? { locationOnly: true } : {}),
        nodeId: row.node.id,
        occurrenceId: row.occurrence.id,
        onExpand,
      } satisfies GraphNodeData,
    };
  });

  return {
    nodes,
    edges: graphEdges.map(({ edge, occurrence, parentId }) => ({
      id: `${occurrence.id}:${edge.id}`,
      source: parentId,
      target: occurrence.id,
      label: edgeLabel(edge),
      animated: false,
      style: edgeStyle(edge),
      labelStyle: { fill: 'var(--vscode-foreground)' },
    })),
  };
}

function edgeStyle(edge: CodeFlowEdge): { stroke: string; strokeDasharray?: string } {
  if (edge.kind === 'calls') {
    return { stroke: 'var(--vscode-charts-blue, #60a5fa)' };
  }
  if (edge.kind === 'manualImplementationBinding') {
    return {
      stroke: 'var(--vscode-charts-orange, #d18616)',
      strokeDasharray: '1 4',
    };
  }
  return {
    stroke: 'var(--vscode-charts-green, #4ade80)',
    strokeDasharray: '4 3',
  };
}

function isOccurrenceInBranch(
  state: CodeFlowState,
  occurrenceId: string,
  branchRootId: string,
): boolean {
  let current = state.occurrences[occurrenceId];
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    if (current.id === branchRootId) {
      return true;
    }
    seen.add(current.id);
    current = current.parentOccurrenceId
      ? state.occurrences[current.parentOccurrenceId]
      : undefined;
  }
  return false;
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
