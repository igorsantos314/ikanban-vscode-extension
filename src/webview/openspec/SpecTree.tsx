import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { OpenSpecTreeNode } from '../../shared/openspec';

export function SpecTree({
  nodes,
  expanded,
  selectedKey,
  onToggle,
  onSelect,
}: {
  nodes: readonly OpenSpecTreeNode[];
  expanded: Record<string, boolean>;
  selectedKey?: string;
  onToggle(id: string): void;
  onSelect(id: string): void;
}) {
  return (
    <ul
      className="os-tree"
      role="tree"
      aria-label="OpenSpec specification tree"
      onKeyDown={handleTreeKeys}
    >
      {nodes.map((node) => (
        <TreeItem
          key={node.id}
          node={node}
          depth={0}
          expanded={expanded}
          selectedKey={selectedKey}
          onToggle={onToggle}
          onSelect={onSelect}
        />
      ))}
    </ul>
  );
}

function TreeItem({
  node,
  depth,
  expanded,
  selectedKey,
  onToggle,
  onSelect,
}: {
  node: OpenSpecTreeNode;
  depth: number;
  expanded: Record<string, boolean>;
  selectedKey?: string;
  onToggle(id: string): void;
  onSelect(id: string): void;
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expanded[node.id] === true;
  const isSelected = selectedKey === node.id;
  const [showAllChildren, setShowAllChildren] = useState(false);
  const windowSize = 200;
  const visibleChildren =
    showAllChildren || node.children.length <= windowSize
      ? node.children
      : node.children.slice(0, windowSize);
  return (
    <li role="treeitem" aria-expanded={hasChildren ? isExpanded : undefined}>
      <div
        className={`os-tree-row ${isSelected ? 'os-tree-row-selected' : ''}`}
        style={{ paddingLeft: `${8 + depth * 14}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            className="os-tree-toggle"
            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${node.label}`}
            onClick={() => onToggle(node.id)}
          >
            {isExpanded ? '▾' : '▸'}
          </button>
        ) : (
          <span className="os-tree-toggle-spacer" />
        )}
        <button
          type="button"
          className="os-tree-label"
          data-tree-label="true"
          title={node.identifier ?? node.label}
          onClick={() => {
            if (hasChildren && !isExpanded) {
              onToggle(node.id);
            }
            if (node.kind !== 'group') {
              onSelect(node.id);
            }
          }}
        >
          <span className={`os-icon os-icon-${node.icon}`} aria-hidden="true">
            {iconFor(node)}
          </span>
          <span className="os-tree-text">{node.label}</span>
          {node.status ? (
            <span className={`os-status-dot os-status-${node.status}`} aria-label={node.status}>
              {statusLabel(node.status)}
            </span>
          ) : null}
        </button>
      </div>
      {hasChildren && isExpanded ? (
        <ul role="group" className="os-tree-group">
          {visibleChildren.map((child) => (
            <TreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              expanded={expanded}
              selectedKey={selectedKey}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
          {visibleChildren.length < node.children.length ? (
            <li>
              <button
                type="button"
                className="os-text-link os-tree-more"
                onClick={() => setShowAllChildren(true)}
              >
                Show remaining {node.children.length - visibleChildren.length} items
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}

function iconFor(node: OpenSpecTreeNode): string {  switch (node.kind) {
    case 'group':
      return '▦';
    case 'capability':
    case 'delta-capability':
      return '▤';
    case 'requirement':
    case 'delta-requirement':
      return '◎';
    case 'scenario':
      return '◇';
    case 'change':
      return '✦';
    case 'artifact':
      return node.icon === 'tasks' ? '☑' : '▧';
    case 'config':
      return '⚙';
    default:
      return '·';
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case 'reviewed':
      return '✓';
    case 'needs-revision':
      return '!';
    case 'content-updated':
      return '↻';
    case 'active':
      return 'A';
    case 'archived':
      return 'Z';
    default:
      return '·';
  }
}

function handleTreeKeys(event: KeyboardEvent<HTMLUListElement>): void {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
    return;
  }
  const tree = event.currentTarget;
  const labels = Array.from(tree.querySelectorAll<HTMLButtonElement>('[data-tree-label]'));
  const active = document.activeElement;
  const index = labels.findIndex((label) => label === active);
  if (index < 0) {
    return;
  }
  event.preventDefault();
  const nextIndex =
    event.key === 'ArrowDown' ? Math.min(labels.length - 1, index + 1) : Math.max(0, index - 1);
  labels[nextIndex]?.focus();
}
