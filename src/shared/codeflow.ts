export type CodeFlowLanguage =
  | 'dart'
  | 'typescript'
  | 'typescriptreact'
  | 'javascript'
  | 'javascriptreact';

export const CODE_FLOW_LANGUAGES: readonly CodeFlowLanguage[] = [
  'dart',
  'typescript',
  'typescriptreact',
  'javascript',
  'javascriptreact',
];

export type CodeFlowSymbolKind =
  | 'function'
  | 'method'
  | 'constructor'
  | 'interface'
  | 'abstractMethod'
  | 'class'
  | 'field'
  | 'property'
  | 'unknown';

export type CodeFlowExpansionState =
  | 'notLoaded'
  | 'loading'
  | 'loaded'
  | 'error'
  | 'unavailable'
  | 'stale';

export type CodeFlowEdgeKind =
  | 'calls'
  | 'implementationCandidate'
  | 'manualImplementationBinding';

export type CodeFlowStatusKind =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'stale'
  | 'dartUnavailable'
  | 'analysisUnavailable'
  | 'timeout'
  | 'limit'
  | 'unresolved'
  | 'partial'
  | 'error';

export interface CodeFlowPosition {
  line: number;
  character: number;
}

export interface CodeFlowRange {
  startLine: number;
  startCharacter: number;
  endLine: number;
  endCharacter: number;
}

export interface CodeFlowNode {
  id: string;
  sessionId: string;
  workspaceId: string;
  name: string;
  qualifiedName: string;
  ownerName?: string;
  kind: CodeFlowSymbolKind;
  uri: string;
  relativePath: string;
  language: CodeFlowLanguage;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  snapshot: string;
  external: boolean;
  sdk: boolean;
  generated: boolean;
  abstract?: boolean;
  expansion: CodeFlowExpansionState;
  expansionMessage?: string;
  locationOnly?: boolean;
  documentVersion?: number;
  callCount?: number;
}

export interface CodeFlowOccurrence {
  id: string;
  sessionId: string;
  nodeId: string;
  parentOccurrenceId: string | null;
  edgeId: string | null;
  depth: number;
  order: number;
  circular: boolean;
  collapsed: boolean;
  childrenLoaded: boolean;
}

export interface CodeFlowEdge {
  id: string;
  sessionId: string;
  fromNodeId: string;
  toNodeId: string;
  kind: CodeFlowEdgeKind;
  callSites: CodeFlowRange[];
  evidence: string;
  resolution?: string;
  manual: boolean;
}

export interface CodeFlowFilters {
  workspace: boolean;
  external: boolean;
  sdk: boolean;
  generated: boolean;
}

export interface CodeFlowStatus {
  kind: CodeFlowStatusKind;
  message?: string;
  hiddenCalls?: number;
  limit?: string;
}

export interface CodeFlowSessionView {
  sessionId: string;
  workspaceId: string;
  workspaceName: string;
  generation: number;
  rootNodeId: string;
  rootOccurrenceId: string;
  selectedOccurrenceId?: string;
  nodes: CodeFlowNode[];
  occurrences: CodeFlowOccurrence[];
  edges: CodeFlowEdge[];
  filters: CodeFlowFilters;
  status: CodeFlowStatus;
}

export interface CodeFlowStartResult {
  sessionId: string;
  workspaceId: string;
  workspaceName: string;
  generation: number;
  traceId?: string;
  rootNodeId: string;
  rootOccurrenceId: string;
  nodes: CodeFlowNode[];
  occurrences: CodeFlowOccurrence[];
  edges: CodeFlowEdge[];
  filters: CodeFlowFilters;
  status: CodeFlowStatus;
}

export interface CodeFlowPatch {
  sessionId: string;
  generation: number;
  traceId?: string;
  addedNodes?: CodeFlowNode[];
  updatedNodes?: CodeFlowNode[];
  addedEdges?: CodeFlowEdge[];
  addedOccurrences?: CodeFlowOccurrence[];
  updatedOccurrences?: CodeFlowOccurrence[];
  removedOccurrenceIds?: string[];
  removedNodeIds?: string[];
  removedEdgeIds?: string[];
  selectedOccurrenceId?: string;
  rootOccurrenceId?: string;
  filters?: CodeFlowFilters;
  status?: CodeFlowStatus;
}

export interface CodeFlowSource {
  nodeId: string;
  text: string;
  startLine: number;
  endLine: number;
  language: CodeFlowLanguage;
  documentVersion?: number;
  requestedRange?: CodeFlowRange;
  resolvedRange?: CodeFlowRange;
  unavailable?: string;
  tooLarge?: boolean;
}

export interface CodeFlowSearchResult {
  uri: string;
  relativePath: string;
  name: string;
  ownerName?: string;
  kind: CodeFlowSymbolKind;
  language?: CodeFlowLanguage;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
}

export interface CodeFlowSearchResponse {
  results: CodeFlowSearchResult[];
}

