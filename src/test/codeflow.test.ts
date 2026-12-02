import * as assert from 'assert';
import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import type { IkanbanApi } from '../extension';
import type { CodeFlowImplementationResponse, CodeFlowSource, CodeFlowStartResult } from '../shared/codeflow';
import type { ProtocolResponse } from '../shared/protocol';

suite('Code Flow Explorer Dart integration', () => {
  let api: IkanbanApi;
  let root: vscode.Uri;
  let dartAvailable = false;

  suiteSetup(async () => {
    const extension = vscode.extensions.all.find(
      (candidate) => candidate.packageJSON.name === 'ikanban',
    );
    assert.ok(extension, 'iKanban extension should be installed');
    api = (await extension.activate()) as IkanbanApi;
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder, 'The test workspace folder should be open');
    root = folder.uri;
    dartAvailable = Boolean(vscode.extensions.getExtension('Dart-Code.dart-code'));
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

  async function fixture(name: string): Promise<{ uri: vscode.Uri; document: vscode.TextDocument }> {
    const uri = vscode.Uri.joinPath(root, 'dart-flow', 'lib', name);
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document, { preview: false });
    return { uri, document };
  }

  function positionOf(document: vscode.TextDocument, needle: string): vscode.Position {
    const offset = document.getText().indexOf(needle);
    assert.ok(offset >= 0, `Expected to find ${needle}`);
    return document.positionAt(offset);
  }

  test('starts a flow, expands direct calls and reads complete source', async function () {
    if (!dartAvailable) {
      this.skip();
    }
    const { uri, document } = await fixture('payment_cubit.dart');
    const position = positionOf(document, 'registerPayment');
    const hierarchy = await vscode.commands.executeCommand<vscode.CallHierarchyItem[]>(
      'vscode.prepareCallHierarchy',
      uri,
      position,
    );
    assert.ok(hierarchy && hierarchy.length > 0, 'Dart should provide call hierarchy');

    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: uri.toString(),
      position: { line: position.line, character: position.character },
    });
    assert.ok(started.rootOccurrenceId);
    assert.ok(started.nodes.length >= 2, 'root and at least one direct call');
    const callOccurrence = started.occurrences.find((occurrence) => !occurrence.circular && occurrence.depth === 1);
    assert.ok(callOccurrence, 'a direct call occurrence should exist');

    const expanded = await request<{ addedNodes?: Array<{ id: string }> }>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: callOccurrence.id,
    });
    assert.ok(Array.isArray(expanded.addedNodes));

    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.ok(source.unavailable === undefined || source.unavailable.length > 0);
    if (!source.unavailable) {
      assert.match(source.text, /registerPayment/);
      assert.ok(source.startLine >= 1);
    }
  });

  test('resolves the caller from a call site and from inside the body', async function () {
    if (!dartAvailable) {
      this.skip();
    }
    const { uri, document } = await fixture('payment_cubit.dart');
    for (const needle of ['await useCase.call', 'await sharedAudit']) {
      const position = positionOf(document, needle);
      const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
        uri: uri.toString(),
        position: { line: position.line, character: position.character },
      });
      const rootNode = started.nodes.find((node) => node.id === started.rootNodeId);
      assert.strictEqual(rootNode?.name, 'registerPayment', `root for ${needle}`);
    }
  });

  test('ships the standalone Dart sample', async () => {
    const extension = vscode.extensions.all.find(
      (candidate) => candidate.packageJSON.name === 'ikanban',
    );
    assert.ok(extension);
    await vscode.workspace.fs.stat(
      vscode.Uri.joinPath(
        extension.extensionUri,
        'samples',
        'dart_flow_demo',
        'lib',
        'payment_cubit.dart',
      ),
    );
  });

  test('finds candidate implementations for an interface', async function () {
    if (!dartAvailable) {
      this.skip();
    }
    const { uri, document } = await fixture('payment_repository.dart');
    const position = positionOf(document, 'register');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const result = await request<CodeFlowImplementationResponse>('codeflow/findImplementations', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.ok(result.candidates.length >= 1, 'Dart should return at least one implementation');
    assert.ok(result.edges.some((edge) => edge.kind === 'implementationCandidate'));
  });

  test('marks recursive calls as circular', async function () {
    if (!dartAvailable) {
      this.skip();
    }
    const { uri, document } = await fixture('callback_example.dart');
    const position = positionOf(document, 'recursive(int value)');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const recursiveOccurrence = started.occurrences.find((occurrence) => occurrence.depth === 1);
    assert.ok(recursiveOccurrence, 'the recursive call should be a direct call');
    assert.strictEqual(recursiveOccurrence.circular, true);
  });
});
