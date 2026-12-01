import { describe, expect, it, vi } from 'vitest';
import { emptyOpenSpecIndex } from '../shared/openspec';
import { parseProtocolRequest } from '../shared/protocol';
import { OpenSpecMessageRouter } from './openspecMessageRouter';

function setup(canMutate = true) {
  const index = emptyOpenSpecIndex('Workspace');
  const service = {
    loadProject: vi.fn(async () => index),
    loadElement: vi.fn(async () => null),
    compare: vi.fn(async () => ({
      status: 'missing' as const,
      capabilityPath: 'cap',
      requirementKey: 'req',
      texts: [],
      scenarios: [],
    })),
    loadReviews: vi.fn(async () => []),
    updateReview: vi.fn(async (input) => ({
      workspace: 'ws',
      ...input,
      contentHash: 'hash',
      reviewedAt: '2026-12-01T00:00:00.000Z',
    })),
  };
  const host = { post: vi.fn(), canMutate: () => canMutate, log: vi.fn() };
  return { service, host, router: new OpenSpecMessageRouter(service, host) };
}

describe('OpenSpecMessageRouter', () => {
  it('loads the project through a valid request', async () => {
    const { router } = setup();
    const response = await router.handleRequest({
      type: 'openspec/load',
      requestId: 'one',
      payload: {},
    });
    expect(response.ok).toBe(true);
    if (response.ok) {
      expect((response.data as { found: boolean }).found).toBe(false);
    }
  });

  it('updates review state through the protocol', async () => {
    const { service, router } = setup();
    const response = await router.handleRequest({
      type: 'openspec/review/update',
      requestId: 'two',
      payload: {
        document: 'openspec/specs/x/spec.md',
        elementKey: 'requirement:x#one',
        kind: 'requirement',
        state: 'reviewed',
      },
    });
    expect(response.ok).toBe(true);
    expect(service.updateReview).toHaveBeenCalled();
  });

  it('rejects review writes in an untrusted workspace', async () => {
    const { router, service } = setup(false);
    const response = await router.handleRequest({
      type: 'openspec/review/update',
      requestId: 'three',
      payload: {
        document: 'doc.md',
        elementKey: 'requirement:one',
        kind: 'requirement',
        state: 'reviewed',
      },
    });
    expect(response).toMatchObject({ ok: false, error: { code: 'WorkspaceNotTrusted' } });
    expect(service.updateReview).not.toHaveBeenCalled();
  });

  it('rejects malformed payloads and unknown message types', async () => {
    const { router } = setup();
    const malformed = await router.handleParsed(
      parseProtocolRequest({
        type: 'openspec/element',
        requestId: 'four',
        payload: {},
      }),
    );
    expect(malformed.ok).toBe(false);
    const unknown = await router.handleRequest({
      type: 'board/load',
      requestId: 'five',
      payload: {},
    });
    expect(unknown).toMatchObject({ ok: false, error: { code: 'InvalidRequest' } });
  });

  it('rejects a duplicate request while the first is in flight', async () => {
    const { router } = setup();
    let release: (() => void) | undefined;
    const service = router as unknown as { service: { loadProject: () => Promise<unknown> } };
    service.service.loadProject = () =>
      new Promise((resolve) => {
        release = () => resolve(emptyOpenSpecIndex('Workspace'));
      });
    const first = router.handleRequest({ type: 'openspec/load', requestId: 'same', payload: {} });
    const second = router.handleRequest({ type: 'openspec/load', requestId: 'same', payload: {} });
    release?.();
    expect((await first).ok).toBe(true);
    expect((await second).ok).toBe(false);
  });
});
