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

interface ExpectedMultilanguage {
  [key: string]: {
    owner?: string | null;
    name?: string;
    language?: string;
    directCalls?: string[];
    expectedCandidates?: string[];
    expectedDestination?: string | null;
  };
}

suite('Code Flow Explorer TypeScript and JavaScript integration', () => {
  let api: IkanbanApi;
  let root: vscode.Uri;

  suiteSetup(async () => {
    const extension = vscode.extensions.all.find(
      (candidate) => candidate.packageJSON.name === 'ikanban',
    );
    assert.ok(extension, 'iKanban extension should be installed');
    api = (await extension.activate()) as IkanbanApi;
    const folder = vscode.workspace.workspaceFolders?.[0];
    assert.ok(folder, 'The test workspace folder should be open');
    root = folder.uri;
    console.log(
      `[CodeFlow] TypeScript features: ${Boolean(vscode.extensions.getExtension('vscode.typescript-language-features'))}`,
    );
    const document = await vscode.workspace.openTextDocument(
      vscode.Uri.joinPath(root, 'ts-fastify', 'src', 'payment.controller.ts'),
    );
    const offset = document.getText().indexOf('registerPayment');
    await waitForCallHierarchy(document.uri, document.positionAt(offset), 20000);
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

  async function fixture(relativePath: string): Promise<vscode.TextDocument> {
    const uri = vscode.Uri.joinPath(root, ...relativePath.split('/'));
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document, { preview: false });
    return document;
  }

  function positionOf(document: vscode.TextDocument, needle: string): vscode.Position {
    const offset = document.getText().indexOf(needle);
    assert.ok(offset >= 0, `Expected to find ${needle}`);
    return document.positionAt(offset);
  }

  async function expected(relativePath: string): Promise<ExpectedMultilanguage> {
    const uri = vscode.Uri.joinPath(root, ...relativePath.split('/'));
    const text = Buffer.from(await vscode.workspace.fs.readFile(uri)).toString('utf8');
    const match = /```json\s*([\s\S]*?)\s*```/.exec(text);
    assert.ok(match, `${relativePath} should contain a JSON block`);
    return JSON.parse(match[1]!) as ExpectedMultilanguage;
  }

  function nodeById(nodes: readonly CodeFlowNode[], id: string): CodeFlowNode | undefined {
    return nodes.find((node) => node.id === id);
  }

  function callNames(
    edges: readonly CodeFlowEdge[],
    nodes: readonly CodeFlowNode[],
    fromNodeId: string,
  ): string[] {
    return edges
      .filter((edge) => edge.fromNodeId === fromNodeId)
      .map((edge) => nodeById(nodes, edge.toNodeId)?.name)
      .filter((name): name is string => Boolean(name));
  }

  test('explores a TypeScript controller flow and complete source', async () => {
    const expectation = await expected('ts-fastify/EXPECTED.md');
    const document = await fixture('ts-fastify/src/payment.controller.ts');
    const position = positionOf(document, 'registerPayment');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: document.uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const rootNode = started.nodes.find((node) => node.id === started.rootNodeId);
    assert.ok(rootNode);
    assert.strictEqual(rootNode.name, expectation.controller?.name);
    assert.strictEqual(rootNode.ownerName, expectation.controller?.owner);
    assert.strictEqual(rootNode.language, 'typescript');
    const calls = callNames(started.edges, started.nodes, started.rootNodeId);
    for (const call of expectation.controller?.directCalls ?? []) {
      assert.ok(calls.includes(call), `expected ${call}; received ${calls.join(', ')}`);
    }

    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.strictEqual(source.unavailable, undefined);
    assert.strictEqual(source.language, 'typescript');
    assert.match(source.text, /this\.useCase\.execute\(input\)/);

    const useCaseNode = started.nodes.find((node) => node.name === 'execute');
    assert.ok(useCaseNode);
    const useCaseOccurrence = started.occurrences.find(
      (occurrence) => occurrence.nodeId === useCaseNode.id,
    );
    assert.ok(useCaseOccurrence);
    const expanded = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: useCaseOccurrence.id,
    });
    const nodes = [...started.nodes, ...(expanded.addedNodes ?? [])];
    const useCaseCalls = callNames(expanded.addedEdges ?? [], nodes, useCaseNode.id);
    assert.ok(useCaseCalls.includes('register'), useCaseCalls.join(', '));
  });

  test('resolves and expands a TypeScript repository implementation', async () => {
    const document = await fixture('ts-fastify/src/payment.repository.ts');
    const position = positionOf(document, 'register');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: document.uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const implementations = await request<CodeFlowImplementationResponse>(
      'codeflow/findImplementations',
      { sessionId: started.sessionId, nodeId: started.rootNodeId },
    );
    const candidate = implementations.candidates.find(
      (entry) =>
        entry.node.name === 'register' &&
        entry.node.relativePath.includes('payment.repository.impl'),
    );
    assert.ok(candidate, 'PaymentRepositoryImpl.register should be a candidate');
    const bound = await request<CodeFlowPatch>('codeflow/bindImplementation', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
      targetNodeId: candidate.node.id,
    });
    const occurrence = bound.addedOccurrences?.find(
      (entry) => entry.nodeId === candidate.node.id,
    );
    assert.ok(occurrence);
    const expanded = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: occurrence.id,
    });
    const nodes = [...started.nodes, ...(expanded.addedNodes ?? [])];
    const calls = callNames(expanded.addedEdges ?? [], nodes, candidate.node.id);
    assert.ok(calls.includes('insert'), calls.join(', '));
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: candidate.node.id,
    });
    assert.strictEqual(source.unavailable, undefined);
    assert.match(source.text, /this\.dataSource\.insert\(payment\)/);
  });

  test('explores a React TypeScript component handler without claiming hook execution', async () => {
    const expectation = await expected('react-ts/EXPECTED.md');
    const document = await fixture('react-ts/src/CustomerForm.tsx');
    const position = positionOf(document, 'handleSubmit');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: document.uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const rootNode = started.nodes.find((node) => node.id === started.rootNodeId);
    assert.ok(rootNode);
    assert.strictEqual(rootNode.name, expectation.form?.name);
    assert.strictEqual(rootNode.language, 'typescriptreact');
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.strictEqual(source.unavailable, undefined);
    assert.strictEqual(source.language, 'typescriptreact');
    assert.match(source.text, /createCustomer\(\{ name: 'Ada'/);
    assert.ok(
      started.nodes.every((node) => node.name !== 'useCreateCustomer' || node.ownerName),
      'a hook must not be invented as a direct call target',
    );
  });

  test('explores CommonJS functions and reports the direct audit call', async () => {
    const expectation = await expected('js-modules/EXPECTED.md');
    const document = await fixture('js-modules/src/math.cjs');
    const position = positionOf(document, 'function add');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: document.uri.toString(),
      position: { line: position.line, character: position.character + 9 },
    });
    const rootNode = started.nodes.find((node) => node.id === started.rootNodeId);
    assert.ok(rootNode);
    assert.strictEqual(rootNode.name, expectation.commonjs?.name);
    assert.strictEqual(rootNode.language, 'javascript');
    const calls = callNames(started.edges, started.nodes, started.rootNodeId);
    for (const call of expectation.commonjs?.directCalls ?? []) {
      assert.ok(calls.includes(call), `expected ${call}; received ${calls.join(', ')}`);
    }
  });

  test('prepares a JavaScript arrow function assigned to a variable when supported', async () => {
    const document = await fixture('js-modules/src/arrow.js');
    const position = positionOf(document, 'multiply');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: document.uri.toString(),
      position: { line: position.line, character: position.character },
    });
    const rootNode = started.nodes.find((node) => node.id === started.rootNodeId);
    assert.ok(rootNode);
    assert.strictEqual(rootNode.name, 'multiply');
    assert.strictEqual(rootNode.language, 'javascript');
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.match(source.text, /left \* right/);
  });

  test('does not fabricate a dynamic JavaScript destination', async () => {
    await expected('js-modules/EXPECTED.md');
    const document = await fixture('js-modules/src/dynamic.js');
    const position = positionOf(document, 'function invoke');
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: document.uri.toString(),
      position: { line: position.line, character: position.character + 9 },
    });
    const rootNode = started.nodes.find((node) => node.id === started.rootNodeId);
    assert.ok(rootNode);
    assert.strictEqual(rootNode.name, 'invoke');
    assert.strictEqual(rootNode.language, 'javascript');
    assert.ok(
      started.nodes.every((node) => node.name !== 'ping'),
      'the dynamically selected handler must not become a fabricated destination',
    );
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.match(source.text, /handlers\[name\]/);
  });

  test('isolates language selection across Dart, TypeScript and JavaScript', async () => {
    const dartDocument = await fixture('dart-flow/lib/payment_cubit.dart');
    const dartPosition = positionOf(dartDocument, 'registerPayment');
    const dart = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: dartDocument.uri.toString(),
      position: { line: dartPosition.line, character: dartPosition.character },
    });
    assert.strictEqual(
      dart.nodes.find((node) => node.id === dart.rootNodeId)?.language,
      'dart',
    );

    const tsDocument = await fixture('ts-fastify/src/payment.controller.ts');
    const tsPosition = positionOf(tsDocument, 'registerPayment');
    const ts = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: tsDocument.uri.toString(),
      position: { line: tsPosition.line, character: tsPosition.character },
    });
    assert.strictEqual(
      ts.nodes.find((node) => node.id === ts.rootNodeId)?.language,
      'typescript',
    );
  });
});
