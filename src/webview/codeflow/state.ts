import {
  DEFAULT_CODE_FLOW_FILTERS,
  type CodeFlowCallersResponse,
  type CodeFlowContext,
  type CodeFlowDirectoryEntry,
  type CodeFlowDocumentSymbol,
  type CodeFlowEdge,
  type CodeFlowFileSearchResult,
  type CodeFlowFilters,
  type CodeFlowLanguage,
  type CodeFlowManualRelationship,
  type CodeFlowNode,
  type CodeFlowOccurrence,
  type CodeFlowPatch,
  type CodeFlowReferencesResponse,
  type CodeFlowSearchResult,
  type CodeFlowSource,
  type CodeFlowStartResult,
  type CodeFlowStatus,
  type CodeFlowWorkspaceInfo,
} from '../../shared/codeflow';

export type CodeFlowView = 'tree' | 'graph';
export type CodeFlowTab = 'source' | 'calls' | 'implementations' | 'dependencies';
export type CodeFlowReaderMode = 'source' | 'reading';
export type CodeFlowSearchStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CodeFlowSelectedFile {
  uri: string;
  relativePath: string;
  language?: CodeFlowLanguage;
}

export interface CodeFlowRecentEntry {
  uri: string;
  relativePath: string;
  name: string;
  language?: CodeFlowLanguage;
}

export type CodeFlowProjectSearchStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CodeFlowProjectState {
  workspaces: CodeFlowWorkspaceInfo[];
  activeWorkspaceId?: string;
  entries: Record<string, CodeFlowDirectoryEntry[]>;
  expanded: Record<string, boolean>;
  loading: Record<string, boolean>;
  partial: Record<string, string | undefined>;
  selectedFile?: CodeFlowSelectedFile;
  symbols: CodeFlowDocumentSymbol[];
  selectedSymbolId?: string;
  preview?: CodeFlowSource;
  previewLoading: boolean;
  callers?: CodeFlowCallersResponse;
  references?: CodeFlowReferencesResponse;
  searchQuery: string;
  searchStatus: CodeFlowProjectSearchStatus;
  searchResults: CodeFlowFileSearchResult[];
  searchError?: string;
  searchPartial?: string;
  recentEntries: CodeFlowRecentEntry[];
  manualRelations: CodeFlowManualRelationship[];
}

export type CodeFlowProjectAction =
  | {
      type: 'workspaces';
      workspaces: CodeFlowWorkspaceInfo[];
      activeWorkspaceId?: string;
    }
  | { type: 'active-workspace'; workspaceId: string }
  | { type: 'directory-loading'; key: string }
  | {
      type: 'directory';
      key: string;
      entries: CodeFlowDirectoryEntry[];
      partial?: boolean;
      message?: string;
    }
  | { type: 'toggle-directory'; key: string }
  | { type: 'file-selected'; file: CodeFlowSelectedFile }
  | { type: 'symbols'; file: CodeFlowSelectedFile; symbols: CodeFlowDocumentSymbol[] }
  | { type: 'symbol-selected'; symbolId?: string }
  | { type: 'preview-loading' }
  | { type: 'preview'; source: CodeFlowSource }
  | { type: 'clear-preview' }
  | { type: 'callers'; callers: CodeFlowCallersResponse }
  | { type: 'references'; references: CodeFlowReferencesResponse }
  | { type: 'search-loading'; query: string }
  | {
      type: 'search';
      results: CodeFlowFileSearchResult[];
      partial?: boolean;
      message?: string;
    }
  | { type: 'search-error'; message: string }
  | { type: 'clear-search' }
  | { type: 'recent'; entry: CodeFlowRecentEntry }
  | {
      type: 'manual-relations';
      relationships: CodeFlowManualRelationship[];
    };

