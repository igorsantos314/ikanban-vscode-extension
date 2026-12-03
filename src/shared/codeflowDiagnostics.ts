export type CodeFlowDiagnosticEventType =
  | 'session.created'
  | 'session.disposed'
  | 'directory.expanded'
  | 'document.selected'
  | 'symbols.requested'
  | 'symbols.received'
  | 'hierarchy.prepared'
  | 'calls.requested'
  | 'calls.received'
  | 'implementations.requested'
  | 'implementations.received'
  | 'source.requested'
  | 'source.resolved'
  | 'source.range.invalid'
  | 'node.selected'
  | 'node.expanded'
  | 'node.collapsed'
  | 'branch.discarded'
  | 'graph.updated'
  | 'graph.limit.reached'
  | 'cycle.detected'
  | 'cache.hit'
  | 'cache.miss'
  | 'cache.evicted'
  | 'request.queued'
  | 'request.started'
  | 'request.completed'
  | 'request.failed'
  | 'request.timed_out'
  | 'response.discarded'
  | 'webview.render.completed';

export type CodeFlowDiagnosticCacheStatus = 'hit' | 'miss' | 'evicted';

export interface CodeFlowDiagnosticEvent {
  type: CodeFlowDiagnosticEventType;
  timestamp: string;
  traceId?: string;
  sessionId?: string;
  generation?: number;
  language?: string;
  operation?: string;
  symbolId?: string;
  durationMs?: number;
  resultCount?: number;
  cache?: CodeFlowDiagnosticCacheStatus;
  errorCategory?: string;
  message?: string;
}

export interface CodeFlowDiagnosticsSnapshot {
  events: readonly CodeFlowDiagnosticEvent[];
  latestEvent?: CodeFlowDiagnosticEvent;
  latestError?: CodeFlowDiagnosticEvent;
}
