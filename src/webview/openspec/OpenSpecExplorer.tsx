import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type {
  OpenSpecComparison,
  OpenSpecElementDetail,
  OpenSpecIndex,
  OpenSpecReviewRecord,
  OpenSpecSearchEntry,
} from '../../shared/openspec';
import type { WebviewPushMessage } from '../../shared/protocol';
import type { BoardClientLike } from '../api/boardClient';
import { OpenSpecDetails, type DetailsActions } from './OpenSpecDetails';
import { SpecTree } from './SpecTree';
import { usePersistedScroll, useViewStateStore } from '../ViewStateContext';
import {
  entryMatchesFilters,
  explorerReducer,
  initialExplorerState,
  type ExplorerTab,
  type OpenSpecFilter,
  type ReadingMode,
} from './state';
import { buildTree, collectNodeIds, filterTree, hydrateDeltaTree } from './tree';

const FILTERS: Array<[OpenSpecFilter, string]> = [
  ['active-changes', 'Active changes'],
  ['archived-changes', 'Archived changes'],
  ['current-specifications', 'Current specifications'],
  ['added', 'Added requirements'],
  ['modified', 'Modified requirements'],
  ['removed', 'Removed requirements'],
  ['renamed', 'Renamed requirements'],
  ['not-reviewed', 'Not reviewed'],
  ['reviewed', 'Reviewed'],
  ['needs-revision', 'Needs revision'],
  ['content-updated', 'Content updated'],
  ['parsing-warnings', 'Parsing warnings'],
];

