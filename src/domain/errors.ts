export type ErrorCode =
  | 'ValidationError'
  | 'EntityNotFoundError'
  | 'DuplicateEntityError'
  | 'StorageError'
  | 'ConflictError'
  | 'PaginationConflict'
  | 'UnsupportedSchemaVersionError'
  | 'WorkspaceNotAvailableError'
  | 'WorkspaceNotTrustedError'
  | 'ReviewElementMissing'
  | 'ReviewDocumentMismatch'
  | 'CodeFlowUnavailable'
  | 'CodeFlowLimit'
  | 'CodeFlowTimeout'
  | 'CodeFlowStaleSession'
  | 'CodeFlowSymbolNotFound'
  | 'CodeFlowSourceUnavailable'
  | 'CodeFlowUnresolved'
  | 'CodeFlowInvalidRequest';

export class IkanbanError extends Error {
  readonly code: ErrorCode;
  readonly userMessage: string;
  readonly technicalMessage: string | undefined;

  constructor(code: ErrorCode, userMessage: string, technicalMessage?: string) {
    super(userMessage);
    this.name = code;
    this.code = code;
    this.userMessage = userMessage;
    this.technicalMessage = technicalMessage;
  }
}

export class ValidationError extends IkanbanError {
  constructor(message: string, technicalMessage?: string) {
    super('ValidationError', message, technicalMessage);
  }
}

export class EntityNotFoundError extends IkanbanError {
  constructor(entity: string, id: string) {
    super('EntityNotFoundError', `${entity} not found: ${id}.`);
  }
}

export class DuplicateEntityError extends IkanbanError {
  constructor(entity: string, id: string) {
    super('DuplicateEntityError', `${entity} already exists: ${id}.`);
  }
}

export class StorageError extends IkanbanError {
  constructor(message: string, technicalMessage?: string) {
    super('StorageError', message, technicalMessage);
  }
}

export class ConflictError extends IkanbanError {
  constructor(entity: string) {
    super(
      'ConflictError',
      `This ${entity.toLowerCase()} was modified outside iKanban. Reload before saving.`,
    );
  }
}

export class PaginationConflictError extends IkanbanError {
  constructor() {
    super(
      'PaginationConflict',
      'This column changed while loading more tasks. The column will reload.',
    );
  }
}

export class UnsupportedSchemaVersionError extends IkanbanError {
  constructor(version: unknown) {
    super(
      'UnsupportedSchemaVersionError',
      `Unsupported schema version: ${String(version)}. This version of iKanban supports version 1.`,
    );
  }
}

export class WorkspaceNotAvailableError extends IkanbanError {
  constructor() {
    super('WorkspaceNotAvailableError', 'Open a workspace folder before using iKanban.');
  }
}

export class WorkspaceNotTrustedError extends IkanbanError {
  constructor() {
    super(
      'WorkspaceNotTrustedError',
      'iKanban requires a trusted workspace to create and modify board files.',
    );
  }
}

export class CodeFlowUnavailableError extends IkanbanError {
  constructor(message = 'Dart language analysis is not available in this workspace.') {
    super('CodeFlowUnavailable', message);
  }
}

export class CodeFlowLimitError extends IkanbanError {
  constructor(limit: string) {
    super('CodeFlowLimit', `Code Flow limit reached: ${limit}.`);
  }
}

export class CodeFlowTimeoutError extends IkanbanError {
  constructor(
    message = 'The language provider did not respond in time. The flow is unchanged.',
  ) {
    super('CodeFlowTimeout', message);
  }
}

export class CodeFlowStaleSessionError extends IkanbanError {
  constructor() {
    super('CodeFlowStaleSession', 'This Code Flow session is no longer current. Start a new flow.');
  }
}

export class CodeFlowSymbolNotFoundError extends IkanbanError {
  constructor() {
    super('CodeFlowSymbolNotFound', 'No Dart function or method could be resolved at this position.');
  }
}

export class CodeFlowSourceUnavailableError extends IkanbanError {
  constructor(message = 'The complete source range could not be resolved safely.') {
    super('CodeFlowSourceUnavailable', message);
  }
}

export class CodeFlowUnresolvedError extends IkanbanError {
  constructor(
    message = 'The language provider could not resolve this symbol. Read its source or open it in the editor.',
  ) {
    super('CodeFlowUnresolved', message);
  }
}

export class CodeFlowInvalidRequestError extends IkanbanError {
  constructor(message: string) {
    super('CodeFlowInvalidRequest', message);
  }
}
