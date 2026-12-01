import { afterEach, describe, expect, it } from 'vitest';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeWorkspaceFileSystem, uriForPath } from '../../test/helpers/workspace';
import { writeOpenSpecFixture } from '../../test/helpers/openspecFixtures';
import { scanOpenSpec } from './scanner';

const roots: string[] = [];

afterEach(async () => {
  while (roots.length > 0) {
    await rm(roots.pop()!, { recursive: true, force: true });
  }
});

async function setup(overrides: Record<string, string | null> = {}) {
  const root = await import('node:fs/promises').then((fs) => fs.mkdtemp(join(tmpdir(), 'openspec-scan-')));
  roots.push(root);
  const fs = new NodeWorkspaceFileSystem();
  const rootUri = uriForPath(root);
  await writeOpenSpecFixture(fs, rootUri, overrides);
  return { root, fs, rootUri };
}

describe('scanOpenSpec', () => {
  it('discovers specifications, active changes, archive entries and config', async () => {
    const { fs, rootUri } = await setup();
    const scan = await scanOpenSpec(fs, rootUri);
    expect(scan.found).toBe(true);
    expect(scan.config?.relativePath).toBe('openspec/config.yaml');
    expect(scan.specifications.map((file) => file.relativePath)).toContain(
      'openspec/specs/task-management/spec.md',
    );
    expect(scan.changes.map((change) => change.name)).toEqual(['add-quick-task']);
    expect(scan.archivedChanges[0]?.archivedAt).toBe('2026-11-20');
    expect(scan.changes[0]?.files.map((file) => file.relativePath)).toContain(
      'openspec/changes/add-quick-task/specs/task-management/spec.md',
    );
  });

  it('returns a not-found result without creating an OpenSpec tree', async () => {
    const root = await import('node:fs/promises').then((fs) => fs.mkdtemp(join(tmpdir(), 'openspec-empty-')));
    roots.push(root);
    const fs = new NodeWorkspaceFileSystem();
    const rootUri = uriForPath(root);
    const scan = await scanOpenSpec(fs, rootUri);
    expect(scan.found).toBe(false);
    expect(await fs.exists(fs.joinPath(rootUri, 'openspec'))).toBe(false);
  });

  it('tolerates a partial change and an empty capability directory', async () => {
    const { fs, rootUri } = await setup({
      'openspec/changes/add-quick-task/design.md': null,
      'openspec/changes/add-quick-task/tasks.md': null,
      'openspec/changes/add-quick-task/proposal.md': '# Proposal\n',
    });
    const scan = await scanOpenSpec(fs, rootUri);
    expect(scan.changes[0]?.files).toHaveLength(2);
    expect(scan.specifications.some((file) => file.relativePath.includes('empty'))).toBe(false);
  });

  it('skips symbolic links instead of following them outside the project', async () => {
    const { root, fs, rootUri } = await setup();
    const outside = join(root, 'outside.md');
    await import('node:fs/promises').then((fsp) => fsp.writeFile(outside, '# Outside\n'));
    const link = join(root, 'openspec', 'specs', 'linked', 'spec.md');
    await import('node:fs/promises').then((fsp) =>
      fsp.mkdir(join(root, 'openspec', 'specs', 'linked'), { recursive: true }),
    );
    await import('node:fs/promises').then((fsp) => fsp.symlink(outside, link));
    const scan = await scanOpenSpec(fs, rootUri);
    expect(scan.specifications.some((file) => file.relativePath.includes('linked'))).toBe(false);
    expect(scan.diagnostics.some((item) => item.code === 'discovery/symlink-skipped')).toBe(true);
  });
});
