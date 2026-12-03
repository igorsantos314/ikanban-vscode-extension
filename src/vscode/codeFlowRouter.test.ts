import { describe, expect, it, vi } from 'vitest';
import { CodeFlowRouter } from './codeFlowRouter';
import type { CodeFlowService } from '../application/codeflow/codeFlowService';
import { CodeFlowDiagnostics } from '../application/codeflow/diagnostics';

function service(overrides: Partial<Record<keyof CodeFlowService, unknown>> = {}) {
  const base = {
    start: vi.fn(async () => ({ sessionId: 'flow-1', generation: 1 })),
    search: vi.fn(async () => ({ results: [] })),
    expand: vi.fn(async () => ({ sessionId: 'flow-1', generation: 1 })),
    collapse: vi.fn(() => ({ sessionId: 'flow-1', generation: 1 })),
    discard: vi.fn(() => ({ sessionId: 'flow-1', generation: 1 })),
    loadSource: vi.fn(async () => ({
      nodeId: 'node-1',
      text: 'code',
      startLine: 1,
      endLine: 1,
      language: 'dart',
    })),
    findImplementations: vi.fn(async () => ({ candidates: [], edges: [] })),
    bindImplementation: vi.fn(() => ({ sessionId: 'flow-1', generation: 1 })),
    refreshNode: vi.fn(async () => ({ sessionId: 'flow-1', generation: 1 })),
    refreshFlow: vi.fn(() => ({ sessionId: 'flow-1', generation: 1 })),
    openInEditor: vi.fn(async () => undefined),
    disposeSession: vi.fn(),
    renderCompleted: vi.fn(() => ({ recorded: true })),
    diagnostics: new CodeFlowDiagnostics(),
    ...overrides,
  };
  return base as unknown as CodeFlowService;
}

describe('CodeFlowRouter', () => {
  it('dispatches a valid start request', async () => {
    const fake = service();
    const router = new CodeFlowRouter(fake);
    const response = await router.handleParsed({
      ok: true,
      request: {
        type: 'codeflow/startFlow',
        requestId: 'req-1',
        payload: { uri: 'file:///a.dart', position: { line: 1, character: 0 } },
      },
    });
    expect(response.ok).toBe(true);
    expect((fake.start as ReturnType<typeof vi.fn>)).toHaveBeenCalledOnce();
  });

  it('rejects malformed and unknown messages', async () => {
    const router = new CodeFlowRouter(service());
    const malformed = await router.handleParsed({
      ok: false,
      message: 'Invalid payload',
      requestId: 'req-2',
    });
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.error.code).toBe('InvalidRequest');
    }
    const unknown = await router.handleRequest({
      type: 'codeflow/unknown' as never,
      requestId: 'req-3',
      payload: {},
    } as never);
    expect(unknown.ok).toBe(false);
  });

  it('rejects duplicate request IDs while in flight', async () => {
    let release: (() => void) | undefined;
    const fake = service({
      search: vi.fn(
        () =>
          new Promise((resolve) => {
            release = () => resolve({ results: [] });
          }),
      ),
    });
    const router = new CodeFlowRouter(fake);
    const request = {
      type: 'codeflow/searchSymbols' as const,
      requestId: 'req-4',
      payload: { query: 'register' },
    };
    const first = router.handleRequest(request);
    const second = await router.handleRequest(request);
    expect(second.ok).toBe(false);
    if (!second.ok) {
      expect(second.error.code).toBe('DuplicateRequest');
    }
    release?.();
    await first;
  });

  it('maps application errors to structured responses', async () => {
    const fake = service({
      expand: vi.fn(async () => {
        throw Object.assign(new Error('stale'), { code: 'CodeFlowStaleSession' });
      }),
    });
    const router = new CodeFlowRouter(fake);
    const response = await router.handleRequest({
      type: 'codeflow/expandNode',
      requestId: 'req-5',
      payload: { sessionId: 'old', occurrenceId: 'occ' },
    });
    expect(response.ok).toBe(false);
    if (!response.ok) {
      expect(response.error.code).toBe('InternalError');
    }
  });

  it('opens the editor and disposes the session', async () => {
    const fake = service();
    const router = new CodeFlowRouter(fake);
    const open = await router.handleRequest({
      type: 'codeflow/openInEditor',
      requestId: 'req-6',
      payload: { sessionId: 'flow-1', nodeId: 'node-1' },
    });
    const dispose = await router.handleRequest({
      type: 'codeflow/disposeSession',
      requestId: 'req-7',
      payload: { sessionId: 'flow-1' },
    });
    expect(open.ok).toBe(true);
    expect(dispose.ok).toBe(true);
    expect((fake.openInEditor as ReturnType<typeof vi.fn>)).toHaveBeenCalledOnce();
    expect((fake.disposeSession as ReturnType<typeof vi.fn>)).toHaveBeenCalledOnce();
  });
});
