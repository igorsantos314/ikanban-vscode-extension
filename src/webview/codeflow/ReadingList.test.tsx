import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReadingList } from './ReadingList';
import { stateWith } from './testState';

function readingState() {
  return stateWith({
    pins: ['root', 'child'],
    sources: {
      root: {
        nodeId: 'root',
        text: 'Future<void> registerPayment() async {}',
        startLine: 1,
        endLine: 1,
        language: 'dart',
      },
      child: {
        nodeId: 'child',
        text: 'Future<void> call() async {}',
        startLine: 10,
        endLine: 10,
        language: 'dart',
      },
    },
  });
}

describe('ReadingList', () => {
  it('renders pinned functions with identity, source and relationship', () => {
    render(
      <ReadingList
        state={readingState()}
        onSelect={vi.fn()}
        onUnpin={vi.fn()}
        onMove={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );
    expect(screen.getByText('PaymentCubit.registerPayment')).toBeInTheDocument();
    expect(screen.getByText('RegisterPaymentUseCase.call')).toBeInTheDocument();
    expect(screen.getByText(/2\/10 pinned/)).toBeInTheDocument();
    expect(screen.getAllByLabelText('Pinned source code')).toHaveLength(2);
  });

  it('removes, reorders and selects pins from the keyboard-friendly controls', () => {
    const onUnpin = vi.fn();
    const onMove = vi.fn();
    const onSelect = vi.fn();
    render(
      <ReadingList
        state={readingState()}
        onSelect={onSelect}
        onUnpin={onUnpin}
        onMove={onMove}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByLabelText('Move registerPayment down'));
    expect(onMove).toHaveBeenCalledWith('root', 1);
    fireEvent.click(screen.getByLabelText('Remove call from Reading Mode'));
    expect(onUnpin).toHaveBeenCalledWith('child');
    fireEvent.click(screen.getAllByRole('button', { name: 'Select' })[0]!);
    expect(onSelect).toHaveBeenCalledWith('root');
  });

  it('explains the pin limit and empty state', () => {
    render(
      <ReadingList
        state={stateWith({ pins: [] })}
        onSelect={vi.fn()}
        onUnpin={vi.fn()}
        onMove={vi.fn()}
        onOpenEditor={vi.fn()}
        onCopy={vi.fn()}
        onRefresh={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Reading Mode' })).toBeInTheDocument();
    expect(screen.getByText(/Up to 10 functions/i)).toBeInTheDocument();
  });
});
