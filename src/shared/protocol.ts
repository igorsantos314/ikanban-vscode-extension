import { z } from 'zod';
import { PRIORITIES } from '../domain/types';
import { TAG_IDS } from '../domain/tags';
import { isoTimestampSchema } from '../infrastructure/yaml/schemas';
import type { BoardSnapshot } from './board';
import type { CodeFlowPatch, CodeFlowStatus } from './codeflow';
import type { OpenSpecIndex } from './openspec';

const emptyPayload = z.object({}).strict();

const revisionSchema = z.string().min(1, 'A revision is required.');

const checklistItemDraftSchema = z
  .object({
    id: z.string().optional(),
    text: z.string(),
    completed: z.boolean().optional(),
  })
  .strict();

const checklistDraftSchema = z
  .object({
    id: z.string().optional(),
    title: z.string(),
    items: z.array(checklistItemDraftSchema).optional(),
  })
  .strict();

const taskDraftShape = {
  title: z.string(),
  description: z.string().optional(),
  priority: z.enum(PRIORITIES),
  tags: z.array(z.enum(TAG_IDS)),
  checklists: z.array(checklistDraftSchema).optional(),
  dueAt: isoTimestampSchema.nullable().optional(),
};

const boardLoad = z.object({
  type: z.literal('board/load'),
  requestId: z.string().min(1),
  payload: emptyPayload,
});

const boardInitialize = z.object({
  type: z.literal('board/initialize'),
  requestId: z.string().min(1),
  payload: emptyPayload,
});

const boardValidate = z.object({
  type: z.literal('board/validate'),
  requestId: z.string().min(1),
  payload: emptyPayload,
});

const columnCreate = z.object({
  type: z.literal('column/create'),
  requestId: z.string().min(1),
  payload: z
    .object({
      title: z.string(),
      color: z.string(),
      expectedBoardRevision: revisionSchema,
    })
    .strict(),
});

const columnUpdate = z.object({
  type: z.literal('column/update'),
  requestId: z.string().min(1),
  payload: z
    .object({
      id: z.string(),
      title: z.string(),
      color: z.string(),
      expectedRevision: revisionSchema,
    })
    .strict(),
});

const columnDelete = z.object({
  type: z.literal('column/delete'),
  requestId: z.string().min(1),
  payload: z
    .object({ id: z.string(), expectedBoardRevision: revisionSchema })
    .strict(),
});

const columnReorder = z.object({
  type: z.literal('column/reorder'),
  requestId: z.string().min(1),
  payload: z
    .object({
      columnIds: z.array(z.string()),
      expectedBoardRevision: revisionSchema,
    })
    .strict(),
});

const taskCreate = z.object({
  type: z.literal('task/create'),
  requestId: z.string().min(1),
  payload: z
    .object({
      columnId: z.string(),
      ...taskDraftShape,
    })
    .strict(),
});

const taskUpdate = z.object({
  type: z.literal('task/update'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      ...taskDraftShape,
    })
    .strict(),
});

const taskDelete = z.object({
  type: z.literal('task/delete'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
    })
    .strict(),
});

const taskMove = z.object({
  type: z.literal('task/move'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      fromColumnId: z.string(),
      toColumnId: z.string(),
      targetIndex: z.number().int().nonnegative(),
      expectedRevision: revisionSchema,
    })
    .strict(),
});

const checklistCreate = z.object({
  type: z.literal('checklist/create'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      title: z.string(),
    })
    .strict(),
});

const checklistUpdate = z.object({
  type: z.literal('checklist/update'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      checklistId: z.string(),
      title: z.string(),
    })
    .strict(),
});

const checklistDelete = z.object({
  type: z.literal('checklist/delete'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      checklistId: z.string(),
    })
    .strict(),
});

const checklistItemCreate = z.object({
  type: z.literal('checklistItem/create'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      checklistId: z.string(),
      text: z.string(),
    })
    .strict(),
});

const checklistItemUpdate = z.object({
  type: z.literal('checklistItem/update'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      checklistId: z.string(),
      itemId: z.string(),
      text: z.string().optional(),
      completed: z.boolean().optional(),
    })
    .strict(),
});

const checklistItemDelete = z.object({
  type: z.literal('checklistItem/delete'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      checklistId: z.string(),
      itemId: z.string(),
    })
    .strict(),
});

const checklistItemToggle = z.object({
  type: z.literal('checklistItem/toggle'),
  requestId: z.string().min(1),
  payload: z
    .object({
      taskId: z.string(),
      columnId: z.string(),
      expectedRevision: revisionSchema,
      checklistId: z.string(),
      itemId: z.string(),
    })
    .strict(),
});

