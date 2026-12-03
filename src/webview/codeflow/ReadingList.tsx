import type { CodeFlowSource } from '../../shared/codeflow';
import type { CodeFlowState } from './state';
import { highlightSource } from './highlightSource';
import { buildSourceLines } from './sourceSegments';

export function ReadingList({
  state,
  onSelect,
  onUnpin,
  onMove,
  onOpenEditor,
  onCopy,
  onRefresh,
}: {
  state: CodeFlowState;
  onSelect(nodeId: string): void;
  onUnpin(nodeId: string): void;
  onMove(nodeId: string, direction: -1 | 1): void;
  onOpenEditor(nodeId: string): void;
  onCopy(nodeId: string): void;
  onRefresh(nodeId: string): void;
}) {
  if (state.pins.length === 0) {
    return (
      <div className="cf-reading-empty">
        <h2>Reading Mode</h2>
        <p>
          Pin functions from the Source Reader to read related implementations
          together. Up to 10 functions are supported per session.
        </p>
      </div>
    );
  }
  return (
    <div className="cf-reading" aria-label="Pinned reading list">
      <header className="cf-reading-head">
        <h2>Reading Mode</h2>
        <span className="cf-project-path">
          {state.pins.length}/10 pinned
        </span>
      </header>
      {state.pins.map((nodeId, index) => {
        const node = state.nodes[nodeId];
        const source = state.sources[nodeId];
        if (!node) {
          return null;
        }
        return (
          <article className="cf-reading-card" key={nodeId}>
            <header className="cf-reading-card-head">
              <div className="cf-details-title">
                <h3>{node.qualifiedName}</h3>
                <p>
                  {node.ownerName ? `${node.ownerName} · ` : ''}
                  {node.relativePath} · line {node.range.startLine + 1}–
                  {node.range.endLine + 1}
                </p>
                <p className="cf-reading-relationship">
                  {node.expansion === 'stale'
                    ? 'Stale source — refresh before relying on it. '
                    : ''}
                  {relationshipFor(state, nodeId)}
                </p>
              </div>
              <div className="cf-details-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => onSelect(nodeId)}
                >
                  Select
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onOpenEditor(nodeId)}
                >
                  Open in Editor
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onCopy(nodeId)}
                >
                  Copy Code
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onRefresh(nodeId)}
                >
                  Refresh
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${node.name} up`}
                  disabled={index === 0}
                  onClick={() => onMove(nodeId, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Move ${node.name} down`}
                  disabled={index === state.pins.length - 1}
                  onClick={() => onMove(nodeId, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove ${node.name} from Reading Mode`}
                  onClick={() => onUnpin(nodeId)}
                >
                  ×
                </button>
              </div>
            </header>
            {source ? (
              <ReadingSource source={source} />
            ) : (
              <p className="cf-panel-state">Loading source…</p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function ReadingSource({ source }: { source: CodeFlowSource }) {
  if (source.unavailable) {
    return (
      <div className="cf-panel-state cf-panel-error" role="alert">
        <p>{source.unavailable}</p>
      </div>
    );
  }
  const lines = buildSourceLines(source.text, source.startLine, []);
  return (
    <div className="cf-source cf-reading-source" aria-label="Pinned source code">
      <pre className="cf-line-numbers" aria-hidden="true">
        {lines.map((line) => (
          <span key={line.lineNumber}>{line.lineNumber}</span>
        ))}
      </pre>
      <pre className={`cf-source-code hljs language-${source.language}`}>
        {lines.map((line) => (
          <div className="cf-source-row" key={line.lineNumber}>
            <span
              dangerouslySetInnerHTML={{
                __html: highlightSource(
                  line.segments.map((segment) => segment.text).join(''),
                  source.language,
                ),
              }}
            />
          </div>
        ))}
      </pre>
    </div>
  );
}

function relationshipFor(state: CodeFlowState, nodeId: string): string {
  const occurrence = Object.values(state.occurrences).find(
    (entry) => entry.nodeId === nodeId,
  );
  if (!occurrence) {
    return 'Pinned from the current exploration.';
  }
  const names: string[] = [];
  let current: CodeFlowState['occurrences'][string] | undefined = occurrence;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    const node = state.nodes[current.nodeId];
    if (node) {
      names.unshift(node.name);
    }
    current = current.parentOccurrenceId
      ? state.occurrences[current.parentOccurrenceId]
      : undefined;
  }
  return names.length > 0
    ? `Path: ${names.join(' → ')}`
    : 'Pinned from the current exploration.';
}
