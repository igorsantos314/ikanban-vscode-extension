import type {
  CodeFlowEdge,
  CodeFlowNode,
  CodeFlowOccurrence,
  CodeFlowStartResult,
} from '../../shared/codeflow';
import { codeFlowReducer, initialCodeFlowState, type CodeFlowState } from './state';

export function node(id: string, overrides: Partial<CodeFlowNode> = {}): CodeFlowNode {
  return {
    id,
    sessionId: 'flow-1',
    workspaceId: 'workspace-1',
    name: id,
    qualifiedName: `Owner.${id}`,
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

export function occurrence(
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
    order: depth,
    circular: false,
    collapsed: false,
    childrenLoaded: true,
    ...overrides,
  };
}

export function edge(
  id: string,
  from: string,
  to: string,
  overrides: Partial<CodeFlowEdge> = {},
): CodeFlowEdge {
  return {
    id,
    sessionId: 'flow-1',
    fromNodeId: from,
    toNodeId: to,
    kind: 'calls',
    callSites: [],
    evidence: 'test',
    manual: false,
    ...overrides,
  };
}

export function startResult(): CodeFlowStartResult {
  return {
    sessionId: 'flow-1',
    workspaceId: 'workspace-1',
    workspaceName: 'Workspace',
    generation: 1,
    rootNodeId: 'root',
    rootOccurrenceId: 'occ-root',
    nodes: [
      node('root', { name: 'registerPayment', qualifiedName: 'PaymentCubit.registerPayment' }),
      node('child', {
        name: 'call',
        qualifiedName: 'RegisterPaymentUseCase.call',
        ownerName: 'RegisterPaymentUseCase',
      }),
    ],
    occurrences: [
      occurrence('occ-root', 'root', null, 0),
      occurrence('occ-child', 'child', 'occ-root', 1, { edgeId: 'edge-child' }),
    ],
    edges: [edge('edge-child', 'root', 'child', { callSites: [{ startLine: 2, startCharacter: 4, endLine: 2, endCharacter: 20 }] })],
    filters: { workspace: true, external: false, sdk: false, generated: false },
    status: { kind: 'ready' },
  };
}

export function stateWith(overrides: Partial<CodeFlowState> = {}): CodeFlowState {
  return { ...codeFlowReducer(initialCodeFlowState, { type: 'start', result: startResult() }), ...overrides };
}
