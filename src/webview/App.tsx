import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { BoardSnapshot, ColumnView, TaskPage, TaskView } from '../shared/board';
import type { WebviewPushMessage } from '../shared/protocol';
import {
  ApiError,
  createWebviewBoardClient,
  type BoardClientLike,
} from './api/boardClient';
import {
  DEFAULT_CARD_LAYOUT,
  readCardLayout,
  writeCardLayout,
  type CardLayout,
} from './cardLayout';
import { BoardColumn, ColumnOverlay } from './components/BoardColumn';
import { BoardHeader } from './components/BoardHeader';
import { ColumnDialog, type ColumnFormValues } from './components/ColumnDialog';
import { ConfirmDialog } from './components/ConfirmDialog';
import { TaskCardOverlay, type KeyboardMoveDirection } from './components/TaskCard';
import { TaskDialog, type TaskDialogPayload, type TaskDialogTaskRef } from './components/TaskDialog';
import { ValidationPanel } from './components/ValidationPanel';
import { ProductNav } from './components/ProductNav';
import {
  isProductArea,
  readActiveArea,
  writeActiveArea,
  type ProductArea,
} from './areaPersistence';
import { ViewStateProvider, usePersistedScroll, useViewStateStore } from './ViewStateContext';
import { workspaceKeyFromDocument, type ViewStateStore } from './viewState';
import { OpenSpecExplorer } from './openspec/OpenSpecExplorer';
import {
  boardReducer,
  initialBoardState,
  locateTaskInPreview,
  tasksForColumn,
} from './state/boardState';
import { useDragPreview } from './useDragPreview';
import { useColumnDrag } from './useColumnDrag';

export function App({
  client,
  viewStateStore,
}: {
  client?: BoardClientLike;
  viewStateStore?: ViewStateStore;
}) {
  const workspaceKey = workspaceKeyFromDocument();
  return (
    <ViewStateProvider workspaceKey={workspaceKey} {...(viewStateStore ? { store: viewStateStore } : {})}>
      <AppContent client={client} />
    </ViewStateProvider>
  );
}

