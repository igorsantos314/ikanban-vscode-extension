import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OpenSpecService } from '../../application/openspec/openspecService';
import {
  FixedClock,
  NodeWorkspaceFileSystem,
  uriForPath,
} from '../../test/helpers/workspace';
import { writeOpenSpecFixture } from '../../test/helpers/openspecFixtures';
import { buildOpenSpecProject } from './project';
import { OpenSpecReviewStore } from './reviewStore';
import { scanOpenSpec } from './scanner';

const roots: string[] = [];

afterEach(async () => {
  while (roots.length > 0) {
    await rm(roots.pop()!, { recursive: true, force: true });
  }
});

async function setup() {
  const root = await mkdtemp(join(tmpdir(), 'openspec-service-'));
  roots.push(root);
  const fs = new NodeWorkspaceFileSystem();
  const rootUri = uriForPath(root);
  await writeOpenSpecFixture(fs, rootUri);
  const store = new OpenSpecReviewStore(fs, rootUri, rootUri.toString());
  let loads = 0;
  const service = new OpenSpecService({
    loadModel: async () => {
      loads += 1;
      return buildOpenSpecProject(await scanOpenSpec(fs, rootUri));
    },
    reviewStore: store,
    clock: new FixedClock(),
  });
  return { root, fs, rootUri, service, store, loads: () => loads };
}

describe('OpenSpecService', () => {
  it('builds the same change twice without growing its tasks', async () => {
    const { fs, rootUri } = await setup();
    const scan = await scanOpenSpec(fs, rootUri);
    const first = buildOpenSpecProject(scan).changes.get('add-quick-task')!;
    const second = buildOpenSpecProject(scan).changes.get('add-quick-task')!;
    expect(first.taskTotal).toBe(4);
    expect(second.taskTotal).toBe(first.taskTotal);
    expect(second.tasks?.groups.map((group) => group.total)).toEqual(
      first.tasks?.groups.map((group) => group.total),
    );
  });

  it('builds the project index and serves element details', async () => {
    const { service } = await setup();
    const index = await service.loadProject();
    expect(index.found).toBe(true);
    expect(index.counts.capabilities).toBe(2);
    expect(index.counts.activeChanges).toBe(1);
    expect(index.counts.archivedChanges).toBe(1);
    expect(index.capabilities[0]?.requirements[0]).not.toHaveProperty('body');
    const requirement = index.search.find((entry) => entry.kind === 'requirement' && entry.title === 'Create task')!;
    const element = await service.loadElement(requirement.key);
    expect(element?.requirement?.scenarios[0]?.steps[0]?.keyword).toBe('GIVEN');
    expect(element?.requirement?.body).toContain('SHALL');
  });

  it('compares a modified delta requirement with the current specification', async () => {    const { service } = await setup();
    const index = await service.loadProject();
    const modified = index.search.find(
      (entry) => entry.kind === 'delta-requirement' && entry.operation === 'MODIFIED',
    )!;
    const comparison = await service.compare('task-management', modified.key);
    expect(comparison.status).toBe('ok');
    expect(comparison.current?.title).toBe('Create task');
    expect(comparison.scenarios.some((scenario) => scenario.kind === 'added')).toBe(true);
  });

  it('serves the project configuration settings', async () => {
    const { service } = await setup();
    await service.loadProject();
    const element = await service.loadElement('config');
    expect(element?.kind).toBe('config');
    expect(element?.config?.path).toBe('openspec/config.yaml');
    expect(element?.config?.values).toEqual({ schema: 'spec-driven' });
    expect(element?.config?.text).toContain('spec-driven');
  });

  it('persists a review and invalidates it only after semantic changes', async () => {
    const { service, fs, rootUri } = await setup();
    const index = await service.loadProject();
    const requirement = index.search.find(
      (entry) => entry.kind === 'requirement' && entry.title === 'Create task',
    )!;
    const element = (await service.loadElement(requirement.key))!;
    await service.updateReview({
      document: element.source.path,
      elementKey: element.key,
      kind: 'requirement',
      state: 'reviewed',
      note: 'Reviewed',
    });
    let project = await service.loadProject();
    const taskCapability = () =>
      project.capabilities.find((capability) => capability.path === 'task-management')!;
    expect(taskCapability().requirements[0]?.review).toBe('reviewed');

    const specUri = fs.joinPath(rootUri, 'openspec/specs/task-management/spec.md');
    const original = new TextDecoder().decode(await fs.readFile(specUri));
    await fs.writeFile(specUri, new TextEncoder().encode(original.replace('\n\n', '\n\n\n')));
    project = await service.refreshFromPaths(['openspec/specs/task-management/spec.md']);
    expect(taskCapability().requirements[0]?.review).toBe('reviewed');

    const changed = original.replace('The system SHALL create tasks', 'The system MUST create tasks');
    await fs.writeFile(specUri, new TextEncoder().encode(changed));
    project = await service.refreshFromPaths(['openspec/specs/task-management/spec.md']);
    expect(taskCapability().requirements[0]?.review).toBe('content-updated');
  });

  it('serves reviews and reports a missing review target', async () => {
    const { service } = await setup();
    await service.loadProject();
    await expect(
      service.updateReview({
        document: 'missing.md',
        elementKey: 'requirement:missing',
        kind: 'requirement',
        state: 'reviewed',
      }),
    ).rejects.toMatchObject({ code: 'ReviewElementMissing' });
    expect(await service.loadReviews()).toEqual([]);
  });

  it('caches the model until a refresh is requested', async () => {
    const { service, loads } = await setup();
    await service.loadProject();
    await service.loadProject();
    expect(loads()).toBe(1);
    await service.refreshFromPaths(['openspec/specs/task-management/spec.md']);
    expect(loads()).toBe(2);
  });
});
