import type { CodeFlowService } from '../application/codeflow/codeFlowService';
import type { CodeFlowSymbolLocation } from '../shared/codeflow';
import type { CodeFlowWorkspaceRegistry } from './codeFlowWorkspaceRegistry';
import {
  createErrorResponse,
  createSuccessResponse,
  type ParsedProtocolRequest,
  type ProtocolRequest,
  type ProtocolResponse,
} from '../shared/protocol';
import { toProtocolError } from './errorMapper';

export interface CodeFlowRouterHost {
  post?(message: ProtocolResponse): void | Promise<void>;
  log?(message: string, error?: unknown): void;
}

export class CodeFlowRouter {
  private readonly inFlight = new Set<string>();

  constructor(
    private readonly service: Pick<
      CodeFlowService,
      | 'start'
      | 'search'
      | 'expand'
      | 'collapse'
      | 'discard'
      | 'loadSource'
      | 'loadContext'
      | 'findImplementations'
      | 'bindImplementation'
      | 'refreshNode'
      | 'refreshFlow'
      | 'openInEditor'
      | 'disposeSession'
      | 'renderCompleted'
      | 'diagnostics'
      | 'documentSymbols'
      | 'previewSource'
      | 'findCallers'
      | 'findCallersAt'
      | 'findReferences'
      | 'openLocation'
    >,
    private readonly host: CodeFlowRouterHost = {},
    private readonly workspaces?: CodeFlowWorkspaceRegistry,
  ) {}

  async handle(parsed: ParsedProtocolRequest): Promise<ProtocolResponse> {
    const response = await this.handleParsed(parsed);
    await this.host.post?.(response);
    return response;
  }

  async handleParsed(parsed: ParsedProtocolRequest): Promise<ProtocolResponse> {
    if (!parsed.ok) {
      return createErrorResponse(
        parsed.requestId ?? 'unknown',
        'InvalidRequest',
        parsed.message || 'The message is not a valid iKanban request.',
      );
    }
    return this.handleRequest(parsed.request);
  }

  async handleRequest(request: ProtocolRequest): Promise<ProtocolResponse> {
    if (!isCodeFlowRequest(request)) {
      return createErrorResponse(
        request.requestId,
        'InvalidRequest',
        `The request "${request.type}" is not a Code Flow request.`,
      );
    }
    if (this.inFlight.has(request.requestId)) {
      this.service.diagnostics.record({
        type: 'response.discarded',
        traceId: request.requestId,
        operation: request.type,
        message: 'Duplicate request identifier is already in flight.',
      });
      return createErrorResponse(
        request.requestId,
        'DuplicateRequest',
        'This request is already being processed.',
      );
    }
    this.inFlight.add(request.requestId);
    const started = Date.now();
    this.service.diagnostics.record({
      type: 'request.started',
      traceId: request.requestId,
      operation: request.type,
    });
    try {
      const data = await this.dispatch(request);
      this.service.diagnostics.record({
        type: 'request.completed',
        traceId: request.requestId,
        operation: request.type,
        durationMs: Date.now() - started,
      });
      return createSuccessResponse(request.requestId, data);
    } catch (error) {
      this.host.log?.(`Code Flow request ${request.type} failed`, error);
      const mapped = toProtocolError(error);
      this.service.diagnostics.record({
        type: 'request.failed',
        traceId: request.requestId,
        operation: request.type,
        durationMs: Date.now() - started,
        message: mapped.message,
        errorCategory: mapped.code,
      });
      return createErrorResponse(request.requestId, mapped.code, mapped.message);
    } finally {
      this.inFlight.delete(request.requestId);
    }
  }

