import {
  DEFAULT_CODE_FLOW_FILTERS,
  type CodeFlowContext,
  type CodeFlowEdge,
  type CodeFlowFilters,
  type CodeFlowNode,
  type CodeFlowOccurrence,
  type CodeFlowPatch,
  type CodeFlowSearchResult,
  type CodeFlowSource,
  type CodeFlowStartResult,
  type CodeFlowStatus,
} from '../../shared/codeflow';

export type CodeFlowView = 'tree' | 'graph';
export type CodeFlowTab = 'source' | 'calls' | 'implementations';
export type CodeFlowSearchStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CodeFlowState {
  sessionId?: string;
  workspaceName?: string;
  generation: number;
  rootNodeId?: string;
  rootOccurrenceId?: string;
  selectedOccurrenceId?: string;
  nodes: Record<string, CodeFlowNode>;
  occurrences: Record<string, CodeFlowOccurrence>;
  edges: Record<string, CodeFlowEdge>;
  filters: CodeFlowFilters;
  status: CodeFlowStatus;
  view: CodeFlowView;
  tab: CodeFlowTab;
  history: string[];
  historyIndex: number;
  sources: Record<string, CodeFlowSource>;
  sourceLoading: Record<string, boolean>;
  implementations: Record<string, CodeFlowNode[]>;
  implementationEdges: Record<string, CodeFlowEdge[]>;
  contexts: Record<string, CodeFlowContext>;
  searchResults: CodeFlowSearchResult[];
  searchStatus: CodeFlowSearchStatus;
  searchError?: string;
  availability: 'unknown' | 'available' | 'unavailable';
  availabilityMessage?: string;
  pages: Record<string, number>;
  notice?: string;
}

export type CodeFlowAction =
  | { type: 'reset' }
  | { type: 'start'; result: CodeFlowStartResult }
  | { type: 'patch'; patch: CodeFlowPatch }
  | { type: 'select'; occurrenceId: string }
  | { type: 'back' }
  | { type: 'forward' }
  | { type: 'view'; view: CodeFlowView }
  | { type: 'tab'; tab: CodeFlowTab }
  | { type: 'filters'; filters: CodeFlowFilters }
  | { type: 'source-loading'; nodeId: string }
  | { type: 'source'; source: CodeFlowSource }
  | {
      type: 'implementations';
      key: string;
      candidates: CodeFlowNode[];
      edges: CodeFlowEdge[];
    }
  | { type: 'context'; key: string; context: CodeFlowContext }
  | { type: 'search-loading' }
  | { type: 'search'; results: CodeFlowSearchResult[] }
  | { type: 'search-error'; message: string }
  | { type: 'clear-search' }
  | { type: 'notice'; message?: string }
  | { type: 'availability'; available: boolean; message?: string }
  | { type: 'load-more'; occurrenceId: string };

export const initialCodeFlowState: CodeFlowState = {
  generation: 0,
  nodes: {},
  occurrences: {},
  edges: {},
  filters: { ...DEFAULT_CODE_FLOW_FILTERS },
  status: { kind: 'idle' },
  view: 'tree',
  tab: 'source',
  history: [],
  historyIndex: -1,
  sources: {},
  sourceLoading: {},
  implementations: {},
  implementationEdges: {},
  contexts: {},
  searchResults: [],
  searchStatus: 'idle',
  availability: 'unknown',
  pages: {},
};

