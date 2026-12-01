import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { OpenSpecTreeNode } from '../../shared/openspec';
import { SpecTree } from './SpecTree';

describe('SpecTree', () => {
  it('windows very large child lists with a show-more action', () => {
    const children: OpenSpecTreeNode[] = Array.from({ length: 250 }, (_, index) => ({
      id: `requirement:${index}`,
      label: `Requirement ${index}`,
      kind: 'requirement',
      icon: 'requirement',
      children: [],
    }));
    const nodes: OpenSpecTreeNode[] = [
      {
        id: 'group:specifications',
        label: 'Specifications',
        kind: 'group',
        icon: 'specs',
        children: [
          {
            id: 'capability:big',
            label: 'Big',
            kind: 'capability',
            icon: 'capability',
            children,
          },
        ],
      },
    ];
    render(
      <SpecTree
        nodes={nodes}
        expanded={{ 'group:specifications': true, 'capability:big': true }}
        onToggle={() => undefined}
        onSelect={() => undefined}
      />,
    );
    expect(screen.getByText('Requirement 199')).toBeInTheDocument();
    expect(screen.queryByText('Requirement 200')).not.toBeInTheDocument();
    expect(screen.getByText(/Show remaining 50 items/)).toBeInTheDocument();
  });
});