  private async dispatch(request: ProtocolRequest): Promise<unknown> {
    const traceId = request.requestId;
    switch (request.type) {
      case 'codeflow/startFlow': {
        if (this.workspaces) {
          const folder = this.workspaces.workspaceForUri(request.payload.uri);
          const requested = request.payload.workspaceId;
          if (
            !folder ||
            (requested !== undefined && folder.uri.toString() !== requested)
          ) {
            throw new Error('The document is outside the authorized workspace.');
          }
        }
        const service =
          this.workspaces?.serviceForWorkspace(request.payload.workspaceId) ??
          this.service;
        const result = await service.start(
          request.payload.uri,
          request.payload.position,
          traceId,
        );
        this.workspaces?.rememberSession(result.sessionId, request.payload.workspaceId);
        return result;
      }
      case 'codeflow/searchSymbols':
        return this.service.search(request.payload.query);
      case 'codeflow/expandNode': {
        const service = this.sessionService(request.payload.sessionId);
        return service.expand(request.payload.sessionId, request.payload.occurrenceId, traceId);
      }
      case 'codeflow/collapseNode': {
        const service = this.sessionService(request.payload.sessionId);
        return service.collapse(request.payload.sessionId, request.payload.occurrenceId, traceId);
      }
      case 'codeflow/discardBranch': {
        const service = this.sessionService(request.payload.sessionId);
        return service.discard(request.payload.sessionId, request.payload.occurrenceId, traceId);
      }
      case 'codeflow/getSourceCode': {
        const service = this.sessionService(request.payload.sessionId);
        return service.loadSource(
          request.payload.sessionId,
          request.payload.nodeId,
          traceId,
          request.payload.refresh ?? false,
        );
      }
      case 'codeflow/getContext': {
        const service = this.sessionService(request.payload.sessionId);
        return service.loadContext(request.payload.sessionId, request.payload.nodeId);
      }
      case 'codeflow/findImplementations': {
        const service = this.sessionService(request.payload.sessionId);
        return service.findImplementations(
          request.payload.sessionId,
          request.payload.nodeId,
          traceId,
        );
      }
      case 'codeflow/bindImplementation': {
        const service = this.sessionService(request.payload.sessionId);
        return service.bindImplementation(
          request.payload.sessionId,
          request.payload.nodeId,
          request.payload.targetNodeId,
          traceId,
        );
      }
      case 'codeflow/refreshNode': {
        const service = this.sessionService(request.payload.sessionId);
        return service.refreshNode(request.payload.sessionId, request.payload.nodeId, traceId);
      }
      case 'codeflow/refreshFlow': {
        const service = this.sessionService(request.payload.sessionId);
        return service.refreshFlow(request.payload.sessionId, traceId);
      }
      case 'codeflow/openInEditor': {
        const service = this.sessionService(request.payload.sessionId);
        await service.openInEditor(request.payload.sessionId, request.payload.nodeId);
        return { opened: true };
      }
      case 'codeflow/disposeSession': {
        const service = this.sessionService(request.payload.sessionId);
        service.disposeSession(request.payload.sessionId);
        return { disposed: true };
      }
      case 'codeflow/renderCompleted': {
        const service = this.sessionService(request.payload.sessionId);
        return service.renderCompleted(
          request.payload.sessionId,
          request.payload.generation,
          request.payload.traceId,
          request.payload.visibleOccurrenceCount,
        );
      }
      case 'codeflow/bindManualRelation': {
        const registry = this.requireWorkspaces();
        for (const location of [request.payload.from, request.payload.to]) {
          const folder = registry.workspaceForUri(location.uri);
          if (!folder || folder.uri.toString() !== location.workspaceId) {
            throw new Error('The document is outside the authorized workspace.');
          }
        }
        return registry.manualRelationships.bind(
          request.payload.from as CodeFlowSymbolLocation,
          request.payload.to as CodeFlowSymbolLocation,
        );
      }
      case 'codeflow/listManualRelations':
        return {
          relationships: this.requireWorkspaces().manualRelationships.list(),
        };
      case 'codeflow/removeManualRelation':
        return {
          removed: this.requireWorkspaces().manualRelationships.remove(
            request.payload.id,
          ),
        };
      case 'codeflow/openLocation': {
        const service = this.workspaceService(
          undefined,
          request.payload.uri,
        );
        await service.openLocation(request.payload.uri, request.payload.range);
        return { opened: true };
      }
      case 'codeflow/listWorkspaces':
        return { workspaces: this.workspaces?.workspaces() ?? [] };
      case 'codeflow/listDirectory':
        return this.requireWorkspaces().project.listDirectory(
          request.payload.workspaceId,
          request.payload.relativePath,
        );
      case 'codeflow/refreshDirectory':
        return this.requireWorkspaces().project.listDirectory(
          request.payload.workspaceId,
          request.payload.relativePath,
          true,
        );
      case 'codeflow/searchFiles':
        return this.requireWorkspaces().project.searchFiles(
          request.payload.workspaceId,
          request.payload.query,
        );
      case 'codeflow/getDocumentSymbols': {
        const service = this.workspaceService(
          request.payload.workspaceId,
          request.payload.uri,
        );
        return service.documentSymbols(request.payload.uri);
      }
      case 'codeflow/getSourcePreview': {
        const service = this.workspaceService(
          request.payload.workspaceId,
          request.payload.uri,
        );
        return service.previewSource(
          request.payload.uri,
          request.payload.range,
          request.payload.selectionRange,
        );
      }
      case 'codeflow/findCallers': {
        const service = this.sessionService(request.payload.sessionId);
        return service.findCallers(
          request.payload.sessionId,
          request.payload.nodeId,
          traceId,
        );
      }
      case 'codeflow/findCallersAt': {
        const service = this.workspaceService(
          request.payload.workspaceId,
          request.payload.uri,
        );
        return service.findCallersAt(
          request.payload.uri,
          request.payload.position,
        );
      }
      case 'codeflow/findReferences': {
        const service = this.workspaceService(
          request.payload.workspaceId,
          request.payload.uri,
        );
        return service.findReferences(
          request.payload.uri,
          request.payload.position,
        );
      }
      default:
        throw new Error(`Unsupported Code Flow request: ${request.type}`);
    }
  }

