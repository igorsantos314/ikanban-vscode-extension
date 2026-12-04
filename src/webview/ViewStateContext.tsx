import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import {
  createMemoryViewStateStorage,
  createViewStateStore,
  createWebviewViewStateStorage,
  type ViewStateStore,
} from './viewState';

const ViewStateContext = createContext<ViewStateStore | undefined>(undefined);

let fallbackStore: ViewStateStore | undefined;

function getFallbackStore(): ViewStateStore {
  if (!fallbackStore) {
    fallbackStore = createViewStateStore(
      createMemoryViewStateStorage(),
      'default-workspace',
      { debounceMs: 0 },
    );
  }
  return fallbackStore;
}

export function resetFallbackViewStateForTests(): void {
  fallbackStore?.dispose();
  fallbackStore = undefined;
}

export function ViewStateProvider({
  workspaceKey,
  store,
  children,
}: {
  workspaceKey: string;
  store?: ViewStateStore;
  children: ReactNode;
}) {
  const value = useMemo(
    () =>
      store ??
      createViewStateStore(createWebviewViewStateStorage(), workspaceKey),
    [store, workspaceKey],
  );

  useEffect(() => {
    if (store) {
      return undefined;
    }
    return () => value.dispose();
  }, [store, value]);

  return <ViewStateContext.Provider value={value}>{children}</ViewStateContext.Provider>;
}

export function useViewStateStore(): ViewStateStore {
  const shared = useContext(ViewStateContext);
  return shared ?? getFallbackStore();
}

export type ScrollAxis = 'vertical' | 'horizontal';

/**
 * Keeps a scroll container at the saved offset when the webview is recreated.
 * Saves are written through the shared view-state store, which debounces them.
 */
export function usePersistedScroll<T extends HTMLElement>(
  key: string,
  axis: ScrollAxis = 'vertical',
  token?: unknown,
): RefObject<T | null> {
  const store = useViewStateStore();
  const ref = useRef<T>(null);
  const ready = useRef(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return undefined;
    }
    const save = () => {
      store.setScroll(key, {
        top: axis === 'horizontal' ? 0 : element.scrollTop,
        left: axis === 'vertical' ? 0 : element.scrollLeft,
      });
    };
    const onScroll = () => {
      if (ready.current) {
        save();
      }
    };
    element.addEventListener('scroll', onScroll, { passive: true });

    const saved = store.getScroll(key);
    let frame = 0;
    let attempts = 0;
    if (saved) {
      const restore = () => {
        const maxTop = Math.max(0, element.scrollHeight - element.clientHeight);
        const maxLeft = Math.max(0, element.scrollWidth - element.clientWidth);
        const waitingForTop = axis !== 'horizontal' && saved.top > 0 && maxTop === 0;
        const waitingForLeft = axis !== 'vertical' && saved.left > 0 && maxLeft === 0;
        if ((waitingForTop || waitingForLeft) && attempts < 10) {
          attempts += 1;
          frame = requestAnimationFrame(restore);
          return;
        }
        if (axis !== 'horizontal') {
          element.scrollTop = Math.min(saved.top, maxTop);
        }
        if (axis !== 'vertical') {
          element.scrollLeft = Math.min(saved.left, maxLeft);
        }
        ready.current = true;
        save();
      };
      frame = requestAnimationFrame(restore);
    } else {
      ready.current = true;
    }

    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('scroll', onScroll);
    };
  }, [axis, key, store, token]);

  return ref;
}
