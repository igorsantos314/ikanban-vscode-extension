import { describe, expect, it } from 'vitest';
import { CodeFlowService } from '../application/codeflow/codeFlowService';
import type {
  CodeFlowImplementationResponse,
  CodeFlowPatch,
  CodeFlowSource,
  CodeFlowStartResult,
} from '../shared/codeflow';
import { parseProtocolRequest } from '../shared/protocol';
import { CodeFlowRouter } from './codeFlowRouter';
import {
  FakeLanguageProviderAdapter,
  keyOf,
  range,
  symbol,
  textDocument,
} from '../test/helpers/codeflow';

function setup() {
  const adapter = new FakeLanguageProviderAdapter();
  const root = symbol({
    name: 'registerPayment',
    qualifiedName: 'PaymentCubit.registerPayment',
    range: range(1, 0, 4, 1),
    selectionRange: range(1, 15, 1, 30),
  });
  const child = symbol({
    name: 'call',
    qualifiedName: 'RegisterPaymentUseCase.call',
    ownerName: 'RegisterPaymentUseCase',
    range: range(10, 0, 12, 1),
    selectionRange: range(10, 8, 10, 12),
  });
  const grandchild = symbol({
    name: 'register',
    qualifiedName: 'PaymentRepository.register',
    ownerName: 'PaymentRepository',
    range: range(20, 0, 20, 40),
    selectionRange: range(20, 8, 20, 16),
  });
  const implementation = symbol({
    name: 'register',
    qualifiedName: 'PaymentRepositoryImpl.register',
    ownerName: 'PaymentRepositoryImpl',
    range: range(30, 0, 33, 1),
    selectionRange: range(30, 8, 30, 16),
    uri: 'file:///workspace/lib/payment_impl.dart',
    relativePath: 'lib/payment_impl.dart',
  });
  adapter.prepareResults = [root];
  adapter.outgoing.set(keyOf(root), [{ symbol: child, callSites: [range(2)] }]);
  adapter.outgoing.set(keyOf(child), [{ symbol: grandchild, callSites: [range(11)] }]);
  adapter.implementationResults = [implementation];
  adapter.documents.set(
    'file:///workspace/lib/payment.dart',
    textDocument(
      'file:///workspace/lib/payment.dart',
      [
        'class PaymentCubit {',
        '  Future<void> registerPayment() async {',
        '    await useCase.call();',
        '  }',
        '}',
      ].join('\n'),
    ),
  );
  const service = new CodeFlowService(adapter, 'Workspace');
  return { adapter, service, router: new CodeFlowRouter(service) };
}

describe('Code Flow end-to-end host chain', () => {
  it('starts, expands, reads source, resolves implementations and disposes', async () => {
    const { router } = setup();
    const start = await router.handleRequest({
      type: 'codeflow/startFlow',
      requestId: 'cf-1',
      payload: { uri: 'file:///workspace/lib/payment.dart', position: { line: 1, character: 15 } },
    });
    expect(start.ok).toBe(true);
    const started = (start as { data: CodeFlowStartResult }).data;
    const child = started.occurrences.find((occurrence) => occurrence.depth === 1)!;

    const expanded = await router.handleRequest({
      type: 'codeflow/expandNode',
      requestId: 'cf-2',
      payload: { sessionId: started.sessionId, occurrenceId: child.id },
    });
    expect(expanded.ok).toBe(true);
    expect((expanded as { data: CodeFlowPatch }).data.addedNodes?.map((node) => node.name)).toContain(
      'register',
    );

    const source = await router.handleRequest({
      type: 'codeflow/getSourceCode',
      requestId: 'cf-3',
      payload: { sessionId: started.sessionId, nodeId: started.rootNodeId },
    });
    expect(source.ok).toBe(true);
    expect((source as { data: CodeFlowSource }).data.text).toContain('registerPayment');

    const implementations = await router.handleRequest({
      type: 'codeflow/findImplementations',
      requestId: 'cf-4',
      payload: { sessionId: started.sessionId, nodeId: started.nodes[0]!.id },
    });
    expect(implementations.ok).toBe(true);
    const candidates = (implementations as { data: CodeFlowImplementationResponse }).data;
    expect(candidates.candidates[0]?.node.name).toBe('register');

    const bind = await router.handleRequest({
      type: 'codeflow/bindImplementation',
      requestId: 'cf-5',
      payload: {
        sessionId: started.sessionId,
        nodeId: started.rootNodeId,
        targetNodeId: candidates.candidates[0]!.node.id,
      },
    });
    expect(bind.ok).toBe(true);

    const dispose = await router.handleRequest({
      type: 'codeflow/disposeSession',
      requestId: 'cf-6',
      payload: { sessionId: started.sessionId },
    });
    expect(dispose.ok).toBe(true);

    const afterDispose = await router.handleRequest({
      type: 'codeflow/expandNode',
      requestId: 'cf-7',
      payload: { sessionId: started.sessionId, occurrenceId: child.id },
    });
    expect(afterDispose.ok).toBe(false);
  });

  it('correlates a request from the webview message through the provider to the rendered patch', async () => {
    const { service, router } = setup();
    const start = await router.handleRequest({
      type: 'codeflow/startFlow',
      requestId: 'trace-start',
      payload: {
        uri: 'file:///workspace/lib/payment.dart',
        position: { line: 1, character: 15 },
      },
    });
    const started = (start as { data: CodeFlowStartResult }).data;
    const child = started.occurrences.find((occurrence) => occurrence.depth === 1)!;
    await router.handleRequest({
      type: 'codeflow/expandNode',
      requestId: 'trace-expand',
      payload: { sessionId: started.sessionId, occurrenceId: child.id },
    });
    await router.handleRequest({
      type: 'codeflow/getSourceCode',
      requestId: 'trace-source',
      payload: { sessionId: started.sessionId, nodeId: started.rootNodeId },
    });
    await router.handleRequest({
      type: 'codeflow/renderCompleted',
      requestId: 'trace-render',
      payload: {
        sessionId: started.sessionId,
        generation: started.generation,
        traceId: 'trace-expand',
        visibleOccurrenceCount: started.occurrences.length,
      },
    });

    const events = service.diagnostics.snapshot().events;
    const traceIds = new Set(events.map((event) => event.traceId).filter(Boolean));
    expect(traceIds.has('trace-start')).toBe(true);
    expect(traceIds.has('trace-expand')).toBe(true);
    expect(traceIds.has('trace-source')).toBe(true);
    expect(events.some((event) => event.type === 'request.started')).toBe(true);
    expect(events.some((event) => event.type === 'request.completed')).toBe(true);
    expect(events.some((event) => event.type === 'session.created')).toBe(true);
    expect(events.some((event) => event.type === 'calls.received')).toBe(true);
    expect(events.some((event) => event.type === 'source.resolved')).toBe(true);
    expect(events.some((event) => event.type === 'webview.render.completed')).toBe(true);
  });

  it('rejects invalid messages without touching the provider', async () => {
    const { adapter, router } = setup();
    const before = adapter.calls.length;
    const response = await router.handle(
      parseProtocolRequest({
        type: 'codeflow/expandNode',
        requestId: 'cf-8',
        payload: { sessionId: '', occurrenceId: '' },
      }),
    );
    expect(response.ok).toBe(false);
    expect(adapter.calls.length).toBe(before);
  });
});
