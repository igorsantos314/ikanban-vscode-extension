import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BoardClientLike } from '../api/boardClient';
import type {
  CodeFlowPatch,
  CodeFlowSearchResponse,
  CodeFlowStartResult,
} from '../../shared/codeflow';
import type { ProtocolRequestType, WebviewPushMessage } from '../../shared/protocol';
import { CodeFlowExplorer } from './CodeFlowExplorer';
import { startResult } from './testState';

function fakeClient(handler?: (type: ProtocolRequestType, payload: unknown) => unknown) {
  let listener: ((message: WebviewPushMessage) => void) | undefined;
  const calls: Array<{ type: ProtocolRequestType; payload: unknown }> = [];
  const request = vi.fn(async (type: ProtocolRequestType, payload: unknown) => {
    calls.push({ type, payload });
    if (handler) {
      const result = handler(type, payload);
      if (result !== undefined) {
        return result;
      }
    }
    if (type === 'codeflow/searchSymbols') {
      return { results: [] } satisfies CodeFlowSearchResponse;
    }
    if (type === 'codeflow/startFlow') {
      return startResult() satisfies CodeFlowStartResult;
    }
    if (type === 'codeflow/expandNode') {
      return {
        sessionId: 'flow-1',
        generation: 2,
        addedNodes: [],
        addedOccurrences: [],
        addedEdges: [],
      } satisfies CodeFlowPatch;
    }
    if (type === 'codeflow/refreshFlow') {
      return {
        sessionId: 'flow-1',
        generation: 2,
        updatedNodes: [],
        status: { kind: 'stale' },
      } satisfies CodeFlowPatch;
    }
    if (type === 'codeflow/disposeSession') {
      return { disposed: true };
    }
    throw new Error(`Unhandled ${type}`);
  });
  const subscribe = vi.fn((next: (message: WebviewPushMessage) => void) => {
    listener = next;
    return () => undefined;
  });
  const client: BoardClientLike = {
    request: request as BoardClientLike['request'],
    subscribe,
    dispose: vi.fn(),
  };
  return {
    client,
    request,
    calls,
    push: (message: WebviewPushMessage) => listener?.(message),
  };
}

function searchResult() {
  return {
    uri: 'file:///workspace/lib/payment.dart',
    relativePath: 'lib/payment.dart',
    name: 'registerPayment',
    ownerName: 'PaymentCubit',
    kind: 'method' as const,
    range: { startLine: 10, startCharacter: 0, endLine: 12, endCharacter: 1 },
    selectionRange: { startLine: 10, startCharacter: 2, endLine: 10, endCharacter: 10 },
  };
}

