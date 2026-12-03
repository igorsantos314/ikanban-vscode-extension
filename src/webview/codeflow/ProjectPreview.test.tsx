import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProjectPreview } from './ProjectPreview';
import { initialCodeFlowProjectState, type CodeFlowProjectState } from './state';
import { stateWith } from './testState';

function project(overrides: Partial<CodeFlowProjectState> = {}): CodeFlowProjectState {
  return {
    ...initialCodeFlowProjectState,
    activeWorkspaceId: 'ws-a',
    selectedFile: { uri: 'file:///a/src/payment.ts', relativePath: 'src/payment.ts' },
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
        selectionRange: { startLine: 1, startCharacter: 2, endLine: 1, endCharacter: 17 },
        depth: 0,
        callHierarchy: 'unknown',
      },
    ],
    selectedSymbolId: 'payment',
    preview: {
      nodeId: 'preview',
      text: 'async registerPayment() {}',
      startLine: 2,
      endLine: 2,
      language: 'typescript',
    },
    ...overrides,
  };
}

describe('ProjectPreview', () => {
  it('renders a complete source preview with actions', () => {
    const onOpenEditor = vi.fn();
    render(
      <ProjectPreview
        state={stateWith({ project: project() })}
        onClose={vi.fn()}
        onOpenEditor={onOpenEditor}
        onSelectCaller={vi.fn()}
      />,
    );
    expect(screen.getByText('PaymentController.registerPayment')).toBeInTheDocument();
    expect(screen.getByLabelText('Preview source code')).toHaveTextContent(
      'async registerPayment() {}',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open in Editor' }));
    expect(onOpenEditor).toHaveBeenCalledOnce();
  });

  it('renders callers and references as separate navigation lists', () => {
    const onSelectCaller = vi.fn();
    render(
      <ProjectPreview
        state={stateWith({
          project: project({
            callers: {
              callers: [
                {
                  node: {
                    id: 'caller',
                    sessionId: 'preview',
                    workspaceId: 'ws-a',
                    name: 'caller',
                    qualifiedName: 'Caller.caller',
                    kind: 'function',
                    uri: 'file:///a/src/caller.ts',
                    relativePath: 'src/caller.ts',
                    language: 'typescript',
                    range: { startLine: 1, startCharacter: 0, endLine: 2, endCharacter: 1 },
                    selectionRange: {
                      startLine: 1,
                      startCharacter: 9,
                      endLine: 1,
                      endCharacter: 15,
                    },
                    snapshot: 'preview',
                    external: false,
                    sdk: false,
                    generated: false,
                    expansion: 'notLoaded',
                  },
                  callSites: [
                    { startLine: 3, startCharacter: 2, endLine: 3, endCharacter: 14 },
                  ],
                },
              ],
            },
            references: {
              references: [
                {
                  uri: 'file:///a/src/other.ts',
                  relativePath: 'src/other.ts',
                  range: { startLine: 5, startCharacter: 0, endLine: 5, endCharacter: 10 },
                  selectionRange: {
                    startLine: 5,
                    startCharacter: 0,
                    endLine: 5,
                    endCharacter: 10,
                  },
                  language: 'typescript',
                },
              ],
            },
          }),
        })}
        onClose={vi.fn()}
        onOpenEditor={vi.fn()}
        onSelectCaller={onSelectCaller}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Callers' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'References' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByText('caller')[0]!);
    expect(onSelectCaller).toHaveBeenCalledWith('file:///a/src/caller.ts', 3, 2);
    fireEvent.click(screen.getByText('src/other.ts'));
    expect(onSelectCaller).toHaveBeenCalledWith('file:///a/src/other.ts', 5, 0);
  });

  it('renders an unavailable preview without pretending it has source', () => {
    render(
      <ProjectPreview
        state={stateWith({
          project: project({
            preview: {
              nodeId: 'preview',
              text: '',
              startLine: 1,
              endLine: 1,
              language: 'typescript',
              unavailable: 'Range is stale.',
            },
          }),
        })}
        onClose={vi.fn()}
        onOpenEditor={vi.fn()}
        onSelectCaller={vi.fn()}
      />,
    );
    expect(screen.getByText('Range is stale.')).toBeInTheDocument();
  });
});
