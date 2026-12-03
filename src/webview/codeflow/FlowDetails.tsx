import { useMemo, useState, type ReactNode } from 'react';
import type {
  CodeFlowContext,
  CodeFlowEdge,
  CodeFlowNode,
  CodeFlowSource,
} from '../../shared/codeflow';
import type { CodeFlowState, CodeFlowTab } from './state';
import { filterVisible } from './state';
import { highlightSource } from './highlightSource';
import {
  buildSourceLines,
  type SourceCallSite,
} from './sourceSegments';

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
  onPin,
  pinned = false,
  onFindCallers,
  onAddCallSite,
  onOpenCallSite,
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
  onPin?(): void;
  pinned?: boolean;
  onFindCallers?(): void;
  onAddCallSite?(edgeId: string): void;
  onOpenCallSite?(edgeId: string): void;
}) {
  const [contextOpen, setContextOpen] = useState(false);
  const [inspectedEdgeId, setInspectedEdgeId] = useState<string | undefined>(
    undefined,
  );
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
  const visibleCalls = calls.filter((edge) => {
    const target = state.nodes[edge.toNodeId];
    return target ? filterVisible(state, target) : false;
  });
  const hiddenCalls = calls.length - visibleCalls.length;
  const callSites: SourceCallSite[] = visibleCalls.flatMap((edge) =>
    edge.callSites.map((range) => ({ edgeId: edge.id, range })),
  );
  const inspectedEdge = inspectedEdgeId
    ? visibleCalls.find((edge) => edge.id === inspectedEdgeId)
    : undefined;
  const inspectedTarget = inspectedEdge
    ? state.nodes[inspectedEdge.toNodeId]
    : undefined;
  const signature = source && node ? signatureLine(source.text, node.name) : undefined;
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
          <p>
            {node.ownerName ? `${node.ownerName} · ` : ''}
            {node.relativePath} · {languageLabel(node.language)}
          </p>
          {signature ? (
            <p className="cf-source-signature">{signature}</p>
          ) : null}
          {node.expansion === 'stale' ? (
            <p className="cf-badge">stale source</p>
          ) : null}
          {node.locationOnly ? (
            <p className="cf-badge">location only</p>
          ) : null}
          {node.expansion === 'unavailable' ? (
            <p className="cf-badge cf-badge-error">
              {node.expansionMessage ?? 'calls could not be resolved'}
            </p>
          ) : null}
        </div>
        <div className="cf-details-actions">
          <button type="button" className="btn" onClick={onOpenEditor}>
            Open in Editor
          </button>
          <button type="button" className="btn" onClick={onCopy}>
            Copy Code
          </button>
          <button type="button" className="btn" onClick={() => onPin?.()}>
            {pinned ? 'Unpin Function' : 'Pin Function'}
          </button>
          <button type="button" className="btn" onClick={onLoadCalls}>
            Explore Calls
          </button>
          <button type="button" className="btn" onClick={() => onFindCallers?.()}>
            Find Callers
          </button>
          <button type="button" className="btn" onClick={onExplore}>
            Explore From Here
          </button>
          {node.expansion === 'unavailable' ? (
            <button type="button" className="btn" onClick={onRefreshNode}>
              Resolve
            </button>
          ) : null}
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
        <TabButton tab="dependencies" active={state.tab} onTab={onTab}>
          Dependencies
        </TabButton>
      </div>

      {state.tab === 'source' ? (
        <SourcePanel
          source={source}
          loading={sourceLoading}
          callSites={callSites}
          onCallSite={setInspectedEdgeId}
        />
      ) : state.tab === 'calls' ? (
        <CallsPanel
          node={node}
          edges={visibleCalls}
          state={state}
          onSelectNode={onSelectNode}
          onLoadCalls={onLoadCalls}
          loaded={selectedOccurrence?.childrenLoaded ?? false}
          hiddenCalls={hiddenCalls}
        />
      ) : state.tab === 'implementations' ? (
        <ImplementationsPanel
          candidates={candidates}
          onFind={onFindImplementations}
          onBind={onBind}
          state={state}
        />
      ) : (
        <DependenciesPanel
          node={node}
          calls={visibleCalls}
          candidates={candidates}
          context={context}
          state={state}
          onSelectNode={onSelectNode}
        />
      )}
      {inspectedEdge && inspectedTarget ? (
        <CallSiteInspector
          target={inspectedTarget}
          onSelect={() => onSelectNode(inspectedTarget.id)}
          onAdd={() => onAddCallSite?.(inspectedEdge.id)}
          onOpen={() => onOpenCallSite?.(inspectedEdge.id)}
          onClose={() => setInspectedEdgeId(undefined)}
        />
      ) : null}
    </article>
  );
}

function signatureLine(text: string, name: string): string | undefined {
  return text
    .split(/\r?\n/)
    .find((line) => line.includes(name) && line.includes('('))
    ?.trim();
}

