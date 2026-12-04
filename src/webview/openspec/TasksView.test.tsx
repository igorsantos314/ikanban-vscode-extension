import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { OpenSpecTaskDocument } from '../../shared/openspec';
import { TasksView } from './OpenSpecDetails';

const tasks: OpenSpecTaskDocument = {
  groups: [
    {
      title: '1. Consolidar o banco dentro da API',
      line: 3,
      total: 2,
      completed: 0,
      tasks: [
        { text: '1.1 Consolidar o pacote', completed: false, line: 5, subtasks: [] },
        { text: '1.2 Atualizar o pubspec', completed: false, line: 6, subtasks: [] },
      ],
    },
    {
      title: '2. Recuperar migrations',
      line: 8,
      total: 1,
      completed: 0,
      tasks: [
        { text: '2.1 Recuperar a cadeia', completed: false, line: 10, subtasks: [] },
      ],
    },
  ],
  total: 3,
  completed: 0,
  pending: 3,
};

describe('TasksView', () => {
  it('renders each source task once and keeps the count stable on refresh', () => {
    const { rerender } = render(<TasksView tasks={tasks} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('1.1 Consolidar o pacote')).toBeInTheDocument();

    rerender(<TasksView tasks={tasks} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByText('1.1 Consolidar o pacote')).toHaveLength(1);
  });
});
