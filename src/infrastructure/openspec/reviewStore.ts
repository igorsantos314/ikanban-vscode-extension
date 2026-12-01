import { randomUUID } from 'node:crypto';
import type { UriLike, WorkspaceFileSystem } from '../../application/ports';
import type { OpenSpecReviewRecord } from '../../shared/openspec';

interface ReviewDocument {
  version: 1;
  records: OpenSpecReviewRecord[];
}

export class OpenSpecReviewStore {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly directoryUri: UriLike;
  private readonly ikanbanUri: UriLike;
  private readonly fileUri: UriLike;

  constructor(
    private readonly fs: WorkspaceFileSystem,
    rootUri: UriLike,
    readonly workspaceKey: string,
  ) {
    this.ikanbanUri = fs.joinPath(rootUri, '.ikanban');
    this.directoryUri = fs.joinPath(this.ikanbanUri, '.openspec-review');
    this.fileUri = fs.joinPath(this.directoryUri, 'reviews.json');
  }

  async read(): Promise<{ records: OpenSpecReviewRecord[]; error?: string }> {
    if (!(await this.fs.exists(this.fileUri))) {
      return { records: [] };
    }
    try {
      const bytes = await this.fs.readFile(this.fileUri);
      const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<ReviewDocument>;
      if (parsed.version !== 1 || !Array.isArray(parsed.records)) {
        return {
          records: [],
          error: 'The local OpenSpec review store has an unsupported format.',
        };
      }
      return {
        records: parsed.records.filter(
          (record): record is OpenSpecReviewRecord =>
            typeof record === 'object' &&
            record !== null &&
            typeof record.elementKey === 'string' &&
            typeof record.document === 'string' &&
            typeof record.state === 'string' &&
            typeof record.contentHash === 'string',
        ),
      };
    } catch (error) {
      return {
        records: [],
        error: `The local OpenSpec review store could not be read: ${messageOf(error)}`,
      };
    }
  }

  async upsert(record: OpenSpecReviewRecord): Promise<OpenSpecReviewRecord[]> {
    return this.serialized(async () => {
      const current = await this.read();
      const records = current.records.filter(
        (entry) => entry.elementKey !== record.elementKey,
      );
      if (record.state !== 'not-reviewed') {
        records.push(record);
      }
      await this.write(records);
      return records;
    });
  }

  async write(records: readonly OpenSpecReviewRecord[]): Promise<void> {
    await this.fs.createDirectory(this.ikanbanUri);
    await this.fs.createDirectory(this.directoryUri);
    const tempUri = this.fs.joinPath(
      this.directoryUri,
      `.reviews.json.tmp.${randomUUID()}`,
    );
    const document: ReviewDocument = { version: 1, records: [...records] };
    const content = new TextEncoder().encode(`${JSON.stringify(document, null, 2)}\n`);
    try {
      await this.fs.writeFile(tempUri, content);
      await this.fs.rename(tempUri, this.fileUri, { overwrite: true });
    } catch (error) {
      await this.fs.delete(tempUri).catch(() => undefined);
      throw error;
    }
  }

  private serialized<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.queue.then(operation, operation);
    this.queue = next.catch(() => undefined);
    return next;
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown storage error.';
}
