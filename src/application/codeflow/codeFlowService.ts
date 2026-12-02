import type {
  CodeFlowContext,
  CodeFlowFilters,
  CodeFlowImplementationResponse,
  CodeFlowPatch,
  CodeFlowSearchResponse,
  CodeFlowSource,
  CodeFlowStartResult,
} from '../../shared/codeflow';
import { CodeFlowUnavailableError } from '../../domain/errors';
import { findEnclosingSymbol } from './entryResolution';
import { FlowEngine } from './flowEngine';
import type { LanguageProviderAdapter, ProviderSymbol } from './ports';

export class CodeFlowService {
  readonly engine: FlowEngine;

  get activeSessionId(): string | undefined {
    return this.engine.activeSessionId;
  }

  constructor(
    private readonly adapter: LanguageProviderAdapter,
    private readonly workspaceName = 'workspace',
    engine?: FlowEngine,
  ) {
    this.engine = engine ?? new FlowEngine(adapter);
  }

  async resolveEntry(
    uri: string,
    position: { line: number; character: number },
  ): Promise<ProviderSymbol[]> {
    const looksDart = /\.dart(?:$|\?)/i.test(uri);
    if (looksDart && !(await this.adapter.isAvailable())) {
      throw new CodeFlowUnavailableError(
        'The Dart extension is unavailable. Install it, then use Open Code Flow Explorer to search for a symbol.',
      );
    }
    if (!(await this.adapter.isDartDocument(uri))) {
      throw new CodeFlowUnavailableError('Code Flow supports Dart files only.');
    }
    if (!(await this.adapter.isAvailable())) {
      throw new CodeFlowUnavailableError(
        'The Dart extension is unavailable. Install it, then use Open Code Flow Explorer to search for a symbol.',
      );
    }

    let direct: ProviderSymbol[] = [];
    try {
      direct = await this.adapter.prepare(uri, position);
    } catch {
      throw new CodeFlowUnavailableError(
        'Dart analysis could not resolve this position. Wait for analysis to finish, or use Open Code Flow Explorer to search for a symbol.',
      );
    }
    if (direct.length > 0) {
      return direct;
    }

    let enclosing: ProviderSymbol | undefined;
    try {
      const symbols = await this.adapter.documentSymbols(uri);
      enclosing = findEnclosingSymbol(symbols, position);
    } catch {
      enclosing = undefined;
    }
    if (!enclosing) {
      throw new CodeFlowUnavailableError(
        'Place the cursor inside a Dart function or method, or use Open Code Flow Explorer to search by name.',
      );
    }

    let retried: ProviderSymbol[] = [];
    try {
      retried = await this.adapter.prepare(uri, {
        line: enclosing.selectionRange.startLine,
        character: enclosing.selectionRange.startCharacter,
      });
    } catch {
      retried = [];
    }
    if (retried.length > 0) {
      return retried;
    }
    throw new CodeFlowUnavailableError(
      'Dart analysis found the enclosing symbol but returned no call hierarchy. Wait for analysis to finish, then retry or use Open Code Flow Explorer to search.',
    );
  }

  async start(
    uri: string,
    position: { line: number; character: number },
  ): Promise<CodeFlowStartResult> {
    const candidates = await this.resolveEntry(uri, position);
    const root = candidates[0];
    if (!root) {
      throw new CodeFlowUnavailableError(
        'No Dart function or method could be resolved at this position.',
      );
    }
    return this.engine.start(root, this.workspaceName);
  }

  async startFromSymbol(symbol: ProviderSymbol): Promise<CodeFlowStartResult> {
    return this.engine.start(symbol, this.workspaceName);
  }

  expand(sessionId: string, occurrenceId: string): Promise<CodeFlowPatch> {
    return this.engine.expand(sessionId, occurrenceId);
  }

  collapse(sessionId: string, occurrenceId: string): CodeFlowPatch {
    return this.engine.collapse(sessionId, occurrenceId);
  }

  discard(sessionId: string, occurrenceId: string): CodeFlowPatch {
    return this.engine.discardBranch(sessionId, occurrenceId);
  }

  select(sessionId: string, occurrenceId: string): CodeFlowPatch {
    return this.engine.select(sessionId, occurrenceId);
  }

  filters(sessionId: string, filters: CodeFlowFilters): CodeFlowPatch {
    return this.engine.applyFilters(sessionId, filters);
  }

  loadSource(sessionId: string, nodeId: string): Promise<CodeFlowSource> {
    return this.engine.loadSource(sessionId, nodeId);
  }

  loadContext(sessionId: string, nodeId: string): Promise<CodeFlowContext> {
    return this.engine.loadContext(sessionId, nodeId);
  }

  findImplementations(
    sessionId: string,
    nodeId: string,
  ): Promise<CodeFlowImplementationResponse> {
    return this.engine.findImplementations(sessionId, nodeId);
  }

  bindImplementation(sessionId: string, nodeId: string, targetNodeId: string): CodeFlowPatch {
    return this.engine.bindImplementation(sessionId, nodeId, targetNodeId);
  }

  refreshNode(sessionId: string, nodeId: string): Promise<CodeFlowPatch> {
    return this.engine.refreshNode(sessionId, nodeId);
  }

  refreshFlow(sessionId: string): CodeFlowPatch {
    return this.engine.refreshFlow(sessionId);
  }

  invalidate(sessionId: string, uris?: readonly string[]): CodeFlowPatch {
    return this.engine.invalidate(sessionId, uris);
  }

  search(query: string): Promise<CodeFlowSearchResponse> {
    return this.engine.search(query);
  }

  openInEditor(sessionId: string, nodeId: string): Promise<void> {
    return this.engine.openInEditor(sessionId, nodeId);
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

  async isDartDocument(uri: string): Promise<boolean> {
    return this.adapter.isDartDocument(uri);
  }
}
