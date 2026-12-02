import { describe, expect, it } from 'vitest';
import { CODE_FLOW_LIMITS } from '../../shared/codeflow';
import { FlowEngine } from './flowEngine';
import { RequestScheduler } from './requestScheduler';
import { FakeLanguageProviderAdapter, keyOf, range, symbol } from '../../test/helpers/codeflow';

function engine(adapter: FakeLanguageProviderAdapter, limits = CODE_FLOW_LIMITS) {
  let sequence = 0;
  return new FlowEngine(adapter, {
    limits,
    idFactory: (prefix) => `${prefix}-${++sequence}`,
    scheduler: new RequestScheduler({ concurrency: 2, queueLimit: 20, timeoutMs: 5000 }),
  });
}

describe('Code Flow performance shapes', () => {
  it('handles 300 nodes and stops at the configured limits', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    const root = symbol({ name: 'root', qualifiedName: 'Root.root' });
    adapter.prepareResults = [root];
    const children = Array.from({ length: 320 }, (_, index) =>
      symbol({
        name: `child${index}`,
        qualifiedName: `Child.child${index}`,
        range: range(20 + index),
      }),
    );
    adapter.outgoing.set(
      keyOf(root),
      children.map((child, index) => ({ symbol: child, callSites: [range(1 + index)] })),
    );
    const flow = engine(adapter);
    const started = await flow.start(root, 'Workspace');
    const session = flow.getSession(started.sessionId);

    expect(session.nodes.length).toBeLessThanOrEqual(300);
    expect(session.status.kind).toBe('limit');
    expect(session.occurrences.length).toBeLessThanOrEqual(500);
  });

  it('deduplicates repeated expansion requests', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    const root = symbol({ name: 'root', qualifiedName: 'Root.root' });
    const child = symbol({ name: 'child', qualifiedName: 'Child.child', range: range(20) });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [{ symbol: child, callSites: [range(2)] }]);
    const flow = engine(adapter);
    const started = await flow.start(root, 'Workspace');
    const occurrence = flow.getSession(started.sessionId).occurrences.find(
      (entry) => entry.depth === 1,
    )!;
    const requests = Array.from({ length: 20 }, () =>
      flow.expand(started.sessionId, occurrence.id),
    );
    await Promise.all(requests);
    expect(adapter.calls.filter((entry) => entry.startsWith('outgoing:'))).toEqual([
      'outgoing:root',
      'outgoing:child',
    ]);
  });

  it('handles repeated session open and close', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    const root = symbol({ name: 'root', qualifiedName: 'Root.root' });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), []);
    const flow = engine(adapter);
    for (let index = 0; index < 50; index += 1) {
      const started = await flow.start(root, 'Workspace');
      flow.disposeSession(started.sessionId);
    }
    expect(flow.activeSessionId).toBeUndefined();
  });

  it('does not allow a cycle to grow without bound', async () => {
    const adapter = new FakeLanguageProviderAdapter();
    const root = symbol({ name: 'root', qualifiedName: 'Root.root' });
    const next = symbol({ name: 'next', qualifiedName: 'Next.next', range: range(20) });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [{ symbol: next, callSites: [range(2)] }]);
    adapter.outgoing.set(keyOf(next), [{ symbol: root, callSites: [range(3)] }]);
    const flow = engine(adapter, { ...CODE_FLOW_LIMITS, maxDepth: 20 });
    const started = await flow.start(root, 'Workspace');
    const nextOccurrence = flow.getSession(started.sessionId).occurrences.find(
      (entry) => entry.depth === 1,
    )!;
    for (let index = 0; index < 10; index += 1) {
      const current = flow.getSession(started.sessionId).occurrences.find(
        (entry) => entry.depth === 1 && !entry.circular,
      );
      if (!current) {
        break;
      }
      await flow.expand(started.sessionId, current.id);
    }
    void nextOccurrence;
    const session = flow.getSession(started.sessionId);
    expect(session.nodes.length).toBeLessThanOrEqual(2);
    expect(session.occurrences.some((entry) => entry.circular)).toBe(true);
  });
});
