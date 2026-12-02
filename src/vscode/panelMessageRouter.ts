import {
  createErrorResponse,
  parseProtocolRequest,
  type ProtocolResponse,
} from '../shared/protocol';
import type { CodeFlowRouter } from './codeFlowRouter';
import { isCodeFlowRequest } from './codeFlowRouter';
import type { MessageRouter } from './messageRouter';
import { isOpenSpecRequest, type OpenSpecMessageRouter } from './openspecMessageRouter';

export class PanelMessageRouter {
  constructor(
    private readonly board: MessageRouter,
    private readonly openspec: OpenSpecMessageRouter,
    private readonly post: (response: ProtocolResponse) => void | Promise<void>,
    private readonly codeFlow?: CodeFlowRouter,
  ) {}

  async handle(raw: unknown): Promise<ProtocolResponse> {
    const parsed = parseProtocolRequest(raw);
    if (!parsed.ok) {
      const response = createErrorResponse(
        parsed.requestId ?? 'unknown',
        'InvalidRequest',
        parsed.message || 'The message is not a valid iKanban request.',
      );
      await this.post(response);
      return response;
    }
    const response = isCodeFlowRequest(parsed.request)
      ? this.codeFlow
        ? await this.codeFlow.handleParsed(parsed)
        : createErrorResponse(
            parsed.request.requestId,
            'CodeFlowUnavailable',
            'The Code Flow area is not available in this panel.',
          )
      : isOpenSpecRequest(parsed.request)
        ? await this.openspec.handleParsed(parsed)
        : await this.board.handleParsedRequest(parsed.request);
    await this.post(response);
    return response;
  }
}
