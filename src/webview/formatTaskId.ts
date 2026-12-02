const SHORT_TASK_ID_LENGTH = 8;

export function shortTaskId(id: string): string {
  return id.slice(0, SHORT_TASK_ID_LENGTH);
}
