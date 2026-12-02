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
    if (!(await this.adapter.isDartDocument(uri))) {
      throw new CodeFlowUnavailableError('Code Flow supports Dart files only.');
    }
    return this.adapter.prepare(uri, position);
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
