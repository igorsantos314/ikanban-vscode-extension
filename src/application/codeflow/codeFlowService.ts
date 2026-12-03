import {
  CODE_FLOW_LIMITS,
  type CodeFlowContext,
  type CodeFlowDocumentSymbol,
  type CodeFlowDocumentSymbolsResponse,
  type CodeFlowFilters,
  type CodeFlowImplementationResponse,
  type CodeFlowLanguage,
  type CodeFlowNode,
  type CodeFlowPatch,
  type CodeFlowRange,
  type CodeFlowReferencesResponse,
  type CodeFlowSearchResponse,
  type CodeFlowSource,
  type CodeFlowStartResult,
  type CodeFlowCallersResponse,
} from '../../shared/codeflow';
import type { CodeFlowDiagnosticSink } from './diagnostics';
import type { CodeFlowDiagnosticsSnapshot } from '../../shared/codeflowDiagnostics';
import { CodeFlowUnavailableError } from '../../domain/errors';
import { findEnclosingSymbol } from './entryResolution';
import { CodeFlowDiagnostics } from './diagnostics';
import { FlowEngine, symbolKey } from './flowEngine';
import type { LanguageProviderAdapter, ProviderSymbol } from './ports';
import { unwrapProviderOutcome } from './providerOutcome';
import { SourceCodeService } from './sourceCodeService';

export class CodeFlowService {
  readonly engine: FlowEngine;
  readonly diagnostics: CodeFlowDiagnostics;

  get activeSessionId(): string | undefined {
    return this.engine.activeSessionId;
  }

  constructor(
    private readonly adapter: LanguageProviderAdapter,
    private readonly workspaceName = 'workspace',
    engine?: FlowEngine,
    private readonly workspaceId = workspaceName,
  ) {
    this.engine = engine ?? new FlowEngine(adapter);
    this.diagnostics = this.engine.diagnostics;
    this.adapter.attachDiagnostics?.(this.diagnostics);
  }

  async resolveEntry(
    uri: string,
    position: { line: number; character: number },
  ): Promise<ProviderSymbol[]> {
    const language = await this.adapter.languageForUri(uri);
    if (!language) {
      throw new CodeFlowUnavailableError(
        'Code Flow supports Dart, TypeScript, TSX, JavaScript and JSX files.',
      );
    }
    const label = languageLabel(language);

    let direct: ProviderSymbol[] = [];
    try {
      direct = unwrapProviderOutcome(
        await this.adapter.prepare(uri, position),
        'prepare call hierarchy',
      ).value;
    } catch (error) {
      if (error instanceof CodeFlowUnavailableError) {
        throw error;
      }
      throw new CodeFlowUnavailableError(
        `${label} analysis could not resolve this position. Wait for analysis to finish, or use Open Code Flow Explorer to search for a symbol.`,
      );
    }
    if (direct.length > 0) {
      return direct;
    }

    let enclosing: ProviderSymbol | undefined;
    try {
      const symbols = unwrapProviderOutcome(
        await this.adapter.documentSymbols(uri),
        'document symbols',
      ).value;
      enclosing = findEnclosingSymbol(symbols, position);
    } catch {
      enclosing = undefined;
    }
    if (!enclosing) {
      throw new CodeFlowUnavailableError(
        `Place the cursor inside a ${label} function or method, or use Open Code Flow Explorer to search by name.`,
      );
    }

    let retried: ProviderSymbol[] = [];
    try {
      retried = unwrapProviderOutcome(
        await this.adapter.prepare(uri, {
          line: enclosing.selectionRange.startLine,
          character: enclosing.selectionRange.startCharacter,
        }),
        'prepare call hierarchy',
      ).value;
    } catch {
      retried = [];
    }
    if (retried.length > 0) {
      return retried;
    }
    throw new CodeFlowUnavailableError(
      `${label} analysis found the enclosing symbol but returned no call hierarchy. Wait for analysis to finish, then retry or use Open Code Flow Explorer to search.`,
    );
  }

