import { DndContext } from '@dnd-kit/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ColumnView } from '../../shared/board';
import { BoardColumn, ColumnOverlay } from './BoardColumn';

function column(overrides: Partial<ColumnView> = {}): ColumnView {
  return {
    id: 'backlog',
    title: 'Backlog',
    color: '#64748b',
    revision: 'col-rev',
    taskCount: 0,
    ...overrides,
  };
}

function renderColumn(value: ColumnView = column()) {
  return render(
    <DndContext>
      <BoardColumn
        column={value}
        tasks={[]}
        cardLayout="expanded"
        onLoadMore={vi.fn()}
        onAddTask={vi.fn()}
        onEditTask={vi.fn()}
        onKeyboardMoveTask={vi.fn()}
        onReorderColumn={vi.fn()}
        onEditColumn={vi.fn()}
        onDeleteColumn={vi.fn()}
      />
    </DndContext>,
  );
}

describe('BoardColumn identity', () => {
  it('shows the exact persisted column ID next to the title', () => {
    renderColumn(column({ title: 'Backlog', taskCount: 3 }));

    const id = screen.getByLabelText('Column ID backlog');
    expect(id).toHaveTextContent('backlog');
    expect(id).toHaveAttribute('title', 'backlog');
    expect(id).toHaveClass('column-id');
    expect(screen.getByRole('heading', { name: 'Backlog' })).toBeInTheDocument();
  });

  it('keeps the persisted ID after the title is renamed', () => {
    renderColumn(column({ id: 'backlog', title: 'Ideas' }));

    expect(screen.getByLabelText('Column ID backlog')).toHaveTextContent('backlog');
    expect(screen.getByRole('heading', { name: 'Ideas' })).toBeInTheDocument();
  });

  it('exposes a long ID in full while the label truncates visually', () => {
    const longId = 'a-very-long-column-identifier-that-exceeds-the-available-header-width';
    renderColumn(column({ id: longId, title: 'Long' }));

    const id = screen.getByLabelText(`Column ID ${longId}`);
    expect(id).toHaveTextContent(longId);
    expect(id).toHaveAttribute('title', longId);
  });

  it('shows the column ID in the drag overlay as well', () => {
    render(<ColumnOverlay column={column({ id: 'review', title: 'Review' })} taskCount={2} />);

    expect(screen.getByText('review', { selector: '.column-id' })).toBeInTheDocument();
  });
});
