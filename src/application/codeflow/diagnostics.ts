import type {
  CodeFlowDiagnosticEvent,
  CodeFlowDiagnosticsSnapshot,
} from '../../shared/codeflowDiagnostics';

export type CodeFlowDiagnosticSink = (event: CodeFlowDiagnosticEvent) => void;

export const DEFAULT_CODE_FLOW_DIAGNOSTIC_RETENTION = 500;

/**
 * Bounded in-memory diagnostic event store for Code Flow.
 *
 * Events never contain source text. The store is intentionally local and
 * disposable so instrumentation cannot become a memory or privacy problem.
 */
export class CodeFlowDiagnostics {
  private readonly events: CodeFlowDiagnosticEvent[] = [];

  constructor(
    private readonly retention = DEFAULT_CODE_FLOW_DIAGNOSTIC_RETENTION,
    private sink?: CodeFlowDiagnosticSink,
  ) {}

  setSink(sink: CodeFlowDiagnosticSink | undefined): void {
    this.sink = sink;
  }

  record(event: Omit<CodeFlowDiagnosticEvent, 'timestamp'> & { timestamp?: string }): void {
    const normalized: CodeFlowDiagnosticEvent = {
      ...event,
      timestamp: event.timestamp ?? new Date().toISOString(),
    };
    this.events.push(normalized);
    if (this.events.length > this.retention) {
      this.events.splice(0, this.events.length - this.retention);
    }
    try {
      this.sink?.(normalized);
    } catch {
      // Diagnostics must never break the observed operation.
    }
  }

  snapshot(): CodeFlowDiagnosticsSnapshot {
    const events = [...this.events];
    return {
      events,
      ...(events.length > 0 ? { latestEvent: events[events.length - 1] } : {}),
      ...(latestErrorOf(events) ? { latestError: latestErrorOf(events) } : {}),
    };
  }

  clear(sessionId?: string): void {
    if (!sessionId) {
      this.events.length = 0;
      return;
    }
    for (let index = this.events.length - 1; index >= 0; index -= 1) {
      if (this.events[index]?.sessionId === sessionId) {
        this.events.splice(index, 1);
      }
    }
  }

  get size(): number {
    return this.events.length;
  }
}

function latestErrorOf(
  events: readonly CodeFlowDiagnosticEvent[],
): CodeFlowDiagnosticEvent | undefined {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index];
    if (
      event &&
      (event.type === 'request.failed' ||
        event.type === 'request.timed_out' ||
        event.type === 'source.range.invalid' ||
        event.type === 'graph.limit.reached')
    ) {
      return event;
    }
  }
  return undefined;
}
