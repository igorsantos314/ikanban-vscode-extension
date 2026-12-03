import { describe, expect, it, vi } from 'vitest';
import type { ProtocolResponse } from '../shared/protocol';
import { PanelMessageRouter } from './panelMessageRouter';
import type { MessageRouter } from './messageRouter';
import type { OpenSpecMessageRouter } from './openspecMessageRouter';

const response = (requestId: string): ProtocolResponse => ({
  type: 'response',
  requestId,
  ok: true,
  data: {},
});

describe('PanelMessageRouter routing', () => {
  it('routes OpenSpec requests to the OpenSpec router', async () => {
    const board = { handleParsedRequest: vi.fn() } as unknown as MessageRouter;
    const openspec = {
      handleParsed: vi.fn(async () => response('os-1')),
    } as unknown as OpenSpecMessageRouter;
    const posted: ProtocolResponse[] = [];
    const router = new PanelMessageRouter(
      board,
      openspec,
      (message) => {
        posted.push(message);
      },
    );

    const result = await router.handle({
      type: 'openspec/load',
      requestId: 'os-1',
      payload: {},
    });

    expect(result.ok).toBe(true);
    expect(openspec.handleParsed).toHaveBeenCalledOnce();
    expect(board.handleParsedRequest).not.toHaveBeenCalled();
    expect(posted).toHaveLength(1);
  });

  it('routes board requests to the board router', async () => {
    const board = {
      handleParsedRequest: vi.fn(async () => response('board-1')),
    } as unknown as MessageRouter;
    const openspec = { handleParsed: vi.fn() } as unknown as OpenSpecMessageRouter;
    const router = new PanelMessageRouter(board, openspec, () => undefined);

    const result = await router.handle({
      type: 'board/load',
      requestId: 'board-1',
      payload: {},
    });

    expect(result.ok).toBe(true);
    expect(board.handleParsedRequest).toHaveBeenCalledOnce();
    expect(openspec.handleParsed).not.toHaveBeenCalled();
  });

  it('rejects retired codeflow requests as unknown messages', async () => {
    const board = { handleParsedRequest: vi.fn() } as unknown as MessageRouter;
    const openspec = { handleParsed: vi.fn() } as unknown as OpenSpecMessageRouter;
    const router = new PanelMessageRouter(board, openspec, () => undefined);
    const result = await router.handle({
      type: 'codeflow/searchSymbols',
      requestId: 'cf-2',
      payload: { query: 'register' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('InvalidRequest');
    }
    expect(board.handleParsedRequest).not.toHaveBeenCalled();
    expect(openspec.handleParsed).not.toHaveBeenCalled();
  });
});
