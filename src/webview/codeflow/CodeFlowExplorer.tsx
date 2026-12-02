import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type {
  CodeFlowContext,
  CodeFlowImplementationResponse,
  CodeFlowPatch,
  CodeFlowSearchResponse,
  CodeFlowSearchResult,
  CodeFlowSource,
  CodeFlowStartResult,
} from '../../shared/codeflow';
import type { ProtocolRequestType, WebviewPushMessage } from '../../shared/protocol';
import type { BoardClientLike } from '../api/boardClient';
import { FlowDetails } from './FlowDetails';
import { FlowGraph } from './FlowGraph';
import { FlowTree } from './FlowTree';
import {
  breadcrumbFor,
  codeFlowReducer,
  filterVisible,
  initialCodeFlowState,
  selectedNode,
  type CodeFlowTab,
  type CodeFlowView,
} from './state';

const SEARCH_DEBOUNCE_MS = 350;

export function CodeFlowExplorer({
  client,
  active,
}: {
  client?: BoardClientLike;
  active: boolean;
}) {
  const [state, dispatch] = useReducer(codeFlowReducer, initialCodeFlowState);
  const [searchInput, setSearchInput] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [splitPercent, setSplitPercent] = useState(45);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const searchSequence = useRef(0);
  const splitRef = useRef<HTMLDivElement | null>(null);

  const report = useCallback((error: unknown) => {
    dispatch({
      type: 'notice',
      message: error instanceof Error ? error.message : 'The Code Flow operation failed.',
    });
  }, []);

  useEffect(() => {
    if (!client) {
      return undefined;
    }
    return client.subscribe((message: WebviewPushMessage) => {
      if (message.type === 'codeflow/updated') {
        dispatch({ type: 'patch', patch: message.patch });
      } else if (message.type === 'codeflow/status') {
        dispatch({
          type: 'patch',
          patch: {
            sessionId: message.sessionId,
            generation: message.generation,
            status: message.status,
          },
        });
      } else if (message.type === 'codeflow/availability') {
        dispatch({
          type: 'availability',
          available: message.available,
          ...(message.message ? { message: message.message } : {}),
        });
      }
    });
  }, [client]);

  useEffect(() => {
    if (!active || !client) {
      return undefined;
    }
    const query = searchInput.trim();
    if (query.length === 0) {
      dispatch({ type: 'clear-search' });
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const sequence = ++searchSequence.current;
      dispatch({ type: 'search-loading' });
      client
        .request<CodeFlowSearchResponse>('codeflow/searchSymbols', { query })
        .then((response) => {
          if (sequence === searchSequence.current) {
            dispatch({ type: 'search', results: response.results });
          }
        })
        .catch((error: unknown) => {
          if (sequence === searchSequence.current) {
            dispatch({
              type: 'search-error',
              message:
                error instanceof Error ? error.message : 'The symbol search failed.',
            });
          }
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [active, client, searchInput]);

  const startFlow = useCallback(
    async (uri: string, position: { line: number; character: number }) => {
      if (!client) {
        return;
      }
      try {
        const result = await client.request<CodeFlowStartResult>('codeflow/startFlow', {
          uri,
          position,
        });
        dispatch({ type: 'start', result });
        dispatch({ type: 'clear-search' });
        setSearchInput('');
      } catch (error) {
        report(error);
      }
    },
    [client, report],
  );

  const loadSource = useCallback(
    async (nodeId: string) => {
      if (!client || !state.sessionId || state.sources[nodeId]) {
        return;
      }
      dispatch({ type: 'source-loading', nodeId });
      try {
        const source = await client.request<CodeFlowSource>('codeflow/getSourceCode', {
          sessionId: state.sessionId,
          nodeId,
        });
        dispatch({ type: 'source', source });
      } catch (error) {
        dispatch({
          type: 'source',
          source: {
            nodeId,
            text: '',
            startLine: 0,
            endLine: 0,
            language: 'dart',
            unavailable:
              error instanceof Error ? error.message : 'The source could not be loaded.',
          },
        });
      }
    },
    [client, state.sessionId, state.sources],
  );

  const selectOccurrence = useCallback(
    (occurrenceId: string) => {
      dispatch({ type: 'select', occurrenceId });
      const occurrence = state.occurrences[occurrenceId];
      if (occurrence) {
        if (occurrence.collapsed && state.sessionId) {
          dispatch({
            type: 'patch',
            patch: {
              sessionId: state.sessionId,
              generation: state.generation,
              updatedOccurrences: [{ ...occurrence, collapsed: false }],
            },
          });
        }
        void loadSource(occurrence.nodeId);
      }
    },
    [loadSource, state.generation, state.occurrences, state.sessionId],
  );

  const selectNode = useCallback(
    (nodeId: string) => {
      const occurrence =
        (state.selectedOccurrenceId &&
          state.occurrences[state.selectedOccurrenceId]?.nodeId === nodeId
          ? state.occurrences[state.selectedOccurrenceId]
          : undefined) ??
        Object.values(state.occurrences).find((entry) => entry.nodeId === nodeId);
      if (occurrence) {
        selectOccurrence(occurrence.id);
      }
    },
    [selectOccurrence, state.occurrences, state.selectedOccurrenceId],
  );

  const requestPatch = useCallback(
    async (type: ProtocolRequestType, payload: Record<string, unknown>) => {
      if (!client) {
        return;
      }
      try {
        const patch = await client.request<CodeFlowPatch>(type, payload);
        if (patch && 'sessionId' in patch) {
          dispatch({ type: 'patch', patch });
        }
      } catch (error) {
        report(error);
      }
    },
    [client, report],
  );

  const expand = useCallback(
    (occurrenceId: string) => {
      if (!state.sessionId) {
        return;
      }
      const occurrence = state.occurrences[occurrenceId];
      const node = occurrence ? state.nodes[occurrence.nodeId] : undefined;
      if (node) {
        dispatch({
          type: 'patch',
          patch: {
            sessionId: state.sessionId,
            generation: state.generation,
            updatedNodes: [{ ...node, expansion: 'loading' }],
          },
        });
      }
      if (!client) {
        return;
      }
      client
        .request<CodeFlowPatch>('codeflow/expandNode', {
          sessionId: state.sessionId,
          occurrenceId,
        })
        .then((patch) => dispatch({ type: 'patch', patch }))
        .catch((error: unknown) => {
          report(error);
          if (node) {
            dispatch({
              type: 'patch',
              patch: {
                sessionId: state.sessionId!,
                generation: state.generation,
                updatedNodes: [{ ...node, expansion: 'error' }],
              },
            });
          }
        });
    },
    [client, report, state.generation, state.nodes, state.occurrences, state.sessionId],
  );

  const collapse = useCallback(
    (occurrenceId: string) => {
      if (!state.sessionId) {
        return;
      }
      void requestPatch('codeflow/collapseNode', {
        sessionId: state.sessionId,
        occurrenceId,
      });
    },
    [requestPatch, state.sessionId],
  );

  const discard = useCallback(
    (occurrenceId: string) => {
      if (!state.sessionId) {
        return;
      }
      void requestPatch('codeflow/discardBranch', {
        sessionId: state.sessionId,
        occurrenceId,
      });
    },
    [requestPatch, state.sessionId],
  );

  const refreshFlow = useCallback(async () => {
    if (!state.sessionId) {
      return;
    }
    if (client) {
      try {
        const patch = await client.request<CodeFlowPatch>('codeflow/refreshFlow', {
          sessionId: state.sessionId,
        });
        dispatch({ type: 'patch', patch });
      } catch (error) {
        report(error);
      }
    }
  }, [client, report, state.sessionId]);

  const node = selectedNode(state);
  const hiddenCount = useMemo(
    () =>
      Object.values(state.occurrences).filter((occurrence) => {
        const occurrenceNode = state.nodes[occurrence.nodeId];
        return occurrenceNode && !filterVisible(state, occurrenceNode);
      }).length,
    [state],
  );
  const breadcrumbs = useMemo(() => breadcrumbFor(state), [state]);
  const source = node ? state.sources[node.id] : undefined;

  const findImplementations = useCallback(async () => {
    if (!client || !state.sessionId || !node) {
      return;
    }
    try {
      const response = await client.request<CodeFlowImplementationResponse>(
        'codeflow/findImplementations',
        { sessionId: state.sessionId, nodeId: node.id },
      );
      dispatch({
        type: 'patch',
        patch: {
          sessionId: state.sessionId,
          generation: state.generation,
          addedNodes: response.candidates.map((candidate) => candidate.node),
          addedEdges: response.edges,
        },
      });
      dispatch({
        type: 'implementations',
        key: node.id,
        candidates: response.candidates.map((candidate) => candidate.node),
        edges: response.edges,
      });
      dispatch({ type: 'tab', tab: 'implementations' });
    } catch (error) {
      report(error);
    }
  }, [client, node, report, state.generation, state.sessionId]);

  const bindImplementation = useCallback(
    async (targetNodeId: string) => {
      if (!client || !state.sessionId || !node) {
        return;
      }
      try {
        const patch = await client.request<CodeFlowPatch>('codeflow/bindImplementation', {
          sessionId: state.sessionId,
          nodeId: node.id,
          targetNodeId,
        });
        dispatch({ type: 'patch', patch });
      } catch (error) {
        report(error);
      }
    },
    [client, node, report, state.sessionId],
  );

  useEffect(() => {
    if (!active || !state.sessionId || !state.selectedOccurrenceId) {
      return;
    }
    const occurrence = state.occurrences[state.selectedOccurrenceId];
    if (
      occurrence &&
      !state.sources[occurrence.nodeId] &&
      !state.sourceLoading[occurrence.nodeId]
    ) {
      void loadSource(occurrence.nodeId);
    }
  }, [
    active,
    loadSource,
    state.occurrences,
    state.selectedOccurrenceId,
    state.sessionId,
    state.sourceLoading,
    state.sources,
  ]);

  const refreshNode = useCallback(async () => {
    if (!client || !state.sessionId || !node) {
      return;
    }
    try {
      const patch = await client.request<CodeFlowPatch>('codeflow/refreshNode', {
        sessionId: state.sessionId,
        nodeId: node.id,
      });
      dispatch({ type: 'patch', patch });
    } catch (error) {
      report(error);
    }
  }, [client, node, report, state.sessionId]);

  const loadContext = useCallback(async () => {
    if (!client || !state.sessionId || !node) {
      return;
    }
    try {
      const context = await client.request<CodeFlowContext>('codeflow/getContext', {
        sessionId: state.sessionId,
        nodeId: node.id,
      });
      dispatch({ type: 'context', key: node.id, context });
    } catch (error) {
      report(error);
    }
  }, [client, node, report, state.sessionId]);

  const openInEditor = useCallback(async () => {
    if (!client || !state.sessionId || !node) {
      return;
    }
    try {
      await client.request('codeflow/openInEditor', {
        sessionId: state.sessionId,
        nodeId: node.id,
      });
    } catch (error) {
      report(error);
    }
  }, [client, node, report, state.sessionId]);

  const copyCode = useCallback(async () => {
    if (!source?.text) {
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable.');
      }
      await navigator.clipboard.writeText(source.text);
      dispatch({ type: 'notice', message: 'Source copied to the clipboard.' });
    } catch {
      dispatch({ type: 'notice', message: 'Could not copy the source code.' });
    }
  }, [source]);

  const exploreFromHere = useCallback(() => {
    if (node) {
      void startFlow(node.uri, {
        line: node.selectionRange.startLine,
        character: node.selectionRange.startCharacter,
      });
    }
  }, [node, startFlow]);

  const newFlow = useCallback(() => {
    if (client && state.sessionId) {
      void client
        .request('codeflow/disposeSession', { sessionId: state.sessionId })
        .catch(() => undefined);
    }
    dispatch({ type: 'reset' });
    setSearchInput('');
  }, [client, state.sessionId]);

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const container = splitRef.current;
    if (!container) {
      return;
    }
    const startX = event.clientX;
    const startPercent = splitPercent;
    const width = container.getBoundingClientRect().width || 1;
    const move = (moveEvent: PointerEvent) => {
      const next = startPercent + ((moveEvent.clientX - startX) / width) * 100;
      setSplitPercent(Math.min(70, Math.max(25, next)));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  if (!active) {
    return null;
  }

  return (
    <section className="cf-shell" aria-label="Code Flow Explorer">
      <header className="cf-header">
        <div className="cf-header-identity">
          <h1>Code Flow Explorer</h1>
          <span className="cf-header-meta">
            {state.workspaceName ?? 'Workspace'}
            {node ? ` · ${node.qualifiedName}` : ''}
          </span>
        </div>
        <div className="cf-header-actions">
          <button type="button" className="btn" onClick={newFlow}>
            New Flow
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => void refreshFlow()}
            disabled={!state.sessionId}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((value) => !value)}
          >
            Filters
          </button>
          <div className="cf-view-toggle" role="group" aria-label="Code Flow view">
            <ViewButton view="tree" active={state.view} onView={(view) => dispatch({ type: 'view', view })}>
              Tree
            </ViewButton>
            <ViewButton view="graph" active={state.view} onView={(view) => dispatch({ type: 'view', view })}>
              Graph
            </ViewButton>
          </div>
          <span className="cf-node-count" aria-label="Loaded nodes">
            {Object.keys(state.nodes).length} nodes
          </span>
          {hiddenCount > 0 ? (
            <span className="cf-node-count" aria-label={`${hiddenCount} hidden calls`}>
              {hiddenCount} hidden
            </span>
          ) : null}
        </div>
      </header>

      {state.notice ? (
        <div className="banner banner-error" role="status">
          <span className="flex-1">{state.notice}</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss message"
            onClick={() => dispatch({ type: 'notice', message: undefined })}
          >
            ×
          </button>
        </div>
      ) : null}

      {state.status.kind === 'stale' || state.status.kind === 'limit' || state.status.kind === 'error' || state.status.kind === 'timeout' ? (
        <div className={`cf-status cf-status-${state.status.kind}`} role="status">
          {state.status.message ?? state.status.kind}
        </div>
      ) : null}

      {filtersOpen ? (
        <div className="cf-filter-panel" role="group" aria-label="Code Flow filters">
          <FilterToggle
            label="Workspace code"
            checked={state.filters.workspace}
            onChange={(checked) => dispatch({ type: 'filters', filters: { ...state.filters, workspace: checked } })}
          />
          <FilterToggle
            label="External packages"
            checked={state.filters.external}
            onChange={(checked) => dispatch({ type: 'filters', filters: { ...state.filters, external: checked } })}
          />
          <FilterToggle
            label="Dart and Flutter SDK"
            checked={state.filters.sdk}
            onChange={(checked) => dispatch({ type: 'filters', filters: { ...state.filters, sdk: checked } })}
          />
          <FilterToggle
            label="Generated code"
            checked={state.filters.generated}
            onChange={(checked) => dispatch({ type: 'filters', filters: { ...state.filters, generated: checked } })}
          />
          <span className="cf-filter-note">
            Filters project loaded data and do not re-run the provider.
          </span>
        </div>
      ) : null}

      {!state.sessionId ? (
        state.availability === 'unavailable' ? (
          <DartUnavailableState message={state.availabilityMessage} />
        ) : (
          <SearchFirst
            input={searchInput}
            onInput={setSearchInput}
            status={state.searchStatus}
            results={state.searchResults}
            error={state.searchError}
            onSelect={(result) => {
              void startFlow(result.uri, {
                line: result.selectionRange.startLine,
                character: result.selectionRange.startCharacter,
              });
            }}
          />
        )
      ) : (
        <div className="cf-body" ref={splitRef}>
          {!leftCollapsed ? (
            <>
              <aside
                className="cf-explore-pane"
                style={{ width: `${splitPercent}%` }}
                aria-label="Code flow exploration"
              >
                <div className="cf-breadcrumbs" aria-label="Selected path">
                  {breadcrumbs.map((item, index) => (
                    <span key={item.occurrence.id}>
                      {index > 0 ? <span className="cf-breadcrumb-sep">→</span> : null}
                      <button
                        type="button"
                        className="cf-breadcrumb"
                        onClick={() => selectOccurrence(item.occurrence.id)}
                      >
                        {item.node.name}
                      </button>
                    </span>
                  ))}
                  <span className="cf-history-actions">
                    <button
                      type="button"
                      className="cf-icon-button"
                      aria-label="Back"
                      disabled={state.historyIndex <= 0}
                      onClick={() => dispatch({ type: 'back' })}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      className="cf-icon-button"
                      aria-label="Forward"
                      disabled={state.historyIndex >= state.history.length - 1}
                      onClick={() => dispatch({ type: 'forward' })}
                    >
                      ›
                    </button>
                  </span>
                </div>
                {state.view === 'tree' ? (
                  <FlowTree
                    state={state}
                    onSelect={selectOccurrence}
                    onExpand={expand}
                    onCollapse={collapse}
                    onDiscard={discard}
                    onLoadMore={(occurrenceId) => dispatch({ type: 'load-more', occurrenceId })}
                  />
                ) : (
                  <FlowGraph
                    state={state}
                    onSelectOccurrence={selectNode}
                    onExpand={expand}
                  />
                )}
                <button
                  type="button"
                  className="cf-collapse-pane"
                  onClick={() => setLeftCollapsed(true)}
                >
                  Hide exploration
                </button>
              </aside>
              <div
                className="cf-divider"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize Code Flow panes"
                tabIndex={0}
                onPointerDown={startResize}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowLeft') {
                    setSplitPercent((value) => Math.max(25, value - 4));
                  } else if (event.key === 'ArrowRight') {
                    setSplitPercent((value) => Math.min(70, value + 4));
                  }
                }}
              />
            </>
          ) : null}
          <main className="cf-details-pane" aria-label="Code Flow details">
            {leftCollapsed ? (
              <button
                type="button"
                className="btn cf-show-pane"
                onClick={() => setLeftCollapsed(false)}
              >
                Show exploration
              </button>
            ) : null}
            <FlowDetails
              state={state}
              {...(node ? { node } : {})}
              {...(source ? { source } : {})}
              sourceLoading={Boolean(node && state.sourceLoading[node.id])}
              onTab={(tab: CodeFlowTab) => dispatch({ type: 'tab', tab })}
              onOpenEditor={() => void openInEditor()}
              onCopy={() => void copyCode()}
              onExplore={exploreFromHere}
              onLoadCalls={() => {
                if (state.selectedOccurrenceId) {
                  expand(state.selectedOccurrenceId);
                }
              }}
              onFindImplementations={() => void findImplementations()}
              onBind={(nodeId) => void bindImplementation(nodeId)}
              onSelectNode={selectNode}
              onLoadContext={() => void loadContext()}
              onRefreshNode={() => void refreshNode()}
            />
          </main>
        </div>
      )}
    </section>
  );
}