export function codeFlowReducer(
  state: CodeFlowState,
  action: CodeFlowAction,
): CodeFlowState {
  switch (action.type) {
    case 'reset':
      return { ...initialCodeFlowState };
    case 'start': {
      const selected = action.result.rootOccurrenceId;
      return {
        ...initialCodeFlowState,
        sessionId: action.result.sessionId,
        workspaceName: action.result.workspaceName,
        generation: action.result.generation,
        rootNodeId: action.result.rootNodeId,
        rootOccurrenceId: action.result.rootOccurrenceId,
        selectedOccurrenceId: selected,
        nodes: toRecord(action.result.nodes),
        occurrences: toRecord(action.result.occurrences),
        edges: toRecord(action.result.edges),
        filters: action.result.filters,
        status: action.result.status,
        history: [selected],
        historyIndex: 0,
      };
    }
    case 'patch': {
      if (state.sessionId && action.patch.sessionId !== state.sessionId) {
        return state;
      }
      if (state.generation > action.patch.generation) {
        return state;
      }
      const nodes = { ...state.nodes };
      for (const node of action.patch.addedNodes ?? []) {
        nodes[node.id] = node;
      }
      for (const node of action.patch.updatedNodes ?? []) {
        nodes[node.id] = { ...(nodes[node.id] ?? node), ...node };
      }
      for (const nodeId of action.patch.removedNodeIds ?? []) {
        delete nodes[nodeId];
      }
      const occurrences = { ...state.occurrences };
      for (const occurrence of action.patch.addedOccurrences ?? []) {
        occurrences[occurrence.id] = occurrence;
      }
      for (const occurrence of action.patch.updatedOccurrences ?? []) {
        occurrences[occurrence.id] = { ...(occurrences[occurrence.id] ?? occurrence), ...occurrence };
      }
      for (const occurrenceId of action.patch.removedOccurrenceIds ?? []) {
        delete occurrences[occurrenceId];
      }
      const edges = { ...state.edges };
      for (const edge of action.patch.addedEdges ?? []) {
        edges[edge.id] = edge;
      }
      for (const edgeId of action.patch.removedEdgeIds ?? []) {
        delete edges[edgeId];
      }
      const selectedOccurrenceId =
        action.patch.selectedOccurrenceId &&
        occurrences[action.patch.selectedOccurrenceId]
          ? action.patch.selectedOccurrenceId
          : state.selectedOccurrenceId &&
              occurrences[state.selectedOccurrenceId]
            ? state.selectedOccurrenceId
            : action.patch.rootOccurrenceId ?? state.rootOccurrenceId;
      const historyState =
        !state.sessionId && selectedOccurrenceId
          ? { history: [selectedOccurrenceId], historyIndex: 0 }
          : selectedOccurrenceId && selectedOccurrenceId !== state.selectedOccurrenceId
            ? pushHistory(state, selectedOccurrenceId)
            : { history: state.history, historyIndex: state.historyIndex };
      return {
        ...state,
        sessionId: action.patch.sessionId,
        generation: action.patch.generation,
        nodes,
        occurrences,
        edges,
        selectedOccurrenceId,
        rootOccurrenceId: action.patch.rootOccurrenceId ?? state.rootOccurrenceId,
        filters: action.patch.filters ?? state.filters,
        status: action.patch.status ?? state.status,
        ...historyState,
      };
    }
    case 'select': {
      if (!state.occurrences[action.occurrenceId]) {
        return state;
      }
      return {
        ...state,
        selectedOccurrenceId: action.occurrenceId,
        ...pushHistory(state, action.occurrenceId),
      };
    }
    case 'back': {
      if (state.historyIndex <= 0) {
        return state;
      }
      const historyIndex = state.historyIndex - 1;
      return {
        ...state,
        historyIndex,
        selectedOccurrenceId: state.history[historyIndex],
      };
    }
    case 'forward': {
      if (state.historyIndex >= state.history.length - 1) {
        return state;
      }
      const historyIndex = state.historyIndex + 1;
      return {
        ...state,
        historyIndex,
        selectedOccurrenceId: state.history[historyIndex],
      };
    }
    case 'view':
      return { ...state, view: action.view };
    case 'tab':
      return { ...state, tab: action.tab };
    case 'filters':
      return { ...state, filters: action.filters };
    case 'source-loading':
      return {
        ...state,
        sourceLoading: { ...state.sourceLoading, [action.nodeId]: true },
      };
    case 'source':
      return {
        ...state,
        sourceLoading: { ...state.sourceLoading, [action.source.nodeId]: false },
        sources: { ...state.sources, [action.source.nodeId]: action.source },
      };
    case 'implementations':
      return {
        ...state,
        implementations: { ...state.implementations, [action.key]: action.candidates },
        implementationEdges: {
          ...state.implementationEdges,
          [action.key]: action.edges,
        },
      };
    case 'context':
      return {
        ...state,
        contexts: { ...state.contexts, [action.key]: action.context },
      };
    case 'search-loading':
      return { ...state, searchStatus: 'loading', searchError: undefined };
    case 'search':
      return { ...state, searchStatus: 'ready', searchResults: action.results };
    case 'search-error':
      return { ...state, searchStatus: 'error', searchError: action.message };
    case 'clear-search':
      return {
        ...state,
        searchResults: [],
        searchStatus: 'idle',
        searchError: undefined,
      };
    case 'notice':
      return { ...state, notice: action.message };
    case 'availability':
      return {
        ...state,
        availability: action.available ? 'available' : 'unavailable',
        availabilityMessage: action.message,
      };
    case 'load-more':
      return {
        ...state,
        pages: {
          ...state.pages,
          [action.occurrenceId]: (state.pages[action.occurrenceId] ?? 1) + 1,
        },
      };
    default:
      return state;
  }
}