  async start(
    uri: string,
    position: { line: number; character: number },
    traceId?: string,
  ): Promise<CodeFlowStartResult> {
    const candidates = await this.resolveEntry(uri, position);
    const root = candidates[0];
    if (!root) {
      throw new CodeFlowUnavailableError(
        'No function or method could be resolved at this position.',
      );
    }
    return this.engine.start(root, this.workspaceName, this.workspaceId, traceId);
  }

  async startFromSymbol(symbol: ProviderSymbol, traceId?: string): Promise<CodeFlowStartResult> {
    return this.engine.start(symbol, this.workspaceName, this.workspaceId, traceId);
  }

  expand(sessionId: string, occurrenceId: string, traceId?: string): Promise<CodeFlowPatch> {
    return this.engine.expand(sessionId, occurrenceId, traceId);
  }

  collapse(sessionId: string, occurrenceId: string, traceId?: string): CodeFlowPatch {
    return this.engine.collapse(sessionId, occurrenceId, traceId);
  }

  discard(sessionId: string, occurrenceId: string, traceId?: string): CodeFlowPatch {
    return this.engine.discardBranch(sessionId, occurrenceId, traceId);
  }

  select(sessionId: string, occurrenceId: string, traceId?: string): CodeFlowPatch {
    return this.engine.select(sessionId, occurrenceId, traceId);
  }

  filters(sessionId: string, filters: CodeFlowFilters): CodeFlowPatch {
    return this.engine.applyFilters(sessionId, filters);
  }

  loadSource(
    sessionId: string,
    nodeId: string,
    traceId?: string,
    refresh = false,
  ): Promise<CodeFlowSource> {
    return this.engine.loadSource(sessionId, nodeId, traceId, refresh);
  }

  loadContext(sessionId: string, nodeId: string): Promise<CodeFlowContext> {
    return this.engine.loadContext(sessionId, nodeId);
  }

  findCallers(
    sessionId: string,
    nodeId: string,
    traceId?: string,
  ): Promise<CodeFlowCallersResponse> {
    return this.engine.findCallers(sessionId, nodeId, traceId);
  }

  async findCallersAt(
    uri: string,
    position: { line: number; character: number },
  ): Promise<CodeFlowCallersResponse> {
    const language = await this.adapter.languageForUri(uri);
    if (!language) {
      throw new CodeFlowUnavailableError('This document language is not supported.');
    }
    const symbol = unwrapProviderOutcome(
      await this.adapter.prepare(uri, position),
      'prepare call hierarchy',
    ).value[0];
    if (!symbol) {
      throw new CodeFlowUnavailableError(
        'No function or method could be resolved at this position.',
      );
    }
    const outcome = unwrapProviderOutcome(
      await this.adapter.incomingCalls(symbol),
      'incoming calls',
    );
    const seen = new Set<string>();
    const callers = [];
    for (const call of outcome.value) {
      const key = symbolKey(call.symbol, this.workspaceId);
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      callers.push({
        node: this.symbolToNode(call.symbol),
        callSites: call.callSites,
      });
    }
    return {
      callers: callers.slice(0, CODE_FLOW_LIMITS.incomingCalls),
      ...(outcome.partial ? { partial: true } : {}),
      ...(outcome.message ? { message: outcome.message } : {}),
    };
  }

  async findReferences(
    uri: string,
    position: { line: number; character: number },
  ): Promise<CodeFlowReferencesResponse> {
    const language = await this.adapter.languageForUri(uri);
    if (!language) {
      throw new CodeFlowUnavailableError('This document language is not supported.');
    }
    const outcome = unwrapProviderOutcome(
      await this.adapter.references(uri, position),
      'references',
    );
    return {
      references: outcome.value.slice(0, CODE_FLOW_LIMITS.referenceResults).map((reference) => ({
        uri: reference.uri,
        relativePath: this.adapter.relativePath(reference.uri),
        range: reference.range,
        selectionRange: reference.selectionRange,
        ...(reference.language ? { language: reference.language } : {}),
      })),
      ...(outcome.partial ? { partial: true } : {}),
      ...(outcome.message ? { message: outcome.message } : {}),
    };
  }