export interface CodeFlowContextSymbol {
  name: string;
  kind: CodeFlowSymbolKind;
  range: CodeFlowRange;
}

export interface CodeFlowContext {
  owner?: CodeFlowContextSymbol;
  constructor?: CodeFlowContextSymbol;
  fields: CodeFlowContextSymbol[];
}

export interface CodeFlowImplementationCandidate {
  node: CodeFlowNode;
}

export interface CodeFlowImplementationResponse {
  candidates: CodeFlowImplementationCandidate[];
  edges: CodeFlowEdge[];
}

export interface CodeFlowEntryCandidate {
  name: string;
  ownerName?: string;
  kind: CodeFlowSymbolKind;
  uri: string;
  relativePath: string;
  language?: CodeFlowLanguage;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
}

export interface CodeFlowEntryResponse {
  candidates: CodeFlowEntryCandidate[];
}

export interface CodeFlowWorkspaceInfo {
  id: string;
  name: string;
  uri: string;
}

export interface CodeFlowDirectoryEntry {
  name: string;
  relativePath: string;
  uri: string;
  type: 'file' | 'directory' | 'symlink';
  language?: CodeFlowLanguage;
}

export interface CodeFlowDirectoryResponse {
  workspaceId: string;
  relativePath: string;
  entries: CodeFlowDirectoryEntry[];
  partial?: boolean;
  message?: string;
}

export interface CodeFlowFileSearchResult {
  name: string;
  relativePath: string;
  uri: string;
  language?: CodeFlowLanguage;
}

export interface CodeFlowFileSearchResponse {
  results: CodeFlowFileSearchResult[];
  partial?: boolean;
  message?: string;
}

export interface CodeFlowDocumentSymbol {
  id: string;
  uri: string;
  relativePath: string;
  name: string;
  qualifiedName: string;
  ownerName?: string;
  kind: CodeFlowSymbolKind;
  language?: CodeFlowLanguage;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  parentId?: string;
  depth: number;
  callHierarchy: 'unknown';
}

export interface CodeFlowDocumentSymbolsResponse {
  uri: string;
  relativePath: string;
  language?: CodeFlowLanguage;
  symbols: CodeFlowDocumentSymbol[];
  partial?: boolean;
  message?: string;
}

export interface CodeFlowCaller {
  node: CodeFlowNode;
  callSites: CodeFlowRange[];
}

export interface CodeFlowCallersResponse {
  callers: CodeFlowCaller[];
  partial?: boolean;
  message?: string;
}

export interface CodeFlowReference {
  uri: string;
  relativePath: string;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  language?: CodeFlowLanguage;
}

export interface CodeFlowReferencesResponse {
  references: CodeFlowReference[];
  partial?: boolean;
  message?: string;
}

export interface CodeFlowSymbolLocation {
  workspaceId: string;
  uri: string;
  relativePath: string;
  name: string;
  qualifiedName: string;
  ownerName?: string;
  kind: CodeFlowSymbolKind;
  language?: CodeFlowLanguage;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
}

export interface CodeFlowManualRelationship {
  id: string;
  from: CodeFlowSymbolLocation;
  to: CodeFlowSymbolLocation;
  label: 'manual';
  createdAt: string;
}

export interface CodeFlowManualRelationshipsResponse {
  relationships: CodeFlowManualRelationship[];
}

export const DEFAULT_CODE_FLOW_FILTERS: CodeFlowFilters = {
  workspace: true,
  external: false,
  sdk: false,
  generated: false,
};

export interface CodeFlowLimits {
  activeSessions: number;
  uniqueNodes: number;
  edges: number;
  visibleOccurrences: number;
  maxDepth: number;
  callsPerBatch: number;
  providerConcurrency: number;
  providerQueue: number;
  expansionCacheEntries: number;
  sourceCacheEntries: number;
  cacheBudgetBytes: number;
  historyEntries: number;
  searchResults: number;
  directoryEntries: number;
  documentSymbols: number;
  incomingCalls: number;
  referenceResults: number;
  searchDebounceMs: number;
  queryTimeoutMs: number;
}

export const CODE_FLOW_LIMITS: CodeFlowLimits = {
  activeSessions: 1,
  uniqueNodes: 300,
  edges: 1000,
  visibleOccurrences: 500,
  maxDepth: 20,
  callsPerBatch: 50,
  providerConcurrency: 2,
  providerQueue: 20,
  expansionCacheEntries: 100,
  sourceCacheEntries: 50,
  cacheBudgetBytes: 8 * 1024 * 1024,
  historyEntries: 50,
  searchResults: 50,
  directoryEntries: 500,
  documentSymbols: 500,
  incomingCalls: 50,
  referenceResults: 50,
  searchDebounceMs: 350,
  queryTimeoutMs: 15_000,
};

export const CODE_FLOW_MAX_SOURCE_BYTES = 256 * 1024;
