import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProjectExplorer } from './ProjectExplorer';
import {
  initialCodeFlowProjectState,
  type CodeFlowProjectState,
  type CodeFlowSelectedFile,
  type CodeFlowState,
} from './state';
import { stateWith } from './testState';

function projectState(overrides: Partial<CodeFlowProjectState> = {}): CodeFlowProjectState {
  return {
    ...initialCodeFlowProjectState,
    workspaces: [{ id: 'ws-a', name: 'Project A', uri: 'file:///a' }],
    activeWorkspaceId: 'ws-a',
    entries: {
      'ws-a\u0000': [
        {
          name: 'src',
          relativePath: 'src',
          uri: 'file:///a/src',
          type: 'directory',
        },
        {
          name: 'package.json',
          relativePath: 'package.json',
          uri: 'file:///a/package.json',
          type: 'file',
        },
      ],
      'ws-a\u0000src': [
        {
          name: 'payment.ts',
          relativePath: 'src/payment.ts',
          uri: 'file:///a/src/payment.ts',
          type: 'file',
          language: 'typescript',
        },
      ],
    },
    expanded: { 'ws-a\u0000src': true },
    symbols: [
      {
        id: 'PaymentController.registerPayment',
        uri: 'file:///a/src/payment.ts',
        relativePath: 'src/payment.ts',
        name: 'registerPayment',
        qualifiedName: 'PaymentController.registerPayment',
        ownerName: 'PaymentController',
        kind: 'method',
        language: 'typescript',
        range: { startLine: 1, startCharacter: 0, endLine: 4, endCharacter: 1 },
        selectionRange: { startLine: 1, startCharacter: 2, endLine: 1, endCharacter: 17 },
        depth: 1,
        parentId: 'PaymentController',
        callHierarchy: 'unknown',
      },
    ],
    selectedFile: { uri: 'file:///a/src/payment.ts', relativePath: 'src/payment.ts' },
    selectedSymbolId: 'PaymentController.registerPayment',
    ...overrides,
  };
}

function state(overrides: Partial<CodeFlowProjectState> = {}): CodeFlowState {
  return stateWith({ project: projectState(overrides) });
}

function renderExplorer(overrides: {
  state?: CodeFlowState;
  onSelectFile?: (file: CodeFlowSelectedFile) => void;
} = {}) {
  const onSelectFile = overrides.onSelectFile ?? vi.fn();
  render(
    <ProjectExplorer
      state={overrides.state ?? state()}
      onSelectWorkspace={vi.fn()}
      onToggleDirectory={vi.fn()}
      onRefreshDirectory={vi.fn()}
      onSearchInput={vi.fn()}
      onSelectFile={onSelectFile}
      onSelectSymbol={vi.fn()}
      onExploreSymbol={vi.fn()}
      onFindCallers={vi.fn()}
      onFindReferences={vi.fn()}
      onOpenLocation={vi.fn()}
      onSelectRecent={vi.fn()}
    />,
  );
  return { onSelectFile };
}

describe('ProjectExplorer', () => {
  it('renders the workspace tree and selects a file', () => {
    const { onSelectFile } = renderExplorer();
    expect(screen.getByText('src')).toBeInTheDocument();
    expect(screen.getByText('payment.ts')).toBeInTheDocument();
    fireEvent.click(screen.getByText('payment.ts'));
    expect(onSelectFile).toHaveBeenCalledWith({
      uri: 'file:///a/src/payment.ts',
      relativePath: 'src/payment.ts',
      language: 'typescript',
    });
  });

  it('renders document symbols and exposes the symbol actions', () => {
    renderExplorer();
    expect(screen.getByText('registerPayment')).toBeInTheDocument();
    expect(screen.getByText('PaymentController')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Explore Calls' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find Callers' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find References' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Explore From Here' })).toBeInTheDocument();
  });

  it('invokes symbol actions and shows a language indicator', () => {
    const onExploreSymbol = vi.fn();
    const onFindCallers = vi.fn();
    const onFindReferences = vi.fn();
    const onOpenLocation = vi.fn();
    render(
      <ProjectExplorer
        state={state()}
        onSelectWorkspace={vi.fn()}
        onToggleDirectory={vi.fn()}
        onRefreshDirectory={vi.fn()}
        onSearchInput={vi.fn()}
        onSelectFile={vi.fn()}
        onSelectSymbol={vi.fn()}
        onExploreSymbol={onExploreSymbol}
        onFindCallers={onFindCallers}
        onFindReferences={onFindReferences}
        onOpenLocation={onOpenLocation}
        onSelectRecent={vi.fn()}
      />,
    );
    expect(screen.getByText('TS')).toBeInTheDocument();
    const symbol = state().project.symbols[0]!;
    fireEvent.click(screen.getByRole('button', { name: 'Explore Calls' }));
    expect(onExploreSymbol).toHaveBeenCalledWith(symbol);
    fireEvent.click(screen.getByRole('button', { name: 'Find Callers' }));
    expect(onFindCallers).toHaveBeenCalledWith(symbol);
    fireEvent.click(screen.getByRole('button', { name: 'Find References' }));
    expect(onFindReferences).toHaveBeenCalledWith(symbol);
    fireEvent.click(screen.getByRole('button', { name: 'Open in Editor' }));
    expect(onOpenLocation).toHaveBeenCalledWith(symbol.uri, symbol.selectionRange);
  });

  it('shows search results and a partial search message', () => {
    renderExplorer({
      state: state({
        searchQuery: 'payment',
        searchStatus: 'ready',
        searchResults: [
          {
            name: 'payment.ts',
            relativePath: 'src/payment.ts',
            uri: 'file:///a/src/payment.ts',
            language: 'typescript',
          },
        ],
        searchPartial: 'Search limit reached',
      }),
    });
    expect(screen.getAllByText('payment.ts').length).toBeGreaterThan(0);
    expect(screen.getByText('Search limit reached')).toBeInTheDocument();
  });

  it('shows a non-expandable symbolic link', () => {
    renderExplorer({
      state: state({
        entries: {
          'ws-a\u0000': [
            {
              name: 'loop',
              relativePath: 'loop',
              uri: 'file:///a/loop',
              type: 'symlink',
            },
          ],
        },
        expanded: {},
        symbols: [],
        selectedFile: undefined,
        selectedSymbolId: undefined,
      }),
    });
    expect(screen.getByText('loop')).toBeInTheDocument();
    expect(screen.getByText('link')).toBeInTheDocument();
    expect(screen.queryByLabelText('Expand loop')).not.toBeInTheDocument();
  });

  it('shows meaningful empty states', () => {
    renderExplorer({
      state: state({
        workspaces: [],
        activeWorkspaceId: undefined,
        entries: {},
        expanded: {},
        symbols: [],
        selectedFile: undefined,
        selectedSymbolId: undefined,
      }),
    });
    expect(screen.getByText(/Open a workspace folder/)).toBeInTheDocument();
    expect(screen.getByText(/Select a file/)).toBeInTheDocument();
  });
});
