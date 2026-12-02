import {
  CODE_FLOW_LIMITS,
  DEFAULT_CODE_FLOW_FILTERS,
  type CodeFlowLimits,
  type CodeFlowContext,
  type CodeFlowContextSymbol,
  type CodeFlowEdge,
  type CodeFlowFilters,
  type CodeFlowImplementationResponse,
  type CodeFlowNode,
  type CodeFlowOccurrence,
  type CodeFlowPatch,
  type CodeFlowSearchResponse,
  type CodeFlowSessionView,
  type CodeFlowSource,
  type CodeFlowStartResult,
  type CodeFlowStatus,
} from '../../shared/codeflow';
import {
  CodeFlowLimitError,
  CodeFlowStaleSessionError,
  CodeFlowSymbolNotFoundError,
} from '../../domain/errors';
import type { LanguageProviderAdapter, ProviderCall, ProviderSymbol } from './ports';
import { LruCache } from './lruCache';
import { RequestScheduler } from './requestScheduler';
import { SourceCodeService } from './sourceCodeService';

interface InternalNode extends CodeFlowNode {
  provider: ProviderSymbol;
}

interface InternalSession {
  id: string;
  workspaceName: string;
  generation: number;
  rootNodeId: string;
  rootOccurrenceId: string;
  selectedOccurrenceId?: string;
  nodes: Map<string, InternalNode>;
  occurrences: Map<string, CodeFlowOccurrence>;
  occurrenceIndex: Map<string, string>;
  edges: Map<string, CodeFlowEdge>;
  filters: CodeFlowFilters;
  status: CodeFlowStatus;
}

export interface FlowEngineOptions {
  limits?: CodeFlowLimits;
  idFactory?: (prefix: string) => string;
  scheduler?: RequestScheduler;
  source?: SourceCodeService;
}

let fallbackCounter = 0;

