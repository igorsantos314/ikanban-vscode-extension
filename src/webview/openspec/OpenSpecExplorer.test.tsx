import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type {
  OpenSpecElementDetail,
  OpenSpecIndex,
  OpenSpecRequirementDetail,
} from '../../shared/openspec';
import type { BoardClientLike } from '../api/boardClient';
import type { WebviewPushMessage } from '../../shared/protocol';
import { OpenSpecExplorer } from './OpenSpecExplorer';

const requirement: OpenSpecRequirementDetail = {
  key: 'requirement:doc#create-task',
  title: 'Create task',
  line: 5,
  scenarioCount: 1,
  review: 'not-reviewed',
  contentHash: 'hash-req',
  source: { path: 'openspec/specs/task/spec.md', range: { startLine: 5, endLine: 12 } },
  body: 'The system SHALL create tasks.',
  blocks: [
    {
      kind: 'paragraph',
      text: 'The system SHALL create tasks.',
      inlines: [{ text: 'The system SHALL create tasks.' }],
      line: 6,
    },
  ],
  scenarios: [
    {
      key: 'scenario:doc#create-task/create',
      title: 'Create a task',
      line: 8,
      stepCount: 3,
      review: 'not-reviewed',
      contentHash: 'hash-sc',
      source: { path: 'openspec/specs/task/spec.md', range: { startLine: 8, endLine: 12 } },
      steps: [
        { keyword: 'GIVEN', text: 'an empty backlog' },
        { keyword: 'WHEN', text: 'the user creates a task' },
        { keyword: 'THEN', text: 'the task appears' },
      ],
      blocks: [],
      raw: 'GIVEN an empty backlog',
    },
  ],
  raw: 'The system SHALL create tasks.',
  capabilityPath: 'task',
  capabilityName: 'Task',
};

const index: OpenSpecIndex = {
  found: true,
  rootName: 'Workspace',
  rootUri: 'file:///workspace',
  counts: {
    capabilities: 1,
    requirements: 1,
    scenarios: 1,
    activeChanges: 0,
    archivedChanges: 0,
    parsingWarnings: 0,
  },
  capabilities: [
    {
      path: 'task',
      name: 'task',
      title: 'Task',
      purpose: 'Task behavior.',
      requirementCount: 1,
      scenarioCount: 1,
      requirements: [
        {
          key: requirement.key,
          title: requirement.title,
          line: requirement.line,
          scenarioCount: 1,
          review: 'not-reviewed',
          contentHash: 'hash-req',
          source: requirement.source,
        },
      ],
      source: { path: 'openspec/specs/task/spec.md' },
    },
  ],
  activeChanges: [],
  archivedChanges: [],
  config: { path: 'openspec/config.yaml' },
  diagnostics: [],
  search: [
    {
      key: 'capability:task',
      kind: 'capability',
      title: 'Task',
      context: 'Specifications',
      text: 'Task behavior.',
      path: 'openspec/specs/task/spec.md',
      capabilityPath: 'task',
      reviewable: false,
    },
    {
      key: requirement.key,
      kind: 'requirement',
      title: requirement.title,
      context: 'Task',
      text: requirement.body,
      path: 'openspec/specs/task/spec.md',
      capabilityPath: 'task',
      contentHash: 'hash-req',
      reviewable: true,
    },
    {
      key: requirement.scenarios[0]!.key,
      kind: 'scenario',
      title: 'Create a task',
      context: 'Task / Create task',
      text: 'The user creates a task with a deadline',
      path: 'openspec/specs/task/spec.md',
      capabilityPath: 'task',
      contentHash: 'hash-sc',
      reviewable: true,
    },
    {
      key: 'config',
      kind: 'config',
      title: 'Project Configuration',
      context: 'OpenSpec',
      text: 'schema: spec-driven',
      path: 'openspec/config.yaml',
      reviewable: false,
    },
  ],
};