  async documentSymbols(uri: string): Promise<CodeFlowDocumentSymbolsResponse> {
    const language = await this.adapter.languageForUri(uri);
    if (!language) {
      throw new CodeFlowUnavailableError('This document language is not supported.');
    }
    const outcome = unwrapProviderOutcome(
      await this.adapter.documentSymbols(uri),
      'document symbols',
    );
    const limited = outcome.value.slice(0, CODE_FLOW_LIMITS.documentSymbols);
    const entries: CodeFlowDocumentSymbol[] = limited.map((symbol) => ({
      id: symbolKey(symbol, this.workspaceId),
      uri: symbol.uri,
      relativePath: symbol.relativePath,
      name: symbol.name,
      qualifiedName: symbol.qualifiedName,
      ...(symbol.ownerName ? { ownerName: symbol.ownerName } : {}),
      kind: symbol.kind,
      ...(symbol.language ? { language: symbol.language } : {}),
      range: symbol.range,
      selectionRange: symbol.selectionRange,
      depth: 0,
      callHierarchy: 'unknown',
    }));
    for (const entry of entries) {
      const parent = findParentSymbol(entries, entry);
      if (parent) {
        entry.parentId = parent.id;
        entry.depth = parent.depth + 1;
      }
    }
    return {
      uri,
      relativePath: this.adapter.relativePath(uri),
      language,
      symbols: entries,
      ...(outcome.partial || limited.length < outcome.value.length
        ? { partial: true, message: 'The document symbol result was limited.' }
        : {}),
    };
  }

  async previewSource(
    uri: string,
    range: CodeFlowRange,
    selectionRange: CodeFlowRange,
    language?: CodeFlowLanguage,
  ): Promise<CodeFlowSource> {
    const resolvedLanguage = language ?? (await this.adapter.languageForUri(uri));
    if (!resolvedLanguage) {
      throw new CodeFlowUnavailableError('This document language is not supported.');
    }
    const name = basename(uri);
    const node: CodeFlowNode = {
      id: `preview:${symbolKey({
        name,
        qualifiedName: name,
        kind: 'unknown',
        uri,
        relativePath: this.adapter.relativePath(uri),
        range,
        selectionRange,
        external: false,
        sdk: false,
        generated: false,
      }, this.workspaceId)}`,
      sessionId: 'preview',
      workspaceId: this.workspaceId,
      name,
      qualifiedName: name,
      kind: 'unknown',
      uri,
      relativePath: this.adapter.relativePath(uri),
      language: resolvedLanguage,
      range,
      selectionRange,
      snapshot: 'preview',
      external: false,
      sdk: false,
      generated: false,
      expansion: 'notLoaded',
    };
    return new SourceCodeService(this.adapter).load(node);
  }

  private symbolToNode(symbol: ProviderSymbol): CodeFlowNode {
    return {
      id: symbolKey(symbol, this.workspaceId),
      sessionId: 'preview',
      workspaceId: this.workspaceId,
      name: symbol.name,
      qualifiedName: symbol.qualifiedName,
      ...(symbol.ownerName ? { ownerName: symbol.ownerName } : {}),
      kind: symbol.kind,
      uri: symbol.uri,
      relativePath: symbol.relativePath,
      language: symbol.language ?? 'dart',
      range: symbol.range,
      selectionRange: symbol.selectionRange,
      snapshot: 'preview',
      external: symbol.external,
      sdk: symbol.sdk,
      generated: symbol.generated,
      ...(symbol.abstract !== undefined ? { abstract: symbol.abstract } : {}),
      ...(symbol.locationOnly ? { locationOnly: true } : {}),
      expansion: 'notLoaded',
    };
  }

  findImplementations(
    sessionId: string,
    nodeId: string,
    traceId?: string,
  ): Promise<CodeFlowImplementationResponse> {
    return this.engine.findImplementations(sessionId, nodeId, traceId);
  }

  bindImplementation(
    sessionId: string,
    nodeId: string,
    targetNodeId: string,
    traceId?: string,
  ): CodeFlowPatch {
    return this.engine.bindImplementation(sessionId, nodeId, targetNodeId, traceId);
  }

