import { describe, expect, it, vi } from 'vitest';
import { CodeFlowDiagnostics } from './diagnostics';

describe('CodeFlowDiagnostics', () => {
  it('retains a bounded number of events and exposes the latest error', () => {
    const diagnostics = new CodeFlowDiagnostics(3);
    diagnostics.record({ type: 'session.created', sessionId: 's1' });
    diagnostics.record({ type: 'calls.requested', sessionId: 's1' });
    diagnostics.record({ type: 'calls.received', sessionId: 's1', resultCount: 2 });
    diagnostics.record({
      type: 'request.failed',
      sessionId: 's1',
      message: 'provider failed',
      errorCategory: 'provider-error',
    });

    const snapshot = diagnostics.snapshot();
    expect(diagnostics.size).toBe(3);
    expect(snapshot.events.map((event) => event.type)).toEqual([
      'calls.requested',
      'calls.received',
      'request.failed',
    ]);
    expect(snapshot.latestError?.message).toBe('provider failed');
  });

  it('never includes source text because events are typed metadata only', () => {
    const diagnostics = new CodeFlowDiagnostics(5);
    diagnostics.record({
      type: 'source.resolved',
      sessionId: 's1',
      resultCount: 42,
      message: 'source resolved',
    });
    const serialized = JSON.stringify(diagnostics.snapshot());
    expect(serialized).not.toContain('class PaymentCubit');
    expect(serialized).toContain('"resultCount":42');
  });

  it('isolates a failing sink from the observed operation', () => {
    const sink = vi.fn(() => {
      throw new Error('sink failure');
    });
    const diagnostics = new CodeFlowDiagnostics(5, sink);
    expect(() =>
      diagnostics.record({ type: 'session.created', sessionId: 's1' }),
    ).not.toThrow();
    expect(sink).toHaveBeenCalledOnce();
    expect(diagnostics.size).toBe(1);
  });

  it('clears events for one session without clearing another', () => {
    const diagnostics = new CodeFlowDiagnostics(10);
    diagnostics.record({ type: 'session.created', sessionId: 's1' });
    diagnostics.record({ type: 'session.created', sessionId: 's2' });
    diagnostics.clear('s1');
    expect(diagnostics.snapshot().events).toHaveLength(1);
    expect(diagnostics.snapshot().events[0]?.sessionId).toBe('s2');
  });
});