const element: OpenSpecElementDetail = {
  key: requirement.key,
  kind: 'requirement',
  title: requirement.title,
  identifier: requirement.key,
  breadcrumb: ['Specifications', 'Task', requirement.title],
  source: requirement.source,
  review: 'not-reviewed',
  reviewable: true,
  contentHash: requirement.contentHash,
  requirement,
};

function createClient(): BoardClientLike & { request: ReturnType<typeof vi.fn> } {
  const request = vi.fn(async (type: string, payload: unknown) => {
    if (type === 'openspec/load') {
      return index;
    }
    if (type === 'openspec/review/load') {
      return { records: [] };
    }
    if (type === 'openspec/element') {
      if ((payload as { key?: string }).key === 'config') {
        return {
          key: 'config',
          kind: 'config',
          title: 'Project Configuration',
          identifier: 'openspec/config.yaml',
          breadcrumb: ['Project Configuration'],
          source: { path: 'openspec/config.yaml' },
          review: 'not-reviewed',
          reviewable: false,
          config: {
            path: 'openspec/config.yaml',
            text: 'schema: spec-driven\n',
            values: { schema: 'spec-driven' },
          },
        } satisfies OpenSpecElementDetail;
      }
      return element;
    }
    if (type === 'openspec/review/update') {
      return {
        workspace: 'ws',
        document: requirement.source.path,
        elementKey: requirement.key,
        kind: 'requirement',
        state: 'reviewed',
        contentHash: requirement.contentHash,
        reviewedAt: '2026-12-01T10:00:00.000Z',
        note: 'ok',
      };
    }
    return null;
  });
  return {
    request,
    subscribe: (_listener: (message: WebviewPushMessage) => void) => () => undefined,
    dispose: () => undefined,
  } as unknown as BoardClientLike & { request: ReturnType<typeof vi.fn> };
}

describe('OpenSpecExplorer', () => {
  it('renders the semantic tree and requirement details', async () => {
    render(<OpenSpecExplorer client={createClient()} active />);
    expect(await screen.findByText('OpenSpec Explorer')).toBeInTheDocument();
    expect(await screen.findByText('Specifications')).toBeInTheDocument();
    expect(screen.getByText('Task')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Task'));
    await userEvent.click(await screen.findByRole('button', { name: /Create task/i }));
    expect(screen.getByText('SHALL')).toBeInTheDocument();
    expect(screen.getByText('an empty backlog')).toBeInTheDocument();
  });

  it('shows OpenSpec project configuration settings', async () => {
    render(<OpenSpecExplorer client={createClient()} active />);
    await userEvent.click(await screen.findByText('Project Configuration'));
    expect(await screen.findByText('Settings')).toBeInTheDocument();
    expect(screen.getByText('schema')).toBeInTheDocument();
    expect(screen.getByText('spec-driven')).toBeInTheDocument();
  });

  it('searches content and shows contextual results', async () => {    render(<OpenSpecExplorer client={createClient()} active />);
    const search = await screen.findByLabelText('Search OpenSpec');
    await userEvent.type(search, 'deadline');
    await waitFor(() => expect(screen.getByText('Create a task')).toBeInTheDocument(), {
      timeout: 1500,
    });
    expect(screen.getByText('Task / Create task')).toBeInTheDocument();
  });

  it('saves a review through the OpenSpec client', async () => {
    const client = createClient();
    render(<OpenSpecExplorer client={client} active />);
    await userEvent.click(await screen.findByText('Task'));
    await userEvent.click(await screen.findByRole('button', { name: /Create task/i }));
    await screen.findByText('Mark as reviewed');
    await userEvent.click(screen.getByText('Mark as reviewed'));
    await waitFor(() =>
      expect(client.request).toHaveBeenCalledWith('openspec/review/update', expect.anything()),
    );
    expect(await screen.findAllByText('Reviewed')).not.toHaveLength(0);
  });
});
