import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoardSnapshot, TaskView } from '../shared/board';
import { emptyOpenSpecIndex } from '../shared/openspec';
import type { BoardClientLike } from './api/boardClient';
import type { ProtocolRequestType, WebviewPushMessage } from '../shared/protocol';
import { formatDeadline } from './formatDeadline';
import { App } from './App';
import {
  createMemoryViewStateStorage,
  createViewStateStore,
} from './viewState';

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

function snapshot(tasks: TaskView[] = []): BoardSnapshot {
  return {
    workspaceName: 'Workspace',
    board: { version: 1, name: 'My Project', columnIds: ['backlog', 'done'], revision: 'board-rev' },
    columns: [
      {
        id: 'backlog',
        title: 'Backlog',
        color: '#64748b',
        revision: 'col-a',
        taskCount: tasks.filter((entry) => entry.columnId === 'backlog').length,
      },
      {
        id: 'done',
        title: 'Done',
        color: '#22c55e',
        revision: 'col-b',
        taskCount: tasks.filter((entry) => entry.columnId === 'done').length,
      },
    ],
    tasks,
    issues: [],
    canInitialize: false,
  };
}

interface FakeOptions {
  load?: BoardSnapshot;
  onRequest?: (type: ProtocolRequestType, payload: unknown) => unknown;
}

function fakeClient(options: FakeOptions = {}) {
  let listener: ((message: WebviewPushMessage) => void) | undefined;
  const request = vi.fn(async (type: ProtocolRequestType, payload: unknown) => {
    if (options.onRequest) {
      const result = options.onRequest(type, payload);
      if (result !== undefined) {
        return result;
      }
    }
    if (type === 'board/load') {
      return options.load ?? snapshot();
    }
    throw new Error(`Unhandled request: ${type}`);
  });
  const unsubscribe = vi.fn();
  const subscribe = vi.fn((next: (message: WebviewPushMessage) => void) => {
    listener = next;
    return unsubscribe;
  });
  const client: BoardClientLike = {
    request: request as BoardClientLike['request'],
    subscribe,
    dispose: vi.fn(),
  };
  return {
    client,
    request,
    push: (message: WebviewPushMessage) => listener?.(message),
    unsubscribe,
  };
}