  refreshNode(sessionId: string, nodeId: string, traceId?: string): Promise<CodeFlowPatch> {
    return this.engine.refreshNode(sessionId, nodeId, traceId);
  }

  refreshFlow(sessionId: string, traceId?: string): CodeFlowPatch {
    return this.engine.refreshFlow(sessionId, traceId);
  }

  invalidate(sessionId: string, uris?: readonly string[], traceId?: string): CodeFlowPatch {
    return this.engine.invalidate(sessionId, uris, traceId);
  }

  search(query: string): Promise<CodeFlowSearchResponse> {
    return this.engine.search(query);
  }

  openInEditor(sessionId: string, nodeId: string): Promise<void> {
    return this.engine.openInEditor(sessionId, nodeId);
  }

  openLocation(uri: string, range: CodeFlowRange): Promise<void> {
    return this.adapter.openInEditor(uri, range);
  }

  attachDiagnosticsSink(sink: CodeFlowDiagnosticSink | undefined): void {
    this.diagnostics.setSink(sink);
  }

  diagnosticsSnapshot(): CodeFlowDiagnosticsSnapshot {
    return this.diagnostics.snapshot();
  }

  diagnosticsReport(): ReturnType<FlowEngine['diagnosticsReport']> {
    return this.engine.diagnosticsReport();
  }

  renderCompleted(
    sessionId: string,
    generation: number,
    traceId: string,
    visibleOccurrenceCount: number,
  ): { recorded: true } {
    this.diagnostics.record({
      type: 'webview.render.completed',
      traceId,
      sessionId,
      generation,
      operation: 'render',
      resultCount: visibleOccurrenceCount,
    });
    return { recorded: true };
  }

  disposeSession(sessionId: string): void {
    this.engine.disposeSession(sessionId);
  }

  reset(): void {
    this.engine.reset();
  }

  dispose(): void {
    this.engine.dispose();
  }

  async isSupportedDocument(uri: string): Promise<boolean> {
    return this.adapter.isSupportedDocument(uri);
  }

  async languageForUri(uri: string): Promise<CodeFlowLanguage | undefined> {
    return this.adapter.languageForUri(uri);
  }
}

function basename(uri: string): string {
  const path = uri.split(/[?#]/)[0] ?? uri;
  return path.split('/').pop()?.replace(/\.[^.]+$/, '') || path;
}

function findParentSymbol(
  entries: readonly CodeFlowDocumentSymbol[],
  entry: CodeFlowDocumentSymbol,
): CodeFlowDocumentSymbol | undefined {
  let best: CodeFlowDocumentSymbol | undefined;
  let bestArea = Number.POSITIVE_INFINITY;
  for (const candidate of entries) {
    if (candidate.id === entry.id) {
      continue;
    }
    if (!rangeContains(candidate.range, entry.range)) {
      continue;
    }
    const area = rangeArea(candidate.range);
    if (area < bestArea) {
      best = candidate;
      bestArea = area;
    }
  }
  return best;
}

function rangeContains(outer: CodeFlowRange, inner: CodeFlowRange): boolean {
  const afterStart =
    inner.startLine > outer.startLine ||
    (inner.startLine === outer.startLine && inner.startCharacter >= outer.startCharacter);
  const beforeEnd =
    inner.endLine < outer.endLine ||
    (inner.endLine === outer.endLine && inner.endCharacter <= outer.endCharacter);
  return afterStart && beforeEnd;
}

function rangeArea(range: CodeFlowRange): number {
  return (
    (range.endLine - range.startLine) * 100000 +
    (range.endCharacter - range.startCharacter)
  );
}

function languageLabel(language: CodeFlowLanguage): string {
  switch (language) {
    case 'dart':
      return 'Dart';
    case 'typescript':
      return 'TypeScript';
    case 'typescriptreact':
      return 'TypeScript React';
    case 'javascript':
      return 'JavaScript';
    case 'javascriptreact':
      return 'JavaScript React';
  }
}
