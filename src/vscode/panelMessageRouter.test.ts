import { describe, expect, it, vi } from 'vitest';
import type { ProtocolResponse } from '../shared/protocol';
import { PanelMessageRouter } from './panelMessageRouter';
import type { MessageRouter } from './messageRouter';
import type { OpenSpecMessageRouter } from './openspecMessageRouter';
import type { CodeFlowRouter } from './codeFlowRouter';

const response = (requestId: string): ProtocolResponse => ({
  type: 'response',
  requestId,
  ok: true,
  data: {},
});

describe('PanelMessageRouter Code Flow routing', () => {
  it('routes codeflow requests to the Code Flow router', async () => {
    const board = { handleParsedRequest: vi.fn() } as unknown as MessageRouter;
    const openspec = { handleParsed: vi.fn() } as unknown as OpenSpecMessageRouter;
    const codeFlow = {
      handleParsed: vi.fn(async () => response('cf-1')),
    } as unknown as CodeFlowRouter;
    const posted: ProtocolResponse[] = [];
    const router = new PanelMessageRouter(
      board,
      openspec,
      (message) => {
        posted.push(message);
      },
      codeFlow,
    );

    const result = await router.handle({
      type: 'codeflow/searchSymbols',
      requestId: 'cf-1',
      payload: { query: 'register' },
    });

    expect(result.ok).toBe(true);
    expect(codeFlow.handleParsed).toHaveBeenCalledOnce();
    expect(openspec.handleParsed).not.toHaveBeenCalled();
    expect(board.handleParsedRequest).not.toHaveBeenCalled();
    expect(posted).toHaveLength(1);
  });

  it('returns a structured error when the Code Flow router is unavailable', async () => {
    const router = new PanelMessageRouter(
      { handleParsedRequest: vi.fn() } as unknown as MessageRouter,
      { handleParsed: vi.fn() } as unknown as OpenSpecMessageRouter,
      () => undefined,
    );
    const result = await router.handle({
      type: 'codeflow/searchSymbols',
      requestId: 'cf-2',
      payload: { query: 'register' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('CodeFlowUnavailable');
    }
  });
});
