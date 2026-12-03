import {
  CODE_FLOW_LIMITS,
  DEFAULT_CODE_FLOW_FILTERS,
  type CodeFlowLanguage,
  type CodeFlowLimits,
  type CodeFlowContext,
  type CodeFlowContextSymbol,
  type CodeFlowEdge,
  type CodeFlowFilters,
  type CodeFlowImplementationResponse,
  type CodeFlowNode,
  type CodeFlowOccurrence,
  type CodeFlowPatch,
  type CodeFlowRange,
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
  CodeFlowTimeoutError,
  CodeFlowUnresolvedError,
} from '../../domain/errors';
import type { LanguageProviderAdapter, ProviderCall, ProviderSymbol } from './ports';
import { CodeFlowDiagnostics } from './diagnostics';
import { LruCache } from './lruCache';
import { unwrapProviderOutcome } from './providerOutcome';
import { RequestScheduler } from './requestScheduler';
import { SourceCodeService } from './sourceCodeService';

interface InternalNode extends CodeFlowNode {
  provider: ProviderSymbol;
}

interface InternalSession {
  id: string;
  workspaceId: string;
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
  languageGenerations: Map<CodeFlowLanguage, number>;
}

export interface FlowEngineOptions {
  limits?: CodeFlowLimits;
  idFactory?: (prefix: string) => string;
  scheduler?: RequestScheduler;
  source?: SourceCodeService;
  diagnostics?: CodeFlowDiagnostics;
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
  readonly diagnostics: CodeFlowDiagnostics;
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
    this.diagnostics = options.diagnostics ?? new CodeFlowDiagnostics();
    this.outgoingCache = new LruCache({
      maxEntries: this.limits.expansionCacheEntries,
      maxBytes: this.limits.cacheBudgetBytes / 2,
      sizeOf: (value) => estimateSize(value),
      onEvict: (key) => this.recordCacheEviction('outgoing', key),
    });
    this.implementationCache = new LruCache({
      maxEntries: this.limits.expansionCacheEntries,
      maxBytes: this.limits.cacheBudgetBytes / 4,
      sizeOf: (value) => estimateSize(value),
      onEvict: (key) => this.recordCacheEviction('implementations', key),
    });
    this.sourceCache = new LruCache({
      maxEntries: this.limits.sourceCacheEntries,
      maxBytes: this.limits.cacheBudgetBytes / 4,
      sizeOf: (value) => estimateSize(value),
      onEvict: (key) => this.recordCacheEviction('source', key),
    });
  }

  async start(
    symbol: ProviderSymbol,
    workspaceName: string,
    workspaceId = workspaceName,
    traceId?: string,
  ): Promise<CodeFlowStartResult> {
    for (const session of [...this.sessions.values()]) {
      this.disposeSession(session.id);
    }
    const sessionId = this.idFactory('flow');
    const generation = 1;
    const root = this.createNode(sessionId, workspaceId, generation, symbol);
    const rootOccurrence = this.createOccurrence(sessionId, root.id, null, null, 0, 0);
    const session: InternalSession = {
      id: sessionId,
      workspaceId,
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
      languageGenerations: new Map([[root.language, 1]]),
    };
    this.sessions.set(sessionId, session);
    this.currentSessionId = sessionId;
    this.diagnostics.record({
      type: 'session.created',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation,
      operation: 'start',
      symbolId: root.id,
      language: root.language,
    });
    await this.expand(sessionId, rootOccurrence.id, traceId);
    const view = this.getSession(sessionId);
    return {
      sessionId,
      workspaceId,
      workspaceName,
      generation: view.generation,
      ...(traceId ? { traceId } : {}),
      rootNodeId: view.rootNodeId,
      rootOccurrenceId: view.rootOccurrenceId,
      nodes: view.nodes,
      occurrences: view.occurrences,
      edges: view.edges,
      filters: view.filters,
      status: view.status,
    };
  }

  async expand(
    sessionId: string,
    occurrenceId: string,
    traceId?: string,
  ): Promise<CodeFlowPatch> {
    const key = `${sessionId}:${occurrenceId}`;
    const existing = this.expansions.get(key);
    if (existing) {
      return existing;
    }
    const promise = this.expandInternal(sessionId, occurrenceId, traceId);
    this.expansions.set(key, promise);
    void promise
      .catch(() => undefined)
      .finally(() => this.expansions.delete(key));
    return promise;
  }

  select(sessionId: string, occurrenceId: string, traceId?: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    const occurrence = this.requireOccurrence(session, occurrenceId);
    session.selectedOccurrenceId = occurrenceId;
    this.diagnostics.record({
      type: 'node.selected',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: occurrence.nodeId,
      operation: 'select',
    });
    return this.patch(session, { selectedOccurrenceId: occurrenceId, ...(traceId ? { traceId } : {}) });
  }

  collapse(sessionId: string, occurrenceId: string, traceId?: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    const occurrence = this.requireOccurrence(session, occurrenceId);
    occurrence.collapsed = true;
    this.diagnostics.record({
      type: 'node.collapsed',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: occurrence.nodeId,
      operation: 'collapse',
    });
    return this.patch(session, {
      updatedOccurrences: [occurrence],
      ...(traceId ? { traceId } : {}),
    });
  }

  discardBranch(
    sessionId: string,
    occurrenceId: string,
    traceId?: string,
  ): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    const occurrence = this.requireOccurrence(session, occurrenceId);
    if (occurrence.id === session.rootOccurrenceId) {
      throw new CodeFlowLimitError('the root branch cannot be discarded');
    }
    const fallbackOccurrenceId = occurrence.parentOccurrenceId ?? session.rootOccurrenceId;
    const removedOccurrenceIds = this.removeSubtree(session, occurrence.id, true);
    const removed = new Set(removedOccurrenceIds);
    const removedNodeIds = this.releaseUnreferencedNodes(session);
    const removedEdgeIds = this.releaseUnreferencedEdges(session);
    if (
      session.selectedOccurrenceId &&
      (!session.occurrences.has(session.selectedOccurrenceId) ||
        removed.has(session.selectedOccurrenceId))
    ) {
      session.selectedOccurrenceId = session.occurrences.has(fallbackOccurrenceId)
        ? fallbackOccurrenceId
        : session.rootOccurrenceId;
    }
    this.diagnostics.record({
      type: 'branch.discarded',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: occurrence.nodeId,
      operation: 'discard',
      resultCount: removedOccurrenceIds.length,
    });
    return this.patch(session, {
      removedOccurrenceIds,
      removedNodeIds,
      removedEdgeIds,
      selectedOccurrenceId: session.selectedOccurrenceId,
      ...(traceId ? { traceId } : {}),
    });
  }

  applyFilters(sessionId: string, filters: CodeFlowFilters): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    session.filters = { ...filters };
    return this.patch(session, { filters: session.filters });
  }

  async findCallers(
    sessionId: string,
    nodeId: string,
    traceId?: string,
  ): Promise<{
    callers: Array<{ node: CodeFlowNode; callSites: CodeFlowRange[] }>;
    partial?: boolean;
    message?: string;
  }> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    const started = Date.now();
    this.diagnostics.record({
      type: 'calls.requested',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: node.id,
      operation: 'incomingCalls',
    });
    const outcome = unwrapProviderOutcome(
      await this.scheduler.run(`incoming:${sessionId}:${node.id}:${session.generation}`, () =>
        this.adapter.incomingCalls(node.provider),
      ),
      'incoming calls',
    );
    const unique = new Map<string, { node: CodeFlowNode; callSites: CodeFlowRange[] }>();
    for (const call of outcome.value) {
      const key = symbolKey(call.symbol, session.workspaceId);
      const existing = unique.get(key);
      if (existing) {
        existing.callSites.push(...call.callSites);
      } else {
        const caller =
          session.nodes.get(key) ?? this.createNode(session.id, session.workspaceId, session.generation, call.symbol);
        unique.set(key, {
          node: this.nodeDto(caller),
          callSites: [...call.callSites],
        });
      }
    }
    const callers = [...unique.values()].slice(0, this.limits.incomingCalls);
    this.diagnostics.record({
      type: 'calls.received',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: node.id,
      operation: 'incomingCalls',
      durationMs: Date.now() - started,
      resultCount: callers.length,
    });
    return {
      callers,
      ...(outcome.partial ? { partial: true } : {}),
      ...(outcome.message ? { message: outcome.message } : {}),
    };
  }

  async loadSource(
    sessionId: string,
    nodeId: string,
    traceId?: string,
    refresh = false,
  ): Promise<CodeFlowSource> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    const key = this.cacheKey(session, node, 'source');
    if (refresh) {
      this.sourceCache.delete(key);
    }
    const started = Date.now();
    const cached = this.sourceCache.get(key);
    this.diagnostics.record({
      type: 'source.requested',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: node.id,
      operation: 'source',
      cache: cached ? 'hit' : 'miss',
    });
    if (cached) {
      if (cached.documentVersion !== undefined) {
        node.documentVersion = cached.documentVersion;
      }
      return cached;
    }
    const source = await this.source.load(this.nodeDto(node), node.provider);
    if (source.documentVersion !== undefined) {
      node.documentVersion = source.documentVersion;
    }
    if (source.resolvedRange) {
      node.range = source.resolvedRange;
    }
    if (source.unavailable) {
      this.diagnostics.record({
        type: 'source.range.invalid',
        ...(traceId ? { traceId } : {}),
        sessionId,
        generation: session.generation,
        symbolId: node.id,
        operation: 'source',
        message: source.unavailable,
        errorCategory: 'source-unavailable',
      });
    } else {
      this.diagnostics.record({
        type: 'source.resolved',
        ...(traceId ? { traceId } : {}),
        sessionId,
        generation: session.generation,
        symbolId: node.id,
        operation: 'source',
        durationMs: Date.now() - started,
        resultCount: source.text.length,
      });
    }
    this.sourceCache.set(key, source);
    return source;
  }

  async loadContext(sessionId: string, nodeId: string): Promise<CodeFlowContext> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    const symbols = unwrapProviderOutcome(
      await this.adapter.documentSymbols(node.uri),
      'document symbols',
    ).value;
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
    traceId?: string,
  ): Promise<CodeFlowImplementationResponse> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    const key = this.cacheKey(session, node, 'impl');
    const cached = this.implementationCache.get(key);
    this.diagnostics.record({
      type: 'implementations.requested',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: node.id,
      operation: 'implementations',
      cache: cached ? 'hit' : 'miss',
    });
    const started = Date.now();
    const symbols =
      cached ??
      unwrapProviderOutcome(
        await this.scheduler.run(`implementations:${key}`, () =>
          this.adapter.implementations(node.uri, {
            line: node.selectionRange.startLine,
            character: node.selectionRange.startCharacter,
          }),
        ),
        'implementations',
      ).value;
    if (!cached) {
      this.implementationCache.set(key, symbols);
    }
    const unique = new Map<string, ProviderSymbol>();
    for (const symbol of symbols) {
      unique.set(symbolKey(symbol, session.workspaceId), symbol);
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
    this.diagnostics.record({
      type: 'implementations.received',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: node.id,
      operation: 'implementations',
      durationMs: Date.now() - started,
      resultCount: candidates.length,
    });
    return { candidates, edges };
  }

  bindImplementation(
    sessionId: string,
    nodeId: string,
    targetNodeId: string,
    traceId?: string,
  ): CodeFlowPatch {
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
    const parent = this.preferredOccurrence(session, from.id);
    const occurrence = this.ensureOccurrence(
      session,
      parent,
      target.id,
      edge.edge.id,
      false,
      this.nextChildOrder(session, parent.id),
    );
    session.status = { kind: 'ready' };
    return this.patch(session, {
      ...(edge.created ? { addedEdges: [edge.edge] } : {}),
      ...(occurrence.created ? { addedOccurrences: [occurrence.occurrence] } : {}),
      ...(traceId ? { traceId } : {}),
    });
  }

  async refreshNode(sessionId: string, nodeId: string, traceId?: string): Promise<CodeFlowPatch> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    try {
      const fresh = unwrapProviderOutcome(
        await this.adapter.prepare(node.uri, {
          line: node.selectionRange.startLine,
          character: node.selectionRange.startCharacter,
        }),
        'prepare call hierarchy',
      ).value;
      const replacement =
        fresh.find((candidate) => candidate.qualifiedName === node.qualifiedName) ?? fresh[0];
      if (replacement) {
        node.provider = replacement;
        node.range = replacement.range;
        node.selectionRange = replacement.selectionRange;
        node.abstract = replacement.abstract;
        node.locationOnly = replacement.locationOnly;
        node.snapshot = `${session.id}:${session.generation}`;
      }
    } catch {
      // Keep the previous handle; the provider may still answer outgoing calls.
    }
    this.deleteCachesForNode(node);
    node.expansion = 'stale';
    node.callCount = undefined;
    const occurrence = this.preferredOccurrence(session, node.id);
    occurrence.collapsed = false;
    const patch = await this.expandInternal(sessionId, occurrence.id, traceId);
    return {
      ...patch,
      updatedNodes: [...(patch.updatedNodes ?? []), this.nodeDto(node)],
    };
  }

  refreshFlow(sessionId: string, traceId?: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    session.generation += 1;
    const updatedNodes = [...session.nodes.values()].map((node) => {
      node.expansion = 'stale';
      node.snapshot = `${node.id}:${session.generation}`;
      return this.nodeDto(node);
    });
    this.clearCaches();
    session.languageGenerations.clear();
    session.status = {
      kind: 'stale',
      message: 'The analysis is outdated. Refresh a node or start a new flow.',
    };
    this.diagnostics.record({
      type: 'graph.updated',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      operation: 'refreshFlow',
      resultCount: updatedNodes.length,
    });
    return this.patch(session, { updatedNodes, ...(traceId ? { traceId } : {}) });
  }

  invalidate(sessionId: string, uris?: readonly string[], traceId?: string): CodeFlowPatch {
    const session = this.requireSession(sessionId);
    session.generation += 1;
    const affected = uris && uris.length > 0 ? new Set(uris) : undefined;
    const affectedNodes = [...session.nodes.values()].filter(
      (node) => !affected || affected.has(node.uri),
    );
    if (affected) {
      const languages = new Set(affectedNodes.map((node) => node.language));
      for (const language of languages) {
        session.languageGenerations.set(
          language,
          this.languageGeneration(session, language) + 1,
        );
      }
      for (const node of affectedNodes) {
        this.deleteCachesForNode(node);
      }
    } else {
      this.clearCaches();
      session.languageGenerations.clear();
    }
    const updatedNodes = affectedNodes.map((node) => {
      node.expansion = 'stale';
      node.snapshot = `${node.id}:${session.generation}`;
      return this.nodeDto(node);
    });
    session.status = {
      kind: 'stale',
      message: 'Dart source changed. The flow may be outdated.',
    };
    this.diagnostics.record({
      type: 'response.discarded',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      operation: 'invalidate',
      resultCount: updatedNodes.length,
      message: 'Analysis generation advanced; previous responses are stale.',
    });
    return this.patch(session, { updatedNodes, ...(traceId ? { traceId } : {}) });
  }

  async search(query: string): Promise<CodeFlowSearchResponse> {
    if (query.trim().length === 0) {
      return { results: [] };
    }
    const symbols = unwrapProviderOutcome(
      await this.adapter.workspaceSymbols(query.trim()),
      'workspace symbols',
    ).value;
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
        ...(symbol.language ? { language: symbol.language } : {}),
        range: symbol.range,
        selectionRange: symbol.selectionRange,
      })),
    };
  }

  async openEntry(
    uri: string,
    position: { line: number; character: number },
  ): Promise<ProviderSymbol> {
    const symbols = unwrapProviderOutcome(
      await this.adapter.prepare(uri, position),
      'prepare call hierarchy',
    ).value;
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
      workspaceId: session.workspaceId,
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

  diagnosticsReport(): {
    sessionId?: string;
    nodes: number;
    edges: number;
    occurrences: number;
    activeRequests: number;
    queuedRequests: number;
    caches: {
      outgoing: { entries: number; bytes: number };
      implementations: { entries: number; bytes: number };
      source: { entries: number; bytes: number };
    };
    latestEvent?: ReturnType<CodeFlowDiagnostics['snapshot']>['latestEvent'];
    latestError?: ReturnType<CodeFlowDiagnostics['snapshot']>['latestError'];
  } {
    const session = this.currentSessionId
      ? this.sessions.get(this.currentSessionId)
      : undefined;
    const snapshot = this.diagnostics.snapshot();
    return {
      ...(this.currentSessionId ? { sessionId: this.currentSessionId } : {}),
      nodes: session?.nodes.size ?? 0,
      edges: session?.edges.size ?? 0,
      occurrences: session?.occurrences.size ?? 0,
      activeRequests: this.scheduler.activeCount,
      queuedRequests: this.scheduler.queuedCount,
      caches: {
        outgoing: { entries: this.outgoingCache.size, bytes: this.outgoingCache.bytes },
        implementations: {
          entries: this.implementationCache.size,
          bytes: this.implementationCache.bytes,
        },
        source: { entries: this.sourceCache.size, bytes: this.sourceCache.bytes },
      },
      ...(snapshot.latestEvent ? { latestEvent: snapshot.latestEvent } : {}),
      ...(snapshot.latestError ? { latestError: snapshot.latestError } : {}),
    };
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
    this.diagnostics.clear(sessionId);
    this.diagnostics.record({
      type: 'session.disposed',
      sessionId,
      generation: session.generation,
      operation: 'dispose',
    });
    this.clearCaches();
  }

  dispose(): void {
    for (const sessionId of this.sessions.keys()) {
      this.sessions.delete(sessionId);
      this.diagnostics.clear(sessionId);
    }
    this.currentSessionId = undefined;
    this.expansions.clear();
    this.clearCaches();
    this.diagnostics.clear();
    this.scheduler.dispose();
  }

  async openInEditor(sessionId: string, nodeId: string): Promise<void> {
    const session = this.requireSession(sessionId);
    const node = this.requireNode(session, nodeId);
    await this.adapter.openInEditor(node.uri, node.selectionRange);
  }

  private async expandInternal(
    sessionId: string,
    occurrenceId: string,
    traceId?: string,
  ): Promise<CodeFlowPatch> {
    const session = this.requireSession(sessionId);
    const occurrence = this.requireOccurrence(session, occurrenceId);
    const node = this.requireNode(session, occurrence.nodeId);

    if (occurrence.circular) {
      session.status = {
        kind: 'limit',
        message: 'This reference is circular and cannot be expanded in this path.',
      };
      return this.patch(session, { ...(traceId ? { traceId } : {}) });
    }
    if (occurrence.depth >= this.limits.maxDepth) {
      session.status = {
        kind: 'limit',
        message: `The maximum depth of ${this.limits.maxDepth} was reached.`,
      };
      this.diagnostics.record({
        type: 'graph.limit.reached',
        ...(traceId ? { traceId } : {}),
        sessionId,
        generation: session.generation,
        symbolId: node.id,
        operation: 'expand',
        message: session.status.message,
        errorCategory: 'depth',
      });
      return this.patch(session, { ...(traceId ? { traceId } : {}) });
    }
    if (occurrence.childrenLoaded && node.expansion !== 'stale') {
      return this.patch(session, { ...(traceId ? { traceId } : {}) });
    }

    let removedOccurrenceIds: string[] = [];
    let removedNodeIds: string[] = [];
    let removedEdgeIds: string[] = [];
    if (node.expansion === 'stale' && occurrence.childrenLoaded) {
      removedOccurrenceIds = this.removeSubtree(session, occurrence.id, false);
      removedNodeIds = this.releaseUnreferencedNodes(session);
      removedEdgeIds = this.releaseUnreferencedEdges(session);
      this.repairSelection(session, occurrence.id);
    }

    const cacheKey = this.cacheKey(session, node, 'outgoing');
    const cached = this.outgoingCache.get(cacheKey);
    const started = Date.now();
    this.diagnostics.record({
      type: cached ? 'cache.hit' : 'cache.miss',
      ...(traceId ? { traceId } : {}),
      sessionId,
      generation: session.generation,
      symbolId: node.id,
      operation: 'expand',
      cache: cached ? 'hit' : 'miss',
    });
    if (!cached) {
      this.diagnostics.record({
        type: 'calls.requested',
        ...(traceId ? { traceId } : {}),
        sessionId,
        generation: session.generation,
        symbolId: node.id,
        operation: 'expand',
      });
    }
    node.expansion = 'loading';
    node.expansionMessage = undefined;
    session.status = { kind: 'loading' };
    const result = this.patch(session, {
      updatedNodes: [this.nodeDto(node)],
      removedOccurrenceIds,
      removedNodeIds,
      removedEdgeIds,
      ...(traceId ? { traceId } : {}),
    });
    try {
      const outcome = cached
        ? { value: cached, partial: false as const }
        : unwrapProviderOutcome(
            await this.scheduler.run(
              `outgoing:${sessionId}:${node.id}:${session.generation}`,
              () => this.adapter.outgoingCalls(node.provider),
            ),
            'outgoing calls',
          );
      const calls = outcome.value;
      if (!cached) {
        this.outgoingCache.set(cacheKey, calls);
      }
      const applied = this.applyCalls(session, occurrence, node, calls, traceId);
      if (outcome.partial) {
        applied.status = {
          kind: 'partial',
          message: outcome.message ?? 'The provider returned a partial result.',
        };
      }
      node.callCount = calls.length;
      node.expansion = 'loaded';
      occurrence.childrenLoaded = true;
      occurrence.collapsed = false;
      this.diagnostics.record({
        type: 'calls.received',
        ...(traceId ? { traceId } : {}),
        sessionId,
        generation: session.generation,
        symbolId: node.id,
        operation: 'expand',
        durationMs: Date.now() - started,
        resultCount: calls.length,
      });
      this.diagnostics.record({
        type: 'graph.updated',
        ...(traceId ? { traceId } : {}),
        sessionId,
        generation: session.generation,
        symbolId: node.id,
        operation: 'expand',
        durationMs: Date.now() - started,
        resultCount: applied.addedOccurrences.length,
      });
      return this.patch(session, {
        addedNodes: applied.addedNodes,
        updatedNodes: [...(result.updatedNodes ?? []), ...applied.updatedNodes, this.nodeDto(node)],
        addedEdges: applied.addedEdges,
        addedOccurrences: applied.addedOccurrences,
        updatedOccurrences: [occurrence],
        removedOccurrenceIds,
        removedNodeIds,
        removedEdgeIds,
        status: applied.status ?? { kind: 'ready' },
        ...(traceId ? { traceId } : {}),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not load direct calls.';
      const errorCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code: unknown }).code)
          : undefined;
      const unresolved =
        error instanceof CodeFlowUnresolvedError ||
        errorCode === 'CodeFlowUnresolved' ||
        (error instanceof Error && error.name === 'CodeFlowUnresolved');
      const timeout =
        error instanceof CodeFlowTimeoutError ||
        errorCode === 'CodeFlowTimeout' ||
        (error instanceof Error && error.name === 'CodeFlowTimeout');
      node.expansion = unresolved ? 'unavailable' : 'error';
      node.expansionMessage = message;
      session.status = {
        kind: timeout ? 'timeout' : unresolved ? 'unresolved' : 'error',
        message,
      };
      this.diagnostics.record({
        type: timeout ? 'request.timed_out' : 'request.failed',
        ...(traceId ? { traceId } : {}),
        sessionId,
        generation: session.generation,
        symbolId: node.id,
        operation: 'expand',
        durationMs: Date.now() - started,
        message,
        errorCategory: timeout ? 'timeout' : unresolved ? 'unresolved' : 'provider-error',
      });
      return this.patch(session, {
        updatedNodes: [this.nodeDto(node)],
        removedOccurrenceIds,
        removedNodeIds,
        removedEdgeIds,
        status: session.status,
        ...(traceId ? { traceId } : {}),
      });
    }
  }

  private applyCalls(
    session: InternalSession,
    occurrence: CodeFlowOccurrence,
    node: InternalNode,
    calls: ProviderCall[],
    traceId?: string,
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

    for (const [index, call] of calls.entries()) {
      const targetId = symbolKey(call.symbol, session.workspaceId);
      const existingNode = session.nodes.get(targetId);
      const edgeId = `edge:calls:${node.id}:${targetId}`;
      const occurrenceKey = `${occurrence.id}|${edgeId}|${targetId}`;
      const needsNode = !existingNode;
      const needsEdge = !session.edges.has(edgeId);
      const needsOccurrence = !session.occurrenceIndex.has(occurrenceKey);
      if (
        (needsNode && session.nodes.size >= this.limits.uniqueNodes) ||
        (needsEdge && session.edges.size >= this.limits.edges) ||
        (needsOccurrence && session.occurrences.size >= this.limits.visibleOccurrences)
      ) {
        const limit = needsNode
          ? 'nodes'
          : needsEdge
            ? 'edges'
            : 'occurrences';
        const limitValue =
          limit === 'nodes'
            ? this.limits.uniqueNodes
            : limit === 'edges'
              ? this.limits.edges
              : this.limits.visibleOccurrences;
        status = {
          kind: 'limit',
          message: `The session reached the ${limitValue}-${limit} limit. The loaded result is partial.`,
          limit,
        };
        this.diagnostics.record({
          type: 'graph.limit.reached',
          ...(traceId ? { traceId } : {}),
          sessionId: session.id,
          generation: session.generation,
          symbolId: node.id,
          operation: 'expand',
          message: status.message,
          errorCategory: limit,
        });
        break;
      }
      const target = existingNode ?? this.createNode(session.id, session.workspaceId, session.generation, call.symbol);
      if (!existingNode) {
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
        addedEdges.push(edgeResult.edge);
      }
      const circular = ancestors.has(target.id);
      const childResult = this.ensureOccurrence(
        session,
        occurrence,
        target.id,
        edgeResult.edge.id,
        circular,
        index,
      );
      if (childResult.created) {
        addedOccurrences.push(childResult.occurrence);
        if (circular) {
          this.diagnostics.record({
            type: 'cycle.detected',
            ...(traceId ? { traceId } : {}),
            sessionId: session.id,
            generation: session.generation,
            symbolId: target.id,
            operation: 'expand',
          });
        }
      }
    }

    session.status = status ?? { kind: 'ready' };
    return { addedNodes, updatedNodes, addedEdges, addedOccurrences, ...(status ? { status } : {}) };
  }

  private ensureNode(session: InternalSession, symbol: ProviderSymbol): InternalNode {
    const key = symbolKey(symbol, session.workspaceId);
    const existing = session.nodes.get(key);
    if (existing) {
      return existing;
    }
    if (session.nodes.size >= this.limits.uniqueNodes) {
      throw new CodeFlowLimitError(`the ${this.limits.uniqueNodes}-node limit`);
    }
    const node = this.createNode(session.id, session.workspaceId, session.generation, symbol);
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
    order = this.nextChildOrder(session, parent.id),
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
      order,
      circular,
    );
    session.occurrences.set(occurrence.id, occurrence);
    session.occurrenceIndex.set(key, occurrence.id);
    return { occurrence, created: true };
  }

  private createNode(
    sessionId: string,
    workspaceId: string,
    generation: number,
    symbol: ProviderSymbol,
  ): InternalNode {
    return {
      id: symbolKey(symbol, workspaceId),
      sessionId,
      workspaceId,
      name: symbol.name,
      qualifiedName: symbol.qualifiedName,
      ...(symbol.ownerName ? { ownerName: symbol.ownerName } : {}),
      kind: symbol.kind,
      uri: symbol.uri,
      relativePath: symbol.relativePath,
      language: symbol.language ?? 'dart',
      range: symbol.range,
      selectionRange: symbol.selectionRange,
      snapshot: `${sessionId}:${generation}`,
      external: symbol.external,
      sdk: symbol.sdk,
      generated: symbol.generated,
      ...(symbol.abstract !== undefined ? { abstract: symbol.abstract } : {}),
      ...(symbol.locationOnly ? { locationOnly: true } : {}),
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
    order: number,
    circular = false,
  ): CodeFlowOccurrence {
    return {
      id: this.idFactory('occ'),
      sessionId,
      nodeId,
      parentOccurrenceId,
      edgeId,
      depth,
      order,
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
    const removedSet = new Set(removed);
    for (const [key, value] of session.occurrenceIndex) {
      if (removedSet.has(value)) {
        session.occurrenceIndex.delete(key);
      }
    }
    return removed;
  }

  private releaseUnreferencedNodes(session: InternalSession): string[] {
    const referenced = new Set(
      [...session.occurrences.values()].map((entry) => entry.nodeId),
    );
    const removed: string[] = [];
    for (const [nodeId] of session.nodes) {
      if (!referenced.has(nodeId)) {
        session.nodes.delete(nodeId);
        removed.push(nodeId);
      }
    }
    return removed;
  }

  private releaseUnreferencedEdges(session: InternalSession): string[] {
    const referenced = new Set(
      [...session.occurrences.values()]
        .map((entry) => entry.edgeId)
        .filter((edgeId): edgeId is string => edgeId !== null),
    );
    const removed: string[] = [];
    for (const [edgeId] of session.edges) {
      if (!referenced.has(edgeId)) {
        session.edges.delete(edgeId);
        removed.push(edgeId);
      }
    }
    return removed;
  }

  private repairSelection(session: InternalSession, fallbackOccurrenceId: string): void {
    if (
      session.selectedOccurrenceId &&
      session.occurrences.has(session.selectedOccurrenceId)
    ) {
      return;
    }
    session.selectedOccurrenceId = session.occurrences.has(fallbackOccurrenceId)
      ? fallbackOccurrenceId
      : session.rootOccurrenceId;
  }

  private nextChildOrder(session: InternalSession, parentOccurrenceId: string): number {
    let next = 0;
    for (const occurrence of session.occurrences.values()) {
      if (occurrence.parentOccurrenceId === parentOccurrenceId) {
        next = Math.max(next, occurrence.order + 1);
      }
    }
    return next;
  }

  private recordCacheEviction(cache: string, key: unknown): void {
    this.diagnostics.record({
      type: 'cache.evicted',
      operation: 'cache',
      cache: 'evicted',
      message: `${cache}:${String(key)}`,
    });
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

  private languageGeneration(
    session: InternalSession,
    language: CodeFlowLanguage,
  ): number {
    return session.languageGenerations.get(language) ?? 1;
  }

  private cacheKey(
    session: InternalSession,
    node: InternalNode,
    kind: 'outgoing' | 'impl' | 'source',
  ): string {
    return [
      kind,
      session.workspaceId,
      node.language,
      this.languageGeneration(session, node.language),
      node.id,
    ].join(':');
  }

  private deleteCachesForNode(node: InternalNode): void {
    const suffix = `:${node.id}`;
    this.outgoingCache.deleteWhere((key) => key.endsWith(suffix));
    this.implementationCache.deleteWhere((key) => key.endsWith(suffix));
    this.sourceCache.deleteWhere((key) => key.endsWith(suffix));
  }
}

export function symbolKey(symbol: ProviderSymbol, workspaceId = ''): string {
  const declaration = symbol.selectionRange ?? symbol.range;
  return [
    workspaceId,
    normalizeUri(symbol.uri),
    symbol.kind,
    declaration.startLine,
    declaration.startCharacter,
    declaration.endLine,
    declaration.endCharacter,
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