export function OpenSpecExplorer({
  client,
  active,
}: {
  client?: BoardClientLike;
  active: boolean;
}) {
  const store = useViewStateStore();
  const [state, dispatch] = useReducer(explorerReducer, initialExplorerState, (base) => {
    const saved = store.current().explorer;
    return {
      ...base,
      ...(saved.selectedKey ? { selectedKey: saved.selectedKey } : {}),
      expanded: saved.expanded,
      tab: saved.tab as ExplorerTab,
      tabTouched: saved.tabTouched,
      mode: saved.mode as ReadingMode,
      splitPercent: saved.splitPercent,
    };
  });
  const savedSelectionRef = useRef(store.current().explorer.selectedKey);
  const treeScrollRef = usePersistedScroll<HTMLElement>('openspec:tree', 'vertical', state.mode);
  const detailsScrollRef = usePersistedScroll<HTMLElement>('openspec:details');
  const [searchInput, setSearchInput] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const loadedRef = useRef(false);
  const selectedRef = useRef<string | undefined>(undefined);
  const shellRef = useRef<HTMLDivElement | null>(null);

  const loadElement = useCallback(
    async (key: string) => {
      if (!client) {
        return;
      }
      try {
        const element = await client.request<OpenSpecElementDetail | null>(
          'openspec/element',
          { key },
        );
        if (!element) {
          dispatch({ type: 'element-missing' });
          return;
        }
        dispatch({ type: 'element-success', element });
      } catch {
        dispatch({ type: 'element-missing' });
      }
    },
    [client],
  );

  const loadAll = useCallback(async () => {
    if (!client) {
      return;
    }
    dispatch({ type: 'load-start' });
    try {
      const [index, reviewData] = await Promise.all([
        client.request<OpenSpecIndex>('openspec/load', {}),
        client.request<{ records: OpenSpecReviewRecord[] }>('openspec/review/load', {}),
      ]);
      dispatch({ type: 'load-success', index });
      dispatch({ type: 'reviews-success', records: reviewData.records });
      const saved = savedSelectionRef.current;
      savedSelectionRef.current = undefined;
      const target = saved ?? selectedRef.current;
      if (target && index.search.some((entry) => entry.key === target)) {
        selectedRef.current = target;
        dispatch({ type: 'select', key: target });
        await loadElement(target);
      } else if (target) {
        selectedRef.current = undefined;
        dispatch({ type: 'clear-selection' });
      }
    } catch (error) {
      dispatch({
        type: 'load-error',
        message: error instanceof Error ? error.message : 'The OpenSpec project could not be loaded.',
      });
    }
  }, [client, loadElement]);

  useEffect(() => {
    if (!active || loadedRef.current) {
      return;
    }
    loadedRef.current = true;
    void loadAll();
  }, [active, loadAll]);

  useEffect(() => {
    if (!client) {
      return undefined;
    }
    return client.subscribe((message: WebviewPushMessage) => {
      if (message.type === 'openspec/updated') {
        dispatch({ type: 'index-updated', index: message.index });
        const key = selectedRef.current;
        if (key) {
          if (message.index.search.some((entry) => entry.key === key)) {
            void loadElement(key);
          } else {
            selectedRef.current = undefined;
            dispatch({ type: 'clear-selection' });
          }
        }
      } else if (message.type === 'openspec/error') {
        dispatch({ type: 'load-error', message: message.error.message });
      }
    });
  }, [client, loadElement]);

  useEffect(() => {
    const handle = window.setTimeout(() => dispatch({ type: 'query', query: searchInput }), 180);
    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    if (state.status !== 'ready') {
      return;
    }
    store.update({
      explorer: {
        selectedKey: state.selectedKey,
        expanded: state.expanded,
        tab: state.tab,
        tabTouched: state.tabTouched,
        mode: state.mode,
        splitPercent: state.splitPercent,
      },
    });
  }, [
    store,
    state.status,
    state.selectedKey,
    state.expanded,
    state.tab,
    state.tabTouched,
    state.mode,
    state.splitPercent,
  ]);

  const tree = useMemo(() => {
    if (!state.index) {
      return [];
    }
    const nodes = buildTree(state.index);
    hydrateDeltaTree(nodes, state.index);
    return nodes;
  }, [state.index]);

  const matchedEntries = useMemo(() => {
    if (!state.index) {
      return [];
    }
    const query = state.query.trim().toLowerCase();
    return state.index.search.filter((entry) => {
      const textMatch =
        query.length === 0 ||
        `${entry.title}\n${entry.context}\n${entry.text}`
          .toLowerCase()
          .includes(query);
      return textMatch && entryMatchesFilters(entry, state.filters, state.reviews);
    });
  }, [state.index, state.query, state.filters, state.reviews]);

  const filtering = state.query.trim().length > 0 || state.filters.length > 0;
  const visibleTree = useMemo(() => {
    if (!filtering) {
      return tree;
    }
    return filterTree(tree, new Set(matchedEntries.map((entry) => entry.key)));
  }, [filtering, tree, matchedEntries]);
  const expanded = useMemo(() => {
    if (!filtering) {
      return state.expanded;
    }
    return Object.fromEntries(collectNodeIds(visibleTree).map((id) => [id, true]));
  }, [filtering, state.expanded, visibleTree]);

  const select = useCallback(
    (key: string) => {
      selectedRef.current = key;
      dispatch({ type: 'select', key });
      if (key.startsWith('group:') || key.startsWith('delta-capability:')) {
        return;
      }
      void loadElement(key);
    },
    [loadElement],
  );

  const review = useCallback(
    async (
      element: OpenSpecElementDetail,
      nextState: 'not-reviewed' | 'reviewed' | 'needs-revision',
      note?: string,
    ) => {
      if (!client) {
        return;
      }
      try {
        const record = await client.request<OpenSpecReviewRecord>(
          'openspec/review/update',
          {
            document: element.source.path,
            elementKey: element.key,
            kind: element.kind === 'scenario' ? 'scenario' : 'requirement',
            state: nextState,
            ...(note ? { note } : {}),
          },
        );
        dispatch({ type: 'review-success', record });
      } catch (error) {
        dispatch({
          type: 'message',
          message: error instanceof Error ? error.message : 'The review could not be saved.',
        });
      }
    },
    [client],
  );

  const compare = useCallback(
    async (capabilityPath: string, requirementKey: string) => {
      if (!client) {
        return;
      }
      try {
        const comparison = await client.request<OpenSpecComparison>('openspec/compare', {
          capabilityPath,
          requirementKey,
        });
        dispatch({ type: 'compare-success', comparison });
      } catch (error) {
        dispatch({
          type: 'message',
          message: error instanceof Error ? error.message : 'The comparison failed.',
        });
      }
    },
    [client],
  );

  const openSource = useCallback(
    (source: { path: string; range?: { startLine: number; endLine: number } }) => {
      if (!client || !state.index?.rootUri) {
        return;
      }
      const base = state.index.rootUri.endsWith('/')
        ? state.index.rootUri
        : `${state.index.rootUri}/`;
      const uri = new URL(source.path, base).toString();
      const line = Math.max(0, (source.range?.startLine ?? 1) - 1);
      void client.request('file/open', {
        uri,
        range: {
          startLine: line,
          startColumn: 0,
          endLine: line,
          endColumn: 0,
        },
      });
    },
    [client, state.index],
  );

  const actions: DetailsActions = {
    onSelect: select,
    onOpenSource: openSource,
    onReview: (element, nextState, note) => void review(element, nextState, note),
    onCompare: (capabilityPath, requirementKey) => void compare(capabilityPath, requirementKey),
    onTab: (tab: ExplorerTab) => dispatch({ type: 'tab', tab }),
    onMode: (mode: ReadingMode) => dispatch({ type: 'mode', mode }),
    onRefresh: () => {
      loadedRef.current = true;
      void loadAll();
    },
    onNextPending: () => {
      const next = state.index?.search.find(
        (entry) => entry.reviewable && !state.reviews[entry.key],
      );
      if (next) {
        select(next.key);
      } else {
        dispatch({ type: 'message', message: 'Every reviewable element is reviewed.' });
      }
    },
  };

  const startResize = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      const shell = shellRef.current;
      if (!shell) {
        return;
      }
      const rect = shell.getBoundingClientRect();
      const move = (moveEvent: PointerEvent) => {
        const percent = ((moveEvent.clientX - rect.left) / rect.width) * 100;
        dispatch({ type: 'split', percent });
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
    [],
  );

  return (
    <section className="os-shell" ref={shellRef}>
      <header className="os-toolbar">
        <div className="os-toolbar-title">
          <span className="os-toolbar-icon" aria-hidden="true">
            ⌘
          </span>
          <h1>OpenSpec Explorer</h1>
        </div>
        <input
          className="os-search"
          type="search"
          value={searchInput}
          aria-label="Search OpenSpec"
          placeholder="Search…"
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <button
          type="button"
          className={`btn ${filtersOpen || state.filters.length > 0 ? 'btn-primary' : ''}`}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((open) => !open)}
          title="Filters"
        >
          Filters{state.filters.length > 0 ? ` (${state.filters.length})` : ''}
        </button>
        <button
          type="button"
          className="icon-button"
          title="Expand tree"
          aria-label="Expand tree"
          onClick={() => dispatch({ type: 'expand-all', ids: collectNodeIds(tree) })}
        >
          ⊞
        </button>
        <button
          type="button"
          className="icon-button"
          title="Collapse tree"
          aria-label="Collapse tree"
          onClick={() => dispatch({ type: 'collapse-all' })}
        >
          ⊟
        </button>
        <button
          type="button"
          className="icon-button"
          title="Next pending review"
          aria-label="Next pending review"
          onClick={actions.onNextPending}
        >
          ⇥
        </button>
        <button
          type="button"
          className="icon-button"
          title="Refresh OpenSpec data"
          aria-label="Refresh OpenSpec data"
          onClick={() => void loadAll()}
        >
          ↻
        </button>
      </header>

      {state.notice ? (
        <div className="banner banner-error" role="status">
          <span className="flex-1">{state.notice}</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss message"
            onClick={() => dispatch({ type: 'clear-message' })}
          >
            ×
          </button>
        </div>
      ) : null}

      {filtersOpen ? (
        <div className="os-filter-panel" role="group" aria-label="OpenSpec filters">
          {FILTERS.map(([filter, label]) => (
            <label key={filter} className="os-filter-option">
              <input
                type="checkbox"
                checked={state.filters.includes(filter)}
                onChange={() => dispatch({ type: 'toggle-filter', filter })}
              />
              {label}
            </label>
          ))}
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSearchInput('');
              dispatch({ type: 'clear-filters' });
            }}
          >
            Clear filters
          </button>
        </div>
      ) : null}

      <div className="os-body">
        {state.mode !== 'focus' ? (
          <>
            <aside
              ref={treeScrollRef}
              className="os-tree-pane"
              style={{ width: `${state.splitPercent}%` }}
              aria-label="Specification tree"
            >
              {state.status === 'ready' && state.index?.found ? (
                <>
                  {filtering && state.filters.includes('parsing-warnings') ? (
                    <DiagnosticsList index={state.index} onOpen={openSource} />
                  ) : null}
                  {filtering ? (
                    <ul className="os-search-results" aria-label="Search results">
                      {matchedEntries.slice(0, 80).map((entry) => (
                        <li key={entry.key}>
                          <button
                            type="button"
                            className="os-search-result"
                            onClick={() => select(entry.key)}
                          >
                            <span className="os-search-result-title">{entry.title}</span>
                            <span className="os-search-result-context">{entry.context}</span>
                          </button>
                        </li>
                      ))}
                      {matchedEntries.length === 0 ? (
                        <li className="os-search-empty">
                          No results found.
                          <button
                            type="button"
                            className="os-text-link"
                            onClick={() => {
                              setSearchInput('');
                              dispatch({ type: 'clear-filters' });
                            }}
                          >
                            Clear filters
                          </button>
                        </li>
                      ) : null}
                    </ul>
                  ) : null}
                  <SpecTree
                    nodes={visibleTree}
                    expanded={expanded}
                    selectedKey={state.selectedKey}
                    onToggle={(id) => dispatch({ type: 'toggle', id })}
                    onSelect={select}
                  />
                </>
              ) : (
                <p className="os-tree-hint">
                  {state.status === 'loading' ? 'Loading…' : 'No tree available.'}
                </p>
              )}
            </aside>
            <div
              className="os-divider"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize specification tree"
              tabIndex={0}
              onPointerDown={startResize}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') {
                  dispatch({ type: 'split', percent: state.splitPercent - 4 });
                } else if (event.key === 'ArrowRight') {
                  dispatch({ type: 'split', percent: state.splitPercent + 4 });
                }
              }}
            />
          </>
        ) : null}
        <main ref={detailsScrollRef} className="os-details-pane" aria-label="OpenSpec details">
          {state.mode === 'focus' ? (
            <button
              type="button"
              className="btn os-focus-exit"
              onClick={() => dispatch({ type: 'mode', mode: 'structured' })}
            >
              Show tree
            </button>
          ) : null}
          <OpenSpecDetails state={state} actions={actions} />
        </main>
      </div>
    </section>
  );
}

function DiagnosticsList({
  index,
  onOpen,
}: {
  index: OpenSpecIndex;
  onOpen(source: { path: string; range?: { startLine: number; endLine: number } }): void;
}) {
  return (
    <section className="os-diagnostics">
      <h2 className="os-section-title">Parsing warnings</h2>
      {index.diagnostics.length === 0 ? (
        <p className="os-subtitle">No parsing warnings.</p>
      ) : (
        <ul>
          {index.diagnostics.map((item, position) => (
            <li key={`${item.path}-${position}`}>
              <button
                type="button"
                className="os-text-link"
                onClick={() =>
                  onOpen({
                    path: item.path,
                    ...(item.line ? { range: { startLine: item.line, endLine: item.line } } : {}),
                  })
                }
              >
                {item.path}
                {item.line ? `:${item.line}` : ''}
              </button>
              <p>{item.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function filterLabel(entry: OpenSpecSearchEntry): string {
  return `${entry.context} · ${entry.title}`;
}