function DartUnavailableState({ message }: { message?: string }) {
  return (
    <div className="cf-search-state">
      <h2>Dart analysis unavailable</h2>
      <p>
        {message ??
          'Install the Dart extension and open a Dart project to explore call flows.'}
      </p>
      <p className="cf-panel-state">
        The Kanban board and OpenSpec Explorer remain available.
      </p>
    </div>
  );
}

function SearchFirst({
  input,
  onInput,
  status,
  results,
  error,
  onSelect,
}: {
  input: string;
  onInput(value: string): void;
  status: 'idle' | 'loading' | 'ready' | 'error';
  results: CodeFlowSearchResult[];
  error?: string;
  onSelect(result: CodeFlowSearchResult): void;
}) {
  return (
    <div className="cf-search-state">
      <h2>Start a flow</h2>
      <p>
        Search for a Dart function or method, or run <strong>Explore Code Flow</strong>{' '}
        from an editor with the cursor on a method.
      </p>
      <label className="cf-search-field">
        <span>Dart symbol</span>
        <input
          className="input"
          value={input}
          placeholder="Search functions and methods"
          onChange={(event) => onInput(event.target.value)}
        />
      </label>
      {status === 'loading' ? <p className="cf-panel-state">Searching…</p> : null}
      {status === 'error' ? (
        <p className="cf-panel-state cf-panel-error" role="alert">
          {error}
        </p>
      ) : null}
      {status === 'ready' && results.length === 0 ? (
        <p className="cf-panel-state">No Dart functions or methods matched.</p>
      ) : null}
      {results.length > 0 ? (
        <ul className="cf-search-results" aria-label="Symbol search results">
          {results.map((result) => (
            <li key={`${result.uri}:${result.selectionRange.startLine}:${result.selectionRange.startCharacter}`}>
              <button type="button" className="cf-search-result" onClick={() => onSelect(result)}>
                <span className="cf-search-name">{result.name}</span>
                <span className="cf-search-owner">{result.ownerName ?? result.relativePath}</span>
                <span className="cf-search-path">{result.relativePath}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function ViewButton({
  view,
  active,
  onView,
  children,
}: {
  view: CodeFlowView;
  active: CodeFlowView;
  onView(view: CodeFlowView): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`cf-view-button ${active === view ? 'cf-view-button-active' : ''}`}
      aria-pressed={active === view}
      onClick={() => onView(view)}
    >
      {children}
    </button>
  );
}

function FilterToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
}) {
  return (
    <label className="cf-filter-option">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}
