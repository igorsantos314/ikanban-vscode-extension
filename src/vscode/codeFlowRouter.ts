import type { CodeFlowService } from '../application/codeflow/codeFlowService';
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
    >,
    private readonly host: CodeFlowRouterHost = {},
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
      return createErrorResponse(
        request.requestId,
        'DuplicateRequest',
        'This request is already being processed.',
      );
    }
    this.inFlight.add(request.requestId);
    try {
      const data = await this.dispatch(request);
      return createSuccessResponse(request.requestId, data);
    } catch (error) {
      this.host.log?.(`Code Flow request ${request.type} failed`, error);
      const mapped = toProtocolError(error);
      return createErrorResponse(request.requestId, mapped.code, mapped.message);
    } finally {
      this.inFlight.delete(request.requestId);
    }
  }

  private async dispatch(request: ProtocolRequest): Promise<unknown> {
    switch (request.type) {
      case 'codeflow/startFlow':
        return this.service.start(request.payload.uri, request.payload.position);
      case 'codeflow/searchSymbols':
        return this.service.search(request.payload.query);
      case 'codeflow/expandNode':
        return this.service.expand(request.payload.sessionId, request.payload.occurrenceId);
      case 'codeflow/collapseNode':
        return this.service.collapse(request.payload.sessionId, request.payload.occurrenceId);
      case 'codeflow/discardBranch':
        return this.service.discard(request.payload.sessionId, request.payload.occurrenceId);
      case 'codeflow/getSourceCode':
        return this.service.loadSource(request.payload.sessionId, request.payload.nodeId);
      case 'codeflow/getContext':
        return this.service.loadContext(request.payload.sessionId, request.payload.nodeId);
      case 'codeflow/findImplementations':
        return this.service.findImplementations(
          request.payload.sessionId,
          request.payload.nodeId,
        );
      case 'codeflow/bindImplementation':
        return this.service.bindImplementation(
          request.payload.sessionId,
          request.payload.nodeId,
          request.payload.targetNodeId,
        );
      case 'codeflow/refreshNode':
        return this.service.refreshNode(request.payload.sessionId, request.payload.nodeId);
      case 'codeflow/refreshFlow':
        return this.service.refreshFlow(request.payload.sessionId);
      case 'codeflow/openInEditor':
        await this.service.openInEditor(request.payload.sessionId, request.payload.nodeId);
        return { opened: true };
      case 'codeflow/disposeSession':
        this.service.disposeSession(request.payload.sessionId);
        return { disposed: true };
      default:
        throw new Error(`Unsupported Code Flow request: ${request.type}`);
    }
  }
}

export function isCodeFlowRequest(
  request: ProtocolRequest,
): request is Extract<ProtocolRequest, { type: `codeflow/${string}` }> {
  return request.type.startsWith('codeflow/');
}