export function selectedNode(state: CodeFlowState): CodeFlowNode | undefined {
  const occurrence = state.selectedOccurrenceId
    ? state.occurrences[state.selectedOccurrenceId]
    : undefined;
  return occurrence ? state.nodes[occurrence.nodeId] : undefined;
}

export function breadcrumbFor(state: CodeFlowState): Array<{
  occurrence: CodeFlowOccurrence;
  node: CodeFlowNode;
}> {
  const result: Array<{ occurrence: CodeFlowOccurrence; node: CodeFlowNode }> = [];
  let current = state.selectedOccurrenceId
    ? state.occurrences[state.selectedOccurrenceId]
    : undefined;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    const node = state.nodes[current.nodeId];
    if (node) {
      result.unshift({ occurrence: current, node });
    }
    current = current.parentOccurrenceId
      ? state.occurrences[current.parentOccurrenceId]
      : undefined;
  }
  return result;
}

export function visibleChildren(
  state: CodeFlowState,
  occurrenceId: string,
): CodeFlowOccurrence[] {
  const page = state.pages[occurrenceId] ?? 1;
  return Object.values(state.occurrences)
    .filter((occurrence) => occurrence.parentOccurrenceId === occurrenceId)
    .slice(0, page * 50);
}

export function edgeVisible(
  state: CodeFlowState,
  edge: CodeFlowEdge,
): boolean {
  const from = state.nodes[edge.fromNodeId];
  const to = state.nodes[edge.toNodeId];
  if (!from || !to) {
    return false;
  }
  return filterVisible(state, from) && filterVisible(state, to);
}

export function filterVisible(state: CodeFlowState, node: CodeFlowNode): boolean {
  if (node.sdk) {
    return state.filters.sdk;
  }
  if (node.generated) {
    return state.filters.generated;
  }
  if (node.external) {
    return state.filters.external;
  }
  return state.filters.workspace;
}

function pushHistory(
  state: CodeFlowState,
  occurrenceId: string,
): { history: string[]; historyIndex: number } {
  const current = state.history[state.historyIndex];
  if (current === occurrenceId) {
    return { history: state.history, historyIndex: state.historyIndex };
  }
  const next = state.history.slice(0, state.historyIndex + 1);
  next.push(occurrenceId);
  const trimmed = next.length > 50 ? next.slice(next.length - 50) : next;
  return { history: trimmed, historyIndex: trimmed.length - 1 };
}

function toRecord<T extends { id: string }>(items: T[]): Record<string, T> {
  return Object.fromEntries(items.map((item) => [item.id, item]));
}
