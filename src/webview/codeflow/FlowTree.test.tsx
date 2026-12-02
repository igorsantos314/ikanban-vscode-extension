import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FlowTree, flatten } from './FlowTree';
import { node, occurrence, stateWith } from './testState';

describe('FlowTree', () => {
  it('renders the root and children with a selected row', () => {
    const state = stateWith();
    render(
      <FlowTree
        state={state}
        onSelect={vi.fn()}
        onExpand={vi.fn()}
        onCollapse={vi.fn()}
        onDiscard={vi.fn()}
        onLoadMore={vi.fn()}
      />,
    );
    expect(screen.getByText('registerPayment')).toBeInTheDocument();
    expect(screen.getByText('call')).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { selected: true })).toHaveTextContent('registerPayment');
  });

  it('keeps selection and expansion as independent actions', () => {
    const onSelect = vi.fn();
    const onExpand = vi.fn();
    const onCollapse = vi.fn();
    const state = stateWith();
    const first = render(
      <FlowTree
        state={state}
        onSelect={onSelect}
        onExpand={onExpand}
        onCollapse={onCollapse}
        onDiscard={vi.fn()}
        onLoadMore={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText('call'));
    expect(onSelect).toHaveBeenCalledWith('occ-child');
    const childRow = screen.getByText('call').closest('.cf-tree-row')!;
    fireEvent.click(within(childRow as HTMLElement).getByLabelText('Collapse calls'));
    expect(onCollapse).toHaveBeenCalledWith('occ-child');
    expect(onExpand).not.toHaveBeenCalled();
    first.unmount();

    const unloaded = stateWith({
      occurrences: {
        ...state.occurrences,
        'occ-child': occurrence('occ-child', 'child', 'occ-root', 1, { childrenLoaded: false }),
      },
    });
    render(
      <FlowTree
        state={unloaded}
        onSelect={vi.fn()}
        onExpand={onExpand}
        onCollapse={onCollapse}
        onDiscard={vi.fn()}
        onLoadMore={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByLabelText('Load direct calls'));
    expect(onExpand).toHaveBeenCalledWith('occ-child');
  });

  it('disables expansion for a circular occurrence and shows the cycle label', () => {
    const state = stateWith();
    state.occurrences['occ-child'] = occurrence('occ-child', 'child', 'occ-root', 1, {
      circular: true,
    });
    state.nodes.child = node('child', { name: 'call' });
    render(
      <FlowTree
        state={state}
        onSelect={vi.fn()}
        onExpand={vi.fn()}
        onCollapse={vi.fn()}
        onDiscard={vi.fn()}
        onLoadMore={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Circular reference')).toBeDisabled();
    expect(screen.getByText('cycle')).toBeInTheDocument();
  });

  it('discards a non-root branch and keeps the root without a discard action', () => {
    const onDiscard = vi.fn();
    render(
      <FlowTree
        state={stateWith()}
        onSelect={vi.fn()}
        onExpand={vi.fn()}
        onCollapse={vi.fn()}
        onDiscard={onDiscard}
        onLoadMore={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByLabelText('Discard branch'));
    expect(onDiscard).toHaveBeenCalledWith('occ-child');
    expect(screen.getAllByLabelText('Discard branch')).toHaveLength(1);
  });

  it('hides filtered nodes but keeps the root visible', () => {
    const state = stateWith();
    state.nodes.child = node('child', { name: 'external', external: true });
    render(
      <FlowTree
        state={state}
        onSelect={vi.fn()}
        onExpand={vi.fn()}
        onCollapse={vi.fn()}
        onDiscard={vi.fn()}
        onLoadMore={vi.fn()}
      />,
    );
    expect(screen.queryByText('external')).not.toBeInTheDocument();
    expect(screen.getByText('registerPayment')).toBeInTheDocument();
  });

  it('virtualizes a large tree', () => {
    const state = stateWith();
    const occurrences = { ...state.occurrences };
    const nodes = { ...state.nodes };
    for (let index = 0; index < 120; index += 1) {
      const id = `child-${index}`;
      nodes[id] = node(id, { name: id });
      occurrences[id] = occurrence(`occ-${id}`, id, 'occ-root', 1);
    }
    const large = stateWith({ nodes, occurrences });
    expect(flatten(large).length).toBe(51);
    const { container } = render(
      <FlowTree
        state={large}
        onSelect={vi.fn()}
        onExpand={vi.fn()}
        onCollapse={vi.fn()}
        onDiscard={vi.fn()}
        onLoadMore={vi.fn()}
      />,
    );
    expect(container.querySelectorAll('.cf-tree-row').length).toBeLessThan(50);
  });

  it('shows Load More Calls when more occurrences exist than the page', () => {
    const state = stateWith();
    const occurrences = { ...state.occurrences };
    const nodes = { ...state.nodes };
    for (let index = 0; index < 60; index += 1) {
      const id = `child-${index}`;
      nodes[id] = node(id, { name: id });
      occurrences[id] = occurrence(`occ-${id}`, id, 'occ-root', 1);
    }
    render(
      <FlowTree
        state={stateWith({ nodes, occurrences })}
        onSelect={vi.fn()}
        onExpand={vi.fn()}
        onCollapse={vi.fn()}
        onDiscard={vi.fn()}
        onLoadMore={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Load More Calls' })).toBeInTheDocument();
  });
});