export const initialCodeFlowProjectState: CodeFlowProjectState = {
  workspaces: [],
  entries: {},
  expanded: {},
  loading: {},
  partial: {},
  symbols: [],
  previewLoading: false,
  searchQuery: '',
  searchStatus: 'idle',
  searchResults: [],
  recentEntries: [],
  manualRelations: [],
};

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
  lastTraceId?: string;
  renderedTraceId?: string;
  project: CodeFlowProjectState;
  readerMode: CodeFlowReaderMode;
  pins: string[];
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
  | { type: 'load-more'; occurrenceId: string }
  | { type: 'render-completed'; traceId: string }
  | { type: 'project'; action: CodeFlowProjectAction }
  | { type: 'reader-mode'; mode: CodeFlowReaderMode }
  | { type: 'toggle-pin'; nodeId: string }
  | { type: 'unpin'; nodeId: string }
  | { type: 'move-pin'; nodeId: string; direction: -1 | 1 }
  | { type: 'clear-pins' };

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
  project: initialCodeFlowProjectState,
  readerMode: 'source',
  pins: [],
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
        project: state.project,
        readerMode: state.readerMode,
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
        ...(action.result.traceId ? { lastTraceId: action.result.traceId } : {}),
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
      const removedOccurrences = new Set(action.patch.removedOccurrenceIds ?? []);
      const selectedBeforeRemoval = state.selectedOccurrenceId;
      for (const occurrenceId of removedOccurrences) {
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
            : nearestRetainedAncestor(
                state,
                selectedBeforeRemoval,
                removedOccurrences,
                action.patch.rootOccurrenceId ?? state.rootOccurrenceId,
              );
      const historyState =
        !state.sessionId && selectedOccurrenceId
          ? { history: [selectedOccurrenceId], historyIndex: 0 }
          : removedOccurrences.size > 0
            ? { history: state.history, historyIndex: state.historyIndex }
            : selectedOccurrenceId && selectedOccurrenceId !== state.selectedOccurrenceId
              ? pushHistory(state, selectedOccurrenceId)
              : { history: state.history, historyIndex: state.historyIndex };
      const cleanedHistory =
        removedOccurrences.size > 0
          ? pruneHistory(historyState.history, historyState.historyIndex, occurrences)
          : historyState;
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
        ...cleanedHistory,
        ...(action.patch.traceId ? { lastTraceId: action.patch.traceId } : {}),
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
      let historyIndex = state.historyIndex - 1;
      while (historyIndex >= 0 && !state.occurrences[state.history[historyIndex]!]) {
        historyIndex -= 1;
      }
      if (historyIndex < 0) {
        return state;
      }
      return {
        ...state,
        historyIndex,
        selectedOccurrenceId: state.history[historyIndex],
      };
    }
    case 'forward': {
      let historyIndex = state.historyIndex + 1;
      while (
        historyIndex < state.history.length &&
        !state.occurrences[state.history[historyIndex]!]
      ) {
        historyIndex += 1;
      }
      if (historyIndex >= state.history.length) {
        return state;
      }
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
    case 'render-completed':
      return { ...state, renderedTraceId: action.traceId };
    case 'project':
      return { ...state, project: projectReducer(state.project, action.action) };
    case 'reader-mode':
      return { ...state, readerMode: action.mode };
    case 'toggle-pin': {
      if (state.pins.includes(action.nodeId)) {
        return {
          ...state,
          pins: state.pins.filter((nodeId) => nodeId !== action.nodeId),
        };
      }
      if (state.pins.length >= 10) {
        return {
          ...state,
          notice: 'Reading Mode supports up to 10 pinned functions in a session.',
        };
      }
      return {
        ...state,
        pins: [...state.pins, action.nodeId],
        notice: undefined,
      };
    }
    case 'unpin':
      return {
        ...state,
        pins: state.pins.filter((nodeId) => nodeId !== action.nodeId),
      };
    case 'move-pin': {
      const index = state.pins.indexOf(action.nodeId);
      const target = index + action.direction;
      if (index < 0 || target < 0 || target >= state.pins.length) {
        return state;
      }
      const pins = [...state.pins];
      const [entry] = pins.splice(index, 1);
      pins.splice(target, 0, entry!);
      return { ...state, pins };
    }
    case 'clear-pins':
      return { ...state, pins: [] };
    default:
      return state;
  }
}

export function projectReducer(
  state: CodeFlowProjectState,
  action: CodeFlowProjectAction,
): CodeFlowProjectState {
  switch (action.type) {
    case 'workspaces':
      return {
        ...state,
        workspaces: action.workspaces,
        activeWorkspaceId:
          action.activeWorkspaceId ??
          state.activeWorkspaceId ??
          action.workspaces[0]?.id,
      };
    case 'active-workspace':
      return {
        ...state,
        activeWorkspaceId: action.workspaceId,
        selectedFile: undefined,
        symbols: [],
        selectedSymbolId: undefined,
        preview: undefined,
        previewLoading: false,
        callers: undefined,
        references: undefined,
        searchQuery: '',
        searchStatus: 'idle',
        searchResults: [],
      };
    case 'directory-loading':
      return {
        ...state,
        loading: { ...state.loading, [action.key]: true },
      };
    case 'directory': {
      const { [action.key]: _loading, ...loading } = state.loading;
      return {
        ...state,
        entries: { ...state.entries, [action.key]: action.entries },
        loading,
        partial: {
          ...state.partial,
          [action.key]: action.partial ? action.message : undefined,
        },
      };
    }
    case 'toggle-directory':
      return {
        ...state,
        expanded: {
          ...state.expanded,
          [action.key]: !state.expanded[action.key],
        },
      };
    case 'file-selected':
      return {
        ...state,
        selectedFile: action.file,
        selectedSymbolId: undefined,
        symbols: [],
        preview: undefined,
        previewLoading: false,
        callers: undefined,
        references: undefined,
      };
    case 'symbols':
      return {
        ...state,
        selectedFile: action.file,
        symbols: action.symbols,
        selectedSymbolId: undefined,
      };
    case 'symbol-selected':
      return {
        ...state,
        selectedSymbolId: action.symbolId,
        callers: undefined,
        references: undefined,
      };
    case 'preview-loading':
      return { ...state, previewLoading: true };
    case 'preview':
      return { ...state, preview: action.source, previewLoading: false };
    case 'clear-preview':
      return {
        ...state,
        preview: undefined,
        previewLoading: false,
        callers: undefined,
        references: undefined,
      };
    case 'callers':
      return { ...state, callers: action.callers };
    case 'references':
      return { ...state, references: action.references };
    case 'search-loading':
      return {
        ...state,
        searchQuery: action.query,
        searchStatus: 'loading',
        searchError: undefined,
        searchPartial: undefined,
      };
    case 'search':
      return {
        ...state,
        searchStatus: 'ready',
        searchResults: action.results,
        searchPartial: action.partial ? action.message : undefined,
      };
    case 'search-error':
      return {
        ...state,
        searchStatus: 'error',
        searchError: action.message,
      };
    case 'clear-search':
      return {
        ...state,
        searchQuery: '',
        searchStatus: 'idle',
        searchResults: [],
        searchError: undefined,
        searchPartial: undefined,
      };
    case 'recent': {
      const next = [
        action.entry,
        ...state.recentEntries.filter((entry) => entry.uri !== action.entry.uri),
      ].slice(0, 20);
      return { ...state, recentEntries: next };
    }
    case 'manual-relations':
      return { ...state, manualRelations: action.relationships };
    default:
      return state;
  }
}

