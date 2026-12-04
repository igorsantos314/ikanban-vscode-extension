import type { TaskCursor } from '../shared/board';
import { acquireWebviewApi, type VsCodeApiLike } from './vscodeApi';

export const VIEW_STATE_VERSION = 1;
export const VIEW_STATE_MAX_BYTES = 64 * 1024;
export const VIEW_STATE_DEBOUNCE_MS = 200;

const AREAS = new Set(['board', 'openSpec']);
const TABS = new Set(['overview', 'proposal', 'specifications', 'design', 'tasks']);
const MODES = new Set(['structured', 'document', 'focus']);
const DEFAULT_SPLIT = 32;

export type PersistedArea = 'board' | 'openSpec';

export interface ScrollOffset {
  top: number;
  left: number;
}

export interface PersistedPage {
  cursor: TaskCursor | null;
  hasMore: boolean;
  tasksRevision: string;
}

export interface ExplorerViewState {
  selectedKey?: string;
  expanded: Record<string, boolean>;
  tab: string;
  mode: string;
  splitPercent: number;
  tabTouched: boolean;
}

export interface WebviewViewState {
  version: number;
  workspaceKey: string;
  area: PersistedArea;
  scroll: Record<string, ScrollOffset>;
  pages: Record<string, PersistedPage>;
  explorer: ExplorerViewState;
}

export interface ViewStatePatch {
  area?: PersistedArea;
  scroll?: Record<string, ScrollOffset>;
  pages?: Record<string, PersistedPage | null>;
  explorer?: Partial<ExplorerViewState>;
}

export interface ViewStateStorage {
  get(): unknown;
  set(value: unknown): void;
}

export interface ViewStateStore {
  readonly workspaceKey: string;
  current(): WebviewViewState;
  update(patch: ViewStatePatch): void;
  getScroll(key: string): ScrollOffset | undefined;
  setScroll(key: string, offset: ScrollOffset): void;
  getPage(columnId: string): PersistedPage | undefined;
  setPage(columnId: string, page: PersistedPage): void;
  clearPage(columnId: string): void;
  flush(): void;
  dispose(): void;
}

export function defaultExplorerViewState(): ExplorerViewState {
  return {
    expanded: {
      'group:specifications': true,
      'group:active-changes': true,
      'group:archived-changes': false,
    },
    tab: 'overview',
    mode: 'structured',
    splitPercent: DEFAULT_SPLIT,
    tabTouched: false,
  };
}

export function defaultViewState(workspaceKey: string): WebviewViewState {
  return {
    version: VIEW_STATE_VERSION,
    workspaceKey,
    area: 'board',
    scroll: {},
    pages: {},
    explorer: defaultExplorerViewState(),
  };
}

export function parseViewState(value: unknown, workspaceKey: string): WebviewViewState | undefined {
  const parsed = toRecord(value);
  if (!parsed) {
    return undefined;
  }
  if (parsed.version !== VIEW_STATE_VERSION || parsed.workspaceKey !== workspaceKey) {
    return undefined;
  }
  if (byteLength(parsed) > VIEW_STATE_MAX_BYTES) {
    return undefined;
  }

  const state = defaultViewState(workspaceKey);
  if (isArea(parsed.area)) {
    state.area = parsed.area;
  }
  const scroll = toRecord(parsed.scroll);
  if (scroll) {
    for (const [key, value] of Object.entries(scroll)) {
      const offset = parseScroll(value);
      if (offset) {
        state.scroll[key] = offset;
      }
    }
  }
  const pages = toRecord(parsed.pages);
  if (pages) {
    for (const [columnId, value] of Object.entries(pages)) {
      const page = parsePage(value);
      if (page) {
        state.pages[columnId] = page;
      }
    }
  }
  const explorer = toRecord(parsed.explorer);
  if (explorer) {
    state.explorer = mergeExplorer(state.explorer, explorer);
  }
  return state;
}

export function createMemoryViewStateStorage(initial?: unknown): ViewStateStorage {
  let value = initial;
  return {
    get: () => value,
    set: (next) => {
      value = next;
    },
  };
}

export function createWebviewViewStateStorage(
  api: VsCodeApiLike | undefined = acquireWebviewApi(),
): ViewStateStorage {
  if (api?.getState && api.setState) {
    return {
      get: () => api.getState!(),
      set: (value) => api.setState!(value),
    };
  }
  return createMemoryViewStateStorage();
}