describe('CodeFlowExplorer', () => {
  it('does not render or search while inactive', () => {
    const fake = fakeClient();
    const { container } = render(<CodeFlowExplorer client={fake.client} active={false} />);
    expect(container.firstChild).toBeNull();
    expect(fake.request).not.toHaveBeenCalled();
  });

  it('opens in a search-first state without an automatic workspace query', () => {
    const fake = fakeClient();
    render(<CodeFlowExplorer client={fake.client} active />);
    expect(screen.getByRole('heading', { name: 'Start a flow' })).toBeInTheDocument();
    expect(fake.request).not.toHaveBeenCalled();
  });

  it('searches with debounce and starts a flow from a result', async () => {
    const fake = fakeClient((type) => {
      if (type === 'codeflow/searchSymbols') {
        return { results: [searchResult()] };
      }
      return undefined;
    });
    render(<CodeFlowExplorer client={fake.client} active />);
    fireEvent.change(screen.getByLabelText('Dart symbol'), { target: { value: 'register' } });
    await waitFor(() => expect(fake.calls.some((call) => call.type === 'codeflow/searchSymbols')).toBe(true), {
      timeout: 1200,
    });
    fireEvent.click(screen.getByText('registerPayment'));
    await waitFor(() => expect(fake.calls.some((call) => call.type === 'codeflow/startFlow')).toBe(true));
    await screen.findByText('PaymentCubit.registerPayment');
  });

  it('starts a session pushed by the editor command', async () => {
    const fake = fakeClient();
    render(<CodeFlowExplorer client={fake.client} active />);
    act(() => {
      fake.push({
        type: 'codeflow/updated',
        version: 1,
        patch: {
          sessionId: 'flow-1',
          generation: 1,
          addedNodes: startResult().nodes,
          addedOccurrences: startResult().occurrences,
          addedEdges: startResult().edges,
          rootOccurrenceId: 'occ-root',
          selectedOccurrenceId: 'occ-root',
          filters: startResult().filters,
          status: { kind: 'ready' },
        },
      });
    });
    expect(screen.getByText('PaymentCubit.registerPayment')).toBeInTheDocument();
    expect(screen.getByText('call')).toBeInTheDocument();
  });

  it('expands a node on demand and toggles filters without provider calls', async () => {
    const fake = fakeClient();
    const started = startResult();
    started.occurrences[1]!.childrenLoaded = false;
    render(<CodeFlowExplorer client={fake.client} active />);
    act(() => {
      fake.push({
        type: 'codeflow/updated',
        version: 1,
        patch: {
          sessionId: 'flow-1',
          generation: 1,
          addedNodes: started.nodes,
          addedOccurrences: started.occurrences,
          addedEdges: started.edges,
          rootOccurrenceId: 'occ-root',
          selectedOccurrenceId: 'occ-root',
          filters: started.filters,
          status: { kind: 'ready' },
        },
      });
    });
    const callRow = screen.getByText('call').closest('.cf-tree-row')!;
    fireEvent.click(callRow.querySelector('[aria-label="Load direct calls"]') as HTMLElement);
    await waitFor(() => expect(fake.calls.some((call) => call.type === 'codeflow/expandNode')).toBe(true));
    const before = fake.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.click(screen.getByLabelText('External packages'));
    expect(fake.calls.length).toBe(before);
  });

  it('reports hidden calls without removing loaded data', () => {
    const fake = fakeClient();
    render(<CodeFlowExplorer client={fake.client} active />);
    const started = startResult();
    act(() => {
      fake.push({
        type: 'codeflow/updated',
        version: 1,
        patch: {
          sessionId: 'flow-1',
          generation: 1,
          addedNodes: [
            ...started.nodes,
            {
              ...started.nodes[1]!,
              id: 'external',
              name: 'externalCall',
              external: true,
            },
          ],
          addedOccurrences: [
            ...started.occurrences,
            { ...started.occurrences[1]!, id: 'occ-external', nodeId: 'external' },
          ],
          addedEdges: started.edges,
          rootOccurrenceId: 'occ-root',
          selectedOccurrenceId: 'occ-root',
          filters: started.filters,
          status: { kind: 'ready' },
        },
      });
    });
    expect(screen.getByLabelText('1 hidden calls')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
    fireEvent.click(screen.getByLabelText('External packages'));
    expect(screen.queryByLabelText('1 hidden calls')).not.toBeInTheDocument();
  });

  it('switches to the graph without issuing provider calls', () => {
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    try {
      const fake = fakeClient();
      render(<CodeFlowExplorer client={fake.client} active />);
      act(() => {
        fake.push({
          type: 'codeflow/updated',
          version: 1,
          patch: {
            sessionId: 'flow-1',
            generation: 1,
            addedNodes: startResult().nodes,
            addedOccurrences: startResult().occurrences,
            addedEdges: startResult().edges,
            rootOccurrenceId: 'occ-root',
            selectedOccurrenceId: 'occ-root',
            filters: startResult().filters,
            status: { kind: 'ready' },
          },
        });
      });
      const before = fake.calls.length;
      fireEvent.click(screen.getByRole('button', { name: 'Graph' }));
      expect(screen.getByLabelText('Call graph')).toBeInTheDocument();
      expect(document.querySelector('.cf-tree')).toBeNull();
      expect(fake.calls.length).toBe(before);
      fireEvent.click(screen.getByRole('button', { name: 'Tree' }));
      expect(document.querySelector('.cf-tree')).toBeInTheDocument();
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('collapses and resizes the exploration pane', () => {
    const fake = fakeClient();
    render(<CodeFlowExplorer client={fake.client} active />);
    act(() => {
      fake.push({
        type: 'codeflow/updated',
        version: 1,
        patch: {
          sessionId: 'flow-1',
          generation: 1,
          addedNodes: startResult().nodes,
          addedOccurrences: startResult().occurrences,
          addedEdges: startResult().edges,
          rootOccurrenceId: 'occ-root',
          selectedOccurrenceId: 'occ-root',
          filters: startResult().filters,
          status: { kind: 'ready' },
        },
      });
    });
    const pane = document.querySelector('.cf-explore-pane') as HTMLElement;
    expect(pane.style.width).toBe('45%');
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize Code Flow panes' }), {
      key: 'ArrowLeft',
    });
    expect(pane.style.width).toBe('41%');
    fireEvent.click(screen.getByRole('button', { name: 'Hide exploration' }));
    expect(screen.getByRole('button', { name: 'Show exploration' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show exploration' }));
    expect(screen.queryByRole('button', { name: 'Show exploration' })).not.toBeInTheDocument();
  });

  it('refreshes the flow and resets with New Flow', async () => {
    const fake = fakeClient();
    render(<CodeFlowExplorer client={fake.client} active />);
    act(() => {
      fake.push({
        type: 'codeflow/updated',
        version: 1,
        patch: {
          sessionId: 'flow-1',
          generation: 1,
          addedNodes: startResult().nodes,
          addedOccurrences: startResult().occurrences,
          addedEdges: startResult().edges,
          rootOccurrenceId: 'occ-root',
          selectedOccurrenceId: 'occ-root',
          filters: startResult().filters,
          status: { kind: 'ready' },
        },
      });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(fake.calls.some((call) => call.type === 'codeflow/refreshFlow')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'New Flow' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Start a flow' })).toBeInTheDocument());
    expect(fake.calls.some((call) => call.type === 'codeflow/disposeSession')).toBe(true);
  });

  it('shows the dedicated Dart-unavailable state from availability pushes', () => {
    const fake = fakeClient();
    render(<CodeFlowExplorer client={fake.client} active />);
    act(() => {
      fake.push({
        type: 'codeflow/availability',
        available: false,
        message: 'Install the Dart extension.',
        version: 1,
      });
    });
    expect(screen.getByRole('heading', { name: 'Dart analysis unavailable' })).toBeInTheDocument();
    expect(screen.getByText('Install the Dart extension.')).toBeInTheDocument();
  });

  it('shows the Dart-unavailable error from a failed search', async () => {
    const fake = fakeClient((type) => {
      if (type === 'codeflow/searchSymbols') {
        throw new Error('Dart language analysis is not available.');
      }
      return undefined;
    });
    render(<CodeFlowExplorer client={fake.client} active />);
    fireEvent.change(screen.getByLabelText('Dart symbol'), { target: { value: 'x' } });
    await waitFor(
      () => expect(screen.getByText('Dart language analysis is not available.')).toBeInTheDocument(),
      { timeout: 1200 },
    );
  });
});