function AppContent({ client }: { client?: BoardClientLike }) {
  const viewStore = useViewStateStore();
  const ownedClient = useMemo(() => (client ? undefined : createWebviewBoardClient()), [client]);
  const boardClient = client ?? ownedClient;
  const [state, dispatch] = useReducer(boardReducer, initialBoardState);
  const [activeArea, setActiveArea] = useState<ProductArea>(() => {
    const explicit = document.body.dataset.area;
    return isProductArea(explicit)
      ? explicit
      : readActiveArea() ?? viewStore.current().area;
  });
  const [moveInProgress, setMoveInProgress] = useState(false);
  const deletedTaskIdsRef = useRef(new Set<string>());
  const loadingPagesRef = useRef(new Set<string>());

  useEffect(() => {
    const explicit = document.body.dataset.area;
    if (isProductArea(explicit)) {
      writeActiveArea(explicit);
      viewStore.update({ area: explicit });
    }
  }, [viewStore]);

  useEffect(() => {
    viewStore.update({ area: activeArea });
  }, [activeArea, viewStore]);

  const changeArea = useCallback((area: ProductArea) => {
    setActiveArea(area);
    writeActiveArea(area);
  }, []);

  useEffect(() => {
    if (!boardClient) {
      return undefined;
    }
    let cancelled = false;
    dispatch({ type: 'loading' });
    boardClient
      .request<BoardSnapshot>('board/load', {})
      .then((snapshot) => {
        if (!cancelled) {
          dispatch({ type: 'loaded', snapshot });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          dispatch({ type: 'failed', message: messageOf(error) });
        }
      });
    const unsubscribe = boardClient.subscribe((message: WebviewPushMessage) => {
      if (message.type === 'board/updated') {
        dispatch({ type: 'loaded', snapshot: message.snapshot });
      } else if (message.type === 'board/error') {
        dispatch({ type: 'banner', banner: { kind: 'error', message: message.error.message } });
      } else if (message.type === 'area/activated') {
        setActiveArea(message.area);
        writeActiveArea(message.area);
      }
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [boardClient]);

  useEffect(
    () => () => {
      ownedClient?.dispose();
    },
    [ownedClient],
  );

  const boardScrollRef = usePersistedScroll<HTMLDivElement>(
    'board:horizontal',
    'horizontal',
    state.status,
  );
  const savedPagesRef = useRef(viewStore.current().pages);
  const restoredPagesRef = useRef(false);

  useEffect(() => {
    for (const [columnId, page] of Object.entries(state.pages)) {
      viewStore.setPage(columnId, {
        cursor: page.cursor,
        hasMore: page.hasMore,
        tasksRevision: page.tasksRevision,
      });
    }
  }, [state.pages, viewStore]);

  useEffect(() => {
    if (state.status !== 'ready' || !state.snapshot || !boardClient || restoredPagesRef.current) {
      return;
    }
    restoredPagesRef.current = true;
    const saved = savedPagesRef.current;
    const columns = state.snapshot.columns;
    void (async () => {
      for (const column of columns) {
        const target = saved[column.id];
        const initial = state.pages[column.id];
        if (
          !target ||
          !initial ||
          !column.tasksRevision ||
          target.tasksRevision !== column.tasksRevision
        ) {
          continue;
        }
        let page = initial;
        let guard = 0;
        while (page.hasMore && !sameCursor(page.cursor, target.cursor) && guard < 25) {
          try {
            const next = await boardClient.request<TaskPage>('task/page', {
              columnId: column.id,
              cursor: page.cursor,
              expectedTasksRevision: page.tasksRevision,
            });
            dispatch({ type: 'page-loaded', columnId: column.id, page: next });
            page = {
              cursor: next.nextCursor,
              hasMore: next.hasMore,
              tasksRevision: next.tasksRevision,
              status: next.hasMore ? 'idle' : 'end',
            };
          } catch {
            break;
          }
          guard += 1;
        }
      }
    })();
  }, [boardClient, state.pages, state.snapshot, state.status]);

  const snapshot = state.snapshot;
  const columns = useMemo(() => snapshot?.columns ?? [], [snapshot]);
  const tasks = useMemo(() => snapshot?.tasks ?? [], [snapshot]);
  const workspaceName = snapshot?.workspaceName;

  const [layoutChoice, setLayoutChoice] = useState<{
    workspaceName: string;
    layout: CardLayout;
  } | null>(null);
  const storedCardLayout = useMemo(
    () => (workspaceName ? readCardLayout(workspaceName) : DEFAULT_CARD_LAYOUT),
    [workspaceName],
  );
  const activeCardLayout =
    layoutChoice && layoutChoice.workspaceName === workspaceName
      ? layoutChoice.layout
      : storedCardLayout;

  const changeCardLayout = useCallback(
    (next: CardLayout) => {
      if (!workspaceName) {
        return;
      }
      setLayoutChoice({ workspaceName, layout: next });
      writeCardLayout(workspaceName, next);
    },
    [workspaceName],
  );

  const reportError = useCallback((error: unknown) => {
    dispatch({
      type: 'banner',
      banner: { kind: 'error', message: messageOf(error) },
    });
  }, []);

  const applySnapshot = useCallback(
    (next: BoardSnapshot) => dispatch({ type: 'loaded', snapshot: next }),
    [],
  );

  const load = useCallback(async () => {
    if (!boardClient) {
      return;
    }
    dispatch({ type: 'busy', busy: true });
    try {
      const next = await boardClient.request<BoardSnapshot>('board/load', {});
      applySnapshot(next);
    } catch (error) {
      reportError(error);
    } finally {
      dispatch({ type: 'busy', busy: false });
    }
  }, [applySnapshot, boardClient, reportError]);

  const loadMore = useCallback(
    async (columnId: string) => {
      const page = state.pages[columnId];
      if (
        !boardClient ||
        !page ||
        !page.hasMore ||
        page.status === 'loading' ||
        loadingPagesRef.current.has(columnId)
      ) {
        return;
      }
      loadingPagesRef.current.add(columnId);
      dispatch({ type: 'page-loading', columnId });
      try {
        const next = await boardClient.request<TaskPage>('task/page', {
          columnId,
          cursor: page.cursor,
          expectedTasksRevision: page.tasksRevision,
        });
        dispatch({ type: 'page-loaded', columnId, page: next });
      } catch (error) {
        if (error instanceof ApiError && error.code === 'PaginationConflict') {
          await load();
          return;
        }
        dispatch({ type: 'page-failed', columnId, message: messageOf(error) });
      } finally {
        loadingPagesRef.current.delete(columnId);
      }
    },
    [boardClient, load, state.pages],
  );

  const initialize = useCallback(async () => {
    if (!boardClient) {
      return;
    }
    dispatch({ type: 'busy', busy: true });
    try {
      const next = await boardClient.request<BoardSnapshot>('board/initialize', {});
      applySnapshot(next);
      dispatch({ type: 'banner', banner: { kind: 'info', message: 'Board initialized.' } });
    } catch (error) {
      reportError(error);
    } finally {
      dispatch({ type: 'busy', busy: false });
    }
  }, [applySnapshot, boardClient, reportError]);

  const validate = useCallback(async () => {
    if (!boardClient) {
      return;
    }
    dispatch({ type: 'busy', busy: true });
    try {
      const next = await boardClient.request<BoardSnapshot>('board/validate', {});
      applySnapshot(next);
      const errors = next.issues.filter((issue) => issue.severity === 'error').length;
      const warnings = next.issues.filter((issue) => issue.severity === 'warning').length;
      dispatch({
        type: 'banner',
        banner:
          errors + warnings === 0
            ? { kind: 'info', message: 'Board is valid.' }
            : {
                kind: 'warning',
                message: `Validation found ${errors} error(s) and ${warnings} warning(s).`,
              },
      });
      if (next.issues.length > 0) {
        dispatch({ type: 'validation', open: true });
      }
    } catch (error) {
      reportError(error);
    } finally {
      dispatch({ type: 'busy', busy: false });
    }
  }, [applySnapshot, boardClient, reportError]);

  const autosaveTask = useCallback(
    async (payload: TaskDialogPayload, current: TaskDialogTaskRef | null) => {
      if (!boardClient) {
        throw new Error('The board client is unavailable.');
      }
      if (current && deletedTaskIdsRef.current.has(current.id)) {
        throw new Error('This task was deleted.');
      }
      const saved = current
        ? await boardClient.request<TaskView>('task/update', {
            taskId: current.id,
            columnId: payload.columnId,
            expectedRevision: current.revision,
            ...taskPayload(payload),
          })
        : await boardClient.request<TaskView>('task/create', {
            columnId: payload.columnId,
            ...taskPayload(payload),
          });
      if (deletedTaskIdsRef.current.has(saved.id)) {
        throw new Error('This task was deleted.');
      }
      dispatch({ type: 'upsert-task', task: saved });
      return saved;
    },
    [boardClient],
  );

  const reloadTask = useCallback(
    async (taskId: string) => {
      if (!boardClient) {
        throw new Error('The board client is unavailable.');
      }
      const next = await boardClient.request<BoardSnapshot>('board/load', {});
      applySnapshot(next);
      const reloaded = next.tasks.find((task) => task.id === taskId);
      if (!reloaded) {
        throw new Error('This task no longer exists on the board.');
      }
      return reloaded;
    },
    [applySnapshot, boardClient],
  );

  const deleteTask = async (task: TaskView) => {
    if (!boardClient) {
      return;
    }
    const latest = state.snapshot?.tasks.find((entry) => entry.id === task.id) ?? task;
    dispatch({ type: 'busy', busy: true });
    try {
      await boardClient.request('task/delete', {
        taskId: latest.id,
        columnId: latest.columnId,
        expectedRevision: latest.revision,
      });
      deletedTaskIdsRef.current.add(latest.id);
      dispatch({ type: 'remove-task', taskId: latest.id });
      dispatch({ type: 'confirm', target: null });
      dispatch({ type: 'task-dialog', target: null });
    } catch (error) {
      reportError(error);
      dispatch({ type: 'confirm', target: null });
    } finally {
      dispatch({ type: 'busy', busy: false });
    }
  };

  const moveTask = useCallback(
    async (task: TaskView, toColumnId: string, targetIndex: number) => {
      if (!boardClient || moveInProgress) {
        return;
      }
      setMoveInProgress(true);
      try {
        const next = await boardClient.request<BoardSnapshot>('task/move', {
          taskId: task.id,
          fromColumnId: task.columnId,
          toColumnId,
          targetIndex,
          expectedRevision: task.revision,
        });
        applySnapshot(next);
      } catch (error) {
        reportError(error);
      } finally {
        setMoveInProgress(false);
      }
    },
    [applySnapshot, boardClient, moveInProgress, reportError],
  );

  const moveTaskToAdjacentColumn = (task: TaskView, direction: -1 | 1) => {
    const index = columns.findIndex((column) => column.id === task.columnId);
    const target = columns[index + direction];
    if (!target) {
      return;
    }
    const targetIndex = target.taskCount;
    void moveTask(task, target.id, targetIndex);
  };

  const moveTaskWithinColumn = (task: TaskView, direction: -1 | 1) => {
    const columnTasks = tasksForColumn(tasks, task.columnId);
    const index = columnTasks.findIndex((entry) => entry.id === task.id);
    const targetIndex = index + direction;
    if (index < 0 || targetIndex < 0 || targetIndex >= columnTasks.length) {
      return;
    }
    void moveTask(task, task.columnId, targetIndex);
  };

  const handleKeyboardMove = (task: TaskView, direction: KeyboardMoveDirection) => {
    if (direction === 'left' || direction === 'right') {
      moveTaskToAdjacentColumn(task, direction === 'left' ? -1 : 1);
    } else {
      moveTaskWithinColumn(task, direction === 'up' ? -1 : 1);
    }
  };

  const reorderColumns = useCallback(
    async (columnIds: string[]) => {
      if (!boardClient || !snapshot?.board) {
        return;
      }
      try {
        const next = await boardClient.request<BoardSnapshot>('column/reorder', {
          columnIds,
          expectedBoardRevision: snapshot.board.revision,
        });
        applySnapshot(next);
      } catch (error) {
        reportError(error);
      }
    },
    [applySnapshot, boardClient, reportError, snapshot],
  );

  const moveColumn = (column: ColumnView, direction: -1 | 1) => {
    const ids = columns.map((entry) => entry.id);
    const index = ids.indexOf(column.id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) {
      return;
    }
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    void reorderColumns(ids);
  };

  const submitColumn = async (values: ColumnFormValues) => {
    if (!boardClient || !state.columnDialog) {
      return;
    }
    if (state.columnDialog.mode === 'edit') {
      const next = await boardClient.request<BoardSnapshot>('column/update', {
        id: state.columnDialog.column.id,
        title: values.title,
        color: values.color,
        expectedRevision: state.columnDialog.column.revision,
      });
      applySnapshot(next);
    } else {
      if (!snapshot?.board) {
        throw new Error('The board revision is unavailable. Refresh and try again.');
      }
      const next = await boardClient.request<BoardSnapshot>('column/create', {
        title: values.title,
        color: values.color,
        expectedBoardRevision: snapshot.board.revision,
      });
      applySnapshot(next);
    }
    dispatch({ type: 'column-dialog', target: null });
  };

  const deleteColumn = async (column: ColumnView) => {
    if (!boardClient || !snapshot?.board) {
      return;
    }
    dispatch({ type: 'busy', busy: true });
    try {
      const next = await boardClient.request<BoardSnapshot>('column/delete', {
        id: column.id,
        expectedBoardRevision: snapshot.board.revision,
      });
      applySnapshot(next);
      dispatch({ type: 'confirm', target: null });
    } catch (error) {
      reportError(error);
    } finally {
      dispatch({ type: 'busy', busy: false });
    }
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const columnTaskCounts = useMemo(
    () => Object.fromEntries(columns.map((column) => [column.id, column.taskCount])),
    [columns],
  );

  const {
    dragPreview,
    draggedTask,
    tasksFor,
    handleDragStart: handleTaskDragStart,
    handleDragOver: handleTaskDragOver,
    handleDragEnd: handleTaskDragEnd,
    handleDragCancel: handleTaskDragCancel,
  } = useDragPreview({ columns, tasks, columnTaskCounts, moveTask });

  const {
    previewColumns,
    draggedColumn,
    handleDragStart: handleColumnDragStart,
    handleDragOver: handleColumnDragOver,
    handleDragEnd: handleColumnDragEnd,
    handleDragCancel: handleColumnDragCancel,
  } = useColumnDrag({ columns, tasks, reorderColumns });

  const handleDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.kind === 'column') {
      handleColumnDragStart(event);
    } else {
      handleTaskDragStart(event);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    if (event.active.data.current?.kind === 'column') {
      handleColumnDragOver(event);
    } else {
      handleTaskDragOver(event);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (event.active.data.current?.kind === 'column') {
      handleColumnDragEnd(event);
    } else {
      handleTaskDragEnd(event);
    }
  };

  const handleDragCancel = () => {
    handleTaskDragCancel();
    handleColumnDragCancel();
  };

  const draggedColumnId = dragPreview
    ? locateTaskInPreview(dragPreview.order, dragPreview.activeId)?.columnId
    : undefined;

  return (
    <div className="flex h-full flex-col">
      <ProductNav active={activeArea} onChange={changeArea} />
      <div className="flex min-h-0 flex-1 flex-col" hidden={activeArea !== 'board'}>
      {state.banner ? (
        <div className={`banner banner-${state.banner.kind}`} role="status">
          <span className="flex-1">{state.banner.message}</span>
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss message"
            onClick={() => dispatch({ type: 'dismiss-banner' })}
          >
            ×
          </button>
        </div>
      ) : null}

      {state.status === 'loading' ? <LoadingState /> : null}
      {state.status === 'empty' ? <EmptyState onInitialize={() => void initialize()} /> : null}
      {state.status === 'error' && snapshot ? (
        <InvalidState
          snapshot={snapshot}
          onRefresh={() => void load()}
          onShowValidation={() => dispatch({ type: 'validation', open: true })}
        />
      ) : null}
      {state.status === 'error' && !snapshot ? (
        <div className="flex flex-1 items-center justify-center p-8">
          <div className="max-w-xl text-center">
            <h1 className="text-xl font-semibold">The board could not be loaded</h1>
            <p className="mt-2 text-sm opacity-75">
              {state.banner?.message ?? 'Refresh to try again.'}
            </p>
            <button type="button" className="btn btn-primary mt-4" onClick={() => void load()}>
              Refresh
            </button>
          </div>
        </div>
      ) : null}

      {state.status === 'ready' && snapshot?.board ? (
        <>
          <BoardHeader
            boardName={snapshot.board.name}
            workspaceName={snapshot.workspaceName}
            columnCount={snapshot.columns.length}
            taskCount={snapshot.tasks.length}
            errorCount={snapshot.issues.filter((issue) => issue.severity === 'error').length}
            warningCount={snapshot.issues.filter((issue) => issue.severity === 'warning').length}
            busy={state.busy || moveInProgress}
            cardLayout={activeCardLayout}
            onCardLayoutChange={changeCardLayout}
            onRefresh={() => void load()}
            onValidate={() => void validate()}
            onAddColumn={() => dispatch({ type: 'column-dialog', target: { mode: 'create' } })}
            onShowValidation={() => dispatch({ type: 'validation', open: true })}
          />
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <div
              ref={boardScrollRef}
              className="board-scroll flex min-h-0 flex-1 items-stretch overflow-x-auto"
            >
              {previewColumns.map((column) => (
                <BoardColumn
                  key={column.id}
                  column={column}
                  tasks={tasksFor(column.id)}
                  cardLayout={activeCardLayout}
                  isDropTarget={draggedColumnId === column.id}
                  page={state.pages[column.id]}
                  onLoadMore={loadMore}
                  dragDisabled={state.busy || moveInProgress}
                  onAddTask={(target) =>
                    dispatch({
                      type: 'task-dialog',
                      target: { mode: 'create', columnId: target.id },
                    })
                  }
                  onEditTask={(task) =>
                    dispatch({ type: 'task-dialog', target: { mode: 'edit', task } })
                  }
                  onKeyboardMoveTask={handleKeyboardMove}
                  onReorderColumn={(target, direction) => moveColumn(target, direction)}
                  onEditColumn={(target) =>
                    dispatch({
                      type: 'column-dialog',
                      target: { mode: 'edit', column: target },
                    })
                  }
                  onDeleteColumn={(target) =>
                    dispatch({ type: 'confirm', target: { kind: 'column', column: target } })
                  }
                />
              ))}
            </div>
            <DragOverlay
              dropAnimation={{
                duration: 180,
                easing: 'cubic-bezier(0.2, 0, 0, 1)',
              }}
            >
              {draggedColumn ? (
                <ColumnOverlay
                  column={draggedColumn}
                  taskCount={tasks.filter((task) => task.columnId === draggedColumn.id).length}
                />
              ) : draggedTask ? (
                <TaskCardOverlay task={draggedTask} cardLayout={activeCardLayout} />
              ) : null}
            </DragOverlay>
          </DndContext>
        </>
      ) : null}

      {state.taskDialog && snapshot ? (
        <TaskDialog
          {...(state.taskDialog.mode === 'edit' ? { task: state.taskDialog.task } : {})}
          {...(state.taskDialog.mode === 'create'
            ? { initialColumnId: state.taskDialog.columnId }
            : {})}
          columns={snapshot.columns}
          onAutosave={autosaveTask}
          onReload={reloadTask}
          onDelete={(task) => {
            dispatch({ type: 'confirm', target: { kind: 'task', task } });
          }}
          inert={state.confirm?.kind === 'task'}
          onClose={() => dispatch({ type: 'task-dialog', target: null })}
        />
      ) : null}

      {state.columnDialog ? (
        <ColumnDialog
          {...(state.columnDialog.mode === 'edit'
            ? { column: state.columnDialog.column }
            : {})}
          onSubmit={submitColumn}
          onClose={() => dispatch({ type: 'column-dialog', target: null })}
        />
      ) : null}

      {state.confirm ? (
        <ConfirmDialog
          title={state.confirm.kind === 'task' ? 'Delete task' : 'Delete column'}
          message={
            state.confirm.kind === 'task'
              ? `Delete “${state.confirm.task.title}”? This removes its YAML file.`
              : `Delete the “${state.confirm.column.title}” column? It must be empty.`
          }
          confirmLabel="Delete"
          busy={state.busy}
          stacked={state.confirm.kind === 'task' && state.taskDialog !== null}
          onCancel={() => dispatch({ type: 'confirm', target: null })}
          onConfirm={() => {
            if (state.confirm?.kind === 'task') {
              void deleteTask(state.confirm.task);
            } else if (state.confirm?.kind === 'column') {
              void deleteColumn(state.confirm.column);
            }
          }}
        />
      ) : null}

      {state.validationOpen ? (
        <ValidationPanel
          issues={snapshot?.issues ?? []}
          onClose={() => dispatch({ type: 'validation', open: false })}
          onOpenIssue={(issue) => {
            if (!boardClient) {
              return;
            }
            void boardClient
              .request('file/open', {
                uri: issue.uri,
                ...(issue.range
                  ? {
                      range: {
                        startLine: issue.range.startLine,
                        startColumn: issue.range.startColumn,
                        endLine: issue.range.endLine,
                        endColumn: issue.range.endColumn,
                      },
                    }
                  : {}),
              })
              .catch(reportError);
          }}
        />
      ) : null}

      </div>
      <div className="flex min-h-0 flex-1 flex-col" hidden={activeArea !== 'openSpec'}>
        <OpenSpecExplorer client={boardClient} active={activeArea === 'openSpec'} />
      </div>
    </div>
  );
}

function taskPayload(payload: TaskDialogPayload) {
  return {
    title: payload.title,
    description: payload.description,
    priority: payload.priority,
    tags: payload.tags,
    dueAt: payload.dueAt,
    checklists: payload.checklists.map((checklist) => ({
      id: checklist.id,
      title: checklist.title,
      items: checklist.items.map((item) => ({
        id: item.id,
        text: item.text,
        completed: item.completed,
      })),
    })),
  };
}

function LoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center" role="status" aria-live="polite">
      <p className="text-sm opacity-70">Loading iKanban board…</p>
    </div>
  );
}

function EmptyState({ onInitialize }: { onInitialize(): void }) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-lg text-center">
        <h1 className="text-xl font-semibold">No iKanban board yet</h1>
        <p className="mt-2 text-sm opacity-75">
          Create a local, Git-friendly board with a <code>.ikanban</code> directory, three
          default columns and YAML task files.
        </p>
        <button type="button" className="btn btn-primary mt-4" onClick={onInitialize}>
          Initialize board
        </button>
      </div>
    </div>
  );
}

function InvalidState({
  snapshot,
  onRefresh,
  onShowValidation,
}: {
  snapshot: BoardSnapshot;
  onRefresh(): void;
  onShowValidation(): void;
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-xl">
        <h1 className="text-xl font-semibold">The board could not be loaded</h1>
        <p className="mt-2 text-sm opacity-75">
          {snapshot.issues[0]?.message ?? 'The board configuration is invalid.'}
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-primary" onClick={onRefresh}>
            Refresh
          </button>
          <button type="button" className="btn" onClick={onShowValidation}>
            Show validation issues
          </button>
        </div>
      </div>
    </div>
  );
}

function messageOf(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

function sameCursor(
  a: { position: number; taskId: string } | null,
  b: { position: number; taskId: string } | null,
): boolean {
  if (!a || !b) {
    return a === b;
  }
  return a.position === b.position && a.taskId === b.taskId;
}
