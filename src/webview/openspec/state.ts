import type {
  OpenSpecComparison,
  OpenSpecElementDetail,
  OpenSpecIndex,
  OpenSpecReviewRecord,
  OpenSpecReviewState,
  OpenSpecSearchEntry,
} from '../../shared/openspec';

export type OpenSpecFilter =
  | 'active-changes'
  | 'archived-changes'
  | 'current-specifications'
  | 'added'
  | 'modified'
  | 'removed'
  | 'renamed'
  | 'not-reviewed'
  | 'reviewed'
  | 'needs-revision'
  | 'content-updated'
  | 'parsing-warnings';

export type ExplorerTab = 'overview' | 'proposal' | 'specifications' | 'design' | 'tasks';
export type ReadingMode = 'structured' | 'document' | 'focus';

export interface ExplorerState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  index?: OpenSpecIndex;
  reviews: Record<string, OpenSpecReviewRecord>;
  selectedKey?: string;
  element?: OpenSpecElementDetail;
  elementStatus: 'idle' | 'loading' | 'ready' | 'missing';
  expanded: Record<string, boolean>;
  query: string;
  filters: OpenSpecFilter[];
  tab: ExplorerTab;
  tabTouched: boolean;
  mode: ReadingMode;
  splitPercent: number;
  compare?: OpenSpecComparison;
  error?: string;
  notice?: string;
}

export type ExplorerAction =
  | { type: 'load-start' }
  | { type: 'load-success'; index: OpenSpecIndex }
  | { type: 'load-error'; message: string }
  | { type: 'reviews-success'; records: OpenSpecReviewRecord[] }
  | { type: 'index-updated'; index: OpenSpecIndex }
  | { type: 'select'; key: string }
  | { type: 'clear-selection' }
  | { type: 'element-loading' }
  | { type: 'element-success'; element: OpenSpecElementDetail }
  | { type: 'element-missing' }
  | { type: 'toggle'; id: string }
  | { type: 'expand-all'; ids: string[] }
  | { type: 'collapse-all' }
  | { type: 'query'; query: string }
  | { type: 'toggle-filter'; filter: OpenSpecFilter }
  | { type: 'clear-filters' }
  | { type: 'tab'; tab: ExplorerTab }
  | { type: 'mode'; mode: ReadingMode }
  | { type: 'split'; percent: number }
  | { type: 'review-success'; record: OpenSpecReviewRecord }
  | { type: 'compare-success'; comparison: OpenSpecComparison }
  | { type: 'message'; message: string }
  | { type: 'clear-message' }
  | { type: 'clear-compare' };

export const initialExplorerState: ExplorerState = {
  status: 'idle',
  reviews: {},
  elementStatus: 'idle',
  expanded: {
    'group:specifications': true,
    'group:active-changes': true,
    'group:archived-changes': false,
  },
  query: '',
  filters: [],
  tab: 'overview',
  tabTouched: false,
  mode: 'structured',
  splitPercent: 32,
};

