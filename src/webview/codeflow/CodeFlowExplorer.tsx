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
  CodeFlowCallersResponse,
  CodeFlowContext,
  CodeFlowDocumentSymbol,
  CodeFlowDocumentSymbolsResponse,
  CodeFlowDirectoryResponse,
  CodeFlowFileSearchResponse,
  CodeFlowImplementationResponse,
  CodeFlowManualRelationship,
  CodeFlowManualRelationshipsResponse,
  CodeFlowPatch,
  CodeFlowReferencesResponse,
  CodeFlowSearchResponse,
  CodeFlowSearchResult,
  CodeFlowSource,
  CodeFlowStartResult,
  CodeFlowWorkspaceInfo,
} from '../../shared/codeflow';
import type { ProtocolRequestType, WebviewPushMessage } from '../../shared/protocol';
import type { BoardClientLike } from '../api/boardClient';
import { FlowDetails } from './FlowDetails';
import { FlowGraph } from './FlowGraph';
import { FlowTree } from './FlowTree';
import { ProjectExplorer } from './ProjectExplorer';
import { ProjectPreview } from './ProjectPreview';
import { ReadingList } from './ReadingList';
import {
  DEFAULT_CODE_FLOW_LAYOUT,
  normalizeLayout,
  readCodeFlowLayout,
  writeCodeFlowLayout,
  type CodeFlowLayout,
} from './layoutPersistence';
import {
  breadcrumbFor,
  codeFlowReducer,
  directoryKey,
  filterVisible,
  initialCodeFlowState,
  selectedNode,
  splitDirectoryKey,
  visibleOccurrenceRows,
  type CodeFlowProjectAction,
  type CodeFlowSelectedFile,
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
  const [layout, setLayout] = useState<CodeFlowLayout>({
    ...DEFAULT_CODE_FLOW_LAYOUT,
  });
  const [focusMode, setFocusMode] = useState(false);
  const focusSnapshot = useRef<CodeFlowLayout | undefined>(undefined);
  const searchSequence = useRef(0);
  const projectSearchSequence = useRef(0);
  const splitRef = useRef<HTMLDivElement | null>(null);
  const [graphPositions] = useState(
    () => new Map<string, { x: number; y: number }>(),
  );
  const lastSession = useRef<string | undefined>(undefined);
  const reportedRenders = useRef(new Set<string>());

  const report = useCallback((error: unknown) => {
    dispatch({
      type: 'notice',
      message: error instanceof Error ? error.message : 'The Code Flow operation failed.',
    });
  }, []);

  const dispatchProject = useCallback(
    (action: CodeFlowProjectAction) => dispatch({ type: 'project', action }),
    [],
  );
  const workspaceKey =
    state.project.activeWorkspaceId ?? state.workspaceName ?? 'workspace';

  useEffect(() => {
    writeCodeFlowLayout(workspaceKey, layout);
  }, [layout, workspaceKey]);

  const resetLayout = useCallback(() => {
    setLayout({ ...DEFAULT_CODE_FLOW_LAYOUT });
  }, []);

  const toggleFocusMode = useCallback(() => {
    if (!focusMode) {
      focusSnapshot.current = layout;
      setFocusMode(true);
    } else {
      if (focusSnapshot.current) {
        setLayout(focusSnapshot.current);
      }
      setFocusMode(false);
    }
  }, [focusMode, layout]);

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
    async (
      uri: string,
      position: { line: number; character: number },
      workspaceId?: string,
    ) => {
      if (!client) {
        return;
      }
      try {
        const result = await client.request<CodeFlowStartResult>('codeflow/startFlow', {
          uri,
          position,
          ...(workspaceId ? { workspaceId } : {}),
        });
        graphPositions.clear();
        reportedRenders.current.clear();
        dispatch({ type: 'start', result });
        dispatch({ type: 'clear-search' });
        setSearchInput('');
        const rootNode = result.nodes.find((node) => node.id === result.rootNodeId);
        if (rootNode) {
          dispatchProject({
            type: 'recent',
            entry: {
              uri: rootNode.uri,
              relativePath: rootNode.relativePath,
              name: rootNode.name,
              ...(rootNode.language ? { language: rootNode.language } : {}),
            },
          });
        }
      } catch (error) {
        report(error);
      }
    },
    [client, dispatchProject, graphPositions, report],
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

  useEffect(() => {
    if (state.sessionId === lastSession.current) {
      return;
    }
    lastSession.current = state.sessionId;
    graphPositions.clear();
    reportedRenders.current.clear();
  }, [graphPositions, state.sessionId]);

  const visibleOccurrenceCount = useMemo(
    () => visibleOccurrenceRows(state).length,
    [state],
  );

  useEffect(() => {
    if (
      !client ||
      !state.sessionId ||
      !state.lastTraceId ||
      state.renderedTraceId === state.lastTraceId ||
      reportedRenders.current.has(state.lastTraceId)
    ) {
      return undefined;
    }
    const traceId = state.lastTraceId;
    const sessionId = state.sessionId;
    const generation = state.generation;
    const timer = window.setTimeout(() => {
      reportedRenders.current.add(traceId);
      void client
        .request('codeflow/renderCompleted', {
          sessionId,
          generation,
          traceId,
          visibleOccurrenceCount,
        })
        .then(() => dispatch({ type: 'render-completed', traceId }))
        .catch(() => undefined);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    client,
    state.generation,
    state.lastTraceId,
    state.renderedTraceId,
    state.sessionId,
    visibleOccurrenceCount,
  ]);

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

  const loadDirectory = useCallback(
    async (workspaceId: string, relativePath: string, refresh = false) => {
      if (!client) {
        return;
      }
      const key = directoryKey(workspaceId, relativePath);
      dispatchProject({ type: 'directory-loading', key });
      try {
        const response = await client.request<CodeFlowDirectoryResponse>(
          refresh ? 'codeflow/refreshDirectory' : 'codeflow/listDirectory',
          { workspaceId, relativePath },
        );
        dispatchProject({
          type: 'directory',
          key,
          entries: response.entries,
          ...(response.partial ? { partial: true } : {}),
          ...(response.message ? { message: response.message } : {}),
        });
      } catch (error) {
        report(error);
      }
    },
    [client, dispatchProject, report],
  );

  useEffect(() => {
    if (!active || !client) {
      return undefined;
    }
    let cancelled = false;
    client
      .request<{ workspaces: CodeFlowWorkspaceInfo[] }>('codeflow/listWorkspaces', {})
      .then((response) => {
        if (!cancelled) {
          const activeId =
            state.project.activeWorkspaceId ?? response.workspaces[0]?.id;
          dispatchProject({
            type: 'workspaces',
            workspaces: response.workspaces,
            ...(activeId ? { activeWorkspaceId: activeId } : {}),
          });
          setLayout(readCodeFlowLayout(activeId ?? 'workspace'));
        }
      })
      .then(() =>
        client
          .request<CodeFlowManualRelationshipsResponse>(
            'codeflow/listManualRelations',
            {},
          )
          .then((response) => {
            if (!cancelled) {
              dispatchProject({
                type: 'manual-relations',
                relationships: response.relationships,
              });
            }
          }),
      )
      .catch((error: unknown) => {
        if (!cancelled) {
          report(error);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [active, client, dispatchProject, report, state.project.activeWorkspaceId]);

  useEffect(() => {
    const workspaceId = state.project.activeWorkspaceId;
    if (!active || !client || !workspaceId) {
      return;
    }
    const key = directoryKey(workspaceId, '');
    if (!state.project.entries[key] && !state.project.loading[key]) {
      void loadDirectory(workspaceId, '');
      dispatchProject({ type: 'toggle-directory', key });
    }
  }, [
    active,
    client,
    dispatchProject,
    loadDirectory,
    state.project.activeWorkspaceId,
    state.project.entries,
    state.project.loading,
  ]);

  useEffect(() => {
    if (!active || !client) {
      return undefined;
    }
    const query = state.project.searchQuery.trim();
    if (!query) {
      return undefined;
    }
    const workspaceId = state.project.activeWorkspaceId;
    if (!workspaceId) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const sequence = ++projectSearchSequence.current;
      client
        .request<CodeFlowFileSearchResponse>('codeflow/searchFiles', {
          workspaceId,
          query,
        })
        .then((response) => {
          if (sequence === projectSearchSequence.current) {
            dispatchProject({
              type: 'search',
              results: response.results,
              ...(response.partial ? { partial: true } : {}),
              ...(response.message ? { message: response.message } : {}),
            });
          }
        })
        .catch((error: unknown) => {
          if (sequence === projectSearchSequence.current) {
            dispatchProject({
              type: 'search-error',
              message:
                error instanceof Error ? error.message : 'The file search failed.',
            });
          }
        });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [
    active,
    client,
    dispatchProject,
    state.project.activeWorkspaceId,
    state.project.searchQuery,
  ]);

  const selectProjectWorkspace = useCallback(
    (workspaceId: string) => {
      dispatchProject({ type: 'active-workspace', workspaceId });
      setLayout(readCodeFlowLayout(workspaceId));
    },
    [dispatchProject],
  );

  const selectFile = useCallback(
    async (file: CodeFlowSelectedFile) => {
      if (!client) {
        return;
      }
      dispatchProject({ type: 'file-selected', file });
      try {
        const response = await client.request<CodeFlowDocumentSymbolsResponse>(
          'codeflow/getDocumentSymbols',
          {
            uri: file.uri,
            ...(state.project.activeWorkspaceId
              ? { workspaceId: state.project.activeWorkspaceId }
              : {}),
          },
        );
        dispatchProject({
          type: 'symbols',
          file,
          symbols: response.symbols,
        });
      } catch (error) {
        dispatchProject({ type: 'symbols', file, symbols: [] });
        report(error);
      }
    },
    [client, dispatchProject, report, state.project.activeWorkspaceId],
  );

  const selectSymbol = useCallback(
    async (symbol: CodeFlowDocumentSymbol) => {
      if (!client) {
        return;
      }
      dispatchProject({ type: 'symbol-selected', symbolId: symbol.id });
      dispatchProject({ type: 'preview-loading' });
      try {
        const source = await client.request<CodeFlowSource>(
          'codeflow/getSourcePreview',
          {
            uri: symbol.uri,
            range: symbol.range,
            selectionRange: symbol.selectionRange,
            ...(state.project.activeWorkspaceId
              ? { workspaceId: state.project.activeWorkspaceId }
              : {}),
          },
        );
        dispatchProject({ type: 'preview', source });
      } catch (error) {
        dispatchProject({
          type: 'preview',
          source: {
            nodeId: symbol.id,
            text: '',
            startLine: symbol.range.startLine + 1,
            endLine: symbol.range.endLine + 1,
            language: symbol.language ?? 'dart',
            unavailable:
              error instanceof Error ? error.message : 'The source preview failed.',
          },
        });
      }
    },
    [client, dispatchProject, state.project.activeWorkspaceId],
  );

  const exploreSymbol = useCallback(
    (symbol: CodeFlowDocumentSymbol) => {
      void startFlow(
        symbol.uri,
        {
          line: symbol.selectionRange.startLine,
          character: symbol.selectionRange.startCharacter,
        },
        state.project.activeWorkspaceId,
      );
    },
    [startFlow, state.project.activeWorkspaceId],
  );

  const findCallers = useCallback(
    async (symbol: CodeFlowDocumentSymbol) => {
      if (!client) {
        return;
      }
      try {
        const callers = await client.request<CodeFlowCallersResponse>(
          'codeflow/findCallersAt',
          {
            uri: symbol.uri,
            position: {
              line: symbol.selectionRange.startLine,
              character: symbol.selectionRange.startCharacter,
            },
            ...(state.project.activeWorkspaceId
              ? { workspaceId: state.project.activeWorkspaceId }
              : {}),
          },
        );
        dispatchProject({ type: 'callers', callers });
      } catch (error) {
        report(error);
      }
    },
    [client, dispatchProject, report, state.project.activeWorkspaceId],
  );

  const findReferences = useCallback(
    async (symbol: CodeFlowDocumentSymbol) => {
      if (!client) {
        return;
      }
      try {
        const references = await client.request<CodeFlowReferencesResponse>(
          'codeflow/findReferences',
          {
            uri: symbol.uri,
            position: {
              line: symbol.selectionRange.startLine,
              character: symbol.selectionRange.startCharacter,
            },
            ...(state.project.activeWorkspaceId
              ? { workspaceId: state.project.activeWorkspaceId }
              : {}),
          },
        );
        dispatchProject({ type: 'references', references });
      } catch (error) {
        report(error);
      }
    },
    [client, dispatchProject, report, state.project.activeWorkspaceId],
  );

  const openLocation = useCallback(
    async (uri: string, range: { startLine: number; startCharacter: number; endLine: number; endCharacter: number }) => {
      if (!client) {
        return;
      }
      try {
        await client.request('codeflow/openLocation', { uri, range });
      } catch (error) {
        report(error);
      }
    },
    [client, report],
  );

  useEffect(() => {
    for (const nodeId of state.pins) {
      if (!state.sources[nodeId] && !state.sourceLoading[nodeId]) {
        void loadSource(nodeId);
      }
    }
  }, [loadSource, state.pins, state.sourceLoading, state.sources]);

  const togglePin = useCallback(() => {
    if (!node) {
      return;
    }
    dispatch({ type: 'toggle-pin', nodeId: node.id });
    if (!state.pins.includes(node.id) && !state.sources[node.id]) {
      void loadSource(node.id);
    }
  }, [loadSource, node, state.pins, state.sources]);

  const openNodeInEditor = useCallback(
    async (nodeId: string) => {
      if (!client || !state.sessionId) {
        return;
      }
      try {
        await client.request('codeflow/openInEditor', {
          sessionId: state.sessionId,
          nodeId,
        });
      } catch (error) {
        report(error);
      }
    },
    [client, report, state.sessionId],
  );

  const copyPinned = useCallback(
    async (nodeId: string) => {
      const pinnedSource = state.sources[nodeId];
      if (!pinnedSource?.text) {
        return;
      }
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error('Clipboard unavailable.');
        }
        await navigator.clipboard.writeText(pinnedSource.text);
        dispatch({ type: 'notice', message: 'Pinned source copied to the clipboard.' });
      } catch {
        dispatch({ type: 'notice', message: 'Could not copy the pinned source.' });
      }
    },
    [state.sources],
  );

  const bindManualRelationship = useCallback(async () => {
    const flowNode = selectedNode(state);
    const symbol = state.project.selectedSymbolId
      ? state.project.symbols.find(
          (entry) => entry.id === state.project.selectedSymbolId,
        )
      : undefined;
    if (
      !client ||
      !flowNode ||
      !symbol ||
      !state.project.activeWorkspaceId
    ) {
      return;
    }
    try {
      const relationship = await client.request<CodeFlowManualRelationship>(
        'codeflow/bindManualRelation',
        {
          from: {
            workspaceId: flowNode.workspaceId,
            uri: flowNode.uri,
            relativePath: flowNode.relativePath,
            name: flowNode.name,
            qualifiedName: flowNode.qualifiedName,
            ...(flowNode.ownerName ? { ownerName: flowNode.ownerName } : {}),
            kind: flowNode.kind,
            language: flowNode.language,
            range: flowNode.range,
            selectionRange: flowNode.selectionRange,
          },
          to: {
            workspaceId: state.project.activeWorkspaceId,
            uri: symbol.uri,
            relativePath: symbol.relativePath,
            name: symbol.name,
            qualifiedName: symbol.qualifiedName,
            ...(symbol.ownerName ? { ownerName: symbol.ownerName } : {}),
            kind: symbol.kind,
            ...(symbol.language ? { language: symbol.language } : {}),
            range: symbol.range,
            selectionRange: symbol.selectionRange,
          },
        },
      );
      dispatchProject({
        type: 'manual-relations',
        relationships: [
          ...state.project.manualRelations.filter(
            (entry) => entry.id !== relationship.id,
          ),
          relationship,
        ],
      });
    } catch (error) {
      report(error);
    }
  }, [client, dispatchProject, report, state]);

  const exploreManualTarget = useCallback(
    (
      workspaceId: string,
      uri: string,
      line: number,
      character: number,
    ) => {
      void startFlow(uri, { line, character }, workspaceId);
    },
    [startFlow],
  );

  const removeManualRelationship = useCallback(
    async (id: string) => {
      if (!client) {
        return;
      }
      try {
        await client.request('codeflow/removeManualRelation', { id });
        dispatchProject({
          type: 'manual-relations',
          relationships: state.project.manualRelations.filter(
            (entry) => entry.id !== id,
          ),
        });
      } catch (error) {
        report(error);
      }
    },
    [client, dispatchProject, report, state.project.manualRelations],
  );

  const refreshPinnedSource = useCallback(
    async (nodeId: string) => {
      if (!client || !state.sessionId) {
        return;
      }
      dispatch({ type: 'source-loading', nodeId });
      try {
        const pinnedSource = await client.request<CodeFlowSource>(
          'codeflow/getSourceCode',
          {
            sessionId: state.sessionId,
            nodeId,
            refresh: true,
          },
        );
        dispatch({ type: 'source', source: pinnedSource });
      } catch (error) {
        report(error);
      }
    },
    [client, report, state.sessionId],
  );

  const selectPinnedNode = useCallback(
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

  const findCallersForNode = useCallback(async () => {
    if (!client || !state.sessionId || !node) {
      return;
    }
    try {
      const callers = await client.request<CodeFlowCallersResponse>(
        'codeflow/findCallers',
        { sessionId: state.sessionId, nodeId: node.id },
      );
      dispatchProject({ type: 'callers', callers });
    } catch (error) {
      report(error);
    }
  }, [client, dispatchProject, node, report, state.sessionId]);

  const addCallSiteTarget = useCallback(
    async (edgeId: string) => {
      if (!client || !state.sessionId) {
        return;
      }
      const edge = state.edges[edgeId];
      if (!edge) {
        return;
      }
      const existing = Object.values(state.occurrences).find(
        (occurrence) => occurrence.nodeId === edge.toNodeId,
      );
      if (existing) {
        selectOccurrence(existing.id);
        return;
      }
      const origin =
        (state.selectedOccurrenceId
          ? state.occurrences[state.selectedOccurrenceId]
          : undefined) ??
        Object.values(state.occurrences).find(
          (occurrence) => occurrence.nodeId === edge.fromNodeId,
        );
      if (!origin) {
        return;
      }
      try {
        const patch = await client.request<CodeFlowPatch>('codeflow/expandNode', {
          sessionId: state.sessionId,
          occurrenceId: origin.id,
        });
        dispatch({ type: 'patch', patch });
        const target = patch.addedOccurrences?.find(
          (occurrence) => occurrence.nodeId === edge.toNodeId,
        );
        if (target) {
          selectOccurrence(target.id);
        }
      } catch (error) {
        report(error);
      }
    },
    [
      client,
      report,
      selectOccurrence,
      state.edges,
      state.occurrences,
      state.selectedOccurrenceId,
      state.sessionId,
    ],
  );

  const openCallSiteTarget = useCallback(
    (edgeId: string) => {
      const edge = state.edges[edgeId];
      if (edge) {
        void openNodeInEditor(edge.toNodeId);
      }
    },
    [openNodeInEditor, state.edges],
  );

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

  const projectExplorer = (
    <ProjectExplorer
      state={state}
      onSelectWorkspace={selectProjectWorkspace}
      onToggleDirectory={(key) => {
        const { workspaceId, relativePath } = splitDirectoryKey(key);
        const wasExpanded = Boolean(state.project.expanded[key]);
        dispatchProject({ type: 'toggle-directory', key });
        if (
          !wasExpanded &&
          !state.project.entries[key] &&
          !state.project.loading[key]
        ) {
          void loadDirectory(workspaceId, relativePath);
        }
      }}
      onRefreshDirectory={(key) => {
        const { workspaceId, relativePath } = splitDirectoryKey(key);
        void loadDirectory(workspaceId, relativePath, true);
      }}
      onSearchInput={(query) =>
        dispatchProject(
          query.trim()
            ? { type: 'search-loading', query }
            : { type: 'clear-search' },
        )
      }
      onSelectFile={(file) => void selectFile(file)}
      onSelectSymbol={(symbol) => void selectSymbol(symbol)}
      onExploreSymbol={exploreSymbol}
      onFindCallers={(symbol) => void findCallers(symbol)}
      onFindReferences={(symbol) => void findReferences(symbol)}
      onOpenLocation={(uri, range) => void openLocation(uri, range)}
      onSelectRecent={(entry) =>
        void selectFile({
          uri: entry.uri,
          relativePath: entry.relativePath,
        })
      }
    />
  );

  const breadcrumbsElement = (
    <div className="cf-breadcrumbs" aria-label="Selected path">
      {breadcrumbs.length === 0 ? (
        <span className="cf-breadcrumb-empty">No selected path</span>
      ) : (
        breadcrumbs.map((item, index) => (
          <span key={item.occurrence.id}>
            {index > 0 ? <span className="cf-breadcrumb-sep">→</span> : null}
            <button
              type="button"
              className="cf-breadcrumb"
              aria-current={index === breadcrumbs.length - 1 ? 'page' : undefined}
              onClick={() => selectOccurrence(item.occurrence.id)}
            >
              {item.node.name}
            </button>
          </span>
        ))
      )}
    </div>
  );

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

  const startResize = (kind: 'left' | 'center') => (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();
    const container = splitRef.current;
    if (!container) {
      return;
    }
    const startX = event.clientX;
    const startLayout = layout;
    const width = container.getBoundingClientRect().width || 1;
    const move = (moveEvent: PointerEvent) => {
      const delta = ((moveEvent.clientX - startX) / width) * 100;
      setLayout(
        normalizeLayout(
          kind === 'left'
            ? { ...startLayout, leftWidth: startLayout.leftWidth + delta }
            : { ...startLayout, centerWidth: startLayout.centerWidth + delta },
        ),
      );
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const resizeByKeyboard = (kind: 'left' | 'center', delta: number) => {
    setLayout((current) =>
      normalizeLayout(
        kind === 'left'
          ? { ...current, leftWidth: current.leftWidth + delta }
          : { ...current, centerWidth: current.centerWidth + delta },
      ),
    );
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
            {state.project.workspaces.find(
              (workspace) => workspace.id === state.project.activeWorkspaceId,
            )?.name ??
              state.workspaceName ??
              'Workspace'}
            {node ? ` · ${node.qualifiedName}` : ''}
          </span>
        </div>
        <div className="cf-header-actions">
          <button
            type="button"
            className="btn"
            aria-label="Back"
            disabled={state.historyIndex <= 0}
            onClick={() => dispatch({ type: 'back' })}
          >
            Back
          </button>
          <button
            type="button"
            className="btn"
            aria-label="Forward"
            disabled={state.historyIndex >= state.history.length - 1}
            onClick={() => dispatch({ type: 'forward' })}
          >
            Forward
          </button>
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
          <button type="button" className="btn" onClick={resetLayout}>
            Reset Layout
          </button>
          <button
            type="button"
            className={`btn ${state.readerMode === 'reading' ? 'cf-button-active' : ''}`}
            aria-pressed={state.readerMode === 'reading'}
            onClick={() =>
              dispatch({
                type: 'reader-mode',
                mode: state.readerMode === 'reading' ? 'source' : 'reading',
              })
            }
          >
            Reading
          </button>
          <button
            type="button"
            className={`btn ${focusMode ? 'cf-button-active' : ''}`}
            aria-pressed={focusMode}
            onClick={toggleFocusMode}
          >
            Focus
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

      {state.status.kind === 'stale' ||
      state.status.kind === 'limit' ||
      state.status.kind === 'error' ||
      state.status.kind === 'timeout' ||
      state.status.kind === 'unresolved' ||
      state.status.kind === 'partial' ? (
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

      <div className={`cf-body ${focusMode ? 'cf-body-focus' : ''}`} ref={splitRef}>
        {!focusMode && !layout.leftCollapsed ? (
          <>
            <aside
              className="cf-project-pane"
              style={{ width: `${layout.leftWidth}%` }}
              aria-label="Project and symbols"
            >
              {projectExplorer}
              <button
                type="button"
                className="cf-collapse-pane"
                onClick={() =>
                  setLayout((current) => ({ ...current, leftCollapsed: true }))
                }
              >
                Hide project
              </button>
            </aside>
            <div
              className="cf-divider"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize project and flow panes"
              tabIndex={0}
              onPointerDown={startResize('left')}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') {
                  resizeByKeyboard('left', -2);
                } else if (event.key === 'ArrowRight') {
                  resizeByKeyboard('left', 2);
                }
              }}
            />
          </>
        ) : null}

        {!focusMode && !layout.centerCollapsed ? (
          <>
            <section
              className="cf-explore-pane"
              style={{ width: `${layout.centerWidth}%` }}
              aria-label="Code flow exploration"
            >
              {state.sessionId ? breadcrumbsElement : null}
              {state.sessionId ? (
                state.view === 'tree' ? (
                  <FlowTree
                    state={state}
                    onSelect={selectOccurrence}
                    onExpand={expand}
                    onCollapse={collapse}
                    onDiscard={discard}
                    onLoadMore={(occurrenceId) =>
                      dispatch({ type: 'load-more', occurrenceId })
                    }
                  />
                ) : (
                  <FlowGraph
                    state={state}
                    positions={graphPositions}
                    onSelectOccurrence={selectOccurrence}
                    onExpand={expand}
                  />
                )
              ) : state.availability === 'unavailable' ? (
                <LanguageUnavailableState message={state.availabilityMessage} />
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
              )}
              <button
                type="button"
                className="cf-collapse-pane"
                onClick={() =>
                  setLayout((current) => ({ ...current, centerCollapsed: true }))
                }
              >
                Hide flow
              </button>
            </section>
            <div
              className="cf-divider"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize flow and source panes"
              tabIndex={0}
              onPointerDown={startResize('center')}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') {
                  resizeByKeyboard('center', -2);
                } else if (event.key === 'ArrowRight') {
                  resizeByKeyboard('center', 2);
                }
              }}
            />
          </>
        ) : null}

        <main
          className={`cf-details-pane ${
            state.readerMode === 'reading' ? 'cf-details-reading' : ''
          }`}
          aria-label="Code Flow details"
        >
          <div className="cf-reader-toolbar">
            {layout.leftCollapsed && !focusMode ? (
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setLayout((current) => ({ ...current, leftCollapsed: false }))
                }
              >
                Show project
              </button>
            ) : null}
            {layout.centerCollapsed && !focusMode ? (
              <button
                type="button"
                className="btn"
                onClick={() =>
                  setLayout((current) => ({ ...current, centerCollapsed: false }))
                }
              >
                Show flow
              </button>
            ) : null}
            {focusMode ? breadcrumbsElement : null}
          </div>
          {state.readerMode === 'reading' ? (
            <ReadingList
              state={state}
              onSelect={selectPinnedNode}
              onUnpin={(nodeId) => dispatch({ type: 'unpin', nodeId })}
              onMove={(nodeId, direction) =>
                dispatch({ type: 'move-pin', nodeId, direction })
              }
              onOpenEditor={(nodeId) => void openNodeInEditor(nodeId)}
              onCopy={(nodeId) => void copyPinned(nodeId)}
              onRefresh={(nodeId) => void refreshPinnedSource(nodeId)}
            />
          ) : (
            <>
              {!focusMode ? (
                <ProjectPreview
                  state={state}
                  onClose={() => dispatchProject({ type: 'clear-preview' })}
                  onOpenEditor={() => {
                    const symbol = state.project.selectedSymbolId
                      ? state.project.symbols.find(
                          (entry) => entry.id === state.project.selectedSymbolId,
                        )
                      : undefined;
                    if (symbol) {
                      void openLocation(symbol.uri, symbol.selectionRange);
                    } else if (state.project.selectedFile) {
                      void openLocation(state.project.selectedFile.uri, {
                        startLine: 0,
                        startCharacter: 0,
                        endLine: 0,
                        endCharacter: 0,
                      });
                    }
                  }}
                  onSelectCaller={(uri, line, character) =>
                    void openLocation(uri, {
                      startLine: line,
                      startCharacter: character,
                      endLine: line,
                      endCharacter: character + 1,
                    })
                  }
                  onBindManual={() => void bindManualRelationship()}
                  onExploreManual={exploreManualTarget}
                  onRemoveManual={(id) => void removeManualRelationship(id)}
                  canBindManual={Boolean(
                    node &&
                      state.project.selectedSymbolId &&
                      state.project.symbols.find(
                        (entry) => entry.id === state.project.selectedSymbolId,
                      )?.uri !== node.uri,
                  )}
                />
              ) : null}
              {state.sessionId ? (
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
                  onPin={togglePin}
                  pinned={Boolean(node && state.pins.includes(node.id))}
                  onFindCallers={() => void findCallersForNode()}
                  onAddCallSite={(edgeId) => void addCallSiteTarget(edgeId)}
                  onOpenCallSite={openCallSiteTarget}
                />
              ) : (
                <div className="cf-details-empty">
                  <h2>Start or select a flow</h2>
                  <p>
                    Choose a file and symbol from the project panel, or search for a
                    function to begin reading.
                  </p>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </section>
  );
}

function LanguageUnavailableState({ message }: { message?: string }) {
  return (
    <div className="cf-search-state">
      <h2>Language analysis unavailable</h2>
      <p>
        {message ??
          'Enable the language features for the file you want to explore.'}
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
        Search for a function or method, or run <strong>Explore Code Flow</strong>{' '}
        from an editor with the cursor on a method.
      </p>
      <label className="cf-search-field">
        <span>Symbol</span>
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
        <p className="cf-panel-state">No functions or methods matched.</p>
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
