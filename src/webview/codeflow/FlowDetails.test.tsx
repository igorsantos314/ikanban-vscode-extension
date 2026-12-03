import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FlowDetails } from './FlowDetails';
import { node, stateWith } from './testState';

function renderDetails(
  overrides: Parameters<typeof stateWith>[0] = {},
  onRefreshNode = vi.fn(),
) {
  const state = stateWith(overrides);
  const details = render(
    <FlowDetails
      state={state}
      node={state.nodes.root}
      source={{
        nodeId: 'root',
        text: 'Future<void> registerPayment() async {\n  await useCase.call();\n}',
        startLine: 10,
        endLine: 12,
        language: 'dart',
      }}
      sourceLoading={false}
      onTab={vi.fn()}
      onOpenEditor={vi.fn()}
      onCopy={vi.fn()}
      onExplore={vi.fn()}
      onLoadCalls={vi.fn()}
      onFindImplementations={vi.fn()}
      onBind={vi.fn()}
      onSelectNode={vi.fn()}
      onLoadContext={vi.fn()}
      onRefreshNode={onRefreshNode}
    />,
  );
  return { ...details, state, onRefreshNode };
}

describe('FlowDetails', () => {
  it('renders source with real line numbers and escaped code', () => {
    const state = stateWith();
    const { container } = render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        source={{
          nodeId: 'root',
          text: 'final value = "<script>alert(1)</script>";',
          startLine: 42,
          endLine: 42,
          language: 'dart',
        }}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
      onLoadContext={vi.fn()}
      onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.textContent).toContain('<script>alert(1)</script>');
  });

  it('labels and highlights TypeScript source with the TypeScript grammar', () => {
    const state = stateWith();
    state.nodes.root = node('root', {
      name: 'create',
      qualifiedName: 'CustomerService.create',
      ownerName: 'CustomerService',
      language: 'typescript',
      relativePath: 'src/CustomerService.ts',
    });
    const { container } = render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        source={{
          nodeId: 'root',
          text: 'export class CustomerService {}',
          startLine: 1,
          endLine: 1,
          language: 'typescript',
        }}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
        onLoadContext={vi.fn()}
        onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByText(/TypeScript/)).toBeInTheDocument();
    expect(container.querySelector('.language-typescript')).not.toBeNull();
  });

  it('shows an unavailable source with the editor fallback', () => {
    const state = stateWith();
    render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        source={{
          nodeId: 'root',
          text: '',
          startLine: 1,
          endLine: 1,
          language: 'dart',
          unavailable: 'Range is stale.',
        }}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
      onLoadContext={vi.fn()}
      onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByText('Range is stale.')).toBeInTheDocument();
    expect(screen.getAllByText(/Open in Editor/).length).toBeGreaterThan(0);
  });

  it('lists direct calls and navigates to a target', () => {
    const onSelectNode = vi.fn();
    const state = stateWith({ tab: 'calls' });
    render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={onSelectNode}
        onLoadContext={vi.fn()}
      onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByText('call')).toBeInTheDocument();
    fireEvent.click(screen.getByText('call'));
    expect(onSelectNode).toHaveBeenCalledWith('child');
  });

  it('offers Load Direct Calls when calls are not loaded', () => {
    const base = stateWith({ tab: 'calls', edges: {} });
    const state = {
      ...base,
      occurrences: {
        ...base.occurrences,
        'occ-root': { ...base.occurrences['occ-root']!, childrenLoaded: false },
      },
    };
    const onLoadCalls = vi.fn();
    render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={onLoadCalls}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
      onLoadContext={vi.fn()}
      onRefreshNode={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Load Direct Calls' }));
    expect(onLoadCalls).toHaveBeenCalledOnce();
  });

  it('shows provider-empty states for calls and implementations', () => {
    const callsState = stateWith({ tab: 'calls', edges: {} });
    const first = render(
      <FlowDetails
        state={callsState}
        node={callsState.nodes.root}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
        onLoadContext={vi.fn()}
        onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByText('No calls returned by the provider.')).toBeInTheDocument();
    first.unmount();

    const implementations = stateWith({ tab: 'implementations' });
    render(
      <FlowDetails
        state={implementations}
        node={implementations.nodes.root}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
        onLoadContext={vi.fn()}
        onRefreshNode={vi.fn()}
      />,
    );
    expect(
      screen.getByText('No implementations have been requested or found.'),
    ).toBeInTheDocument();
  });

  it('lists implementation candidates and binds one', () => {
    const onFind = vi.fn();
    const onBind = vi.fn();
    const state = stateWith({ tab: 'implementations' });
    state.implementations.root = [
      node('impl', {
        name: 'PaymentRepositoryImpl',
        relativePath: 'lib/payment_repository_impl.dart',
      }),
    ];
    render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={onFind}
        onBind={onBind}
        onSelectNode={vi.fn()}
      onLoadContext={vi.fn()}
      onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByText(/not proof of the runtime binding/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Find Implementations' }));
    expect(onFind).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Bind' }));
    expect(onBind).toHaveBeenCalledWith('impl');
  });

  it('renders interactive call sites and offers destination actions', () => {
    const state = stateWith({ tab: 'source' });
    state.edges['edge-child'] = {
      ...state.edges['edge-child']!,
      callSites: [
        { startLine: 1, startCharacter: 4, endLine: 1, endCharacter: 15 },
      ],
    };
    const onAdd = vi.fn();
    const onOpen = vi.fn();
    const onSelectNode = vi.fn();
    render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        source={{
          nodeId: 'root',
          text: 'async registerPayment() {}',
          startLine: 2,
          endLine: 2,
          language: 'typescript',
        }}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={onSelectNode}
        onLoadContext={vi.fn()}
        onRefreshNode={vi.fn()}
        onPin={vi.fn()}
        pinned={false}
        onFindCallers={vi.fn()}
        onAddCallSite={onAdd}
        onOpenCallSite={onOpen}
      />,
    );
    fireEvent.keyDown(screen.getByRole('button', { name: 'Open call site details' }), {
      key: 'Enter',
    });
    expect(screen.getByText(/RegisterPaymentUseCase\.call/)).toBeInTheDocument();
    const inspector = screen.getByRole('group', { name: 'Call site destination' });
    fireEvent.click(within(inspector).getByRole('button', { name: 'Add to Exploration' }));
    expect(onAdd).toHaveBeenCalledWith('edge-child');
    fireEvent.click(within(inspector).getByRole('button', { name: 'Open in Editor' }));
    expect(onOpen).toHaveBeenCalledWith('edge-child');
  });

  it('renders the dependencies view with an explicit completeness caveat', () => {
    const state = stateWith({ tab: 'dependencies' });
    render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
        onLoadContext={vi.fn()}
        onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Direct calls' })).toBeInTheDocument();
    expect(screen.getByText(/not a complete dependency inventory/i)).toBeInTheDocument();
  });

  it('shows owner context on demand and refreshes the node', () => {
    const { onRefreshNode } = renderDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Context' }));
    expect(screen.getByText('Owner', { selector: 'dt' })).toBeInTheDocument();
    expect(screen.queryByText('Unknown')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh Node' }));
    expect(onRefreshNode).toHaveBeenCalledOnce();
  });

  it('distinguishes calls hidden by filters from an empty provider result', () => {
    const state = stateWith({ tab: 'calls' });
    state.nodes.child = node('child', {
      name: 'externalCall',
      external: true,
    });
    render(
      <FlowDetails
        state={state}
        node={state.nodes.root}
        sourceLoading={false}
        onTab={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onExplore={vi.fn()}
        onLoadCalls={vi.fn()}
        onFindImplementations={vi.fn()}
        onBind={vi.fn()}
        onSelectNode={vi.fn()}
        onLoadContext={vi.fn()}
        onRefreshNode={vi.fn()}
      />,
    );
    expect(screen.getByText(/hidden by the current filters/i)).toBeInTheDocument();
    expect(screen.queryByText(/No calls returned by the provider/i)).not.toBeInTheDocument();
  });
});