const fileOpen = z.object({
  type: z.literal('file/open'),
  requestId: z.string().min(1),
  payload: z
    .object({
      uri: z.string().min(1),
      range: z
        .object({
          startLine: z.number().int().nonnegative(),
          startColumn: z.number().int().nonnegative(),
          endLine: z.number().int().nonnegative(),
          endColumn: z.number().int().nonnegative(),
        })
        .strict()
        .optional(),
    })
    .strict(),
});

const taskPage = z.object({
  type: z.literal('task/page'),
  requestId: z.string().min(1),
  payload: z
    .object({
      columnId: z.string(),
      cursor: z
        .object({
          position: z.number().int().nonnegative(),
          taskId: z.string(),
        })
        .strict()
        .nullable(),
      expectedTasksRevision: revisionSchema,
      limit: z.number().int().positive().max(100).optional(),
    })
    .strict(),
});

const openspecLoad = z.object({
  type: z.literal('openspec/load'),
  requestId: z.string().min(1),
  payload: emptyPayload,
});

const openspecElement = z.object({
  type: z.literal('openspec/element'),
  requestId: z.string().min(1),
  payload: z.object({ key: z.string().min(1) }).strict(),
});

const openspecCompare = z.object({
  type: z.literal('openspec/compare'),
  requestId: z.string().min(1),
  payload: z
    .object({
      capabilityPath: z.string().min(1),
      requirementKey: z.string().min(1),
    })
    .strict(),
});

const openspecReviewLoad = z.object({
  type: z.literal('openspec/review/load'),
  requestId: z.string().min(1),
  payload: emptyPayload,
});

const openspecReviewUpdate = z.object({
  type: z.literal('openspec/review/update'),
  requestId: z.string().min(1),
  payload: z
    .object({
      document: z.string().min(1),
      elementKey: z.string().min(1),
      kind: z.enum(['requirement', 'scenario']),
      state: z.enum(['not-reviewed', 'reviewed', 'needs-revision']),
      note: z.string().optional(),
    })
    .strict(),
});

const codeFlowPosition = z
  .object({
    line: z.number().int().nonnegative(),
    character: z.number().int().nonnegative(),
  })
  .strict();

const codeFlowRange = z
  .object({
    startLine: z.number().int().nonnegative(),
    startCharacter: z.number().int().nonnegative(),
    endLine: z.number().int().nonnegative(),
    endCharacter: z.number().int().nonnegative(),
  })
  .strict();

const codeFlowStart = z.object({
  type: z.literal('codeflow/startFlow'),
  requestId: z.string().min(1),
  payload: z
    .object({
      uri: z.string().min(1),
      position: codeFlowPosition,
      workspaceId: z.string().min(1).optional(),
    })
    .strict(),
});

const codeFlowSearch = z.object({
  type: z.literal('codeflow/searchSymbols'),
  requestId: z.string().min(1),
  payload: z.object({ query: z.string() }).strict(),
});

const codeFlowExpand = z.object({
  type: z.literal('codeflow/expandNode'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      occurrenceId: z.string().min(1),
    })
    .strict(),
});

const codeFlowCollapse = z.object({
  type: z.literal('codeflow/collapseNode'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      occurrenceId: z.string().min(1),
    })
    .strict(),
});

const codeFlowDiscard = z.object({
  type: z.literal('codeflow/discardBranch'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      occurrenceId: z.string().min(1),
    })
    .strict(),
});

const codeFlowSource = z.object({
  type: z.literal('codeflow/getSourceCode'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      nodeId: z.string().min(1),
      refresh: z.boolean().optional(),
    })
    .strict(),
});

const codeFlowContext = z.object({
  type: z.literal('codeflow/getContext'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      nodeId: z.string().min(1),
    })
    .strict(),
});

const codeFlowImplementations = z.object({
  type: z.literal('codeflow/findImplementations'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      nodeId: z.string().min(1),
    })
    .strict(),
});

const codeFlowBind = z.object({
  type: z.literal('codeflow/bindImplementation'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      nodeId: z.string().min(1),
      targetNodeId: z.string().min(1),
    })
    .strict(),
});

const codeFlowRefreshNode = z.object({
  type: z.literal('codeflow/refreshNode'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      nodeId: z.string().min(1),
    })
    .strict(),
});

