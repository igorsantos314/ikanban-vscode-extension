import { useMemo, useState, type ReactNode } from 'react';
import type {
  CodeFlowEdge,
  CodeFlowNode,
  CodeFlowSource,
} from '../../shared/codeflow';
import type { CodeFlowState, CodeFlowTab } from './state';
import { highlightDart } from './highlightDart';

export function FlowDetails({
  state,
  node,
  source,
  sourceLoading,
  onTab,
  onOpenEditor,
  onCopy,
  onExplore,
  onLoadCalls,
  onFindImplementations,
  onBind,
  onSelectNode,
  onLoadContext,
  onRefreshNode,
}: {
  state: CodeFlowState;
  node?: CodeFlowNode;
  source?: CodeFlowSource;
  sourceLoading: boolean;
  onTab(tab: CodeFlowTab): void;
  onOpenEditor(): void;
  onCopy(): void;
  onExplore(): void;
  onLoadCalls(): void;
  onFindImplementations(): void;
  onBind(nodeId: string): void;
  onSelectNode(nodeId: string): void;
  onLoadContext(): void;
  onRefreshNode(): void;
}) {
  const [contextOpen, setContextOpen] = useState(false);
  const calls = useMemo(
    () =>
      node
        ? Object.values(state.edges).filter(
            (edge) =>
              edge.fromNodeId === node.id && edge.kind !== 'implementationCandidate',
          )
        : [],
    [node, state.edges],
  );
  const candidates = node ? state.implementations[node.id] ?? [] : [];
  const context = node ? state.contexts[node.id] : undefined;
  const selectedOccurrence = state.selectedOccurrenceId
    ? state.occurrences[state.selectedOccurrenceId]
    : undefined;

  if (!node) {
    return (
      <div className="cf-details-empty">
        <h2>Select a node</h2>
        <p>Choose a function or method in the tree or graph to read its source.</p>
      </div>
    );
  }

  return (
    <article className="cf-details" aria-label="Code Flow details">
      <header className="cf-details-head">
        <div className="cf-details-title">
          <h2>{node.qualifiedName}</h2>
          <p>{node.relativePath}</p>
        </div>
        <div className="cf-details-actions">
          <button type="button" className="btn" onClick={onOpenEditor}>
            Open in Editor
          </button>
          <button type="button" className="btn" onClick={onCopy}>
            Copy Code
          </button>
          <button type="button" className="btn" onClick={onExplore}>
            Explore From Here
          </button>
          <button type="button" className="btn" onClick={onRefreshNode}>
            Refresh Node
          </button>
          <button
            type="button"
            className="btn"
            aria-expanded={contextOpen}
            onClick={() => {
              const next = !contextOpen;
              setContextOpen(next);
              if (next && !context) {
                onLoadContext();
              }
            }}
          >
            Context
          </button>
        </div>
      </header>

      {contextOpen ? (
        <section className="cf-context" aria-label="Owner context">
          <dl>
            <div>
              <dt>Owner</dt>
              <dd>{context?.owner?.name ?? node.ownerName ?? 'Unknown'}</dd>
            </div>
            <div>
              <dt>Constructor</dt>
              <dd>{context?.constructor?.name ?? 'Not loaded'}</dd>
            </div>
            <div>
              <dt>Fields</dt>
              <dd>
                {context && context.fields.length > 0
                  ? context.fields.map((field) => field.name).join(', ')
                  : 'None returned'}
              </dd>
            </div>
            <div>
              <dt>File</dt>
              <dd>{node.relativePath}</dd>
            </div>
            <div>
              <dt>Range</dt>
              <dd>
                {node.range.startLine + 1}–{node.range.endLine + 1}
              </dd>
            </div>
          </dl>
          <p className="cf-context-note">
            Context is loaded from document symbols on demand. Fields and constructors
            are shown only when the provider returns them.
          </p>
        </section>
      ) : null}

      <div className="cf-tabs" role="tablist" aria-label="Symbol details">
        <TabButton tab="source" active={state.tab} onTab={onTab}>
          Source Code
        </TabButton>
        <TabButton tab="calls" active={state.tab} onTab={onTab}>
          Calls{calls.length > 0 ? ` (${calls.length})` : ''}
        </TabButton>
        <TabButton tab="implementations" active={state.tab} onTab={onTab}>
          Implementations{candidates.length > 0 ? ` (${candidates.length})` : ''}
        </TabButton>
      </div>

      {state.tab === 'source' ? (
        <SourcePanel
          source={source}
          loading={sourceLoading}
          callSites={calls.flatMap((edge) => edge.callSites)}
        />
      ) : state.tab === 'calls' ? (
        <CallsPanel
          node={node}
          edges={calls}
          state={state}
          onSelectNode={onSelectNode}
          onLoadCalls={onLoadCalls}
          loaded={selectedOccurrence?.childrenLoaded ?? false}
        />
      ) : (
        <ImplementationsPanel
          candidates={candidates}
          onFind={onFindImplementations}
          onBind={onBind}
          state={state}
        />
      )}
    </article>
  );
}

