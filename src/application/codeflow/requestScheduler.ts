import { CodeFlowLimitError, CodeFlowTimeoutError } from '../../domain/errors';

export interface RequestSchedulerOptions {
  concurrency: number;
  queueLimit: number;
  timeoutMs: number;
}

interface QueuedRequest {
  start(): void;
  reject(error: unknown): void;
}

export class RequestScheduler {
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly queue: QueuedRequest[] = [];
  private active = 0;
  private disposed = false;

  constructor(private readonly options: RequestSchedulerOptions) {}

  get activeCount(): number {
    return this.active;
  }

  get queuedCount(): number {
    return this.queue.length;
  }

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    if (this.disposed) {
      return Promise.reject(new CodeFlowLimitError('the scheduler is disposed'));
    }
    const existing = this.inFlight.get(key);
    if (existing) {
      return existing as Promise<T>;
    }

    let resolveRequest!: (value: T) => void;
    let rejectRequest!: (error: unknown) => void;
    const request = new Promise<T>((resolve, reject) => {
      resolveRequest = resolve;
      rejectRequest = reject;
    });
    this.inFlight.set(key, request);

    const start = () => {
      this.active += 1;
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          rejectRequest(new CodeFlowTimeoutError());
        }
      }, this.options.timeoutMs);

      task()
        .then(
          (value) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              resolveRequest(value);
            }
          },
          (error: unknown) => {
            if (!settled) {
              settled = true;
              clearTimeout(timer);
              rejectRequest(error);
            }
          },
        )
        .finally(() => {
          clearTimeout(timer);
          this.active -= 1;
          this.inFlight.delete(key);
          this.dequeue();
        });
    };

    if (this.active < this.options.concurrency) {
      start();
    } else if (this.queue.length < this.options.queueLimit) {
      this.queue.push({ start, reject: rejectRequest });
    } else {
      this.inFlight.delete(key);
      rejectRequest(new CodeFlowLimitError('the request queue is full'));
    }

    return request;
  }

  dispose(): void {
    this.disposed = true;
    for (const queued of this.queue.splice(0)) {
      queued.reject(new CodeFlowLimitError('the scheduler is disposed'));
    }
    this.inFlight.clear();
  }

  private dequeue(): void {
    const next = this.queue.shift();
    next?.start();
  }
}
