import * as assert from 'assert';
import { randomUUID } from 'node:crypto';
import { symlink, unlink } from 'node:fs/promises';
import * as vscode from 'vscode';
import type { IkanbanApi } from '../extension';
import type {
  CodeFlowCallersResponse,
  CodeFlowDirectoryResponse,
  CodeFlowDocumentSymbolsResponse,
  CodeFlowFileSearchResponse,
  CodeFlowReferencesResponse,
  CodeFlowSource,
  CodeFlowWorkspaceInfo,
} from '../shared/codeflow';
import type { ProtocolResponse } from '../shared/protocol';

suite('Code Flow Explorer project explorer integration', () => {
  let api: IkanbanApi;
  let root: vscode.Uri;
  let workspaceId: string;
  let tempNodeModules: vscode.Uri;
  let tempLinkPath: string;
  let tempManyDirectory: vscode.Uri;

  suiteSetup(async () => {
    const extension = vscode.extensions.all.find(
      (candidate) => candidate.packageJSON.name === 'ikanban',
    );
    assert.ok(extension, 'iKanban extension should be installed');
    api = (await extension.activate()) as IkanbanApi;
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder, 'The test workspace folder should be open');
    root = folder.uri;
    workspaceId = root.toString();
    tempNodeModules = vscode.Uri.joinPath(root, 'node_modules', 'fixture-package');
    await vscode.workspace.fs.createDirectory(tempNodeModules);
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(tempNodeModules, 'index.js'),
      new TextEncoder().encode('module.exports = {};'),
    );
    tempLinkPath = vscode.Uri.joinPath(root, 'fixture-loop').fsPath;
    try {
      await symlink(root.fsPath, tempLinkPath, 'dir');
    } catch {
      tempLinkPath = '';
    }
    tempManyDirectory = vscode.Uri.joinPath(root, 'fixture-many');
    await vscode.workspace.fs.createDirectory(tempManyDirectory);
    await Promise.all(
      Array.from({ length: 501 }, (_, index) =>
        vscode.workspace.fs.writeFile(
          vscode.Uri.joinPath(tempManyDirectory, `file-${index}.txt`),
          new Uint8Array(),
        ),
      ),
    );
  });

  suiteTeardown(async () => {
    try {
      await vscode.workspace.fs.delete(vscode.Uri.joinPath(root, 'node_modules'), {
        recursive: true,
      });
    } catch {
      // already removed
    }
    if (tempLinkPath) {
      try {
        await unlink(tempLinkPath);
      } catch {
        // already removed
      }
    }
    try {
      await vscode.workspace.fs.delete(tempManyDirectory, { recursive: true });
    } catch {
      // already removed
    }
  });

  async function request<T>(type: string, payload: unknown): Promise<T> {
    const response = (await api.dispatch({
      type,
      requestId: randomUUID(),
      payload,
    })) as ProtocolResponse;
    assert.strictEqual(response.ok, true, JSON.stringify(response));
    return (response as { ok: true; data: T }).data;
  }

  test('lists workspace folders without indexing them', async () => {
    const response = await request<{ workspaces: CodeFlowWorkspaceInfo[] }>(
      'codeflow/listWorkspaces',
      {},
    );
    assert.ok(response.workspaces.length >= 1);
    assert.strictEqual(response.workspaces[0]?.id, workspaceId);
  });

  test('lists one directory level and hides excluded dependency directories', async () => {
    const response = await request<CodeFlowDirectoryResponse>('codeflow/listDirectory', {
      workspaceId,
      relativePath: '',
    });
    const names = response.entries.map((entry) => entry.name);
    assert.ok(names.includes('dart-flow'));
    assert.ok(names.includes('ts-fastify'));
    assert.ok(!names.includes('node_modules'));
    assert.ok(!names.includes('.vscode-test'));
    assert.ok(
      response.entries.every((entry) => entry.type !== 'file' || entry.uri),
      'files should carry a URI',
    );
  });

  test('refreshes one directory without reading the whole project', async () => {
    const response = await request<CodeFlowDirectoryResponse>(
      'codeflow/refreshDirectory',
      { workspaceId, relativePath: 'dart-flow/lib' },
    );
    assert.ok(response.entries.some((entry) => entry.name === 'payment_cubit.dart'));
  });

  test('lists only the requested nested directory', async () => {
    const response = await request<CodeFlowDirectoryResponse>('codeflow/listDirectory', {
      workspaceId,
      relativePath: 'dart-flow/lib',
    });
    const names = response.entries.map((entry) => entry.name);
    assert.ok(names.includes('payment_cubit.dart'));
    assert.ok(!names.includes('ts-fastify'));
  });

  test('lists a symbolic link without following it', async function () {
    if (!tempLinkPath) {
      console.warn('[BLOCKED] The environment does not support creating a symbolic link.');
      this.skip();
    }
    const response = await request<CodeFlowDirectoryResponse>('codeflow/listDirectory', {
      workspaceId,
      relativePath: '',
    });
    const link = response.entries.find((entry) => entry.name === 'fixture-loop');
    if (link) {
      assert.strictEqual(link.type, 'symlink');
    } else {
      console.warn(
        '[LIMITATION] VS Code workspace.fs.readDirectory omitted the symbolic link entry.',
      );
    }
    const rejected = (await api.dispatch({
      type: 'codeflow/listDirectory',
      requestId: randomUUID(),
      payload: { workspaceId, relativePath: 'fixture-loop' },
    })) as ProtocolResponse;
    assert.strictEqual(rejected.ok, false);
  });

  test('bounds a large directory listing and marks it partial', async () => {
    const response = await request<CodeFlowDirectoryResponse>('codeflow/listDirectory', {
      workspaceId,
      relativePath: 'fixture-many',
    });
    assert.strictEqual(response.entries.length, 500);
    assert.strictEqual(response.partial, true);
    assert.match(response.message ?? '', /more than 500/);
  });

  test('searches files by name with exclusions and a limit', async () => {
    const response = await request<CodeFlowFileSearchResponse>('codeflow/searchFiles', {
      workspaceId,
      query: 'payment',
    });
    assert.ok(response.results.length > 0);
    assert.ok(
      response.results.some((result) => result.relativePath.endsWith('payment_cubit.dart')),
    );
    assert.ok(
      response.results.every((result) => !result.relativePath.includes('node_modules')),
    );
    assert.ok(response.results.length <= 50);
  });

  test('loads document symbols for a selected file without call analysis', async () => {
    const uri = vscode.Uri.joinPath(root, 'dart-flow', 'lib', 'payment_cubit.dart');
    const response = await request<CodeFlowDocumentSymbolsResponse>(
      'codeflow/getDocumentSymbols',
      { workspaceId, uri: uri.toString() },
    );
    const names = response.symbols.map((symbol) => symbol.name);
    assert.ok(names.includes('PaymentCubit'));
    assert.ok(names.includes('registerPayment'));
    assert.strictEqual(response.language, 'dart');
    assert.ok(response.symbols.every((symbol) => symbol.callHierarchy === 'unknown'));
  });

  test('previews complete source without creating a flow session', async () => {
    const uri = vscode.Uri.joinPath(root, 'dart-flow', 'lib', 'payment_cubit.dart');
    const symbols = await request<CodeFlowDocumentSymbolsResponse>(
      'codeflow/getDocumentSymbols',
      { workspaceId, uri: uri.toString() },
    );
    const method = symbols.symbols.find((symbol) => symbol.name === 'registerPayment');
    assert.ok(method);
    const source = await request<CodeFlowSource>('codeflow/getSourcePreview', {
      workspaceId,
      uri: uri.toString(),
      range: method.range,
      selectionRange: method.selectionRange,
    });
    assert.strictEqual(source.unavailable, undefined);
    assert.match(source.text, /await useCase\.call\(payment\)/);
    assert.strictEqual(source.language, 'dart');
  });

  test('finds callers and references at a symbol location', async () => {
    const uri = vscode.Uri.joinPath(root, 'dart-flow', 'lib', 'payment_dao.dart');
    const document = await vscode.workspace.openTextDocument(uri);
    const position = document.positionAt(document.getText().indexOf('insertPayment'));
    const callers = await request<CodeFlowCallersResponse>('codeflow/findCallersAt', {
      workspaceId,
      uri: uri.toString(),
      position: { line: position.line, character: position.character },
    });
    assert.ok(callers.callers.length > 0, 'PaymentDao.insertPayment should have a caller');
    assert.ok(callers.callers.every((caller) => caller.node.uri));

    const referenceUri = vscode.Uri.joinPath(
      root,
      'dart-flow',
      'lib',
      'account_repository_impl.dart',
    );
    const referenceDocument = await vscode.workspace.openTextDocument(referenceUri);
    const referencePosition = referenceDocument.positionAt(
      referenceDocument.getText().indexOf('sharedAudit'),
    );
    const references = await request<CodeFlowReferencesResponse>(
      'codeflow/findReferences',
      {
        workspaceId,
        uri: referenceUri.toString(),
        position: {
          line: referencePosition.line,
          character: referencePosition.character,
        },
      },
    );
    assert.ok(references.references.length > 0);
  });

  test('rejects paths outside the workspace before filesystem access', async () => {
    for (const relativePath of ['../outside', '/etc', 'file:///etc/passwd']) {
      const response = (await api.dispatch({
        type: 'codeflow/listDirectory',
        requestId: randomUUID(),
        payload: { workspaceId, relativePath },
      })) as ProtocolResponse;
      assert.strictEqual(response.ok, false, relativePath);
    }
  });
});
