import type {
  OpenSpecChangeSummary,
  OpenSpecIndex,
  OpenSpecTreeNode,
} from '../../shared/openspec';
import { artifactKey, changeKey, displayName } from '../../shared/openspecDisplay';

export function buildTree(index: OpenSpecIndex): OpenSpecTreeNode[] {
  const capabilities: OpenSpecTreeNode = {
    id: 'group:specifications',
    label: 'Specifications',
    kind: 'group',
    icon: 'specs',
    children: index.capabilities.map((capability) => ({
      id: `capability:${capability.path}`,
      label: capability.title,
      identifier: capability.path,
      kind: 'capability' as const,
      icon: 'capability',
      children: capability.requirements.map((requirement) => ({
        id: requirement.key,
        label: requirement.title,
        identifier: requirement.key,
        kind: 'requirement' as const,
        icon: 'requirement',
        status: requirement.review,
        children: [],
      })),
    })),
  };

  const changes: OpenSpecTreeNode = {
    id: 'group:active-changes',
    label: 'Active Changes',
    kind: 'group',
    icon: 'changes',
    children: index.activeChanges.map((change) => changeNode(change, false)),
  };

  const archived: OpenSpecTreeNode = {
    id: 'group:archived-changes',
    label: 'Archived Changes',
    kind: 'group',
    icon: 'archive',
    children: index.archivedChanges.map((change) => changeNode(change, true)),
  };

  const nodes = [capabilities, changes, archived];
  if (index.config) {
    nodes.push({
      id: 'config',
      label: 'Project Configuration',
      kind: 'config',
      icon: 'settings',
      identifier: index.config.path,
      children: [],
    });
  }
  return nodes;
}

function changeNode(change: OpenSpecChangeSummary, archived = false): OpenSpecTreeNode {
  const artifacts = new Map(
    change.artifactKinds.map((kind) => [kind, kind]),
  );
  const children: OpenSpecTreeNode[] = [];
  if (artifacts.has('proposal')) {
    children.push(artifactNode(change, 'Proposal', 'proposal'));
  }
  if (artifacts.has('delta')) {
    children.push({
      id: `change:${change.name}:specifications`,
      label: 'Specifications',
      kind: 'group',
      icon: 'specs',
      children: change.capabilities.map((capabilityPath) => ({
        id: artifactKey(change.name, displayName(capabilityPath)),
        label: displayName(capabilityPath),
        identifier: capabilityPath,
        kind: 'delta-capability' as const,
        icon: 'capability',
        children: [],
      })),
    });
  }
  if (artifacts.has('design')) {
    children.push(artifactNode(change, 'Design', 'design'));
  }
  if (artifacts.has('tasks')) {
    children.push(artifactNode(change, 'Tasks', 'tasks'));
  }
  return {
    id: changeKey(change.name),
    label: change.title,
    identifier: change.name,
    kind: 'change',
    icon: archived ? 'archive-change' : 'change',
    status: archived ? 'archived' : 'active',
    children,
  };
}

function artifactNode(
  change: OpenSpecChangeSummary,
  label: string,
  kind: string,
): OpenSpecTreeNode {
  return {
    id: artifactKey(change.name, label),
    label,
    identifier: kind,
    kind: 'artifact',
    icon: kind,
    children: [],
  };
}

export function hydrateDeltaTree(nodes: OpenSpecTreeNode[], index: OpenSpecIndex): void {
  const visit = (list: OpenSpecTreeNode[]) => {
    for (const node of list) {
      if (node.kind === 'delta-capability') {
        const changeName = node.id.slice('artifact:'.length).split('#')[0];
        const capabilityPath = node.identifier ?? '';
        node.children = index.search
          .filter(
            (entry) =>
              entry.kind === 'delta-requirement' &&
              entry.changeName === changeName &&
              entry.capabilityPath === capabilityPath,
          )
          .map((entry) => ({
            id: entry.key,
            label: entry.title,
            identifier: entry.key,
            kind: 'delta-requirement',
            icon: 'requirement',
            children: [],
          }));
      }
      visit(node.children);
    }
  };
  visit(nodes);
}

export function filterTree(
  nodes: readonly OpenSpecTreeNode[],
  allowed: ReadonlySet<string>,
): OpenSpecTreeNode[] {
  const result: OpenSpecTreeNode[] = [];
  for (const node of nodes) {
    const children = filterTree(node.children, allowed);
    if (allowed.has(node.id) || children.length > 0) {
      result.push({ ...node, children });
    }
  }
  return result;
}

export function collectNodeIds(nodes: readonly OpenSpecTreeNode[]): string[] {
  return nodes.flatMap((node) => [node.id, ...collectNodeIds(node.children)]);
}

export function findNode(
  nodes: readonly OpenSpecTreeNode[],
  id: string,
): OpenSpecTreeNode | undefined {
  for (const node of nodes) {
    if (node.id === id) {
      return node;
    }
    const nested = findNode(node.children, id);
    if (nested) {
      return nested;
    }
  }
  return undefined;
}