function defaultId(prefix: string): string {
  fallbackCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${fallbackCounter}`;
}

export class FlowEngine {
  private readonly sessions = new Map<string, InternalSession>();
  private currentSessionId: string | undefined;
  private readonly expansions = new Map<string, Promise<CodeFlowPatch>>();
  private readonly adapter: LanguageProviderAdapter;
  private readonly limits: CodeFlowLimits;
  private readonly idFactory: (prefix: string) => string;
  private readonly scheduler: RequestScheduler;
  private readonly source: SourceCodeService;
  private readonly outgoingCache: LruCache<string, ProviderCall[]>;
  private readonly implementationCache: LruCache<string, ProviderSymbol[]>;
  private readonly sourceCache: LruCache<string, CodeFlowSource>;

  constructor(adapter: LanguageProviderAdapter, options: FlowEngineOptions = {}) {
    this.adapter = adapter;
    this.limits = options.limits ?? CODE_FLOW_LIMITS;
    this.idFactory = options.idFactory ?? defaultId;
    this.scheduler =
      options.scheduler ??
      new RequestScheduler({
        concurrency: this.limits.providerConcurrency,
        queueLimit: this.limits.providerQueue,
        timeoutMs: this.limits.queryTimeoutMs,
      });
    this.source = options.source ?? new SourceCodeService(adapter);
    this.outgoingCache = new LruCache({
      maxEntries: this.limits.expansionCacheEntries,
      maxBytes: this.limits.cacheBudgetBytes / 2,
      sizeOf: (value) => estimateSize(value),
    });
    this.implementationCache = new LruCache({
      maxEntries: this.limits.expansionCacheEntries,
      maxBytes: this.limits.cacheBudgetBytes / 4,
      sizeOf: (value) => estimateSize(value),
    });
    this.sourceCache = new LruCache({
      maxEntries: this.limits.sourceCacheEntries,
      maxBytes: this.limits.cacheBudgetBytes / 4,
      sizeOf: (value) => estimateSize(value),
    });
  }

  async start(symbol: ProviderSymbol, workspaceName: string): Promise<CodeFlowStartResult> {
    for (const session of [...this.sessions.values()]) {
      this.disposeSession(session.id);
    }
    const sessionId = this.idFactory('flow');
    const generation = 1;
    const root = this.createNode(sessionId, generation, symbol);
    const rootOccurrence = this.createOccurrence(sessionId, root.id, null, null, 0);
    const session: InternalSession = {
      id: sessionId,
      workspaceName,
      generation,
      rootNodeId: root.id,
      rootOccurrenceId: rootOccurrence.id,
      selectedOccurrenceId: rootOccurrence.id,
      nodes: new Map([[root.id, root]]),
      occurrences: new Map([[rootOccurrence.id, rootOccurrence]]),
      occurrenceIndex: new Map(),
      edges: new Map(),
      filters: { ...DEFAULT_CODE_FLOW_FILTERS },
      status: { kind: 'ready' },
    };
    this.sessions.set(sessionId, session);
    this.currentSessionId = sessionId;
    await this.expand(sessionId, rootOccurrence.id);
    const view = this.getSession(sessionId);
    return {
      sessionId,
      workspaceName,
      generation: view.generation,
      rootNodeId: view.rootNodeId,
      rootOccurrenceId: view.rootOccurrenceId,
      nodes: view.nodes,
      occurrences: view.occurrences,
      edges: view.edges,
      filters: view.filters,
      status: view.status,
    };
  }

  async expand(sessionId: string, occurrenceId: string): Promise<CodeFlowPatch> {
    const key = `${sessionId}:${occurrenceId}`;
    const existing = this.expansions.get(key);
    if (existing) {
      return existing;
    }
    const promise = this.expandInternal(sessionId, occurrenceId);
    this.expansions.set(key, promise);
    void promise
      .catch(() => undefined)
      .finally(() => this.expansions.delete(key));
    return promise;
  }

  select(sessionId: string, occurrenceId: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    this.requireOccurrence(session, occurrenceId);
    session.selectedOccurrenceId = occurrenceId;
    return this.patch(session, { selectedOccurrenceId: occurrenceId });
  }

  collapse(sessionId: string, occurrenceId: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    const occurrence = this.requireOccurrence(session, occurrenceId);
    occurrence.collapsed = true;
    return this.patch(session, { updatedOccurrences: [occurrence] });
  }

  discardBranch(sessionId: string, occurrenceId: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    const occurrence = this.requireOccurrence(session, occurrenceId);
    if (occurrence.id === session.rootOccurrenceId) {
      throw new CodeFlowLimitError('the root branch cannot be discarded');
    }
    const removedOccurrenceIds = this.removeSubtree(session, occurrence.id, true);
    const referencedNodes = new Set(
      [...session.occurrences.values()].map((entry) => entry.nodeId),
    );
    const removedNodeIds: string[] = [];
    for (const [nodeId] of session.nodes) {
      if (!referencedNodes.has(nodeId)) {
        session.nodes.delete(nodeId);
        removedNodeIds.push(nodeId);
      }
    }
    const referencedEdges = new Set(
      [...session.occurrences.values()]
        .map((entry) => entry.edgeId)
        .filter((edgeId): edgeId is string => edgeId !== null),
    );
    const removedEdgeIds: string[] = [];
    for (const [edgeId] of session.edges) {
      if (!referencedEdges.has(edgeId)) {
        session.edges.delete(edgeId);
        removedEdgeIds.push(edgeId);
      }
    }
    return this.patch(session, {
      removedOccurrenceIds,
      removedNodeIds,
      removedEdgeIds,
      selectedOccurrenceId: session.selectedOccurrenceId,
    });
  }

  applyFilters(sessionId: string, filters: CodeFlowFilters): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    session.filters = { ...filters };
    return this.patch(session, { filters: session.filters });
  }

  async loadSource(sessionId: string, nodeId: string): Promise<CodeFlowSource> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    const key = `source:${session.workspaceName}:${node.id}:${session.generation}`;
    const cached = this.sourceCache.get(key);
    if (cached) {
      return cached;
    }
    const source = await this.source.load(this.nodeDto(node), node.provider);
    this.sourceCache.set(key, source);
    return source;
  }

  async loadContext(sessionId: string, nodeId: string): Promise<CodeFlowContext> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    const symbols = await this.adapter.documentSymbols(node.uri);
    const owner =
      symbols.find(
        (candidate) =>
          candidate.kind === 'class' &&
          (candidate.name === node.ownerName ||
            candidate.qualifiedName === node.ownerName),
      ) ??
      symbols.find(
        (candidate) =>
          candidate.kind === 'class' &&
          containsRange(candidate.range, node.range),
      );
    const constructor = symbols.find(
      (candidate) =>
        candidate.kind === 'constructor' &&
        (!owner || candidate.ownerName === owner.name || candidate.qualifiedName.startsWith(`${owner.name}.`)),
    );
    const fields = symbols
      .filter(
        (candidate) =>
          (candidate.kind === 'field' || candidate.kind === 'property') &&
          (!owner || candidate.ownerName === owner.name),
      )
      .slice(0, 50)
      .map(toContextSymbol);
    return {
      ...(owner ? { owner: toContextSymbol(owner) } : {}),
      ...(constructor ? { constructor: toContextSymbol(constructor) } : {}),
      fields,
    };
  }

  async findImplementations(
    sessionId: string,
    nodeId: string,
  ): Promise<CodeFlowImplementationResponse> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    const key = `impl:${session.workspaceName}:${node.id}:${session.generation}`;
    const cached = this.implementationCache.get(key);
    const symbols =
      cached ??
      (await this.scheduler.run(`implementations:${key}`, () =>
        this.adapter.implementations(node.uri, {
          line: node.selectionRange.startLine,
          character: node.selectionRange.startCharacter,
        }),
      ));
    if (!cached) {
      this.implementationCache.set(key, symbols);
    }
    const unique = new Map<string, ProviderSymbol>();
    for (const symbol of symbols) {
      unique.set(symbolKey(symbol), symbol);
    }
    const kept = [...unique.values()].slice(0, this.limits.uniqueNodes);
    const edges: CodeFlowEdge[] = [];
    const candidates = kept.map((symbol) => {
      const target = this.ensureNode(session, symbol);
      const edge = this.ensureEdge(
        session,
        node.id,
        target.id,
        'implementationCandidate',
        [],
        'implementation provider result',
      );
      if (edge.created) {
        edges.push(edge.edge);
      }
      return { node: this.nodeDto(target) };
    });
    return { candidates, edges };
  }

  bindImplementation(sessionId: string, nodeId: string, targetNodeId: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    const from = this.requireNode(session, nodeId);
    const target = this.requireNode(session, targetNodeId);
    const edge = this.ensureEdge(
      session,
      from.id,
      target.id,
      'manualImplementationBinding',
      [],
      'manual binding selected by the user',
      true,
    );
    const occurrence = this.ensureOccurrence(session, this.preferredOccurrence(session, from.id), target.id, edge.edge.id);
    session.status = { kind: 'ready' };
    return this.patch(session, {
      ...(edge.created ? { addedEdges: [edge.edge] } : {}),
      ...(occurrence.created ? { addedOccurrences: [occurrence.occurrence] } : {}),
    });
  }

  async refreshNode(sessionId: string, nodeId: string): Promise<CodeFlowPatch> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    try {
      const fresh = await this.adapter.prepare(node.uri, {
        line: node.selectionRange.startLine,
        character: node.selectionRange.startCharacter,
      });
      const replacement =
        fresh.find((candidate) => candidate.qualifiedName === node.qualifiedName) ?? fresh[0];
      if (replacement) {
        node.provider = replacement;
        node.range = replacement.range;
        node.selectionRange = replacement.selectionRange;
        node.snapshot = `${session.id}:${session.generation}`;
      }
    } catch {
      // Keep the previous handle; the provider may still answer outgoing calls.
    }
    const occurrence = this.preferredOccurrence(session, node.id);
    const removedOccurrenceIds = this.removeSubtree(session, occurrence.id, false);
    this.outgoingCache.delete(
      `outgoing:${session.workspaceName}:${node.id}:${session.generation}`,
    );
    this.sourceCache.delete(
      `source:${session.workspaceName}:${node.id}:${session.generation}`,
    );
    node.expansion = 'notLoaded';
    node.callCount = undefined;
    occurrence.childrenLoaded = false;
    occurrence.collapsed = false;
    const patch = await this.expandInternal(sessionId, occurrence.id);
    return {
      ...patch,
      removedOccurrenceIds: [
        ...(patch.removedOccurrenceIds ?? []),
        ...removedOccurrenceIds,
      ],
      updatedNodes: [...(patch.updatedNodes ?? []), this.nodeDto(node)],
    };
  }

  refreshFlow(sessionId: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    session.generation += 1;
    const updatedNodes = [...session.nodes.values()].map((node) => {
      node.expansion = 'stale';
      node.snapshot = `${node.id}:${session.generation}`;
      return this.nodeDto(node);
    });
    this.clearCaches();
    session.status = {
      kind: 'stale',
      message: 'The analysis is outdated. Refresh a node or start a new flow.',
    };
    return this.patch(session, { updatedNodes });
  }

  invalidate(sessionId: string, uris?: readonly string[]): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    session.generation += 1;
    this.clearCaches();
    const affected = uris && uris.length > 0 ? new Set(uris) : undefined;
    const updatedNodes = [...session.nodes.values()]
      .filter((node) => !affected || affected.has(node.uri))
      .map((node) => {
        node.expansion = 'stale';
        node.snapshot = `${node.id}:${session.generation}`;
        return this.nodeDto(node);
      });
    session.status = {
      kind: 'stale',
      message: 'Dart source changed. The flow may be outdated.',
    };
    return this.patch(session, { updatedNodes });
  }

  async search(query: string): Promise<CodeFlowSearchResponse> {
    if (query.trim().length === 0) {
      return { results: [] };
    }
    const symbols = await this.adapter.workspaceSymbols(query.trim());
    const unique = new Map<string, ProviderSymbol>();
    for (const symbol of symbols) {
      if (!unique.has(symbolKey(symbol))) {
        unique.set(symbolKey(symbol), symbol);
      }
    }
    return {
      results: [...unique.values()].slice(0, this.limits.searchResults).map((symbol) => ({
        uri: symbol.uri,
        relativePath: symbol.relativePath,
        name: symbol.name,
        ...(symbol.ownerName ? { ownerName: symbol.ownerName } : {}),
        kind: symbol.kind,
        range: symbol.range,
        selectionRange: symbol.selectionRange,
      })),
    };
  }

  async openEntry(
    uri: string,
    position: { line: number; character: number },
  ): Promise<ProviderSymbol> {
    const symbols = await this.adapter.prepare(uri, position);
    const symbol = symbols[0];
    if (!symbol) {
      throw new CodeFlowSymbolNotFoundError();
    }
    return symbol;
  }

  getSession(sessionId: string): CodeFlowSessionView {
    const session = this.requireSession(sessionId);
    return {
      sessionId: session.id,
      workspaceName: session.workspaceName,
      generation: session.generation,
      rootNodeId: session.rootNodeId,
      rootOccurrenceId: session.rootOccurrenceId,
      ...(session.selectedOccurrenceId
        ? { selectedOccurrenceId: session.selectedOccurrenceId }
        : {}),
      nodes: [...session.nodes.values()].map((node) => this.nodeDto(node)),
      occurrences: [...session.occurrences.values()],
      edges: [...session.edges.values()],
      filters: session.filters,
      status: session.status,
    };
  }

  get activeSessionId(): string | undefined {
    return this.currentSessionId;
  }

  reset(): void {
    this.sessions.clear();
    this.currentSessionId = undefined;
    this.expansions.clear();
    this.clearCaches();
  }

  disposeSession(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return;
    }
    this.sessions.delete(sessionId);
    if (this.currentSessionId === sessionId) {
      this.currentSessionId = undefined;
    }
    for (const key of this.expansions.keys()) {
      if (key.startsWith(`${sessionId}:`)) {
        this.expansions.delete(key);
      }
    }
    this.clearCaches();
  }

  dispose(): void {
    for (const sessionId of this.sessions.keys()) {
      this.sessions.delete(sessionId);
    }
    this.currentSessionId = undefined;
    this.expansions.clear();
    this.clearCaches();
    this.scheduler.dispose();
  }

  async openInEditor(sessionId: string, nodeId: string): Promise<void> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    await this.adapter.openInEditor(node.uri, node.selectionRange);
  }

  private async expandInternal(sessionId: string, occurrenceId: string): Promise<CodeFlowPatch> {
    const session = this.requireSession(sessionId);
    const occurrence = this.requireOccurrence(session, occurrenceId);
    const node = this.requireNode(session, occurrence.nodeId);

    if (occurrence.circular) {
      session.status = {
        kind: 'limit',
        message: 'This reference is circular and cannot be expanded in this path.',
      };
      return this.patch(session, {});
    }
    if (occurrence.depth >= this.limits.maxDepth) {
      session.status = {
        kind: 'limit',
        message: `The maximum depth of ${this.limits.maxDepth} was reached.`,
      };
      return this.patch(session, {});
    }
    if (occurrence.childrenLoaded && node.expansion !== 'stale') {
      return this.patch(session, {});
    }

    const cacheKey = `outgoing:${session.workspaceName}:${node.id}:${session.generation}`;
    const cached = this.outgoingCache.get(cacheKey);
    node.expansion = 'loading';
    session.status = { kind: 'loading' };
    const result = this.patch(session, { updatedNodes: [this.nodeDto(node)] });
    try {
      const calls = cached ??
        (await this.scheduler.run(`outgoing:${sessionId}:${node.id}:${session.generation}`, () =>
          this.adapter.outgoingCalls(node.provider),
        ));
      if (!cached) {
        this.outgoingCache.set(cacheKey, calls);
      }
      const applied = this.applyCalls(session, occurrence, node, calls);
      node.callCount = calls.length;
      node.expansion = 'loaded';
      occurrence.childrenLoaded = true;
      return this.patch(session, {
        addedNodes: applied.addedNodes,
        updatedNodes: [...(result.updatedNodes ?? []), ...applied.updatedNodes, this.nodeDto(node)],
        addedEdges: applied.addedEdges,
        addedOccurrences: applied.addedOccurrences,
        updatedOccurrences: [occurrence],
        status: applied.status ?? { kind: 'ready' },
      });
    } catch (error) {
      node.expansion = 'error';
      session.status = {
        kind:
          error instanceof Error && error.name === 'CodeFlowTimeout'
            ? 'timeout'
            : 'error',
        message: error instanceof Error ? error.message : 'Could not load direct calls.',
      };
      return this.patch(session, {
        updatedNodes: [this.nodeDto(node)],
        status: session.status,
      });
    }
  }

  private applyCalls(
    session: InternalSession,
    occurrence: CodeFlowOccurrence,
    node: InternalNode,
    calls: ProviderCall[],
  ): {
    addedNodes: CodeFlowNode[];
    updatedNodes: CodeFlowNode[];
    addedEdges: CodeFlowEdge[];
    addedOccurrences: CodeFlowOccurrence[];
    status?: CodeFlowStatus;
  } {
    const addedNodes: CodeFlowNode[] = [];
    const updatedNodes: CodeFlowNode[] = [];
    const addedEdges: CodeFlowEdge[] = [];
    const addedOccurrences: CodeFlowOccurrence[] = [];
    const ancestors = this.ancestorNodeIds(session, occurrence);
    let status: CodeFlowStatus | undefined;

    for (const call of calls) {
      const existingNode = session.nodes.get(symbolKey(call.symbol));
      let target = existingNode;
      if (!target) {
        if (session.nodes.size >= this.limits.uniqueNodes) {
          status = {
            kind: 'limit',
            message: `The session reached the ${this.limits.uniqueNodes}-node limit.`,
            limit: 'nodes',
          };
          break;
        }
        target = this.createNode(session.id, session.generation, call.symbol);
        session.nodes.set(target.id, target);
        addedNodes.push(this.nodeDto(target));
      }
      const edgeResult = this.ensureEdge(
        session,
        node.id,
        target.id,
        'calls',
        call.callSites,
        'call hierarchy outgoing call',
      );
      if (edgeResult.created) {
        if (session.edges.size > this.limits.edges) {
          session.edges.delete(edgeResult.edge.id);
          if (!existingNode) {
            session.nodes.delete(target.id);
          }
          status = {
            kind: 'limit',
            message: `The session reached the ${this.limits.edges}-edge limit.`,
            limit: 'edges',
          };
          break;
        }
        addedEdges.push(edgeResult.edge);
      }
      const childResult = this.ensureOccurrence(
        session,
        occurrence,
        target.id,
        edgeResult.edge.id,
        ancestors.has(target.id),
      );
      if (childResult.created) {
        if (session.occurrences.size > this.limits.visibleOccurrences) {
          session.occurrences.delete(childResult.occurrence.id);
          status = {
            kind: 'limit',
            message: `The session reached the ${this.limits.visibleOccurrences}-occurrence limit.`,
            limit: 'occurrences',
          };
          break;
        }
        addedOccurrences.push(childResult.occurrence);
      }
    }

    if (status) {
      session.status = status;
    } else {
      session.status = { kind: 'ready' };
    }
    return { addedNodes, updatedNodes, addedEdges, addedOccurrences, ...(status ? { status } : {}) };
  }

  private ensureNode(session: InternalSession, symbol: ProviderSymbol): InternalNode {
    const key = symbolKey(symbol);
    const existing = session.nodes.get(key);
    if (existing) {
      return existing;
    }
    if (session.nodes.size >= this.limits.uniqueNodes) {
      throw new CodeFlowLimitError(`the ${this.limits.uniqueNodes}-node limit`);
    }
    const node = this.createNode(session.id, session.generation, symbol);
    session.nodes.set(node.id, node);
    return node;
  }

  private ensureEdge(
    session: InternalSession,
    fromNodeId: string,
    toNodeId: string,
    kind: CodeFlowEdge['kind'],
    callSites: CodeFlowEdge['callSites'],
    evidence: string,
    manual = false,
  ): { edge: CodeFlowEdge; created: boolean } {
    const id = `edge:${kind}:${fromNodeId}:${toNodeId}`;
    const existing = session.edges.get(id);
    if (existing) {
      const known = new Set(existing.callSites.map(rangeKey));
      for (const range of callSites) {
        if (!known.has(rangeKey(range))) {
          existing.callSites.push(range);
          known.add(rangeKey(range));
        }
      }
      if (manual) {
        existing.manual = true;
      }
      return { edge: existing, created: false };
    }
    const edge: CodeFlowEdge = {
      id,
      sessionId: session.id,
      fromNodeId,
      toNodeId,
      kind,
      callSites: [...callSites],
      evidence,
      manual,
    };
    session.edges.set(id, edge);
    return { edge, created: true };
  }

  private ensureOccurrence(
    session: InternalSession,
    parent: CodeFlowOccurrence,
    nodeId: string,
    edgeId: string,
    circular = false,
  ): { occurrence: CodeFlowOccurrence; created: boolean } {
    const key = `${parent.id}|${edgeId}|${nodeId}`;
    const existingId = session.occurrenceIndex.get(key);
    if (existingId) {
      return { occurrence: session.occurrences.get(existingId)!, created: false };
    }
    const occurrence = this.createOccurrence(
      session.id,
      nodeId,
      parent.id,
      edgeId,
      parent.depth + 1,
      circular,
    );
    session.occurrences.set(occurrence.id, occurrence);
    session.occurrenceIndex.set(key, occurrence.id);
    return { occurrence, created: true };
  }

  private createNode(
    sessionId: string,
    generation: number,
    symbol: ProviderSymbol,
  ): InternalNode {
    return {
      id: symbolKey(symbol),
      sessionId,
      name: symbol.name,
      qualifiedName: symbol.qualifiedName,
      ...(symbol.ownerName ? { ownerName: symbol.ownerName } : {}),
      kind: symbol.kind,
      uri: symbol.uri,
      relativePath: symbol.relativePath,
      language: 'dart',
      range: symbol.range,
      selectionRange: symbol.selectionRange,
      snapshot: `${sessionId}:${generation}`,
      external: symbol.external,
      sdk: symbol.sdk,
      generated: symbol.generated,
      ...(symbol.abstract !== undefined ? { abstract: symbol.abstract } : {}),
      expansion: 'notLoaded',
      provider: symbol,
    };
  }

  private createOccurrence(
    sessionId: string,
    nodeId: string,
    parentOccurrenceId: string | null,
    edgeId: string | null,
    depth: number,
    circular = false,
  ): CodeFlowOccurrence {
    return {
      id: this.idFactory('occ'),
      sessionId,
      nodeId,
      parentOccurrenceId,
      edgeId,
      depth,
      circular,
      collapsed: false,
      childrenLoaded: false,
    };
  }

  private ancestorNodeIds(
    session: InternalSession,
    occurrence: CodeFlowOccurrence,
  ): Set<string> {
    const result = new Set<string>();
    let current: CodeFlowOccurrence | undefined = occurrence;
    while (current) {
      result.add(current.nodeId);
      current = current.parentOccurrenceId
        ? session.occurrences.get(current.parentOccurrenceId)
        : undefined;
    }
    return result;
  }

  private removeSubtree(
    session: InternalSession,
    occurrenceId: string,
    includeSelf = false,
  ): string[] {
    const removed: string[] = [];
    const stack = [occurrenceId];
    while (stack.length > 0) {
      const id = stack.pop()!;
      const occurrence = session.occurrences.get(id);
      if (!occurrence) {
        continue;
      }
      for (const child of session.occurrences.values()) {
        if (child.parentOccurrenceId === id) {
          stack.push(child.id);
        }
      }
      if (includeSelf || id !== occurrenceId) {
        session.occurrences.delete(id);
        removed.push(id);
      }
    }
    if (!includeSelf) {
      const current = session.occurrences.get(occurrenceId);
      if (current) {
        current.childrenLoaded = false;
      }
    }
    for (const [key, value] of session.occurrenceIndex) {
      if (removed.includes(value)) {
        session.occurrenceIndex.delete(key);
      }
    }
    return removed;
  }

  private preferredOccurrence(session: InternalSession, nodeId: string): CodeFlowOccurrence {
    const selected = session.selectedOccurrenceId
      ? session.occurrences.get(session.selectedOccurrenceId)
      : undefined;
    if (selected?.nodeId === nodeId) {
      return selected;
    }
    for (const occurrence of session.occurrences.values()) {
      if (occurrence.nodeId === nodeId) {
        return occurrence;
      }
    }
    throw new CodeFlowStaleSessionError();
  }

  private patch(
    session: InternalSession,
    changes: Omit<CodeFlowPatch, 'sessionId' | 'generation'>,
  ): CodeFlowPatch {
    return {
      sessionId: session.id,
      generation: session.generation,
      ...changes,
      status: changes.status ?? session.status,
    };
  }

  private requireSession(sessionId: string): InternalSession {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new CodeFlowStaleSessionError();
    }
    return session;
  }

  private requireOccurrence(
    session: InternalSession,
    occurrenceId: string,
  ): CodeFlowOccurrence {
    const occurrence = session.occurrences.get(occurrenceId);
    if (!occurrence) {
      throw new CodeFlowSymbolNotFoundError();
    }
    return occurrence;
  }

  private requireNode(session: InternalSession, nodeId: string): InternalNode {
    const node = session.nodes.get(nodeId);
    if (!node) {
      throw new CodeFlowSymbolNotFoundError();
    }
    return node;
  }

  private nodeDto(node: InternalNode): CodeFlowNode {
    const { provider: _provider, ...dto } = node;
    return dto;
  }

  private clearCaches(): void {
    this.outgoingCache.clear();
    this.implementationCache.clear();
    this.sourceCache.clear();
  }
}

export function symbolKey(symbol: ProviderSymbol): string {
  return [
    normalizeUri(symbol.uri),
    symbol.kind,
    symbol.range.startLine,
    symbol.range.startCharacter,
    symbol.qualifiedName,
  ].join('|');
}

export function normalizeUri(uri: string): string {
  return uri.replace(/\\/g, '/');
}

function rangeKey(range: { startLine: number; startCharacter: number; endLine: number; endCharacter: number }): string {
  return `${range.startLine}:${range.startCharacter}-${range.endLine}:${range.endCharacter}`;
}

function containsRange(outer: CodeFlowNode['range'], inner: CodeFlowNode['range']): boolean {
  const afterStart =
    inner.startLine > outer.startLine ||
    (inner.startLine === outer.startLine && inner.startCharacter >= outer.startCharacter);
  const beforeEnd =
    inner.endLine < outer.endLine ||
    (inner.endLine === outer.endLine && inner.endCharacter <= outer.endCharacter);
  return afterStart && beforeEnd;
}

function toContextSymbol(symbol: ProviderSymbol): CodeFlowContextSymbol {
  return {
    name: symbol.name,
    kind: symbol.kind,
    range: symbol.range,
  };
}

function estimateSize(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return 0;
  }
}