  private sessionService(sessionId: string): Pick<
    CodeFlowService,
    | 'expand'
    | 'collapse'
    | 'discard'
    | 'loadSource'
    | 'loadContext'
    | 'findImplementations'
    | 'bindImplementation'
    | 'refreshNode'
    | 'refreshFlow'
    | 'openInEditor'
    | 'disposeSession'
    | 'renderCompleted'
    | 'diagnostics'
    | 'findCallers'
  > {
    return this.workspaces?.serviceForSession(sessionId) ?? this.service;
  }

  private workspaceService(
    workspaceId: string | undefined,
    uri: string,
  ): Pick<
    CodeFlowService,
    | 'documentSymbols'
    | 'previewSource'
    | 'findCallersAt'
    | 'findReferences'
    | 'openLocation'
  > {
    if (workspaceId) {
      const folder = this.requireWorkspaces().workspaceForUri(uri);
      if (!folder || folder.uri.toString() !== workspaceId) {
        throw new Error('The document is outside the authorized workspace.');
      }
      return this.requireWorkspaces().serviceForWorkspace(workspaceId);
    }
    const folder = this.requireWorkspaces().workspaceForUri(uri);
    if (!folder) {
      throw new Error('The document is outside the authorized workspace.');
    }
    return this.requireWorkspaces().serviceForWorkspace(folder.uri.toString());
  }

  private requireWorkspaces(): CodeFlowWorkspaceRegistry {
    if (!this.workspaces) {
      throw new Error('The Code Flow project explorer is not available in this panel.');
    }
    return this.workspaces;
  }
}

export function isCodeFlowRequest(
  request: ProtocolRequest,
): request is Extract<ProtocolRequest, { type: `codeflow/${string}` }> {
  return request.type.startsWith('codeflow/');
}
