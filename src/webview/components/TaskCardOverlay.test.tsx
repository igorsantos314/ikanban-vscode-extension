import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TaskView } from '../../shared/board';
import { TaskCardOverlay } from './TaskCard';

function task(overrides: Partial<TaskView> = {}): TaskView {
  return {
    id: '550e8400-e29b-41d4-a716-446655440000',
    title: 'Fix login',
    description: 'Login fails on refresh',
    columnId: 'backlog',
    tags: ['issue', 'feat'],
    priority: 'high',
    position: 1024,
    checklists: [
      {
        id: '650e8400-e29b-41d4-a716-446655440001',
        title: 'Implementation',
        position: 1024,
        items: [
          {
            id: '750e8400-e29b-41d4-a716-446655440002',
            text: 'Done',
            completed: true,
            position: 1024,
          },
          {
            id: '750e8400-e29b-41d4-a716-446655440003',
            text: 'Todo',
            completed: false,
            position: 2048,
          },
        ],
      },
    ],
    createdAt: '2026-11-18T10:00:00.000Z',
    updatedAt: '2026-11-18T10:00:00.000Z',
    revision: 'task-1-rev',
    ...overrides,
  };
}

describe('TaskCardOverlay', () => {
  it('renders title, priority, tags and checklist progress without sortable controls', () => {
    const { container } = render(<TaskCardOverlay task={task()} cardLayout="expanded" />);
    expect(screen.getByText('Fix login')).toBeInTheDocument();
    expect(screen.getByText('Login fails on refresh')).toBeInTheDocument();
    expect(screen.getByLabelText('Priority: High')).toBeInTheDocument();
    expect(screen.getByText('Issue')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(container.querySelector('.task-card-overlay-content')).toBeInTheDocument();
    expect(container.querySelector('button')).toBeNull();
  });

  it('shows the short task ID above the title with the full UUID available', () => {
    const value = task();
    const { container } = render(<TaskCardOverlay task={value} cardLayout="expanded" />);
    const id = container.querySelector('.task-card-id')!;

    expect(id).toHaveTextContent('550e8400');
    expect(id).toHaveAttribute('title', value.id);
    expect(id).toHaveAttribute('aria-label', `Task ID ${value.id}`);
    expect(id.nextElementSibling).toHaveClass('task-card-title');
  });

  it('renders the compact presentation without description or tag labels', () => {
    const value = task();
    const { container } = render(<TaskCardOverlay task={value} cardLayout="compact" />);
    expect(screen.queryByText('Login fails on refresh')).not.toBeInTheDocument();
    expect(screen.queryByText('Issue')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Issue')).toBeInTheDocument();
    expect(screen.getByLabelText('Priority: High')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(container.querySelector('button')).toBeNull();
  });

  it('shows the short task ID on its own line above the compact title', () => {
    const value = task();
    const { container } = render(<TaskCardOverlay task={value} cardLayout="compact" />);
    const card = container.querySelector('.task-card-overlay-content')!;
    const id = card.querySelector('.task-card-id')!;

    expect(id).toHaveTextContent('550e8400');
    expect(id).toHaveAttribute('title', value.id);
    expect(id).toHaveAttribute('aria-label', `Task ID ${value.id}`);
    expect(card.querySelectorAll(':scope > .task-card-id')).toHaveLength(1);
    expect(card.querySelectorAll(':scope > .task-card-compact-title')).toHaveLength(1);
    expect(card.querySelectorAll(':scope > .task-card-compact-meta')).toHaveLength(1);
    expect(id.nextElementSibling).toHaveClass('task-card-compact-title');
  });
});
