import type { OpenSpecService } from '../application/openspec/openspecService';
import type { OpenSpecIndex } from '../shared/openspec';
import {
  createErrorResponse,
  createSuccessResponse,
  type ParsedProtocolRequest,
  type ProtocolRequest,
  type ProtocolResponse,
} from '../shared/protocol';
import { toProtocolError } from './errorMapper';

export interface OpenSpecRouterHost {
  post(message: ProtocolResponse): void | Promise<void>;
  canMutate?(): boolean;
  log?(message: string, error?: unknown): void;
  publishIndex?(index: OpenSpecIndex): void;
}

export class OpenSpecMessageRouter {
  private readonly inFlight = new Set<string>();

  constructor(
    private readonly service: Pick<
      OpenSpecService,
      'loadProject' | 'loadElement' | 'compare' | 'loadReviews' | 'updateReview'
    >,
    private readonly host: OpenSpecRouterHost,
  ) {}

  async handle(parsed: ParsedProtocolRequest): Promise<void> {
    const response = await this.handleParsed(parsed);
    await this.host.post(response);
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
    if (!isOpenSpecRequest(request)) {
      return createErrorResponse(
        request.requestId,
        'InvalidRequest',
        `The request "${request.type}" is not an OpenSpec request.`,
      );
    }
    if (this.inFlight.has(request.requestId)) {
      return createErrorResponse(
        request.requestId,
        'DuplicateRequest',
        'This request is already being processed.',
      );
    }
    if (request.type === 'openspec/review/update' && this.host.canMutate?.() === false) {
      return createErrorResponse(
        request.requestId,
        'WorkspaceNotTrusted',
        'iKanban requires a trusted workspace to save OpenSpec review state.',
      );
    }

    this.inFlight.add(request.requestId);
    try {
      const data = await this.dispatch(request);
      if (isIndex(data)) {
        this.host.publishIndex?.(data);
      }
      return createSuccessResponse(request.requestId, data);
    } catch (error) {
      this.host.log?.(`Request ${request.type} failed`, error);
      const mapped = toProtocolError(error);
      return createErrorResponse(request.requestId, mapped.code, mapped.message);
    } finally {
      this.inFlight.delete(request.requestId);
    }
  }

  private async dispatch(request: ProtocolRequest): Promise<unknown> {
    switch (request.type) {
      case 'openspec/load':
        return this.service.loadProject();
      case 'openspec/element':
        return this.service.loadElement(request.payload.key);
      case 'openspec/compare':
        return this.service.compare(
          request.payload.capabilityPath,
          request.payload.requirementKey,
        );
      case 'openspec/review/load':
        return { records: await this.service.loadReviews() };
      case 'openspec/review/update':
        return this.service.updateReview(request.payload);
      default:
        throw new Error(`Unsupported OpenSpec request: ${request.type}`);
    }
  }
}

export function isOpenSpecRequest(
  request: ProtocolRequest,
): request is Extract<ProtocolRequest, { type: `openspec/${string}` }> {
  return request.type.startsWith('openspec/');
}

function isIndex(value: unknown): value is OpenSpecIndex {
  return (
    typeof value === 'object' &&
    value !== null &&
    'found' in value &&
    'counts' in value &&
    'search' in value
  );
}
