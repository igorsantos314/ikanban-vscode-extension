import type {
  OpenSpecComparison,
  OpenSpecElementDetail,
  OpenSpecIndex,
  OpenSpecProjectModel,
  OpenSpecReviewRecord,
  OpenSpecReviewUpdate,
} from '../../shared/openspec';
import { compareRequirement } from '../../infrastructure/openspec/comparison';
import { applyReviews, reviewStateFor } from '../../infrastructure/openspec/project';
import { IkanbanError } from '../../domain/errors';

export interface OpenSpecClock {
  now(): Date;
}

export interface OpenSpecReviewStorePort {
  read(): Promise<{ records: OpenSpecReviewRecord[]; error?: string }>;
  upsert(record: OpenSpecReviewRecord): Promise<OpenSpecReviewRecord[]>;
  readonly workspaceKey: string;
}

export interface OpenSpecServiceOptions {
  loadModel(): Promise<OpenSpecProjectModel>;
  reviewStore: OpenSpecReviewStorePort;
  clock: OpenSpecClock;
}

export class OpenSpecService {
  private model: OpenSpecProjectModel | undefined;
  private modelPromise: Promise<OpenSpecProjectModel> | undefined;
  private reviewError: string | undefined;

  constructor(private readonly options: OpenSpecServiceOptions) {}

  async loadProject(): Promise<OpenSpecIndex> {
    const model = await this.ensureModel();
    const loaded = await this.options.reviewStore.read();
    this.reviewError = loaded.error;
    applyReviews(model, loaded.records);
    return this.withReviewError(model.index);
  }

  async loadElement(key: string): Promise<OpenSpecElementDetail | null> {
    const model = await this.ensureModel();
    const element = model.elements.get(key);
    if (!element) {
      return null;
    }
    if (element.requirement) {
      element.requirement.review = reviewStateFor(
        element.requirement.key,
        element.requirement.contentHash,
        model.reviews,
      );
      for (const scenario of element.requirement.scenarios) {
        scenario.review = reviewStateFor(
          scenario.key,
          scenario.contentHash,
          model.reviews,
        );
      }
    }
    if (element.scenario) {
      element.scenario.review = reviewStateFor(
        element.scenario.key,
        element.scenario.contentHash,
        model.reviews,
      );
    }
    return element;
  }

  async compare(capabilityPath: string, requirementKey: string): Promise<OpenSpecComparison> {
    const model = await this.ensureModel();
    const capability = model.capabilities.get(capabilityPath);
    const proposal = [...model.changes.values()]
      .flatMap((change) => change.deltas)
      .filter((delta) => delta.path === capabilityPath)
      .flatMap((delta) => delta.requirements)
      .find((requirement) => requirement.key === requirementKey);
    if (!capability || !proposal) {
      return {
        status: 'unavailable',
        message: 'The current specification or the proposed requirement could not be found.',
        capabilityPath,
        requirementKey,
        texts: [],
        scenarios: [],
      };
    }
    return compareRequirement(capability, proposal, capabilityPath);
  }

  async loadReviews(): Promise<OpenSpecReviewRecord[]> {
    const loaded = await this.options.reviewStore.read();
    return loaded.records;
  }

  async updateReview(input: OpenSpecReviewUpdate): Promise<OpenSpecReviewRecord> {
    const model = await this.ensureModel();
    const element = model.elements.get(input.elementKey);
    const requirement = element?.requirement;
    const scenario = element?.scenario;
    if (!element || (!requirement && !scenario)) {
      throw new ReviewElementMissingError(input.elementKey);
    }
    if (input.kind === 'requirement' && !requirement) {
      throw new ReviewElementMissingError(input.elementKey);
    }
    if (input.kind === 'scenario' && !scenario) {
      throw new ReviewElementMissingError(input.elementKey);
    }
    const contentHash = requirement?.contentHash ?? scenario!.contentHash;
    const document = element.source.path;
    if (input.document !== document) {
      throw new ReviewDocumentMismatchError(input.document, document);
    }
    const existing = model.reviews.get(input.elementKey);
    const record: OpenSpecReviewRecord = {
      workspace: this.options.reviewStore.workspaceKey,
      document,
      elementKey: input.elementKey,
      kind: input.kind,
      state: input.state,
      contentHash,
      reviewedAt: this.options.clock.now().toISOString(),
      ...(input.note !== undefined
        ? { note: input.note }
        : existing?.note !== undefined
          ? { note: existing.note }
          : {}),
      ...(existing?.previousNote !== undefined
        ? { previousNote: existing.previousNote }
        : existing?.note !== undefined && existing.contentHash !== contentHash
          ? { previousNote: existing.note }
          : {}),
    };
    const records = await this.options.reviewStore.upsert(record);
    applyReviews(model, records);
    const updated = records.find((entry) => entry.elementKey === input.elementKey) ?? record;
    return updated;
  }

  async refreshFromPaths(paths: readonly string[]): Promise<OpenSpecIndex> {
    void paths;
    this.model = undefined;
    this.modelPromise = undefined;
    return this.loadProject();
  }

  private async ensureModel(): Promise<OpenSpecProjectModel> {
    if (this.model) {
      return this.model;
    }
    if (!this.modelPromise) {
      this.modelPromise = this.options.loadModel().then((model) => {
        this.model = model;
        return model;
      });
    }
    return this.modelPromise;
  }

  private withReviewError(index: OpenSpecIndex): OpenSpecIndex {
    if (!this.reviewError) {
      return index;
    }
    return {
      ...index,
      diagnostics: [
        ...index.diagnostics,
        {
          path: '.ikanban/.openspec-review/reviews.json',
          message: this.reviewError,
          severity: 'warning',
          code: 'review/store-unreadable',
        },
      ],
    };
  }
}

export class ReviewElementMissingError extends IkanbanError {
  constructor(readonly elementKey: string) {
    super(
      'ReviewElementMissing',
      `The review target "${elementKey}" no longer exists in the OpenSpec source.`,
    );
    this.name = 'ReviewElementMissingError';
  }
}

export class ReviewDocumentMismatchError extends IkanbanError {
  constructor(
    readonly document: string,
    readonly expected: string,
  ) {
    super(
      'ReviewDocumentMismatch',
      `The review target document "${document}" does not match "${expected}".`,
    );
    this.name = 'ReviewDocumentMismatchError';
  }
}
