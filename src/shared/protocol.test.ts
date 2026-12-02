import { describe, expect, it } from 'vitest';
import {
  createErrorResponse,
  createSuccessResponse,
  MUTATION_TYPES,
  parseProtocolRequest,
  protocolRequestSchema,
} from './protocol';

const base = { requestId: 'req-1' };

describe('webview protocol', () => {
  it('parses a valid task update request', () => {
    const result = parseProtocolRequest({
      ...base,
      type: 'task/update',
      payload: {
        taskId: '550e8400-e29b-41d4-a716-446655440000',
        columnId: 'backlog',
        expectedRevision: 'abc',
        title: 'Task',
        priority: 'high',
        tags: ['feat'],
        dueAt: '2026-11-25T14:30:00.000Z',
        checklists: [
          {
            title: 'Checklist',
            items: [{ text: 'Item', completed: true }],
          },
        ],
      },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.request.type).toBe('task/update');
    }
  });

  it('accepts null or a valid deadline and rejects a date-only deadline', () => {
    const payload = {
      ...base,
      type: 'task/update' as const,
      payload: {
        taskId: '550e8400-e29b-41d4-a716-446655440000',
        columnId: 'backlog',
        expectedRevision: 'abc',
        title: 'Task',
        priority: 'high',
        tags: [],
        dueAt: null,
      },
    };
    expect(parseProtocolRequest(payload).ok).toBe(true);
    expect(
      parseProtocolRequest({
        ...payload,
        payload: { ...payload.payload, dueAt: '2026-11-25' },
      }).ok,
    ).toBe(false);
  });

  it('rejects an unknown message type', () => {
    const result = parseProtocolRequest({
      ...base,
      type: 'task/archive',
      payload: {},
    });
    expect(result.ok).toBe(false);
  });

  it('rejects a malformed payload', () => {
    const result = parseProtocolRequest({
      ...base,
      type: 'task/move',
      payload: { taskId: 'x', targetIndex: 'first' },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.requestId).toBe('req-1');
    }
  });

  it('requires a request ID', () => {
    expect(
      protocolRequestSchema.safeParse({
        type: 'board/load',
        payload: {},
      }).success,
    ).toBe(false);
  });

  it('rejects unknown payload fields', () => {
    expect(
      protocolRequestSchema.safeParse({
        ...base,
        type: 'board/load',
        payload: { extra: true },
      }).success,
    ).toBe(false);
  });

  it('supports file open requests with a range', () => {
    expect(
      protocolRequestSchema.safeParse({
        ...base,
        type: 'file/open',
        payload: {
          uri: 'file:///workspace/.ikanban/board.yaml',
          range: { startLine: 1, startColumn: 2, endLine: 1, endColumn: 4 },
        },
      }).success,
    ).toBe(true);
  });

  it('classifies every mutating request', () => {
    expect(MUTATION_TYPES.has('task/create')).toBe(true);
    expect(MUTATION_TYPES.has('checklistItem/toggle')).toBe(true);
    expect(MUTATION_TYPES.has('openspec/review/update')).toBe(true);
    expect(MUTATION_TYPES.has('board/load')).toBe(false);
    expect(MUTATION_TYPES.has('board/validate')).toBe(false);
    expect(MUTATION_TYPES.has('file/open')).toBe(false);
  });

  it('creates success and error responses with correlated IDs', () => {
    expect(createSuccessResponse('req-1', { ok: true })).toEqual({
      type: 'response',
      requestId: 'req-1',
      ok: true,
      data: { ok: true },
    });
    expect(createErrorResponse('req-1', 'ValidationError', 'Bad')).toEqual({
      type: 'response',
      requestId: 'req-1',
      ok: false,
      error: { code: 'ValidationError', message: 'Bad' },
    });
  });
});

