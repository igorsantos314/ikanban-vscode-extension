import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeWorkspaceFileSystem, uriForPath } from '../../test/helpers/workspace';
import { OpenSpecReviewStore } from './reviewStore';

const roots: string[] = [];

afterEach(async () => {
  while (roots.length > 0) {
    await rm(roots.pop()!, { recursive: true, force: true });
  }
});

async function setup() {
  const root = await mkdtemp(join(tmpdir(), 'openspec-review-'));
  roots.push(root);
  const fs = new NodeWorkspaceFileSystem();
  const rootUri = uriForPath(root);
  return { root, fs, rootUri, store: new OpenSpecReviewStore(fs, rootUri, rootUri.toString()) };
}

describe('OpenSpecReviewStore', () => {
  it('writes and reads a versioned review record', async () => {
    const { root, store } = await setup();
    await store.upsert({
      workspace: 'ws',
      document: 'openspec/specs/task/spec.md',
      elementKey: 'requirement:one',
      kind: 'requirement',
      state: 'reviewed',
      contentHash: 'sha256:abc',
      reviewedAt: '2026-12-01T10:00:00.000Z',
      note: 'Looks right',
    });
    const loaded = await store.read();
    expect(loaded.error).toBeUndefined();
    expect(loaded.records).toHaveLength(1);
    expect(loaded.records[0]?.note).toBe('Looks right');
    const raw = await readFile(
      join(root, '.ikanban', '.openspec-review', 'reviews.json'),
      'utf8',
    );
    expect(JSON.parse(raw)).toMatchObject({ version: 1 });
  });

  it('removes a record when the state returns to not-reviewed', async () => {
    const { store } = await setup();
    const record = {
      workspace: 'ws',
      document: 'doc.md',
      elementKey: 'scenario:one',
      kind: 'scenario' as const,
      state: 'reviewed' as const,
      contentHash: 'hash',
      reviewedAt: '2026-12-01T10:00:00.000Z',
    };
    await store.upsert(record);
    await store.upsert({ ...record, state: 'not-reviewed' });
    expect((await store.read()).records).toHaveLength(0);
  });

  it('reports malformed data without throwing', async () => {
    const { root, store } = await setup();
    const directory = join(root, '.ikanban', '.openspec-review');
    await import('node:fs/promises').then((fs) => fs.mkdir(directory, { recursive: true }));
    await writeFile(join(directory, 'reviews.json'), '{not json', 'utf8');
    const loaded = await store.read();
    expect(loaded.records).toEqual([]);
    expect(loaded.error).toContain('could not be read');
  });

  it('keeps different workspace stores isolated', async () => {
    const first = await setup();
    const second = await setup();
    await first.store.upsert({
      workspace: 'first',
      document: 'doc.md',
      elementKey: 'requirement:one',
      kind: 'requirement',
      state: 'reviewed',
      contentHash: 'hash',
      reviewedAt: '2026-12-01T10:00:00.000Z',
    });
    expect((await second.store.read()).records).toHaveLength(0);
  });
});