function languageLabel(language: CodeFlowNode['language']): string {
  switch (language) {
    case 'dart':
      return 'Dart';
    case 'typescript':
      return 'TypeScript';
    case 'typescriptreact':
      return 'TypeScript React';
    case 'javascript':
      return 'JavaScript';
    case 'javascriptreact':
      return 'JavaScript React';
  }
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
  onCallSite,
}: {
  source?: CodeFlowSource;
  loading: boolean;
  callSites: SourceCallSite[];
  onCallSite(edgeId: string): void;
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
  const lines = buildSourceLines(source.text, source.startLine, callSites);
  return (
    <div className="cf-source" aria-label="Source code">
      <pre className="cf-line-numbers" aria-hidden="true">
        {lines.map((line) => (
          <span
            key={line.lineNumber}
            className={line.hasCallSite ? 'cf-line-number-call' : undefined}
          >
            {line.lineNumber}
          </span>
        ))}
      </pre>
      <pre className={`cf-source-code hljs language-${source.language}`}>
        {lines.map((line) => (
          <div
            className={`cf-source-row ${line.hasCallSite ? 'cf-source-row-call' : ''}`}
            key={line.lineNumber}
          >
            {line.segments.map((segment, index) =>
              segment.edgeId ? (
                <span
                  key={`${line.lineNumber}:${index}`}
                  className="cf-call-site"
                  role="button"
                  tabIndex={0}
                  aria-label="Open call site details"
                  onClick={() => onCallSite(segment.edgeId!)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onCallSite(segment.edgeId!);
                    }
                  }}
                  dangerouslySetInnerHTML={{
                    __html: highlightSource(segment.text, source.language),
                  }}
                />
              ) : (
                <span
                  key={`${line.lineNumber}:${index}`}
                  dangerouslySetInnerHTML={{
                    __html: highlightSource(segment.text, source.language),
                  }}
                />
              ),
            )}
          </div>
        ))}
      </pre>
    </div>
  );
}

function CallSiteInspector({
  target,
  onSelect,
  onAdd,
  onOpen,
  onClose,
}: {
  target: CodeFlowNode;
  onSelect(): void;
  onAdd(): void;
  onOpen(): void;
  onClose(): void;
}) {
  return (
    <div className="cf-call-site-inspector" role="group" aria-label="Call site destination">
      <div>
        <strong>{target.qualifiedName}</strong>
        <span className="cf-call-owner">
          {target.ownerName ?? target.relativePath}
        </span>
      </div>
      <div className="cf-details-actions">
        <button type="button" className="btn" onClick={onSelect}>
          Select
        </button>
        <button type="button" className="btn" onClick={onAdd}>
          Add to Exploration
        </button>
        <button type="button" className="btn" onClick={onOpen}>
          Open in Editor
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Close call site details"
          onClick={onClose}
        >
          ×
        </button>
      </div>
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
  hiddenCalls,
}: {
  node: CodeFlowNode;
  edges: CodeFlowEdge[];
  state: CodeFlowState;
  onSelectNode(nodeId: string): void;
  onLoadCalls(): void;
  loaded: boolean;
  hiddenCalls: number;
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
    return (
      <p className="cf-panel-state">
        {hiddenCalls > 0
          ? `${hiddenCalls} direct call${hiddenCalls === 1 ? '' : 's'} hidden by the current filters. Loaded data is retained.`
          : 'No calls returned by the provider.'}
      </p>
    );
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

function DependenciesPanel({
  node,
  calls,
  candidates,
  context,
  state,
  onSelectNode,
}: {
  node: CodeFlowNode;
  calls: CodeFlowEdge[];
  candidates: CodeFlowNode[];
  context?: CodeFlowContext;
  state: CodeFlowState;
  onSelectNode(nodeId: string): void;
}) {
  return (
    <div className="cf-dependencies" aria-label="Dependencies">
      <section>
        <h3>Direct calls</h3>
        {calls.length === 0 ? (
          <p className="cf-panel-state">No direct calls have been loaded.</p>
        ) : (
          <ul className="cf-calls">
            {calls.map((edge) => {
              const target = state.nodes[edge.toNodeId];
              return (
                <li key={edge.id}>
                  <button
                    type="button"
                    className="cf-call"
                    onClick={() => onSelectNode(edge.toNodeId)}
                  >
                    <span className="cf-call-name">
                      {target?.name ?? edge.toNodeId}
                    </span>
                    <span className="cf-call-owner">
                      {target?.ownerName ?? target?.relativePath}
                    </span>
                    <span className="cf-call-kind">
                      {edge.kind === 'manualImplementationBinding'
                        ? 'manual'
                        : 'call'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <section>
        <h3>Implementation candidates</h3>
        {candidates.length === 0 ? (
          <p className="cf-panel-state">No candidates have been requested.</p>
        ) : (
          <ul className="cf-calls">
            {candidates.map((candidate) => (
              <li key={candidate.id}>
                <div className="cf-call">
                  <span className="cf-call-name">{candidate.name}</span>
                  <span className="cf-call-owner">{candidate.relativePath}</span>
                  <span className="cf-call-kind">candidate</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3>Owner context</h3>
        <p className="cf-panel-state">
          {context?.owner?.name ?? node.ownerName ?? 'Owner not loaded.'}
          {context?.constructor
            ? ` · constructor ${context.constructor.name}`
            : ''}
        </p>
      </section>
      <p className="cf-context-note">
        This panel is call-hierarchy based and is not a complete dependency
        inventory. Interfaces, candidates and fields are shown only when the
        provider returned reliable information.
      </p>
    </div>
  );
}
