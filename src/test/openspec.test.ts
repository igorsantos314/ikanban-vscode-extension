import * as assert from 'assert';
import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import type { IkanbanApi } from '../extension';
import type {
  OpenSpecComparison,
  OpenSpecElementDetail,
  OpenSpecIndex,
  OpenSpecReviewRecord,
} from '../shared/openspec';
import type { ProtocolResponse, ProtocolRequestType } from '../shared/protocol';

const CAPABILITY = `# Task Management Specification

## Purpose

Task behavior.

## Requirements

### Requirement: Create task

The system SHALL create tasks.

#### Scenario: Create a task

- **GIVEN** an empty backlog
- **WHEN** the user creates a task
- **THEN** the task appears
`;

const DELTA = `# Spec Delta

## MODIFIED Requirements

### Requirement: Create task

The system MUST create tasks in any column.

#### Scenario: Create a task

- **GIVEN** an empty backlog
- **WHEN** the user creates a task from the command
- **THEN** the task appears
`;

suite('iKanban OpenSpec Explorer', () => {
  let api: IkanbanApi;
  let root: vscode.Uri;

  suiteSetup(async () => {
    const extension = vscode.extensions.all.find(
      (candidate) => candidate.packageJSON.name === 'ikanban',
    );
    assert.ok(extension);
    api = (await extension.activate()) as IkanbanApi;
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder);
    root = folder.uri;
  });

  setup(async () => {
    await removeOpenSpec();
    await writeOpenSpec();
  });

  teardown(async () => {
    await removeOpenSpec();
  });

  test('registers the OpenSpec command and loads the semantic project', async () => {
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('ikanban.openSpecExplorer'));
    const index = await request<OpenSpecIndex>('openspec/load', {});
    assert.strictEqual(index.found, true);
    assert.strictEqual(index.counts.capabilities, 1);
    assert.strictEqual(index.counts.requirements, 1);
    assert.strictEqual(index.counts.activeChanges, 1);
    assert.ok(index.search.some((entry) => entry.kind === 'requirement'));
  });

  test('loads a requirement and its scenario steps', async () => {
    const index = await request<OpenSpecIndex>('openspec/load', {});
    const requirement = index.search.find(
      (entry) => entry.kind === 'requirement' && entry.title === 'Create task',
    );
    assert.ok(requirement);
    const element = await request<OpenSpecElementDetail>('openspec/element', {
      key: requirement.key,
    });
    assert.strictEqual(element.requirement?.scenarios[0]?.steps[0]?.keyword, 'GIVEN');
    assert.match(element.requirement?.body ?? '', /SHALL/);
  });

  test('compares a modified delta requirement with the current spec', async () => {
    const index = await request<OpenSpecIndex>('openspec/load', {});
    const modified = index.search.find(
      (entry) => entry.kind === 'delta-requirement' && entry.operation === 'MODIFIED',
    );
    assert.ok(modified);
    const comparison = await request<OpenSpecComparison>('openspec/compare', {
      capabilityPath: 'task-management',
      requirementKey: modified.key,
    });
    assert.strictEqual(comparison.status, 'ok');
    assert.strictEqual(comparison.current?.title, 'Create task');
  });

  test('persists review state and marks it content-updated after an external edit', async () => {
    const index = await request<OpenSpecIndex>('openspec/load', {});
    const requirement = index.search.find(
      (entry) => entry.kind === 'requirement' && entry.title === 'Create task',
    );
    assert.ok(requirement);
    const element = await request<OpenSpecElementDetail>('openspec/element', {
      key: requirement.key,
    });
    const record = await request<OpenSpecReviewRecord>('openspec/review/update', {
      document: element.source.path,
      elementKey: element.key,
      kind: 'requirement',
      state: 'reviewed',
      note: 'Reviewed',
    });
    assert.strictEqual(record.state, 'reviewed');
    await vscode.workspace.fs.stat(
      vscode.Uri.joinPath(root, '.ikanban', '.openspec-review', 'reviews.json'),
    );

    await vscode.commands.executeCommand('ikanban.openSpecExplorer');
    await writeFile(
      vscode.Uri.joinPath(root, 'openspec', 'specs', 'task-management', 'spec.md'),
      CAPABILITY.replace('The system SHALL create tasks', 'The system MUST create tasks'),
    );
    await new Promise((resolve) => setTimeout(resolve, 900));
    const refreshed = await request<OpenSpecIndex>('openspec/load', {});
    assert.strictEqual(
      refreshed.capabilities[0]?.requirements[0]?.review,
      'content-updated',
    );
  });

  test('does not create an OpenSpec project when it is missing', async () => {
    await removeOpenSpec();
    await vscode.commands.executeCommand('ikanban.openSpecExplorer');
    await new Promise((resolve) => setTimeout(resolve, 500));
    const index = await request<OpenSpecIndex>('openspec/load', {});
    assert.strictEqual(index.found, false);
  });

  test('refreshes when an active change moves to archive and is deleted', async () => {
    await vscode.commands.executeCommand('ikanban.openSpecExplorer');
    const archive = vscode.Uri.joinPath(root, 'openspec', 'changes', 'archive');
    await vscode.workspace.fs.createDirectory(archive);
    const active = vscode.Uri.joinPath(root, 'openspec', 'changes', 'add-task');
    const archived = vscode.Uri.joinPath(archive, '2026-12-01-add-task');
    await vscode.workspace.fs.rename(active, archived, { overwrite: false });
    await new Promise((resolve) => setTimeout(resolve, 900));
    let index = await request<OpenSpecIndex>('openspec/load', {});
    assert.strictEqual(index.counts.activeChanges, 0);
    assert.strictEqual(index.counts.archivedChanges, 2);

    await vscode.workspace.fs.delete(archived, { recursive: true });
    await vscode.commands.executeCommand('ikanban.openSpecExplorer');
    await new Promise((resolve) => setTimeout(resolve, 500));
    index = await request<OpenSpecIndex>('openspec/load', {});
    assert.strictEqual(index.counts.archivedChanges, 1);
  });

  async function writeOpenSpec(): Promise<void> {
    await writeFile(
      vscode.Uri.joinPath(root, 'openspec', 'specs', 'task-management', 'spec.md'),
      CAPABILITY,
    );
    await writeFile(
      vscode.Uri.joinPath(
        root,
        'openspec',
        'changes',
        'add-task',
        'specs',
        'task-management',
        'spec.md',
      ),
      DELTA,
    );
    await writeFile(
      vscode.Uri.joinPath(root, 'openspec', 'changes', 'add-task', 'proposal.md'),
      '# Proposal\n\n## Why\n\nBecause.\n',
    );
    await writeFile(
      vscode.Uri.joinPath(
        root,
        'openspec',
        'changes',
        'archive',
        '2026-11-20-old',
        'proposal.md',
      ),
      '# Proposal\n',
    );
  }

  async function writeFile(uri: vscode.Uri, content: string): Promise<void> {
    const parts = uri.path.split('/').filter(Boolean);
    const directoryParts = parts.slice(0, -1);
    let directory = uri.with({ path: '' });
    for (const part of directoryParts) {
      directory = vscode.Uri.joinPath(directory, part);
      try {
        await vscode.workspace.fs.createDirectory(directory);
      } catch {
        // Already present.
      }
    }
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(content));
  }

  async function removeOpenSpec(): Promise<void> {
    try {
      await vscode.workspace.fs.delete(vscode.Uri.joinPath(root, 'openspec'), {
        recursive: true,
      });
    } catch {
      // Not present in this test.
    }
  }

  async function request<T>(type: ProtocolRequestType, payload: unknown): Promise<T> {
    const response = (await api.dispatch({
      type,
      requestId: randomUUID(),
      payload,
    })) as ProtocolResponse;
    assert.strictEqual(response.ok, true, JSON.stringify(response));
    return (response as { ok: true; data: T }).data;
  }
});