export function explorerReducer(
  state: ExplorerState,
  action: ExplorerAction,
): ExplorerState {
  switch (action.type) {
    case 'load-start':
      return { ...state, status: 'loading', error: undefined };
    case 'load-success':
      return {
        ...withValidSelection(state, action.index),
        status: 'ready',
        index: action.index,
        error: undefined,
      };
    case 'load-error':
      return { ...state, status: 'error', error: action.message };
    case 'reviews-success':
      return {
        ...state,
        reviews: Object.fromEntries(
          action.records.map((record) => [record.elementKey, record]),
        ),
      };
    case 'index-updated':
      return {
        ...withValidSelection(state, action.index),
        status: 'ready',
        index: action.index,
      };
    case 'select':
      return {
        ...state,
        selectedKey: action.key,
        element: undefined,
        elementStatus: 'loading',
        compare: undefined,
        tab: state.tabTouched ? state.tab : 'overview',
      };
    case 'clear-selection':
      return {
        ...state,
        selectedKey: undefined,
        element: undefined,
        elementStatus: 'idle',
        compare: undefined,
      };
    case 'element-loading':
      return { ...state, elementStatus: 'loading' };
    case 'element-success': {
      const tab = defaultTab(action.element);
      return {
        ...state,
        element: action.element,
        elementStatus: 'ready',
        tab: state.tabTouched ? state.tab : tab,
      };
    }
    case 'element-missing':
      return {
        ...state,
        element: undefined,
        elementStatus: 'missing',
      };
    case 'toggle':
      return {
        ...state,
        expanded: { ...state.expanded, [action.id]: !state.expanded[action.id] },
      };
    case 'expand-all':
      return {
        ...state,
        expanded: Object.fromEntries(action.ids.map((id) => [id, true])),
      };
    case 'collapse-all':
      return { ...state, expanded: {} };
    case 'query':
      return { ...state, query: action.query };
    case 'toggle-filter':
      return {
        ...state,
        filters: state.filters.includes(action.filter)
          ? state.filters.filter((filter) => filter !== action.filter)
          : [...state.filters, action.filter],
      };
    case 'clear-filters':
      return { ...state, filters: [], query: '' };
    case 'tab':
      return { ...state, tab: action.tab, tabTouched: true };
    case 'mode':
      return { ...state, mode: action.mode };
    case 'split':
      return { ...state, splitPercent: Math.min(55, Math.max(22, action.percent)) };
    case 'review-success':
      return {
        ...state,
        reviews: { ...state.reviews, [action.record.elementKey]: action.record },
        element: state.element
          ? { ...state.element, review: action.record.state }
          : state.element,
      };
    case 'compare-success':
      return { ...state, compare: action.comparison };
    case 'message':
      return { ...state, notice: action.message };
    case 'clear-message':
      return { ...state, notice: undefined };
    case 'clear-compare':
      return { ...state, compare: undefined };
    default:
      return state;
  }
}

export function reviewStateOf(
  entry: OpenSpecSearchEntry,
  reviews: Record<string, OpenSpecReviewRecord>,
): OpenSpecReviewState {
  const record = reviews[entry.key];
  if (!record) {
    return 'not-reviewed';
  }
  if (record.state === 'not-reviewed') {
    return 'not-reviewed';
  }
  if (entry.contentHash && record.contentHash !== entry.contentHash) {
    return 'content-updated';
  }
  return record.state;
}

export function entryMatchesFilters(
  entry: OpenSpecSearchEntry,
  filters: readonly OpenSpecFilter[],
  reviews: Record<string, OpenSpecReviewRecord>,
): boolean {
  if (filters.length === 0) {
    return true;
  }
  const review = reviewStateOf(entry, reviews);
  return filters.some((filter) => {
    switch (filter) {
      case 'active-changes':
        return entry.changeActive === true;
      case 'archived-changes':
        return entry.changeActive === false;
      case 'current-specifications':
        return (
          entry.kind === 'capability' ||
          entry.kind === 'requirement' ||
          entry.kind === 'scenario'
        );
      case 'added':
        return entry.operation === 'ADDED';
      case 'modified':
        return entry.operation === 'MODIFIED';
      case 'removed':
        return entry.operation === 'REMOVED';
      case 'renamed':
        return entry.operation === 'RENAMED';
      case 'not-reviewed':
        return review === 'not-reviewed';
      case 'reviewed':
        return review === 'reviewed';
      case 'needs-revision':
        return review === 'needs-revision';
      case 'content-updated':
        return review === 'content-updated';
      case 'parsing-warnings':
        return false;
    }
  });
}

function defaultTab(element: OpenSpecElementDetail): ExplorerTab {
  return element.kind === 'change' ? 'overview' : 'overview';
}

function withValidSelection(state: ExplorerState, index: OpenSpecIndex): ExplorerState {
  if (!state.selectedKey || index.search.some((entry) => entry.key === state.selectedKey)) {
    return state;
  }
  return {
    ...state,
    selectedKey: undefined,
    element: undefined,
    elementStatus: 'idle',
    compare: undefined,
  };
}
