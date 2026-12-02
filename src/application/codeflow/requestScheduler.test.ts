import { afterEach, describe, expect, it, vi } from 'vitest';
import { CodeFlowLimitError } from '../../domain/errors';
import { RequestScheduler } from './requestScheduler';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('RequestScheduler', () => {
  it('deduplicates equivalent in-flight requests', async () => {
    const scheduler = new RequestScheduler({ concurrency: 2, queueLimit: 2, timeoutMs: 1000 });
    const pending = deferred<string>();
    let calls = 0;
    const first = scheduler.run('same', () => {
      calls += 1;
      return pending.promise;
    });
    const second = scheduler.run('same', () => {
      calls += 1;
      return pending.promise;
    });
    expect(first).toBe(second);
    pending.resolve('ok');
    await expect(first).resolves.toBe('ok');
    expect(calls).toBe(1);
    scheduler.dispose();
  });

  it('limits concurrency and queues the rest', async () => {
    const scheduler = new RequestScheduler({ concurrency: 2, queueLimit: 2, timeoutMs: 1000 });
    const first = deferred<string>();
    const second = deferred<string>();
    const third = deferred<string>();
    const firstRun = scheduler.run('a', () => first.promise);
    const secondRun = scheduler.run('b', () => second.promise);
    const thirdRun = scheduler.run('c', () => third.promise);

    expect(scheduler.activeCount).toBe(2);
    expect(scheduler.queuedCount).toBe(1);
    first.resolve('a');
    await expect(firstRun).resolves.toBe('a');
    expect(scheduler.activeCount).toBe(2);
    second.resolve('b');
    third.resolve('c');
    await expect(secondRun).resolves.toBe('b');
    await expect(thirdRun).resolves.toBe('c');
    scheduler.dispose();
  });

  it('rejects when the queue is full', async () => {
    const scheduler = new RequestScheduler({ concurrency: 1, queueLimit: 1, timeoutMs: 1000 });
    const pending = deferred<string>();
    const first = scheduler.run('a', () => pending.promise);
    const second = scheduler.run('b', () => pending.promise);
    const third = scheduler.run('c', () => pending.promise);

    await expect(third).rejects.toBeInstanceOf(CodeFlowLimitError);
    pending.resolve('done');
    await expect(first).resolves.toBe('done');
    await expect(second).resolves.toBe('done');
    scheduler.dispose();
  });

  it('times out while keeping the provider work counted', async () => {
    vi.useFakeTimers();
    const scheduler = new RequestScheduler({ concurrency: 1, queueLimit: 1, timeoutMs: 50 });
    const pending = deferred<string>();
    const request = scheduler.run('slow', () => pending.promise);
    const assertion = expect(request).rejects.toMatchObject({ code: 'CodeFlowTimeout' });
    await vi.advanceTimersByTimeAsync(51);
    await assertion;
    expect(scheduler.activeCount).toBe(1);
    pending.resolve('late');
    await vi.advanceTimersByTimeAsync(0);
    expect(scheduler.activeCount).toBe(0);
    scheduler.dispose();
  });

  it('rejects queued work when disposed', async () => {
    const scheduler = new RequestScheduler({ concurrency: 1, queueLimit: 1, timeoutMs: 1000 });
    const pending = deferred<string>();
    const first = scheduler.run('a', () => pending.promise);
    const second = scheduler.run('b', () => pending.promise);
    scheduler.dispose();
    await expect(second).rejects.toBeInstanceOf(CodeFlowLimitError);
    pending.resolve('done');
    await expect(first).resolves.toBe('done');
  });
});
