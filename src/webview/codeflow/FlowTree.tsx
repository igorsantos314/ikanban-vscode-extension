import { useMemo, useRef, useState } from 'react';
import type { CodeFlowNode, CodeFlowOccurrence } from '../../shared/codeflow';
import {
  type CodeFlowState,
  filterVisible,
  visibleChildren,
} from './state';

interface Row {
  occurrence: CodeFlowOccurrence;
  node: CodeFlowNode;
  depth: number;
}

const ROW_HEIGHT = 46;
const WINDOW_SIZE = 40;

export function FlowTree({
  state,
  onSelect,
  onExpand,
  onCollapse,
  onDiscard,
  onLoadMore,
}: {
  state: CodeFlowState;
  onSelect(occurrenceId: string): void;
  onExpand(occurrenceId: string): void;
  onCollapse(occurrenceId: string): void;
  onDiscard(occurrenceId: string): void;
  onLoadMore(occurrenceId: string): void;
}) {
  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rows = useMemo(() => flatten(state), [state]);
  const start = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - 5);
  const windowRows = rows.slice(start, start + WINDOW_SIZE);

  if (rows.length === 0) {
    return <p className="cf-empty">No nodes match the current filters.</p>;
  }

  return (
    <div
      className="cf-tree"
      ref={containerRef}
      onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      aria-label="Call tree"
      role="tree"
    >
      <div style={{ height: rows.length * ROW_HEIGHT, position: 'relative' }}>
        {windowRows.map((row, index) => (
          <TreeRow
            key={row.occurrence.id}
            row={row}
            state={state}
            top={(start + index) * ROW_HEIGHT}
            onSelect={onSelect}
            onExpand={onExpand}
            onCollapse={onCollapse}
            onDiscard={onDiscard}
            onLoadMore={onLoadMore}
          />
        ))}
      </div>
    </div>
  );
}

function TreeRow({
  row,
  state,
  top,
  onSelect,
  onExpand,
  onCollapse,
  onDiscard,
  onLoadMore,
}: {
  row: Row;
  state: CodeFlowState;
  top: number;
  onSelect(occurrenceId: string): void;
  onExpand(occurrenceId: string): void;
  onCollapse(occurrenceId: string): void;
  onDiscard(occurrenceId: string): void;
  onLoadMore(occurrenceId: string): void;
}) {
  const { occurrence, node, depth } = row;
  const selected = state.selectedOccurrenceId === occurrence.id;
  const children = visibleChildren(state, occurrence.id);
  const totalChildren = Object.values(state.occurrences).filter(
    (entry) => entry.parentOccurrenceId === occurrence.id,
  ).length;
  const canLoadMore = totalChildren > children.length;
  const canExpand = !occurrence.circular && !occurrence.childrenLoaded;
  const canCollapse = occurrence.childrenLoaded && !occurrence.collapsed;

  return (
    <div
      className={`cf-tree-row ${selected ? 'cf-tree-row-selected' : ''}`}
      style={{ top, paddingLeft: 8 + depth * 14 }}
      role="treeitem"
      aria-selected={selected}
      aria-level={depth + 1}
    >
      <button
        type="button"
        className="cf-tree-toggle"
        aria-label={
          occurrence.circular
            ? 'Circular reference'
            : occurrence.childrenLoaded
              ? occurrence.collapsed
                ? 'Expand loaded calls'
                : 'Collapse calls'
              : 'Load direct calls'
        }
        disabled={occurrence.circular}
        onClick={() => {
          if (occurrence.circular) {
            return;
          }
          if (occurrence.childrenLoaded) {
            if (occurrence.collapsed) {
              onSelect(occurrence.id);
            } else {
              onCollapse(occurrence.id);
            }
          } else {
            onExpand(occurrence.id);
          }
        }}
      >
        {occurrence.circular
          ? '↻'
          : node.expansion === 'loading'
            ? '…'
            : canCollapse
              ? '▾'
              : canExpand
                ? '▸'
                : '·'}
      </button>
      <button
        type="button"
        className="cf-tree-label"
        onClick={() => onSelect(occurrence.id)}
        title={`${node.qualifiedName}\n${node.relativePath}`}
      >
        <span className={`cf-kind cf-kind-${node.kind}`} aria-hidden="true">
          {kindIcon(node)}
        </span>
        <span className="cf-tree-text">
          <span className="cf-tree-name">{node.name}</span>
          {node.ownerName ? <span className="cf-tree-owner">{node.ownerName}</span> : null}
        </span>
        <span className="cf-tree-meta">
          {node.callCount !== undefined ? <span>{node.callCount} calls</span> : null}
          {occurrence.circular ? <span className="cf-badge">cycle</span> : null}
          {node.expansion === 'stale' ? <span className="cf-badge">stale</span> : null}
          {node.expansion === 'error' ? <span className="cf-badge cf-badge-error">error</span> : null}
          {node.external ? <span className="cf-badge">external</span> : null}
          {node.generated ? <span className="cf-badge">generated</span> : null}
          {node.sdk ? <span className="cf-badge">SDK</span> : null}
        </span>
      </button>
      {occurrence.id !== state.rootOccurrenceId ? (
        <button
          type="button"
          className="cf-icon-button"
          aria-label="Discard branch"
          title="Discard this branch"
          onClick={() => onDiscard(occurrence.id)}
        >
          ×
        </button>
      ) : null}
      {canLoadMore ? (
        <button
          type="button"
          className="cf-load-more"
          onClick={() => onLoadMore(occurrence.id)}
        >
          Load More Calls
        </button>
      ) : null}
    </div>
  );
}

export function flatten(state: CodeFlowState): Row[] {
  if (!state.rootOccurrenceId) {
    return [];
  }
  const rows: Row[] = [];
  const stack: Array<{ occurrence: CodeFlowOccurrence; depth: number }> = [];
  const root = state.occurrences[state.rootOccurrenceId];
  if (root) {
    stack.push({ occurrence: root, depth: 0 });
  }
  while (stack.length > 0) {
    const current = stack.pop()!;
    const node = state.nodes[current.occurrence.nodeId];
    if (!node) {
      continue;
    }
    if (!filterVisible(state, node) && current.occurrence.id !== state.rootOccurrenceId) {
      continue;
    }
    rows.push({ occurrence: current.occurrence, node, depth: current.depth });
    if (current.occurrence.collapsed) {
      continue;
    }
    const children = visibleChildren(state, current.occurrence.id).sort((left, right) =>
      left.id.localeCompare(right.id),
    );
    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push({ occurrence: children[index]!, depth: current.depth + 1 });
    }
  }
  return rows;
}

function kindIcon(node: CodeFlowNode): string {
  switch (node.kind) {
    case 'constructor':
      return 'C';
    case 'function':
      return 'ƒ';
    case 'method':
    case 'abstractMethod':
      return 'm';
    case 'interface':
      return 'I';
    case 'class':
      return 'K';
    default:
      return '•';
  }
}
