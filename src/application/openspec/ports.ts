import type {
  OpenSpecProjectModel,
  OpenSpecReviewRecord,
} from '../../shared/openspec';

export interface OpenSpecClock {
  now(): Date;
}

export interface OpenSpecProjectLoader {
  load(): Promise<OpenSpecProjectModel>;
}

export interface OpenSpecReviewRepository {
  readonly workspaceKey: string;
  read(): Promise<{ records: OpenSpecReviewRecord[]; error?: string }>;
  upsert(record: OpenSpecReviewRecord): Promise<OpenSpecReviewRecord[]>;
}
