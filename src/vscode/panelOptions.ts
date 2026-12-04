import type { BoardSnapshot } from '../shared/board';

export interface BoardPanelWebviewOptions<T> {
  enableScripts: true;
  retainContextWhenHidden: true;
  localResourceRoots: readonly T[];
}

/**
 * The board keeps its DOM while hidden behind another editor tab. Without this
 * the webview context is recreated on return and every scroll position and
 * loaded page is lost.
 */
export function boardPanelOptions<T>(localResourceRoots: readonly T[]): BoardPanelWebviewOptions<T> {
  return {
    enableScripts: true,
    retainContextWhenHidden: true,
    localResourceRoots,
  };
}

export function shouldReusePanel(
  currentRootKey: string | undefined,
  nextRootKey: string,
): boolean {
  return currentRootKey === nextRootKey;
}

/**
 * A cheap identity for the visible board data. An unchanged fingerprint means a
 * visibility refresh does not need to push a snapshot that could reset the
 * webview position.
 */
export function snapshotFingerprint(snapshot: BoardSnapshot): string {
  const columns = snapshot.columns
    .map((column) =>
      [
        column.id,
        column.revision,
        column.taskCount,
        column.tasksRevision ?? '',
        column.hasMore ?? '',
        cursorKey(column.nextCursor),
      ].join(':'),
    )
    .join('|');
  const tasks = snapshot.tasks.map((task) => `${task.id}:${task.revision}`).join(',');
  const issues = snapshot.issues
    .map(
      (issue) =>
        `${issue.code}:${issue.uri}:${issue.range?.startLine ?? ''}:${issue.message}`,
    )
    .join('|');
  return `${snapshot.board?.revision ?? ''}#${columns}#${tasks}#${issues}`;
}

function cursorKey(cursor: { position: number; taskId: string } | null | undefined): string {
  return cursor ? `${cursor.position}/${cursor.taskId}` : '';
}