export function directoryKey(workspaceId: string, relativePath: string): string {
  return `${workspaceId}\u0000${relativePath}`;
}

export function splitDirectoryKey(key: string): {
  workspaceId: string;
  relativePath: string;
} {
  const index = key.indexOf('\u0000');
  return index >= 0
    ? { workspaceId: key.slice(0, index), relativePath: key.slice(index + 1) }
    : { workspaceId: key, relativePath: '' };
}

function pruneHistory(
  history: string[],
  historyIndex: number,
  occurrences: Record<string, CodeFlowOccurrence>,
): { history: string[]; historyIndex: number } {
  const retained = history.filter((id) => Boolean(occurrences[id]));
  if (retained.length === history.length) {
    return { history, historyIndex };
  }
  const beforeCurrent = history
    .slice(0, historyIndex + 1)
    .filter((id) => Boolean(occurrences[id])).length;
  return {
    history: retained,
    historyIndex: Math.max(0, Math.min(retained.length - 1, beforeCurrent - 1)),
  };
}

function nearestRetainedAncestor(
  state: CodeFlowState,
  selectedOccurrenceId: string | undefined,
  removed: ReadonlySet<string>,
  fallbackOccurrenceId: string | undefined,
): string | undefined {
  let current = selectedOccurrenceId
    ? state.occurrences[selectedOccurrenceId]
    : undefined;
  while (current) {
    if (!removed.has(current.id) && state.occurrences[current.id]) {
      return current.id;
    }
    current = current.parentOccurrenceId
      ? state.occurrences[current.parentOccurrenceId]
      : undefined;
  }
  if (fallbackOccurrenceId && state.occurrences[fallbackOccurrenceId]) {
    return fallbackOccurrenceId;
  }
  return state.rootOccurrenceId;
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
    .sort(compareOccurrences(state))
    .slice(0, page * 50);
}

export function compareOccurrences(
  state: CodeFlowState,
): (left: CodeFlowOccurrence, right: CodeFlowOccurrence) => number {
  return (left, right) => {
    const order = (left.order ?? 0) - (right.order ?? 0);
    if (order !== 0) {
      return order;
    }
    const leftNode = state.nodes[left.nodeId];
    const rightNode = state.nodes[right.nodeId];
    return (leftNode?.qualifiedName ?? left.nodeId).localeCompare(
      rightNode?.qualifiedName ?? right.nodeId,
    );
  };
}

export function visibleOccurrenceRows(state: CodeFlowState): Array<{
  occurrence: CodeFlowOccurrence;
  node: CodeFlowNode;
  depth: number;
}> {
  if (!state.rootOccurrenceId) {
    return [];
  }
  const rows: Array<{
    occurrence: CodeFlowOccurrence;
    node: CodeFlowNode;
    depth: number;
  }> = [];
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
    if (
      !filterVisible(state, node) &&
      current.occurrence.id !== state.rootOccurrenceId
    ) {
      continue;
    }
    rows.push({ occurrence: current.occurrence, node, depth: current.depth });
    if (current.occurrence.collapsed) {
      continue;
    }
    const children = visibleChildren(state, current.occurrence.id);
    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push({ occurrence: children[index]!, depth: current.depth + 1 });
    }
  }
  return rows;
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