function TabButton({
  tab,
  active,
  onTab,
  children,
}: {
  tab: CodeFlowTab;
  active: CodeFlowTab;
  onTab(tab: CodeFlowTab): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active === tab}
      className={`cf-tab ${active === tab ? 'cf-tab-active' : ''}`}
      onClick={() => onTab(tab)}
    >
      {children}
    </button>
  );
}

function SourcePanel({
  source,
  loading,
  callSites,
}: {
  source?: CodeFlowSource;
  loading: boolean;
  callSites: CodeFlowEdge['callSites'];
}) {
  if (loading && !source) {
    return <p className="cf-panel-state">Loading source code…</p>;
  }
  if (!source) {
    return <p className="cf-panel-state">Source has not been loaded.</p>;
  }
  if (source.unavailable) {
    return (
      <div className="cf-panel-state cf-panel-error" role="alert">
        <p>{source.unavailable}</p>
        <p>Use Open in Editor to read the symbol at its current location.</p>
      </div>
    );
  }
  const highlighted = highlightDart(source.text);
  const lineCount = source.text.split(/\r?\n/).length;
  const callLines = new Set(callSites.map((range) => range.startLine + 1));
  return (
    <div className="cf-source" aria-label="Source code">
      <pre className="cf-line-numbers" aria-hidden="true">
        {Array.from({ length: lineCount }, (_, index) => {
          const line = source.startLine + index;
          return (
            <span
              key={line}
              className={callLines.has(line) ? 'cf-line-number-call' : undefined}
            >
              {line}
            </span>
          );
        })}
      </pre>
      <pre className="cf-source-code">
        <code
          className="hljs language-dart"
          // highlight.js escapes the source before wrapping tokens in spans.
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </pre>
    </div>
  );
}

function CallsPanel({
  node,
  edges,
  state,
  onSelectNode,
  onLoadCalls,
  loaded,
}: {
  node: CodeFlowNode;
  edges: CodeFlowEdge[];
  state: CodeFlowState;
  onSelectNode(nodeId: string): void;
  onLoadCalls(): void;
  loaded: boolean;
}) {
  if (!loaded && edges.length === 0) {
    return (
      <div className="cf-panel-state">
        <p>Direct calls have not been loaded for this symbol.</p>
        <button type="button" className="btn" onClick={onLoadCalls}>
          Load Direct Calls
        </button>
      </div>
    );
  }
  if (edges.length === 0) {
    return <p className="cf-panel-state">No calls returned by the provider.</p>;
  }
  return (
    <ul className="cf-calls" aria-label="Direct calls">
      {edges.map((edge) => {
        const target = state.nodes[edge.toNodeId];
        return (
          <li key={edge.id}>
            <button
              type="button"
              className="cf-call"
              onClick={() => onSelectNode(edge.toNodeId)}
            >
              <span className="cf-call-name">{target?.name ?? edge.toNodeId}</span>
              <span className="cf-call-owner">{target?.ownerName ?? target?.relativePath}</span>
              <span className="cf-call-sites">
                {edge.callSites
                  .map((range) => `${node.relativePath}:${range.startLine + 1}`)
                  .join(', ')}
              </span>
              <span className="cf-call-kind">{edge.kind === 'manualImplementationBinding' ? 'manual' : 'calls'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ImplementationsPanel({
  candidates,
  onFind,
  onBind,
  state,
}: {
  candidates: CodeFlowNode[];
  onFind(): void;
  onBind(nodeId: string): void;
  state: CodeFlowState;
}) {
  return (
    <div className="cf-implementations">
      <div className="cf-implementations-head">
        <p>Candidates are provider results, not proof of the runtime binding.</p>
        <button type="button" className="btn" onClick={onFind}>
          Find Implementations
        </button>
      </div>
      {candidates.length === 0 ? (
        <p className="cf-panel-state">No implementations have been requested or found.</p>
      ) : (
        <ul className="cf-calls">
          {candidates.map((candidate) => {
            const bound = Object.values(state.edges).some(
              (edge) =>
                edge.kind === 'manualImplementationBinding' &&
                edge.toNodeId === candidate.id,
            );
            return (
              <li key={candidate.id}>
                <div className={`cf-call ${bound ? 'cf-call-bound' : ''}`}>
                  <span className="cf-call-name">{candidate.name}</span>
                  <span className="cf-call-owner">{candidate.relativePath}</span>
                  <span className="cf-call-kind">candidate</span>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onBind(candidate.id)}
                  >
                    {bound ? 'Bind again' : 'Bind'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
