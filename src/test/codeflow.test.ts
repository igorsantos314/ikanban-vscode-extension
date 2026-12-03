import * as assert from 'assert';
import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import type { IkanbanApi } from '../extension';
import type {
  CodeFlowEdge,
  CodeFlowImplementationResponse,
  CodeFlowNode,
  CodeFlowPatch,
  CodeFlowSource,
  CodeFlowStartResult,
} from '../shared/codeflow';
import type { ProtocolResponse } from '../shared/protocol';
import { waitForCallHierarchy } from './helpers/providerReadiness';

interface ExpectedFixture {
  root: {
    file: string;
    owner: string;
    name: string;
    qualifiedName: string;
    directCalls: string[];
  };
  useCase: { directCalls: string[] };
  repository: { expectedCandidates: string[] };
  implementation: { directCalls: string[] };
  source: { rootContains: string[]; implementationContains: string[] };
}

suite('Code Flow Explorer Dart integration', () => {
  let api: IkanbanApi;
  let root: vscode.Uri;
  let dartAvailable = false;
  let dartVersion = 'not installed';

  suiteSetup(async () => {
    const extension = vscode.extensions.all.find(
      (candidate) => candidate.packageJSON.name === 'ikanban',
    );
    assert.ok(extension, 'iKanban extension should be installed');
    api = (await extension.activate()) as IkanbanApi;
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder, 'The test workspace folder should be open');
    root = folder.uri;
    const dart = vscode.extensions.getExtension('Dart-Code.dart-code');
    dartAvailable = Boolean(dart);
    dartVersion = dart ? String(dart.packageJSON.version) : 'not installed';
    console.log(
      `[CodeFlow] VS Code ${vscode.version}; Dart extension ${dartVersion}; Dart available=${dartAvailable}`,
    );
    if (dartAvailable) {
      const document = await vscode.workspace.openTextDocument(
        vscode.Uri.joinPath(root, 'dart-flow', 'lib', 'payment_cubit.dart'),
      );
      const offset = document.getText().indexOf('registerPayment');
      await waitForCallHierarchy(document.uri, document.positionAt(offset), 20000);
    }
  });

  function requireDart(context: Mocha.Context): void {
    if (dartAvailable) {
      return;
    }
    console.warn(
      '[BLOCKED] Dart Code Flow scenario requires Dart-Code.dart-code; the test is reported as blocked, not passed.',
    );
    context.skip();
  }

  async function expectedFixture(): Promise<ExpectedFixture> {
    const uri = vscode.Uri.joinPath(root, 'dart-flow', 'EXPECTED.md');
    const text = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
    const match = /```json\s*([\s\S]*?)\s*```/.exec(text);
    assert.ok(match, 'EXPECTED.md should contain a JSON block');
    return JSON.parse(match[1]!) as ExpectedFixture;
  }

  function nodeByName(nodes: readonly CodeFlowNode[], name: string): CodeFlowNode | undefined {
    return nodes.find((node) => node.name === name);
  }

  function callNames(
    edges: readonly CodeFlowEdge[],
    nodes: readonly CodeFlowNode[],
    fromNodeId: string,
  ): string[] {
    return edges
      .filter((edge) => edge.fromNodeId === fromNodeId)
      .map((edge) => nodes.find((node) => node.id === edge.toNodeId)?.name)
      .filter((name): name is string => Boolean(name));
  }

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
    requireDart(this);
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
    requireDart(this);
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
    requireDart(this);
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
    requireDart(this);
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

  test('matches the hand-authored Dart fixture expectations with real providers', async function () {
    requireDart(this);
    const expected = await expectedFixture();
    const { uri, document } = await fixture('payment_cubit.dart');
    const position = positionOf(document, 'registerPayment');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const rootNode = started.nodes.find((node) => node.id === started.rootNodeId);
    assert.ok(rootNode);
    assert.strictEqual(rootNode.name, expected.root.name);
    assert.strictEqual(rootNode.ownerName, expected.root.owner);
    assert.strictEqual(rootNode.qualifiedName, expected.root.qualifiedName);
    const rootCalls = callNames(started.edges, started.nodes, started.rootNodeId);
    for (const call of expected.root.directCalls) {
      assert.ok(rootCalls.includes(call), `expected direct call ${call}; received ${rootCalls.join(', ')}`);
    }

    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.strictEqual(source.unavailable, undefined);
    for (const snippet of expected.source.rootContains) {
      assert.ok(source.text.includes(snippet), `source should contain ${snippet}`);
    }
    assert.ok(source.documentVersion !== undefined);
    assert.ok(source.resolvedRange);

    const useCaseNode = nodeByName(started.nodes, 'call');
    assert.ok(useCaseNode);
    const useCaseOccurrence = started.occurrences.find(
      (occurrence) => occurrence.nodeId === useCaseNode.id,
    );
    assert.ok(useCaseOccurrence);
    const expanded = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: useCaseOccurrence.id,
    });
    const expandedNodes = [...started.nodes, ...(expanded.addedNodes ?? [])];
    const useCaseCalls = callNames(
      expanded.addedEdges ?? [],
      expandedNodes,
      useCaseNode.id,
    );
    for (const call of expected.useCase.directCalls) {
      assert.ok(useCaseCalls.includes(call), `expected use case call ${call}; received ${useCaseCalls.join(', ')}`);
    }
  });

  test('expands a real implementation candidate through a prepared provider handle', async function () {
    requireDart(this);
    const expected = await expectedFixture();
    const { uri, document } = await fixture('payment_repository.dart');
    const position = positionOf(document, 'register');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const implementations = await request<CodeFlowImplementationResponse>(
      'codeflow/findImplementations',
      {
        sessionId: started.sessionId,
        nodeId: started.rootNodeId,
      },
    );
    const candidate = implementations.candidates.find(
      (entry) =>
        entry.node.relativePath.includes('payment_repository_impl') &&
        entry.node.name === 'register',
    );
    assert.ok(candidate, 'PaymentRepositoryImpl.register should be an implementation candidate');
    assert.ok(
      expected.repository.expectedCandidates.some((name) =>
        name.includes(candidate.node.ownerName ?? ''),
      ),
      `unexpected candidate ${candidate.node.qualifiedName}`,
    );

    const bound = await request<CodeFlowPatch>('codeflow/bindImplementation', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
      targetNodeId: candidate.node.id,
    });
    const occurrence = bound.addedOccurrences?.find(
      (entry) => entry.nodeId === candidate.node.id,
    );
    assert.ok(occurrence, 'binding a candidate should create a session occurrence');
    const expanded = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: occurrence.id,
    });
    const nodes = [...started.nodes, ...(bound.addedNodes ?? []), ...(expanded.addedNodes ?? [])];
    const implementationCalls = callNames(
      expanded.addedEdges ?? [],
      nodes,
      candidate.node.id,
    );
    for (const call of expected.implementation.directCalls) {
      assert.ok(
        implementationCalls.includes(call),
        `expected implementation call ${call}; received ${implementationCalls.join(', ')}`,
      );
    }

    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: candidate.node.id,
    });
    assert.strictEqual(source.unavailable, undefined);
    for (const snippet of expected.source.implementationContains) {
      assert.ok(source.text.includes(snippet), `implementation source should contain ${snippet}`);
    }
  });
});