export function createViewStateStore(
  storage: ViewStateStorage,
  workspaceKey: string,
  options: { debounceMs?: number } = {},
): ViewStateStore {
  const debounceMs = options.debounceMs ?? VIEW_STATE_DEBOUNCE_MS;
  let state = readState(storage, workspaceKey);
  let timer: ReturnType<typeof setTimeout> | undefined;

  const persist = (): void => {
    if (byteLength(state) > VIEW_STATE_MAX_BYTES) {
      return;
    }
    try {
      storage.set(state);
    } catch {
      // View state is best-effort; the in-memory copy keeps working.
    }
  };

  const flush = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
    persist();
  };

  const schedule = (): void => {
    if (debounceMs <= 0) {
      flush();
      return;
    }
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = undefined;
      persist();
    }, debounceMs);
  };

  return {
    workspaceKey,
    current: () => state,
    update(patch) {
      state = applyPatch(state, patch);
      schedule();
    },
    getScroll(key) {
      return state.scroll[key];
    },
    setScroll(key, offset) {
      state = applyPatch(state, { scroll: { [key]: offset } });
      schedule();
    },
    getPage(columnId) {
      return state.pages[columnId];
    },
    setPage(columnId, page) {
      state = applyPatch(state, { pages: { [columnId]: page } });
      schedule();
    },
    clearPage(columnId) {
      state = applyPatch(state, { pages: { [columnId]: null } });
      schedule();
    },
    flush,
    dispose: flush,
  };
}

export function workspaceKeyFromDocument(doc: Document | undefined = defaultDocument()): string {
  const key = doc?.body?.dataset?.workspace;
  return key && key.length > 0 ? key : 'default-workspace';
}

function applyPatch(state: WebviewViewState, patch: ViewStatePatch): WebviewViewState {
  const next: WebviewViewState = {
    ...state,
    scroll: { ...state.scroll },
    pages: { ...state.pages },
    explorer: { ...state.explorer },
  };
  if (patch.area && AREAS.has(patch.area)) {
    next.area = patch.area;
  }
  if (patch.scroll) {
    for (const [key, value] of Object.entries(patch.scroll)) {
      const offset = parseScroll(value);
      if (offset) {
        next.scroll[key] = offset;
      }
    }
  }
  if (patch.pages) {
    for (const [columnId, value] of Object.entries(patch.pages)) {
      if (value === null) {
        delete next.pages[columnId];
        continue;
      }
      const page = parsePage(value);
      if (page) {
        next.pages[columnId] = page;
      }
    }
  }
  if (patch.explorer) {
    next.explorer = mergeExplorer(next.explorer, patch.explorer);
  }
  return next;
}

function mergeExplorer(
  base: ExplorerViewState,
  patch: Record<string, unknown> | Partial<ExplorerViewState>,
): ExplorerViewState {
  const next: ExplorerViewState = { ...base, expanded: { ...base.expanded } };
  if ('selectedKey' in patch) {
    if (typeof patch.selectedKey === 'string' && patch.selectedKey.length > 0) {
      next.selectedKey = patch.selectedKey;
    } else {
      delete next.selectedKey;
    }
  }
  if (isRecord(patch.expanded)) {
    next.expanded = Object.fromEntries(
      Object.entries(patch.expanded).filter((entry): entry is [string, boolean] => {
        return typeof entry[1] === 'boolean';
      }),
    );
  }
  if (typeof patch.tab === 'string' && TABS.has(patch.tab)) {
    next.tab = patch.tab;
  }
  if (typeof patch.mode === 'string' && MODES.has(patch.mode)) {
    next.mode = patch.mode;
  }
  if (typeof patch.splitPercent === 'number' && Number.isFinite(patch.splitPercent)) {
    next.splitPercent = Math.min(55, Math.max(22, patch.splitPercent));
  }
  if (typeof patch.tabTouched === 'boolean') {
    next.tabTouched = patch.tabTouched;
  }
  return next;
}

function readState(storage: ViewStateStorage, workspaceKey: string): WebviewViewState {
  try {
    return parseViewState(storage.get(), workspaceKey) ?? defaultViewState(workspaceKey);
  } catch {
    return defaultViewState(workspaceKey);
  }
}

function parseScroll(value: unknown): ScrollOffset | undefined {
  const record = toRecord(value);
  if (!record) {
    return undefined;
  }
  const top = toOffset(record.top);
  const left = toOffset(record.left);
  if (top === undefined || left === undefined) {
    return undefined;
  }
  return { top, left };
}

function parsePage(value: unknown): PersistedPage | undefined {
  const record = toRecord(value);
  if (!record) {
    return undefined;
  }
  if (typeof record.tasksRevision !== 'string' || typeof record.hasMore !== 'boolean') {
    return undefined;
  }
  const cursor = record.cursor === null ? null : parseCursor(record.cursor);
  if (cursor === undefined) {
    return undefined;
  }
  return { cursor, hasMore: record.hasMore, tasksRevision: record.tasksRevision };
}

function parseCursor(value: unknown): TaskCursor | undefined {
  const record = toRecord(value);
  if (
    !record ||
    typeof record.taskId !== 'string' ||
    typeof record.position !== 'number' ||
    !Number.isFinite(record.position)
  ) {
    return undefined;
  }
  return { position: record.position, taskId: record.taskId };
}

function isArea(value: unknown): value is PersistedArea {
  return typeof value === 'string' && AREAS.has(value);
}

function toRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === 'string') {
    try {
      return toRecord(JSON.parse(value));
    } catch {
      return undefined;
    }
  }
  return isRecord(value) ? value : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function toOffset(value: unknown): number | undefined {
  return typeof value === 'number' && isNonNegative(value) ? value : undefined;
}

function byteLength(value: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function defaultDocument(): Document | undefined {
  return typeof document === 'undefined' ? undefined : document;
}