const codeFlowRefreshFlow = z.object({
  type: z.literal('codeflow/refreshFlow'),
  requestId: z.string().min(1),
  payload: z.object({ sessionId: z.string().min(1) }).strict(),
});

const codeFlowOpenInEditor = z.object({
  type: z.literal('codeflow/openInEditor'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      nodeId: z.string().min(1),
    })
    .strict(),
});

const codeFlowDispose = z.object({
  type: z.literal('codeflow/disposeSession'),
  requestId: z.string().min(1),
  payload: z.object({ sessionId: z.string().min(1) }).strict(),
});

const codeFlowSymbolLocation = z
  .object({
    workspaceId: z.string().min(1),
    uri: z.string().min(1),
    relativePath: z.string(),
    name: z.string().min(1),
    qualifiedName: z.string().min(1),
    ownerName: z.string().optional(),
    kind: z.string().min(1),
    language: z.string().optional(),
    range: codeFlowRange,
    selectionRange: codeFlowRange,
  })
  .strict();

const codeFlowBindManualRelation = z.object({
  type: z.literal('codeflow/bindManualRelation'),
  requestId: z.string().min(1),
  payload: z
    .object({
      from: codeFlowSymbolLocation,
      to: codeFlowSymbolLocation,
    })
    .strict(),
});

const codeFlowListManualRelations = z.object({
  type: z.literal('codeflow/listManualRelations'),
  requestId: z.string().min(1),
  payload: emptyPayload,
});

const codeFlowRemoveManualRelation = z.object({
  type: z.literal('codeflow/removeManualRelation'),
  requestId: z.string().min(1),
  payload: z.object({ id: z.string().min(1) }).strict(),
});

const codeFlowOpenLocation = z.object({
  type: z.literal('codeflow/openLocation'),
  requestId: z.string().min(1),
  payload: z
    .object({
      uri: z.string().min(1),
      range: codeFlowRange,
    })
    .strict(),
});

const codeFlowListWorkspaces = z.object({
  type: z.literal('codeflow/listWorkspaces'),
  requestId: z.string().min(1),
  payload: emptyPayload,
});

const codeFlowListDirectory = z.object({
  type: z.literal('codeflow/listDirectory'),
  requestId: z.string().min(1),
  payload: z
    .object({
      workspaceId: z.string().min(1),
      relativePath: z.string(),
    })
    .strict(),
});

const codeFlowRefreshDirectory = z.object({
  type: z.literal('codeflow/refreshDirectory'),
  requestId: z.string().min(1),
  payload: z
    .object({
      workspaceId: z.string().min(1),
      relativePath: z.string(),
    })
    .strict(),
});

const codeFlowSearchFiles = z.object({
  type: z.literal('codeflow/searchFiles'),
  requestId: z.string().min(1),
  payload: z
    .object({
      workspaceId: z.string().min(1),
      query: z.string(),
    })
    .strict(),
});

const codeFlowDocumentSymbols = z.object({
  type: z.literal('codeflow/getDocumentSymbols'),
  requestId: z.string().min(1),
  payload: z
    .object({
      workspaceId: z.string().min(1).optional(),
      uri: z.string().min(1),
    })
    .strict(),
});

const codeFlowSourcePreview = z.object({
  type: z.literal('codeflow/getSourcePreview'),
  requestId: z.string().min(1),
  payload: z
    .object({
      workspaceId: z.string().min(1).optional(),
      uri: z.string().min(1),
      range: codeFlowRange,
      selectionRange: codeFlowRange,
    })
    .strict(),
});

const codeFlowFindCallers = z.object({
  type: z.literal('codeflow/findCallers'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      nodeId: z.string().min(1),
    })
    .strict(),
});

const codeFlowFindCallersAt = z.object({
  type: z.literal('codeflow/findCallersAt'),
  requestId: z.string().min(1),
  payload: z
    .object({
      workspaceId: z.string().min(1).optional(),
      uri: z.string().min(1),
      position: codeFlowPosition,
    })
    .strict(),
});

const codeFlowFindReferences = z.object({
  type: z.literal('codeflow/findReferences'),
  requestId: z.string().min(1),
  payload: z
    .object({
      workspaceId: z.string().min(1).optional(),
      uri: z.string().min(1),
      position: codeFlowPosition,
    })
    .strict(),
});

const codeFlowRenderCompleted = z.object({
  type: z.literal('codeflow/renderCompleted'),
  requestId: z.string().min(1),
  payload: z
    .object({
      sessionId: z.string().min(1),
      generation: z.number().int().nonnegative(),
      traceId: z.string().min(1),
      visibleOccurrenceCount: z.number().int().nonnegative(),
    })
    .strict(),
});