function defineScrollMetrics(
  element: HTMLElement,
  metrics: {
    scrollHeight?: number;
    clientHeight?: number;
    scrollWidth?: number;
    clientWidth?: number;
  },
): void {
  for (const [name, value] of Object.entries(metrics)) {
    Object.defineProperty(element, name, { value, configurable: true });
  }
}

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.body.dataset.area;
  });

  afterEach(() => {
    delete document.body.dataset.area;
  });

  it('shows a loading state before the board arrives', async () => {
    let resolveLoad: ((value: BoardSnapshot) => void) | undefined;
    const client: BoardClientLike = {
      request: vi.fn(
        () =>
          new Promise<BoardSnapshot>((resolve) => {
            resolveLoad = resolve;
          }),
      ) as BoardClientLike['request'],
      subscribe: vi.fn(() => () => undefined),
      dispose: vi.fn(),
    };
    render(<App client={client} />);
    expect(screen.getByText('Loading iKanban board…')).toBeInTheDocument();
    resolveLoad?.(snapshot());
    await screen.findByText('My Project');
  });

  it('switches between Board and OpenSpec and restores the board', async () => {
    const user = userEvent.setup();
    const client = fakeClient({
      load: snapshot([task({ title: 'Keep me' })]),
      onRequest: (type) => {
        if (type === 'openspec/load') {
          return emptyOpenSpecIndex('Workspace');
        }
        if (type === 'openspec/review/load') {
          return { records: [] };
        }
        return undefined;
      },
    });
    render(<App client={client.client} />);
    expect(await screen.findByText('Keep me')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'OpenSpec' }));
    expect(await screen.findByText('OpenSpec Explorer')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Board' }));
    expect(await screen.findByText('Keep me')).toBeInTheDocument();
  });

  it('restores the last active OpenSpec area from local storage', async () => {
    localStorage.setItem('ikanban.activeArea', 'openSpec');
    const client = fakeClient({
      load: snapshot(),
      onRequest: (type) => {
        if (type === 'openspec/load') {
          return emptyOpenSpecIndex('Workspace');
        }
        if (type === 'openspec/review/load') {
          return { records: [] };
        }
        return undefined;
      },
    });
    render(<App client={client.client} />);
    expect(await screen.findByText('OpenSpec Explorer')).toBeInTheDocument();
  });

  it('ignores a retired codeFlow area and opens Board', async () => {
    localStorage.setItem('ikanban.activeArea', 'codeFlow');
    const client = fakeClient({ load: snapshot() });
    render(<App client={client.client} />);
    expect(await screen.findByText('My Project')).toBeInTheDocument();
  });

  it('prefers an explicit host area over the persisted area', async () => {
    localStorage.setItem('ikanban.activeArea', 'openSpec');
    document.body.dataset.area = 'board';
    const client = fakeClient({ load: snapshot() });
    render(<App client={client.client} />);
    expect(await screen.findByText('My Project')).toBeInTheDocument();
  });

  it('persists product navigation changes and area activation pushes', async () => {
    const user = userEvent.setup();
    const client = fakeClient({
      load: snapshot(),
      onRequest: (type) => {
        if (type === 'openspec/load') {
          return emptyOpenSpecIndex('Workspace');
        }
        if (type === 'openspec/review/load') {
          return { records: [] };
        }
        return undefined;
      },
    });
    render(<App client={client.client} />);
    await screen.findByText('My Project');
    await user.click(screen.getByRole('button', { name: 'OpenSpec' }));
    expect(localStorage.getItem('ikanban.activeArea')).toBe('openSpec');
    await user.click(screen.getByRole('button', { name: 'Board' }));
    expect(localStorage.getItem('ikanban.activeArea')).toBe('board');
    act(() => {
      client.push({ type: 'area/activated', area: 'openSpec', version: 1 });
    });
    expect(localStorage.getItem('ikanban.activeArea')).toBe('openSpec');
  });

  it('restores the active area from the versioned view state', async () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'default-workspace', { debounceMs: 0 });
    store.update({ area: 'openSpec' });
    const client = fakeClient({
      load: snapshot(),
      onRequest: (type) => {
        if (type === 'openspec/load') {
          return emptyOpenSpecIndex('Workspace');
        }
        if (type === 'openspec/review/load') {
          return { records: [] };
        }
        return undefined;
      },
    });
    render(<App client={client.client} viewStateStore={store} />);
    expect(await screen.findByText('OpenSpec Explorer')).toBeInTheDocument();
  });

  it('restores per-column and horizontal scroll after a remount', async () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'default-workspace', { debounceMs: 0 });
    const first = fakeClient({ load: snapshot([task({ title: 'Keep me' })]) });
    const firstView = render(<App client={first.client} viewStateStore={store} />);
    await screen.findByText('Keep me');

    const column = document.querySelector('.column-scroll') as HTMLDivElement;
    defineScrollMetrics(column, { scrollHeight: 1200, clientHeight: 200 });
    column.scrollTop = 300;
    fireEvent.scroll(column);

    const board = document.querySelector('.board-scroll') as HTMLDivElement;
    defineScrollMetrics(board, { scrollWidth: 1200, clientWidth: 400 });
    board.scrollLeft = 120;
    fireEvent.scroll(board);
    expect(store.getScroll('board:horizontal')).toEqual({ top: 0, left: 120 });
    firstView.unmount();

    const second = fakeClient({ load: snapshot([task({ title: 'Keep me' })]) });
    render(<App client={second.client} viewStateStore={store} />);
    await screen.findByText('Keep me');

    const restoredColumn = document.querySelector('.column-scroll') as HTMLDivElement;
    defineScrollMetrics(restoredColumn, { scrollHeight: 1200, clientHeight: 200 });
    const restoredBoard = document.querySelector('.board-scroll') as HTMLDivElement;
    defineScrollMetrics(restoredBoard, { scrollWidth: 1200, clientWidth: 400 });

    await waitFor(() => expect(restoredColumn.scrollTop).toBe(300));
    await waitFor(() => expect(restoredBoard.scrollLeft).toBe(120));
  });

  it('restores valid loaded pages after a remount', async () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'default-workspace', { debounceMs: 0 });
    const firstTask = task({ title: 'Page 1', position: 1024, revision: 'task-1-rev' });
    const secondTask = task({
      id: '550e8400-e29b-41d4-a716-446655440009',
      title: 'Page 2',
      position: 2048,
      revision: 'task-2-rev',
    });
    const loaded = snapshot([firstTask]);
    loaded.columns[0] = {
      ...loaded.columns[0]!,
      taskCount: 2,
      tasksRevision: 'tasks-rev',
      hasMore: true,
      nextCursor: { position: 1024, taskId: firstTask.id },
    };
    store.setPage('backlog', {
      cursor: { position: 2048, taskId: secondTask.id },
      hasMore: false,
      tasksRevision: 'tasks-rev',
    });
    const client = fakeClient({
      load: loaded,
      onRequest: (type) => {
        if (type === 'task/page') {
          return {
            columnId: 'backlog',
            tasks: [secondTask],
            nextCursor: null,
            hasMore: false,
            taskCount: 2,
            tasksRevision: 'tasks-rev',
          };
        }
        return undefined;
      },
    });
    render(<App client={client.client} viewStateStore={store} />);
    expect(await screen.findByText('Page 1')).toBeInTheDocument();
    expect(await screen.findByText('Page 2')).toBeInTheDocument();
    expect(client.request).toHaveBeenCalledWith(
      'task/page',
      expect.objectContaining({ columnId: 'backlog' }),
    );
  });

  it('does not restore pages whose task revision changed', async () => {
    const storage = createMemoryViewStateStorage();
    const store = createViewStateStore(storage, 'default-workspace', { debounceMs: 0 });
    const loaded = snapshot([task({ title: 'Page 1' })]);
    loaded.columns[0] = {
      ...loaded.columns[0]!,
      taskCount: 2,
      tasksRevision: 'new-revision',
      hasMore: true,
      nextCursor: { position: 1024, taskId: task().id },
    };
    store.setPage('backlog', {
      cursor: { position: 2048, taskId: 'old-task' },
      hasMore: false,
      tasksRevision: 'old-revision',
    });
    const client = fakeClient({ load: loaded });
    render(<App client={client.client} viewStateStore={store} />);
    await screen.findByText('Page 1');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(client.request).not.toHaveBeenCalledWith('task/page', expect.anything());
  });

  it('renders board metadata, tags, priority and checklist progress', async () => {    const fixes = task();
    const spec = task({
      id: '550e8400-e29b-41d4-a716-446655440010',
      title: 'Write spec',
      description: '',
      columnId: 'done',
      tags: ['spec'],
      priority: 'low',
      checklists: [],
      revision: 'task-2-rev',
    });
    const { client } = fakeClient({ load: snapshot([fixes, spec]) });
    render(<App client={client} />);

    await screen.findByText('My Project');
    expect(screen.getByText('Workspace · 2 columns · 2 tasks')).toBeInTheDocument();
    expect(screen.getByText('Fix login')).toBeInTheDocument();
    expect(screen.getByText('Login fails on refresh')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getAllByText('Issue').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Feature').length).toBeGreaterThan(0);
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Checklist progress 1 of 2' }),
    ).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getAllByLabelText('1 task')).toHaveLength(2);
    expect(
      document.querySelectorAll('time[datetime="2026-11-18T10:00:00.000Z"]'),
    ).toHaveLength(2);
  });

  it('switches between expanded and compact card densities and persists the choice', async () => {
    const user = userEvent.setup();
    const { client } = fakeClient({ load: snapshot([task()]) });
    const first = render(<App client={client} />);
    await screen.findByText('Fix login');

    expect(screen.getByRole('button', { name: 'Expanded' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Login fails on refresh')).toBeInTheDocument();
    expect(screen.getByText('Issue')).toBeInTheDocument();
    expect(screen.getByText('550e8400')).toBeInTheDocument();
    expect(document.querySelector('time')).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Compact' }));

    expect(screen.getByRole('button', { name: 'Compact' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('550e8400')).toBeInTheDocument();
    expect(screen.queryByText('Login fails on refresh')).not.toBeInTheDocument();
    expect(screen.queryByText('Issue')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Issue')).toBeInTheDocument();
    expect(screen.getByLabelText('Priority: High')).toBeInTheDocument();
    expect(screen.getByText('1/2')).toBeInTheDocument();
    expect(document.querySelector('time')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Delete task Fix login' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Move Fix login to the next column' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Fix login')).toHaveClass('task-card-compact-title');

    first.unmount();
    const second = fakeClient({ load: snapshot([task()]) });
    render(<App client={second.client} />);
    await screen.findByText('Fix login');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Compact' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    expect(screen.getByText('550e8400')).toBeInTheDocument();
    expect(screen.queryByText('Login fails on refresh')).not.toBeInTheDocument();
  });

  it('shows the deadline in expanded and compact cards', async () => {
    const user = userEvent.setup();
    const withDeadline = task({ dueAt: '2020-01-02T15:45:00.000Z' });
    const { client } = fakeClient({ load: snapshot([withDeadline]) });
    render(<App client={client} />);
    await screen.findByText('Fix login');

    expect(screen.getByText('overdue')).toBeInTheDocument();
    const formatted = formatDeadline(withDeadline.dueAt)!;
    expect(screen.getByText(formatted.full)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Compact' }));
    const card = document.querySelector('[data-task-id="550e8400-e29b-41d4-a716-446655440000"]')!;
    expect(card.querySelectorAll(':scope > .task-card-id')).toHaveLength(1);
    expect(card.querySelector(':scope > .task-card-id')).toHaveTextContent('550e8400');
    expect(card.querySelectorAll(':scope > .task-card-compact-title')).toHaveLength(1);
    expect(card.querySelectorAll(':scope > .task-card-compact-meta')).toHaveLength(1);
    expect(card.querySelector('.task-card-description')).toBeNull();
    expect(card.querySelector('.task-card-footer')).toBeNull();
    expect(screen.getByLabelText(`Deadline ${formatted.full}, overdue`)).toBeInTheDocument();
  });

  it('shows complete checklist progress and omits it when there are no items', async () => {
    const complete = task({
      id: '550e8400-e29b-41d4-a716-446655440040',
      title: 'Complete checklist',
      checklists: [
        {
          id: '650e8400-e29b-41d4-a716-446655440041',
          title: 'Done',
          position: 1024,
          items: [
            {
              id: '750e8400-e29b-41d4-a716-446655440042',
              text: 'One',
              completed: true,
              position: 1024,
            },
            {
              id: '750e8400-e29b-41d4-a716-446655440043',
              text: 'Two',
              completed: true,
              position: 2048,
            },
          ],
        },
      ],
    });
    const withoutChecklist = task({
      id: '550e8400-e29b-41d4-a716-446655440044',
      title: 'No checklist',
      checklists: [],
      tags: [],
    });
    const { client } = fakeClient({ load: snapshot([complete, withoutChecklist]) });
    render(<App client={client} />);
    await screen.findByText('Complete checklist');

    expect(screen.getByText('2/2')).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', {
      name: 'Checklist progress 2 of 2',
    });
    expect(progress).toHaveAttribute('aria-valuenow', '2');
    expect(progress).toHaveAttribute('aria-valuetext', '2 of 2 complete');
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });

  it('renders a distinct priority icon for each level', async () => {    const low = task({
      id: '550e8400-e29b-41d4-a716-446655440030',
      title: 'Low task',
      priority: 'low',
      tags: [],
    });
    const medium = task({
      id: '550e8400-e29b-41d4-a716-446655440031',
      title: 'Medium task',
      priority: 'medium',
      tags: [],
    });
    const high = task({
      id: '550e8400-e29b-41d4-a716-446655440032',
      title: 'High task',
      priority: 'high',
      tags: [],
    });
    const { client } = fakeClient({ load: snapshot([low, medium, high]) });
    render(<App client={client} />);
    await screen.findByText('Low task');

    const pathsFor = (label: string) =>
      Array.from(screen.getByLabelText(label).querySelectorAll('svg path')).map((path) =>
        path.getAttribute('d'),
      );
    expect(pathsFor('Priority: Low')).toContain('m19 12-7 7-7-7');
    expect(pathsFor('Priority: Medium')).toEqual(['M5 12h14']);
    expect(pathsFor('Priority: High')).toContain('m5 12 7-7 7 7');
  });

  it('initializes an empty workspace', async () => {    const user = userEvent.setup();
    const empty: BoardSnapshot = {
      workspaceName: 'Workspace',
      board: null,
      columns: [],
      tasks: [],
      issues: [],
      canInitialize: true,
    };
    const { client, request } = fakeClient({
      load: empty,
      onRequest: (type) => (type === 'board/initialize' ? snapshot() : undefined),
    });
    render(<App client={client} />);
    await screen.findByText('No iKanban board yet');
    await user.click(screen.getByRole('button', { name: 'Initialize board' }));
    await screen.findByText('My Project');
    expect(request).toHaveBeenCalledWith('board/initialize', {});
  });

  it('creates a task through the dialog and shows it on the board', async () => {
    const user = userEvent.setup();
    const created = task({
      id: '550e8400-e29b-41d4-a716-446655440020',
      title: 'New task',
      description: 'New description',
      tags: ['chore'],
      priority: 'medium',
      checklists: [],
      revision: 'new-rev',
    });
    const { client, request } = fakeClient({
      load: snapshot(),
      onRequest: (type) => (type === 'task/create' ? created : undefined),
    });
    render(<App client={client} />);
    await screen.findByText('My Project');

    await user.click(screen.getByRole('button', { name: 'Add task to Backlog' }));
    await user.type(screen.getByLabelText('Title'), 'New task');
    await user.type(screen.getByLabelText('Description'), 'New description');
    await user.click(screen.getByRole('button', { name: /chore/i }));

    await waitFor(
      () =>
        expect(request).toHaveBeenCalledWith(
          'task/create',
          expect.objectContaining({
            columnId: 'backlog',
            title: 'New task',
          }),
        ),
      { timeout: 2000 },
    );
    await waitFor(() =>
      expect(document.querySelector('.task-card-title')).toHaveTextContent('New task'),
    );
    await user.click(screen.getByRole('button', { name: /voltar/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deletes a task after confirmation', async () => {
    const user = userEvent.setup();
    const item = task();
    const { client, request } = fakeClient({
      load: snapshot([item]),
      onRequest: (type) => (type === 'task/delete' ? { taskId: item.id } : undefined),
    });
    render(<App client={client} />);
    await screen.findByText('Fix login');

    await user.click(screen.getByRole('button', { name: 'Open task Fix login' }));
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    expect(screen.getByText(/Delete “Fix login”/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Fix login')).not.toBeInTheDocument());
    expect(request).toHaveBeenCalledWith('task/delete', {
      taskId: item.id,
      columnId: 'backlog',
      expectedRevision: 'task-1-rev',
    });
  });

  it('keeps a task when deletion is cancelled', async () => {
    const user = userEvent.setup();
    const item = task();
    const { client } = fakeClient({ load: snapshot([item]) });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    await user.click(screen.getByRole('button', { name: 'Open task Fix login' }));
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Fix login');
    expect(screen.getByText('Fix login', { selector: '.task-card-title' })).toBeInTheDocument();
  });

  it('keeps the local draft and reloads on an autosave conflict', async () => {
    const user = userEvent.setup();
    const item = task();
    const external = task({ title: 'External title', revision: 'external-rev' });
    let loads = 0;
    const { client } = fakeClient({
      load: snapshot([item]),
      onRequest: (type) => {
        if (type === 'task/update') {
          throw Object.assign(new Error('This task was modified outside iKanban.'), {
            code: 'ConflictError',
          });
        }
        if (type === 'board/load') {
          loads += 1;
          return loads > 1 ? snapshot([external]) : undefined;
        }
        return undefined;
      },
    });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    await user.click(screen.getByRole('button', { name: 'Open task Fix login' }));
    const title = screen.getByLabelText('Title');
    await user.click(title);
    await user.type(title, ' local');

    const reload = await screen.findByRole('button', { name: 'Reload' }, { timeout: 2000 });
    expect(title).toHaveValue('Fix login local');
    await user.click(reload);
    await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue('External title'));
  });

  it('does not resurrect a task when an autosave resolves after deletion', async () => {
    const user = userEvent.setup();
    const item = task();
    let releaseUpdate: ((task: TaskView) => void) | undefined;
    const { client } = fakeClient({
      load: snapshot([item]),
      onRequest: (type) => {
        if (type === 'task/update') {
          return new Promise<TaskView>((resolve) => {
            releaseUpdate = resolve;
          });
        }
        if (type === 'task/delete') {
          return { taskId: item.id };
        }
        return undefined;
      },
    });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    await user.click(screen.getByRole('button', { name: 'Open task Fix login' }));
    const title = screen.getByLabelText('Title');
    await user.click(title);
    await user.type(title, ' edited');

    await waitFor(() => expect(releaseUpdate).toBeTypeOf('function'), { timeout: 2000 });
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(document.querySelector('[data-task-id="550e8400-e29b-41d4-a716-446655440000"]')).toBeNull(),
    );

    releaseUpdate?.({ ...item, title: 'edited', revision: 'late-rev' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.querySelector('[data-task-id="550e8400-e29b-41d4-a716-446655440000"]')).toBeNull();
  });

  it('keeps task details inert behind the delete confirmation', async () => {
    const user = userEvent.setup();
    const item = task();
    const { client } = fakeClient({ load: snapshot([item]) });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    await user.click(screen.getByRole('button', { name: 'Open task Fix login' }));
    await user.click(screen.getByRole('button', { name: 'Delete task' }));

    expect(screen.getByText(/Delete “Fix login”/)).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Fix login');
    const panels = document.querySelectorAll('[role="dialog"]');
    expect(panels).toHaveLength(2);
    expect(panels[0]).toHaveAttribute('aria-hidden', 'true');
    expect(panels[1]).not.toHaveAttribute('aria-hidden');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/Delete “Fix login”/)).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Fix login');
  });

  it('closes only the confirmation with Escape', async () => {
    const user = userEvent.setup();
    const item = task();
    const { client } = fakeClient({ load: snapshot([item]) });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    await user.click(screen.getByRole('button', { name: 'Open task Fix login' }));
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByText(/Delete “Fix login”/)).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Fix login');
  });

  it('keeps the details dialog open when delete fails', async () => {
    const user = userEvent.setup();
    const item = task();
    const { client } = fakeClient({
      load: snapshot([item]),
      onRequest: (type) => {
        if (type === 'task/delete') {
          throw new Error('Delete failed.');
        }
        return undefined;
      },
    });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    await user.click(screen.getByRole('button', { name: 'Open task Fix login' }));
    await user.click(screen.getByRole('button', { name: 'Delete task' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Delete failed.')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Fix login');
  });

  it('renders long unbroken titles without breaking the column layout', async () => {
    const longTitle = 'x'.repeat(240);
    const { client } = fakeClient({ load: snapshot([task({ title: longTitle })]) });
    render(<App client={client} />);
    await screen.findByText(longTitle);
    expect(screen.getByText(longTitle)).toHaveClass('task-card-title');
  });

  it('shows a retry state when the board cannot be loaded', async () => {
    const { client, request } = fakeClient({
      onRequest: (type) => {
        if (type === 'board/load') {
          throw new Error('The board could not be read.');
        }
        return undefined;
      },
    });
    render(<App client={client} />);
    expect(await screen.findByText('The board could not be loaded')).toBeInTheDocument();
    const calls = request.mock.calls.length;
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(request.mock.calls.length).toBeGreaterThan(calls));
  });

  it('creates a column with the current board revision', async () => {
    const user = userEvent.setup();
    const withReview = snapshot();
    withReview.columns.push({
      id: 'review',
      title: 'Review',
      color: '#8b5cf6',
      revision: 'col-c',
      taskCount: 0,
    });
    withReview.board!.columnIds.push('review');
    const { client, request } = fakeClient({
      load: snapshot(),
      onRequest: (type) => (type === 'column/create' ? withReview : undefined),
    });
    render(<App client={client} />);
    await screen.findByText('My Project');

    await user.click(screen.getByRole('button', { name: '+ Add column' }));
    await user.type(screen.getByLabelText('Title'), 'Review');
    await user.click(screen.getByRole('button', { name: 'Save column' }));
    await screen.findByText('Review');
    expect(request).toHaveBeenCalledWith(
      'column/create',
      expect.objectContaining({ title: 'Review', expectedBoardRevision: 'board-rev' }),
    );
  });

  it('reorders columns through the board revision', async () => {
    const user = userEvent.setup();
    const { client, request } = fakeClient({ load: snapshot() });
    render(<App client={client} />);
    await screen.findByText('My Project');
    screen.getByLabelText('Backlog column header').focus();
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(request).toHaveBeenCalledWith('column/reorder', {
      columnIds: ['done', 'backlog'],
      expectedBoardRevision: 'board-rev',
    });
  });

  it('rejects deleting a populated column with an error banner', async () => {
    const user = userEvent.setup();
    const { client } = fakeClient({
      load: snapshot([task()]),
      onRequest: (type) => {
        if (type === 'column/delete') {
          throw new Error('This column cannot be deleted while it contains tasks.');
        }
        return undefined;
      },
    });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    await user.click(screen.getByRole('button', { name: 'Delete Backlog column' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(
      await screen.findByText('This column cannot be deleted while it contains tasks.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Fix login')).toBeInTheDocument();
  });

  it('provides a keyboard-accessible way to move a task between columns', async () => {
    const user = userEvent.setup();
    const item = task();
    const moved = { ...item, columnId: 'done', revision: 'moved-rev' };
    const after = snapshot([moved]);
    const { client, request } = fakeClient({
      load: snapshot([item]),
      onRequest: (type) => (type === 'task/move' ? after : undefined),
    });
    render(<App client={client} />);
    await screen.findByText('Fix login');
    screen.getByRole('button', { name: 'Open task Fix login' }).focus();
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        'task/move',
        expect.objectContaining({ toColumnId: 'done', targetIndex: 0 }),
      ),
    );
  });

  it('opens a card with Enter and reorders with Alt+Arrow', async () => {
    const user = userEvent.setup();
    const first = task({ id: '550e8400-e29b-41d4-a716-446655440050', title: 'First' });
    const second = task({
      id: '550e8400-e29b-41d4-a716-446655440051',
      title: 'Second',
      position: 2048,
      revision: 'task-2-rev',
    });
    const { client, request } = fakeClient({ load: snapshot([first, second]) });
    render(<App client={client} />);
    await screen.findByText('First');

    const firstCard = screen.getByRole('button', { name: 'Open task First' });
    firstCard.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    firstCard.focus();
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        'task/move',
        expect.objectContaining({ toColumnId: 'backlog', targetIndex: 1 }),
      ),
    );
  });

  it('opens validation issues and asks the host to open the file', async () => {
    const user = userEvent.setup();
    const loaded = snapshot();
    loaded.issues = [
      {
        uri: 'file:///workspace/.ikanban/board.yaml',
        severity: 'error',
        code: 'schema/invalid',
        message: 'Board name is required.',
        range: { startLine: 1, startColumn: 0, endLine: 1, endColumn: 5 },
      },
    ];
    const { client, request } = fakeClient({ load: loaded });
    render(<App client={client} />);
    await screen.findByText('My Project');
    expect(screen.getByRole('button', { name: /validation status: 1 issues/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /validation status/i }));
    expect(screen.getByText('Board name is required.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /open file:\/\/\/workspace/i }));
    expect(request).toHaveBeenCalledWith('file/open', {
      uri: 'file:///workspace/.ikanban/board.yaml',
      range: { startLine: 1, startColumn: 0, endLine: 1, endColumn: 5 },
    });
  });

  it('applies watcher push updates', async () => {
    const { client, push } = fakeClient({ load: snapshot() });
    render(<App client={client} />);
    await screen.findByText('My Project');
    push({ type: 'board/updated', snapshot: snapshot([task()]), version: 2 });
    await screen.findByText('Fix login');
    expect(screen.getByText('Fix login')).toBeInTheDocument();
  });

});

describe('App pagination', () => {
  it('loads the next page when Load more is activated', async () => {
    const user = userEvent.setup();
    const firstTask = task({ id: 'task-page-1', title: 'Page one', position: 1024 });
    const secondTask = task({ id: 'task-page-2', title: 'Page two', position: 2048 });
    const firstSnapshot: BoardSnapshot = {
      workspaceName: 'Workspace',
      board: {
        version: 1,
        name: 'Paged',
        columnIds: ['backlog'],
        revision: 'board-rev',
      },
      columns: [
        {
          id: 'backlog',
          title: 'Backlog',
          color: '#64748b',
          revision: 'col',
          taskCount: 2,
          loadedCount: 1,
          tasksRevision: 'tasks-rev',
          hasMore: true,
          nextCursor: { position: firstTask.position, taskId: firstTask.id },
        },
      ],
      tasks: [firstTask],
      issues: [],
      canInitialize: false,
    };
    const { client, request } = fakeClient({
      load: firstSnapshot,
      onRequest: (type) =>
        type === 'task/page'
          ? {
              columnId: 'backlog',
              tasks: [secondTask],
              nextCursor: null,
              hasMore: false,
              taskCount: 2,
              tasksRevision: 'tasks-rev',
            }
          : undefined,
    });
    render(<App client={client} />);
    await screen.findByText('Page one');
    await user.click(screen.getByRole('button', { name: 'Load more' }));

    await screen.findByText('Page two');
    expect(request).toHaveBeenCalledWith('task/page', {
      columnId: 'backlog',
      cursor: { position: firstTask.position, taskId: firstTask.id },
      expectedTasksRevision: 'tasks-rev',
    });
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('ignores a page response that arrives after the column was refreshed', async () => {
    const user = userEvent.setup();
    const firstTask = task({ id: 'task-page-1', title: 'Page one', position: 1024 });
    const staleTask = task({ id: 'task-page-2', title: 'Stale page', position: 2048 });
    const refreshedTask = task({ id: 'task-page-3', title: 'Refreshed page', position: 1024 });
    const pagedSnapshot = (
      tasksRevision: string,
      tasks: TaskView[],
      hasMore: boolean,
    ): BoardSnapshot => ({
      workspaceName: 'Workspace',
      board: {
        version: 1,
        name: 'Paged',
        columnIds: ['backlog'],
        revision: 'board-rev',
      },
      columns: [
        {
          id: 'backlog',
          title: 'Backlog',
          color: '#64748b',
          revision: 'col',
          taskCount: tasks.length,
          loadedCount: tasks.length,
          tasksRevision,
          hasMore,
          nextCursor: hasMore
            ? { position: tasks[tasks.length - 1]!.position, taskId: tasks[tasks.length - 1]!.id }
            : null,
        },
      ],
      tasks,
      issues: [],
      canInitialize: false,
    });

    let releasePage: (value: unknown) => void = () => undefined;
    let notifyPageRequested: () => void = () => undefined;
    const pageRequested = new Promise<void>((resolve) => {
      notifyPageRequested = resolve;
    });
    const pendingPage = new Promise((resolve) => {
      releasePage = resolve;
    });
    const { client, push } = fakeClient({
      load: pagedSnapshot('rev-1', [firstTask], true),
      onRequest: (type) => {
        if (type === 'task/page') {
          notifyPageRequested();
          return pendingPage;
        }
        return undefined;
      },
    });

    render(<App client={client} />);
    await screen.findByText('Page one');
    await user.click(screen.getByRole('button', { name: 'Load more' }));
    await pageRequested;

    push({
      type: 'board/updated',
      version: 1,
      snapshot: pagedSnapshot('rev-2', [refreshedTask], false),
    });
    await screen.findByText('Refreshed page');

    releasePage({
      columnId: 'backlog',
      tasks: [staleTask],
      nextCursor: null,
      hasMore: false,
      taskCount: 2,
      tasksRevision: 'rev-1',
    });
    await waitFor(() =>
      expect(screen.queryByText('Stale page')).not.toBeInTheDocument(),
    );
    expect(screen.queryByText('Page one')).not.toBeInTheDocument();
  });
});
