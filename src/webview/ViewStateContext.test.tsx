import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ViewStateProvider, usePersistedScroll } from './ViewStateContext';
import { createMemoryViewStateStorage, createViewStateStore } from './viewState';

function ScrollBox({ storageKey }: { storageKey: string }) {
  const ref = usePersistedScroll<HTMLDivElement>(storageKey);
  return (
    <div ref={ref} data-testid="scroll-box">
      <div style={{ height: 1000 }} />
    </div>
  );
}

function defineMetrics(element: HTMLElement, scrollHeight: number, clientHeight: number): void {
  Object.defineProperty(element, 'scrollHeight', { value: scrollHeight, configurable: true });
  Object.defineProperty(element, 'clientHeight', { value: clientHeight, configurable: true });
}

describe('usePersistedScroll', () => {
  it('restores a saved vertical offset after a remount', async () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'ws', { debounceMs: 0 });

    const first = render(
      <ViewStateProvider workspaceKey="ws" store={store}>
        <ScrollBox storageKey="board:column:backlog" />
      </ViewStateProvider>,
    );
    const firstBox = screen.getByTestId('scroll-box');
    defineMetrics(firstBox, 1000, 100);
    firstBox.scrollTop = 250;
    fireEvent.scroll(firstBox);
    first.unmount();

    render(
      <ViewStateProvider workspaceKey="ws" store={store}>
        <ScrollBox storageKey="board:column:backlog" />
      </ViewStateProvider>,
    );
    const secondBox = screen.getByTestId('scroll-box');
    defineMetrics(secondBox, 1000, 100);
    await waitFor(() => expect(secondBox.scrollTop).toBe(250));
  });

  it('clamps a stale offset to the available content', async () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'ws', { debounceMs: 0 });
    store.setScroll('board:column:backlog', { top: 5000, left: 0 });

    render(
      <ViewStateProvider workspaceKey="ws" store={store}>
        <ScrollBox storageKey="board:column:backlog" />
      </ViewStateProvider>,
    );
    const box = screen.getByTestId('scroll-box');
    defineMetrics(box, 1000, 100);
    await waitFor(() => expect(box.scrollTop).toBe(900));
  });
});
