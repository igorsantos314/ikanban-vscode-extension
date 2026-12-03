import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
    if (type === 'codeflow/renderCompleted') {
      return { recorded: true };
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
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('does not render or search while inactive', () => {
    const fake = fakeClient();
    const { container } = render(<CodeFlowExplorer client={fake.client} active={false} />);
    expect(container.firstChild).toBeNull();
    expect(fake.request).not.toHaveBeenCalled();
  });

  it('opens with workspace discovery but without automatic symbol or file analysis', () => {
    const fake = fakeClient((type) => {
      if (type === 'codeflow/listWorkspaces') {
        return { workspaces: [] };
      }
      return undefined;
    });
    render(<CodeFlowExplorer client={fake.client} active />);
    expect(screen.getByRole('heading', { name: 'Start a flow' })).toBeInTheDocument();
    expect(fake.calls.map((call) => call.type)).toEqual(['codeflow/listWorkspaces']);
  });

  it('searches with debounce and starts a flow from a result', async () => {
    const fake = fakeClient((type) => {
      if (type === 'codeflow/searchSymbols') {
        return { results: [searchResult()] };
      }
      return undefined;
    });
    render(<CodeFlowExplorer client={fake.client} active />);
    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'register' } });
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
    expect(pane.style.width).toBe('33%');
    fireEvent.keyDown(
      screen.getByRole('separator', { name: 'Resize flow and source panes' }),
      { key: 'ArrowLeft' },
    );
    expect(pane.style.width).toBe('31%');
    fireEvent.click(screen.getByRole('button', { name: 'Hide flow' }));
    expect(screen.getByRole('button', { name: 'Show flow' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show flow' }));
    expect(screen.queryByRole('button', { name: 'Show flow' })).not.toBeInTheDocument();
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

  it('browses a workspace, previews a symbol and starts a flow without losing the project panel', async () => {
    const fake = fakeClient((type, payload) => {
      if (type === 'codeflow/listWorkspaces') {
        return { workspaces: [{ id: 'ws-a', name: 'Project A', uri: 'file:///a' }] };
      }
      if (type === 'codeflow/listDirectory') {
        const relativePath = (payload as { relativePath: string }).relativePath;
        return {
          workspaceId: 'ws-a',
          relativePath,
          entries:
            relativePath === 'src'
              ? [
                  {
                    name: 'payment.ts',
                    relativePath: 'src/payment.ts',
                    uri: 'file:///a/src/payment.ts',
                    type: 'file',
                    language: 'typescript',
                  },
                ]
              : [
                  {
                    name: 'src',
                    relativePath: 'src',
                    uri: 'file:///a/src',
                    type: 'directory',
                  },
                ],
        };
      }
      if (type === 'codeflow/getDocumentSymbols') {
        return {
          uri: 'file:///a/src/payment.ts',
          relativePath: 'src/payment.ts',
          language: 'typescript',
          symbols: [
            {
              id: 'payment',
              uri: 'file:///a/src/payment.ts',
              relativePath: 'src/payment.ts',
              name: 'registerPayment',
              qualifiedName: 'PaymentController.registerPayment',
              ownerName: 'PaymentController',
              kind: 'method',
              language: 'typescript',
              range: { startLine: 1, startCharacter: 0, endLine: 4, endCharacter: 1 },
              selectionRange: {
                startLine: 1,
                startCharacter: 2,
                endLine: 1,
                endCharacter: 17,
              },
              depth: 0,
              callHierarchy: 'unknown',
            },
          ],
        };
      }
      if (type === 'codeflow/getSourcePreview') {
        return {
          nodeId: 'preview',
          text: 'async registerPayment() {}',
          startLine: 2,
          endLine: 2,
          language: 'typescript',
        };
      }
      if (type === 'codeflow/findCallersAt') {
        return { callers: [] };
      }
      return undefined;
    });
    render(<CodeFlowExplorer client={fake.client} active />);
    await waitFor(() =>
      expect(fake.calls.some((call) => call.type === 'codeflow/listDirectory')).toBe(true),
    );
    fireEvent.click(await screen.findByText('src'));
    await waitFor(() =>
      expect(
        fake.calls.filter((call) => call.type === 'codeflow/listDirectory').length,
      ).toBeGreaterThanOrEqual(2),
    );
    fireEvent.click(await screen.findByText('payment.ts'));
    await waitFor(() =>
      expect(fake.calls.some((call) => call.type === 'codeflow/getDocumentSymbols')).toBe(
        true,
      ),
    );
    fireEvent.click(await screen.findByText('registerPayment'));
    await waitFor(() =>
      expect(fake.calls.some((call) => call.type === 'codeflow/getSourcePreview')).toBe(
        true,
      ),
    );
    expect(screen.getByLabelText('Preview source code')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Explore Calls' }));
    await waitFor(() =>
      expect(fake.calls.some((call) => call.type === 'codeflow/startFlow')).toBe(true),
    );
    const start = fake.calls.find((call) => call.type === 'codeflow/startFlow');
    expect((start?.payload as { workspaceId?: string }).workspaceId).toBe('ws-a');
    expect(screen.getByText('Files')).toBeInTheDocument();
  });

  it('switches Reading and Focus modes without issuing provider requests', () => {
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
    fireEvent.click(screen.getByRole('button', { name: 'Reading' }));
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reading' }));
    expect(fake.calls.length).toBe(before);
  });

  it('maximizes the reader in Focus Mode and restores the layout on exit', () => {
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
    expect(document.querySelector('.cf-project-pane')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));
    expect(document.querySelector('.cf-project-pane')).toBeNull();
    expect(screen.queryByLabelText('Code flow exploration')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Selected path')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));
    expect(document.querySelector('.cf-project-pane')).not.toBeNull();
    expect(screen.getByLabelText('Code flow exploration')).toBeInTheDocument();
  });

  it('pins the selected function and reads it in Reading Mode', async () => {
    const fake = fakeClient((type, payload) => {
      if (type === 'codeflow/getSourceCode') {
        return {
          nodeId: (payload as { nodeId: string }).nodeId,
          text: 'Future<void> registerPayment() async {}',
          startLine: 1,
          endLine: 1,
          language: 'dart',
        };
      }
      return undefined;
    });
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
    await waitFor(() =>
      expect(fake.calls.some((call) => call.type === 'codeflow/getSourceCode')).toBe(
        true,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Pin Function' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reading' }));
    expect(screen.getByRole('heading', { name: 'Reading Mode' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText('Pinned source code')).toBeInTheDocument(),
    );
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
    expect(screen.getByRole('heading', { name: 'Language analysis unavailable' })).toBeInTheDocument();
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
    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'x' } });
    await waitFor(
      () => expect(screen.getByText('Dart language analysis is not available.')).toBeInTheDocument(),
      { timeout: 1200 },
    );
  });
});
