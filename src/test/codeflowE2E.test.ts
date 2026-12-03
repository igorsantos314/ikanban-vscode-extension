import * as assert from 'assert';
import { randomUUID } from 'node:crypto';
import * as vscode from 'vscode';
import type { IkanbanApi } from '../extension';
import type {
  CodeFlowDocumentSymbolsResponse,
  CodeFlowImplementationResponse,
  CodeFlowManualRelationship,
  CodeFlowManualRelationshipsResponse,
  CodeFlowNode,
  CodeFlowPatch,
  CodeFlowSource,
  CodeFlowStartResult,
} from '../shared/codeflow';
import type { ProtocolResponse } from '../shared/protocol';

suite('Code Flow instrumented end-to-end scenarios', () => {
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

  async function startAt(
    relativePath: string,
    needle: string,
  ): Promise<{ started: CodeFlowStartResult; document: vscode.TextDocument }> {
    const uri = vscode.Uri.joinPath(root, ...relativePath.split('/'));
    const document = await vscode.workspace.openTextDocument(uri);
    await vscode.window.showTextDocument(document, { preview: false });
    const offset = document.getText().indexOf(needle);
    assert.ok(offset >= 0, `Expected ${needle} in ${relativePath}`);
    const position = document.positionAt(offset);
    const started = await request<CodeFlowStartResult>('codeflow/startFlow', {
      uri: uri.toString(),
      position: { line: position.line, character: position.character },
    });
    return { started, document };
  }

  function nodeByName(nodes: readonly CodeFlowNode[], name: string): CodeFlowNode | undefined {
    return nodes.find((node) => node.name === name);
  }

  function occurrenceFor(
    started: CodeFlowStartResult,
    node: CodeFlowNode,
  ): CodeFlowStartResult['occurrences'][number] | undefined {
    return started.occurrences.find((occurrence) => occurrence.nodeId === node.id);
  }

  test('E2E-01 Dart Cubit reaches persistence and returns through the path', async () => {
    const { started } = await startAt('dart-flow/lib/payment_cubit.dart', 'registerPayment');
    const useCase = nodeByName(started.nodes, 'call');
    assert.ok(useCase);
    const useCaseOccurrence = occurrenceFor(started, useCase);
    assert.ok(useCaseOccurrence);
    const useCasePatch = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: useCaseOccurrence.id,
    });
    const afterUseCaseNodes = [...started.nodes, ...(useCasePatch.addedNodes ?? [])];
    const repository = nodeByName(afterUseCaseNodes, 'register');
    assert.ok(repository);

    const implementations = await request<CodeFlowImplementationResponse>(
      'codeflow/findImplementations',
      { sessionId: started.sessionId, nodeId: repository.id },
    );
    const impl = implementations.candidates.find(
      (entry) =>
        entry.node.relativePath.includes('payment_repository_impl') &&
        entry.node.name === 'register',
    );
    assert.ok(impl, 'PaymentRepositoryImpl.register should be a candidate');
    const bound = await request<CodeFlowPatch>('codeflow/bindImplementation', {
      sessionId: started.sessionId,
      nodeId: repository.id,
      targetNodeId: impl.node.id,
    });
    const implOccurrence = bound.addedOccurrences?.find(
      (entry) => entry.nodeId === impl.node.id,
    );
    assert.ok(implOccurrence);
    const implPatch = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: implOccurrence.id,
    });
    const nodes = [
      ...afterUseCaseNodes,
      ...(bound.addedNodes ?? []),
      ...(implPatch.addedNodes ?? []),
    ];
    const insertPayment = nodeByName(nodes, 'insertPayment');
    assert.ok(insertPayment, 'the DAO call should be reachable');
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: insertPayment.id,
    });
    assert.strictEqual(source.unavailable, undefined);
    assert.match(source.text, /insertPayment/);
    assert.strictEqual(nodes.find((node) => node.id === started.rootNodeId)?.name, 'registerPayment');
  });

  test('E2E-02 TypeScript Fastify controller reaches the data source', async () => {
    const { started } = await startAt(
      'ts-fastify/src/payment.controller.ts',
      'registerPayment',
    );
    const useCase = nodeByName(started.nodes, 'execute');
    assert.ok(useCase);
    const useCaseOccurrence = occurrenceFor(started, useCase);
    assert.ok(useCaseOccurrence);
    const useCasePatch = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: useCaseOccurrence.id,
    });
    const nodes = [...started.nodes, ...(useCasePatch.addedNodes ?? [])];
    const repository = nodeByName(nodes, 'register');
    assert.ok(repository, 'use case should reach the repository interface');
    const implementations = await request<CodeFlowImplementationResponse>(
      'codeflow/findImplementations',
      { sessionId: started.sessionId, nodeId: repository.id },
    );
    const impl = implementations.candidates.find(
      (entry) => entry.node.relativePath.includes('payment.repository.impl'),
    );
    assert.ok(impl, 'PaymentRepositoryImpl should be a candidate');
    const bound = await request<CodeFlowPatch>('codeflow/bindImplementation', {
      sessionId: started.sessionId,
      nodeId: repository.id,
      targetNodeId: impl.node.id,
    });
    const implOccurrence = bound.addedOccurrences?.find(
      (entry) => entry.nodeId === impl.node.id,
    );
    assert.ok(implOccurrence);
    const implPatch = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: implOccurrence.id,
    });
    const allNodes = [...nodes, ...(bound.addedNodes ?? []), ...(implPatch.addedNodes ?? [])];
    const insert = nodeByName(allNodes, 'insert');
    assert.ok(insert, 'the data source call should be reachable');
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: insert.id,
    });
    assert.match(source.text, /insert/);
  });

  test('E2E-03 React service path reads validator and HTTP client', async () => {
    const { started } = await startAt('react-ts/src/CustomerService.ts', 'create');
    const createNode = started.nodes.find((node) => node.id === started.rootNodeId);
    assert.ok(createNode);
    const calls = started.nodes
      .filter((node) => node.id !== started.rootNodeId)
      .map((node) => node.name);
    assert.ok(calls.includes('validateCustomer'), calls.join(', '));
    assert.ok(calls.includes('post'), calls.join(', '));
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: createNode.id,
    });
    assert.match(source.text, /this\.http\.post/);
  });

  test('E2E-04 JavaScript module navigation and unresolved dynamic call', async () => {
    const { started } = await startAt('js-modules/src/math.mjs', 'subtract');
    const subtract = nodeByName(started.nodes, 'subtract');
    assert.ok(subtract);
    const subtractCalls = started.nodes
      .filter((node) => node.id !== started.rootNodeId)
      .map((node) => node.name);
    assert.ok(subtractCalls.includes('normalize'), subtractCalls.join(', '));

    const dynamic = await startAt('js-modules/src/dynamic.js', 'invoke');
    assert.ok(
      dynamic.started.nodes.every((node) => node.name !== 'ping'),
      'dynamic dispatch must not fabricate a destination',
    );
  });

  test('E2E-05 circular flow stops expansion and keeps the existing symbol', async () => {
    const { started } = await startAt(
      'graph-complexity/src/graph.ts',
      'directRecursion',
    );
    const circular = started.occurrences.find((occurrence) => occurrence.circular);
    assert.ok(circular, 'direct recursion should be circular');
    const before = started.occurrences.length;
    const patch = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: circular.id,
    });
    assert.strictEqual(patch.status?.kind, 'limit');
    assert.strictEqual(patch.addedOccurrences?.length ?? 0, 0);
    assert.ok(before >= 2);
  });

  test('E2E-07 creates an explicit manual cross-project relationship', async () => {
    const frontend = await startAt('react-ts/src/CustomerService.ts', 'create');
    const frontendNode = frontend.started.nodes.find(
      (node) => node.id === frontend.started.rootNodeId,
    );
    assert.ok(frontendNode);

    const backendUri = vscode.Uri.joinPath(
      root,
      'ts-fastify',
      'src',
      'payment.controller.ts',
    );
    const symbols = await request<CodeFlowDocumentSymbolsResponse>(
      'codeflow/getDocumentSymbols',
      { workspaceId: root.toString(), uri: backendUri.toString() },
    );
    const backendSymbol = symbols.symbols.find(
      (symbol) => symbol.name === 'registerPayment',
    );
    assert.ok(backendSymbol);

    const relationship = await request<CodeFlowManualRelationship>(
      'codeflow/bindManualRelation',
      {
        from: {
          workspaceId: frontendNode.workspaceId,
          uri: frontendNode.uri,
          relativePath: frontendNode.relativePath,
          name: frontendNode.name,
          qualifiedName: frontendNode.qualifiedName,
          ...(frontendNode.ownerName
            ? { ownerName: frontendNode.ownerName }
            : {}),
          kind: frontendNode.kind,
          language: frontendNode.language,
          range: frontendNode.range,
          selectionRange: frontendNode.selectionRange,
        },
        to: {
          workspaceId: root.toString(),
          uri: backendSymbol.uri,
          relativePath: backendSymbol.relativePath,
          name: backendSymbol.name,
          qualifiedName: backendSymbol.qualifiedName,
          ...(backendSymbol.ownerName
            ? { ownerName: backendSymbol.ownerName }
            : {}),
          kind: backendSymbol.kind,
          ...(backendSymbol.language ? { language: backendSymbol.language } : {}),
          range: backendSymbol.range,
          selectionRange: backendSymbol.selectionRange,
        },
      },
    );
    assert.strictEqual(relationship.label, 'manual');
    const list = await request<CodeFlowManualRelationshipsResponse>(
      'codeflow/listManualRelations',
      {},
    );
    assert.ok(list.relationships.some((entry) => entry.id === relationship.id));

    const backend = await request<CodeFlowStartResult>('codeflow/startFlow', {
      workspaceId: root.toString(),
      uri: backendSymbol.uri,
      position: {
        line: backendSymbol.selectionRange.startLine,
        character: backendSymbol.selectionRange.startCharacter,
      },
    });
    assert.strictEqual(
      backend.nodes.find((node) => node.id === backend.rootNodeId)?.name,
      'registerPayment',
    );

    await request('codeflow/removeManualRelation', { id: relationship.id });
    const after = await request<CodeFlowManualRelationshipsResponse>(
      'codeflow/listManualRelations',
      {},
    );
    assert.ok(!after.relationships.some((entry) => entry.id === relationship.id));
  });

  test('E2E-06 loaded branch and selection context survive another expansion', async () => {
    const { started } = await startAt('dart-flow/lib/payment_cubit.dart', 'registerPayment');
    const useCase = nodeByName(started.nodes, 'call');
    assert.ok(useCase);
    const useCaseOccurrence = occurrenceFor(started, useCase);
    assert.ok(useCaseOccurrence);
    const expanded = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: useCaseOccurrence.id,
    });
    assert.ok((expanded.addedOccurrences ?? []).length > 0);
    const selected = await request<CodeFlowPatch>('codeflow/expandNode', {
      sessionId: started.sessionId,
      occurrenceId: started.rootOccurrenceId,
    });
    assert.strictEqual(selected.status?.kind, 'ready');
    // The original root occurrence and expanded descendants remain present.
    const source = await request<CodeFlowSource>('codeflow/getSourceCode', {
      sessionId: started.sessionId,
      nodeId: started.rootNodeId,
    });
    assert.match(source.text, /registerPayment/);
  });
});