export const protocolRequestSchema = z.discriminatedUnion('type', [
  boardLoad,
  boardInitialize,
  boardValidate,
  columnCreate,
  columnUpdate,
  columnDelete,
  columnReorder,
  taskCreate,
  taskUpdate,
  taskDelete,
  taskMove,
  taskPage,
  checklistCreate,
  checklistUpdate,
  checklistDelete,
  checklistItemCreate,
  checklistItemUpdate,
  checklistItemDelete,
  checklistItemToggle,
  fileOpen,
  openspecLoad,
  openspecElement,
  openspecCompare,
  openspecReviewLoad,
  openspecReviewUpdate,
  codeFlowStart,
  codeFlowSearch,
  codeFlowExpand,
  codeFlowCollapse,
  codeFlowDiscard,
  codeFlowSource,
  codeFlowContext,
  codeFlowImplementations,
  codeFlowBind,
  codeFlowRefreshNode,
  codeFlowRefreshFlow,
  codeFlowOpenInEditor,
  codeFlowDispose,
  codeFlowRenderCompleted,
  codeFlowBindManualRelation,
  codeFlowListManualRelations,
  codeFlowRemoveManualRelation,
  codeFlowOpenLocation,
  codeFlowListWorkspaces,
  codeFlowListDirectory,
  codeFlowRefreshDirectory,
  codeFlowSearchFiles,
  codeFlowDocumentSymbols,
  codeFlowSourcePreview,
  codeFlowFindCallers,
  codeFlowFindCallersAt,
  codeFlowFindReferences,
]);

export type ProtocolRequest = z.infer<typeof protocolRequestSchema>;
export type ProtocolRequestType = ProtocolRequest['type'];
export type RequestOf<T extends ProtocolRequestType> = Extract<ProtocolRequest, { type: T }>;

export const MUTATION_TYPES: ReadonlySet<ProtocolRequestType> = new Set([
  'column/create',
  'column/update',
  'column/delete',
  'column/reorder',
  'task/create',
  'task/update',
  'task/delete',
  'task/move',
  'checklist/create',
  'checklist/update',
  'checklist/delete',
  'checklistItem/create',
  'checklistItem/update',
  'checklistItem/delete',
  'checklistItem/toggle',
  'openspec/review/update',
]);

export interface ProtocolError {
  code: string;
  message: string;
}

export type ProtocolResponse =
  | { type: 'response'; requestId: string; ok: true; data: unknown }
  | { type: 'response'; requestId: string; ok: false; error: ProtocolError };

export function createSuccessResponse(requestId: string, data: unknown): ProtocolResponse {
  return { type: 'response', requestId, ok: true, data };
}

export function createErrorResponse(
  requestId: string,
  code: string,
  message: string,
): ProtocolResponse {
  return { type: 'response', requestId, ok: false, error: { code, message } };
}

export type BoardPushMessage =
  | { type: 'board/updated'; snapshot: BoardSnapshot; version: number }
  | { type: 'board/error'; error: ProtocolError; version: number };

export type WebviewPushMessage =
  | BoardPushMessage
  | { type: 'openspec/updated'; index: OpenSpecIndex; version: number }
  | { type: 'openspec/error'; error: ProtocolError; version: number }
  | {
      type: 'codeflow/updated';
      patch: CodeFlowPatch;
      version: number;
    }
  | {
      type: 'codeflow/status';
      sessionId: string;
      generation: number;
      status: CodeFlowStatus;
      version: number;
    }
  | {
      type: 'codeflow/availability';
      available: boolean;
      message?: string;
      version: number;
    }
  | {
      type: 'area/activated';
      area: 'board' | 'openSpec' | 'codeFlow';
      version: number;
    };

export type ParsedProtocolRequest =
  | { ok: true; request: ProtocolRequest }
  | { ok: false; message: string; requestId?: string };

export function parseProtocolRequest(value: unknown): ParsedProtocolRequest {
  const result = protocolRequestSchema.safeParse(value);
  if (result.success) {
    return { ok: true, request: result.data };
  }
  const requestId =
    typeof value === 'object' && value !== null && 'requestId' in value
      ? String((value as { requestId: unknown }).requestId)
      : undefined;
  return {
    ok: false,
    ...(requestId ? { requestId } : {}),
    message: result.error.issues.map((issue) => issue.message).join('; '),
  };
}