describe('task page protocol', () => {
  it('accepts a paged request with a cursor', () => {
    const result = parseProtocolRequest({
      requestId: 'page-1',
      type: 'task/page',
      payload: {
        columnId: 'backlog',
        cursor: { position: 1024, taskId: 'task-1' },
        expectedTasksRevision: 'rev-1',
      },
    });
    expect(result.ok).toBe(true);
  });

  it('accepts a first-page request and rejects missing revisions', () => {
    expect(
      parseProtocolRequest({
        requestId: 'page-2',
        type: 'task/page',
        payload: {
          columnId: 'backlog',
          cursor: null,
          expectedTasksRevision: 'rev-1',
          limit: 20,
        },
      }).ok,
    ).toBe(true);

    expect(
      parseProtocolRequest({
        requestId: 'page-3',
        type: 'task/page',
        payload: { columnId: 'backlog', cursor: null },
      }).ok,
    ).toBe(false);
  });
});

describe('Code Flow protocol', () => {
  const sessionId = 'flow-1';
  const nodeId = 'node-1';
  const occurrenceId = 'occ-1';

  it('parses start, search, expand and source requests', () => {
    expect(
      parseProtocolRequest({
        requestId: 'cf-1',
        type: 'codeflow/startFlow',
        payload: {
          uri: 'file:///workspace/lib/payment.dart',
          position: { line: 10, character: 2 },
        },
      }).ok,
    ).toBe(true);
    expect(
      parseProtocolRequest({
        requestId: 'cf-2',
        type: 'codeflow/searchSymbols',
        payload: { query: 'register' },
      }).ok,
    ).toBe(true);
    expect(
      parseProtocolRequest({
        requestId: 'cf-3',
        type: 'codeflow/expandNode',
        payload: { sessionId, occurrenceId },
      }).ok,
    ).toBe(true);
    expect(
      parseProtocolRequest({
        requestId: 'cf-4',
        type: 'codeflow/getSourceCode',
        payload: { sessionId, nodeId },
      }).ok,
    ).toBe(true);
    expect(
      parseProtocolRequest({
        requestId: 'cf-4b',
        type: 'codeflow/getContext',
        payload: { sessionId, nodeId },
      }).ok,
    ).toBe(true);
  });

  it('rejects malformed Code Flow positions and payloads', () => {
    expect(
      parseProtocolRequest({
        requestId: 'cf-5',
        type: 'codeflow/startFlow',
        payload: { uri: 'file:///a.dart', position: { line: -1, character: 0 } },
      }).ok,
    ).toBe(false);
    expect(
      parseProtocolRequest({
        requestId: 'cf-6',
        type: 'codeflow/expandNode',
        payload: { sessionId, occurrenceId, extra: true },
      }).ok,
    ).toBe(false);
  });

  it('does not classify Code Flow as a board mutation', () => {
    expect(MUTATION_TYPES.has('codeflow/expandNode')).toBe(false);
    expect(MUTATION_TYPES.has('codeflow/disposeSession')).toBe(false);
  });
});

describe('OpenSpec protocol', () => {
  it('parses OpenSpec load, element and comparison requests', () => {
    expect(
      parseProtocolRequest({ requestId: 'os-1', type: 'openspec/load', payload: {} }).ok,
    ).toBe(true);
    expect(
      parseProtocolRequest({
        requestId: 'os-2',
        type: 'openspec/element',
        payload: { key: 'requirement:doc#one' },
      }).ok,
    ).toBe(true);
    expect(
      parseProtocolRequest({
        requestId: 'os-3',
        type: 'openspec/compare',
        payload: { capabilityPath: 'task-management', requirementKey: 'req' },
      }).ok,
    ).toBe(true);
  });

  it('parses and validates review updates', () => {
    expect(
      parseProtocolRequest({
        requestId: 'os-4',
        type: 'openspec/review/update',
        payload: {
          document: 'openspec/specs/task/spec.md',
          elementKey: 'requirement:one',
          kind: 'requirement',
          state: 'reviewed',
          note: 'ok',
        },
      }).ok,
    ).toBe(true);
    expect(
      parseProtocolRequest({
        requestId: 'os-5',
        type: 'openspec/review/update',
        payload: {
          document: 'doc.md',
          elementKey: 'requirement:one',
          kind: 'requirement',
          state: 'approved',
        },
      }).ok,
    ).toBe(false);
  });

  it('rejects unknown fields in OpenSpec payloads', () => {
    expect(
      parseProtocolRequest({
        requestId: 'os-6',
        type: 'openspec/load',
        payload: { extra: true },
      }).ok,
    ).toBe(false);
  });
});
