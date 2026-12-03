import { describe, expect, it } from 'vitest';
import { CODE_FLOW_LIMITS } from '../../shared/codeflow';
import { FlowEngine, symbolKey } from './flowEngine';
import { RequestScheduler } from './requestScheduler';
import {
  FakeLanguageProviderAdapter,
  keyOf,
  range,
  symbol,
  textDocument,
} from '../../test/helpers/codeflow';

function makeEngine(options: {
  limits?: Partial<typeof CODE_FLOW_LIMITS>;
  adapter?: FakeLanguageProviderAdapter;
} = {}) {
  const adapter = options.adapter ?? new FakeLanguageProviderAdapter();
  let sequence = 0;
  const engine = new FlowEngine(adapter, {
    limits: { ...CODE_FLOW_LIMITS, ...options.limits },
    idFactory: (prefix) => `${prefix}-${++sequence}`,
    scheduler: new RequestScheduler({
      concurrency: 2,
      queueLimit: 20,
      timeoutMs: 200,
    }),
  });
  return { engine, adapter };
}

function rootSymbol() {
  return symbol({ name: 'registerPayment', qualifiedName: 'PaymentCubit.registerPayment' });
}

function call(child: ReturnType<typeof symbol>, startLine = 3) {
  return { symbol: child, callSites: [range(startLine)] };
}

describe('FlowEngine start and lazy expansion', () => {
  it('loads only the root and its direct calls on start', async () => {
    const root = rootSymbol();
    const useCase = symbol({
      name: 'call',
      qualifiedName: 'RegisterPaymentUseCase.call',
      ownerName: 'RegisterPaymentUseCase',
      range: range(20),
    });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(useCase)]);

    const result = await engine.start(root, 'Workspace');
    const session = engine.getSession(result.sessionId);

    expect(session.nodes.map((node) => node.name).sort()).toEqual(['call', 'registerPayment']);
    expect(session.occurrences).toHaveLength(2);
    expect(session.occurrences.find((entry) => entry.nodeId === symbolKey(useCase, 'Workspace'))?.childrenLoaded).toBe(false);
    expect(adapter.calls.filter((entry) => entry.startsWith('outgoing:'))).toEqual(['outgoing:registerPayment']);
  });

  it('expands only the requested node and does not cascade', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(30) });
    const grandchild = symbol({ name: 'grandchild', qualifiedName: 'B.grandchild', range: range(40) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);
    adapter.outgoing.set(keyOf(child), [call(grandchild)]);

    const result = await engine.start(root, 'Workspace');
    const childOccurrence = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.nodeId === symbolKey(child, 'Workspace'),
    )!;
    const patch = await engine.expand(result.sessionId, childOccurrence.id);

    expect(patch.addedNodes?.map((node) => node.name)).toEqual(['grandchild']);
    expect(adapter.calls.filter((entry) => entry.startsWith('outgoing:'))).toEqual([
      'outgoing:registerPayment',
      'outgoing:child',
    ]);
    expect(
      engine.getSession(result.sessionId).occurrences.find(
        (entry) => entry.nodeId === symbolKey(grandchild, 'Workspace'),
      )?.childrenLoaded,
    ).toBe(false);
  });

  it('selects a node without loading calls', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(30) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);

    const result = await engine.start(root, 'Workspace');
    const childOccurrence = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.nodeId === symbolKey(child, 'Workspace'),
    )!;
    const before = adapter.calls.length;
    engine.select(result.sessionId, childOccurrence.id);

    expect(adapter.calls.length).toBe(before);
    expect(engine.getSession(result.sessionId).selectedOccurrenceId).toBe(childOccurrence.id);
  });

  it('keeps two same-named methods in different owners distinct', async () => {
    const root = rootSymbol();
    const first = symbol({
      name: 'register',
      qualifiedName: 'PaymentRepository.register',
      ownerName: 'PaymentRepository',
      range: range(50),
    });
    const second = symbol({
      name: 'register',
      qualifiedName: 'AccountRepository.register',
      ownerName: 'AccountRepository',
      range: range(60),
    });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(first), call(second)]);

    const result = await engine.start(root, 'Workspace');
    const session = engine.getSession(result.sessionId);
    expect(session.nodes).toHaveLength(3);
    expect(new Set(session.nodes.map((node) => node.id)).size).toBe(3);
  });
});

describe('FlowEngine cycles and shared paths', () => {
  it('marks self recursion circular and blocks expansion', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(root, 4)]);

    const result = await engine.start(root, 'Workspace');
    const circular = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.circular,
    );
    expect(circular).toBeDefined();
    if (!circular) {
      return;
    }
    const before = adapter.calls.length;
    const patch = await engine.expand(result.sessionId, circular.id);
    expect(patch.status?.kind).toBe('limit');
    expect(adapter.calls.length).toBe(before);
  });

  it('marks three-node cycles without duplicating nodes', async () => {
    const a = symbol({ name: 'a', qualifiedName: 'A.a', range: range(10) });
    const b = symbol({ name: 'b', qualifiedName: 'B.b', range: range(20) });
    const c = symbol({ name: 'c', qualifiedName: 'C.c', range: range(30) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [a];
    adapter.outgoing.set(keyOf(a), [call(b)]);
    adapter.outgoing.set(keyOf(b), [call(c)]);
    adapter.outgoing.set(keyOf(c), [call(a)]);

    const result = await engine.start(a, 'Workspace');
    const bOccurrence = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.nodeId === symbolKey(b, 'Workspace'),
    )!;
    await engine.expand(result.sessionId, bOccurrence.id);
    const cOccurrence = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.nodeId === symbolKey(c, 'Workspace'),
    )!;
    await engine.expand(result.sessionId, cOccurrence.id);

    const session = engine.getSession(result.sessionId);
    expect(session.nodes).toHaveLength(3);
    expect(session.occurrences.some((entry) => entry.circular)).toBe(true);
  });

  it('shares a diamond symbol without calling it circular', async () => {
    const root = symbol({ name: 'root', qualifiedName: 'Root.root' });
    const left = symbol({ name: 'left', qualifiedName: 'Left.left', range: range(20) });
    const right = symbol({ name: 'right', qualifiedName: 'Right.right', range: range(30) });
    const shared = symbol({ name: 'shared', qualifiedName: 'Shared.shared', range: range(40) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(left), call(right)]);
    adapter.outgoing.set(keyOf(left), [call(shared)]);
    adapter.outgoing.set(keyOf(right), [call(shared)]);

    const result = await engine.start(root, 'Workspace');
    for (const name of ['left', 'right']) {
      const occurrence = engine.getSession(result.sessionId).occurrences.find(
        (entry) => engine.getSession(result.sessionId).nodes.find((node) => node.id === entry.nodeId)?.name === name,
      )!;
      await engine.expand(result.sessionId, occurrence.id);
    }
    const session = engine.getSession(result.sessionId);
    const sharedOccurrences = session.occurrences.filter(
      (entry) => session.nodes.find((node) => node.id === entry.nodeId)?.name === 'shared',
    );
    expect(session.nodes.filter((node) => node.name === 'shared')).toHaveLength(1);
    expect(sharedOccurrences).toHaveLength(2);
    expect(sharedOccurrences.every((entry) => !entry.circular)).toBe(true);
  });
});

describe('FlowEngine limits and lifecycle', () => {
  it('preserves the graph when the node limit is reached', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(20) });
    const { engine, adapter } = makeEngine({ limits: { uniqueNodes: 2 } });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);

    const result = await engine.start(root, 'Workspace');
    const childOccurrence = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.nodeId === symbolKey(child, 'Workspace'),
    )!;
    adapter.outgoing.set(keyOf(child), [
      call(symbol({ name: 'extra', qualifiedName: 'B.extra', range: range(30) })),
    ]);
    const patch = await engine.expand(result.sessionId, childOccurrence.id);

    expect(patch.status?.kind).toBe('limit');
    expect(engine.getSession(result.sessionId).nodes).toHaveLength(2);
  });

  it('enforces the depth limit', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(20) });
    const { engine, adapter } = makeEngine({ limits: { maxDepth: 1 } });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);

    const result = await engine.start(root, 'Workspace');
    const childOccurrence = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.nodeId === symbolKey(child, 'Workspace'),
    )!;
    const before = adapter.calls.length;
    const patch = await engine.expand(result.sessionId, childOccurrence.id);

    expect(patch.status?.kind).toBe('limit');
    expect(adapter.calls.length).toBe(before);
  });

  it('discards a branch while keeping shared nodes', async () => {
    const root = symbol({ name: 'root', qualifiedName: 'Root.root' });
    const left = symbol({ name: 'left', qualifiedName: 'Left.left', range: range(20) });
    const shared = symbol({ name: 'shared', qualifiedName: 'Shared.shared', range: range(30) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(left), call(shared)]);

    const result = await engine.start(root, 'Workspace');
    const leftOccurrence = engine.getSession(result.sessionId).occurrences.find(
      (entry) => entry.nodeId === symbolKey(left, 'Workspace'),
    )!;
    const patch = engine.discardBranch(result.sessionId, leftOccurrence.id);

    expect(patch.removedOccurrenceIds).toContain(leftOccurrence.id);
    expect(engine.getSession(result.sessionId).nodes.some((node) => node.name === 'shared')).toBe(true);
  });

  it('binds an implementation manually without changing source', async () => {
    const root = rootSymbol();
    const repository = symbol({
      name: 'register',
      qualifiedName: 'PaymentRepository.register',
      range: range(20),
    });
    const implementation = symbol({
      name: 'register',
      qualifiedName: 'PaymentRepositoryImpl.register',
      ownerName: 'PaymentRepositoryImpl',
      range: range(30),
    });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(repository)]);
    adapter.implementationResults = [implementation];

    const result = await engine.start(root, 'Workspace');
    const implementations = await engine.findImplementations(
      result.sessionId,
      symbolKey(repository, 'Workspace'),
    );
    const bind = engine.bindImplementation(
      result.sessionId,
      symbolKey(repository, 'Workspace'),
      implementations.candidates[0]!.node.id,
    );

    expect(bind.addedEdges?.some((edge) => edge.kind === 'manualImplementationBinding')).toBe(true);
    expect(engine.getSession(result.sessionId).edges.some((edge) => edge.manual)).toBe(true);
  });

  it('loads owner, constructor and field context on demand', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), []);
    adapter.documentSymbolsResults = [
      symbol({
        name: 'PaymentCubit',
        qualifiedName: 'PaymentCubit',
        ownerName: undefined,
        kind: 'class',
        range: range(0, 0, 40, 1),
      }),
      symbol({
        name: 'PaymentCubit',
        qualifiedName: 'PaymentCubit.PaymentCubit',
        ownerName: 'PaymentCubit',
        kind: 'constructor',
        range: range(2),
      }),
      symbol({
        name: 'useCase',
        qualifiedName: 'PaymentCubit.useCase',
        ownerName: 'PaymentCubit',
        kind: 'field',
        range: range(4),
      }),
    ];

    const result = await engine.start(root, 'Workspace');
    const context = await engine.loadContext(result.sessionId, result.rootNodeId);

    expect(context.owner?.name).toBe('PaymentCubit');
    expect(context.constructor?.kind).toBe('constructor');
    expect(context.fields.map((field) => field.name)).toEqual(['useCase']);
  });

  it('increments the generation on invalidation and marks nodes stale', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), []);

    const result = await engine.start(root, 'Workspace');
    const patch = engine.invalidate(result.sessionId, ['file:///workspace/lib/payment.dart']);

    expect(patch.generation).toBe(2);
    expect(patch.status?.kind).toBe('stale');
    expect(patch.updatedNodes?.every((node) => node.expansion === 'stale')).toBe(true);
  });

  it('surfaces a provider failure on the node without discarding the root', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoingError = new Error('Dart analysis is warming up.');

    const result = await engine.start(root, 'Workspace');
    const session = engine.getSession(result.sessionId);

    expect(session.nodes).toHaveLength(1);
    expect(session.nodes[0]?.expansion).toBe('error');
    expect(session.status.kind).toBe('error');
    expect(session.status.message).toContain('warming up');
  });

  it('keeps the session usable after an implementation provider failure', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), []);
    adapter.implementationError = new Error('Implementation provider failed.');
    const result = await engine.start(root, 'Workspace');

    await expect(
      engine.findImplementations(result.sessionId, result.rootNodeId),
    ).rejects.toThrow('Implementation provider failed');
    expect(engine.getSession(result.sessionId).nodes).toHaveLength(1);
  });

  it('refreshes a node and replaces its loaded children', async () => {
    const root = rootSymbol();
    const first = symbol({ name: 'first', qualifiedName: 'A.first', range: range(20) });
    const second = symbol({ name: 'second', qualifiedName: 'B.second', range: range(30) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(first)]);

    const result = await engine.start(root, 'Workspace');
    adapter.outgoing.set(keyOf(root), [call(second)]);
    const patch = await engine.refreshNode(result.sessionId, result.rootNodeId);

    expect(patch.generation).toBe(1);
    const session = engine.getSession(result.sessionId);
    const names = session.occurrences
      .map((occurrence) => session.nodes.find((node) => node.id === occurrence.nodeId)?.name)
      .filter(Boolean);
    expect(names).toContain('second');
    expect(names).not.toContain('first');
  });

  it('refreshes the whole flow conservatively', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), []);
    const result = await engine.start(root, 'Workspace');

    const patch = engine.refreshFlow(result.sessionId);

    expect(patch.generation).toBe(2);
    expect(patch.status?.kind).toBe('stale');
    expect(patch.updatedNodes?.every((node) => node.expansion === 'stale')).toBe(true);
  });

  it('does not leak a disposed session', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), []);

    const result = await engine.start(root, 'Workspace');
    engine.disposeSession(result.sessionId);
    expect(() => engine.getSession(result.sessionId)).toThrow();
  });
});

describe('FlowEngine identity, stale replacement and exact budgets', () => {
  it('keeps declarations with the same start line but different selection ranges distinct', async () => {
    const root = rootSymbol();
    const first = symbol({
      name: 'first',
      qualifiedName: 'A.first',
      range: range(20),
      selectionRange: range(20, 2, 20, 7),
    });
    const second = symbol({
      name: 'second',
      qualifiedName: 'A.second',
      range: range(20),
      selectionRange: range(20, 10, 20, 16),
    });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(first), call(second)]);

    const result = await engine.start(root, 'Workspace');

    expect(engine.getSession(result.sessionId).nodes).toHaveLength(3);
  });

  it('keeps the same relative path in different workspaces distinct', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'call', qualifiedName: 'UseCase.call', range: range(20) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);

    const first = await engine.start(root, 'Workspace A', 'workspace-a');
    const firstChild = engine
      .getSession(first.sessionId)
      .nodes.find((node) => node.name === 'call');
    const second = await engine.start(root, 'Workspace B', 'workspace-b');
    const secondChild = engine
      .getSession(second.sessionId)
      .nodes.find((node) => node.name === 'call');

    expect(firstChild?.id).not.toBe(secondChild?.id);
    expect(firstChild?.workspaceId).toBe('workspace-a');
    expect(secondChild?.workspaceId).toBe('workspace-b');
  });

  it('replaces stale direct children instead of merging old and new calls', async () => {
    const root = rootSymbol();
    const first = symbol({ name: 'first', qualifiedName: 'A.first', range: range(20) });
    const second = symbol({ name: 'second', qualifiedName: 'B.second', range: range(30) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(first)]);
    const result = await engine.start(root, 'Workspace');
    const rootOccurrence = engine
      .getSession(result.sessionId)
      .occurrences.find((entry) => entry.nodeId === result.rootNodeId)!;

    engine.invalidate(result.sessionId);
    adapter.outgoing.set(keyOf(root), [call(second)]);
    const patch = await engine.expand(result.sessionId, rootOccurrence.id);
    const session = engine.getSession(result.sessionId);

    expect(patch.removedOccurrenceIds?.length).toBeGreaterThan(0);
    expect(session.nodes.map((node) => node.name).sort()).toEqual([
      'registerPayment',
      'second',
    ]);
    expect(
      session.occurrences.some(
        (entry) => session.nodes.find((node) => node.id === entry.nodeId)?.name === 'first',
      ),
    ).toBe(false);
  });

  it('keeps a shared descendant when another path still needs it', async () => {
    const root = rootSymbol();
    const left = symbol({ name: 'left', qualifiedName: 'A.left', range: range(20) });
    const right = symbol({ name: 'right', qualifiedName: 'B.right', range: range(30) });
    const shared = symbol({ name: 'shared', qualifiedName: 'C.shared', range: range(40) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(left), call(right)]);
    adapter.outgoing.set(keyOf(left), [call(shared)]);
    adapter.outgoing.set(keyOf(right), [call(shared)]);
    const result = await engine.start(root, 'Workspace');
    for (const name of ['left', 'right']) {
      const occurrence = engine
        .getSession(result.sessionId)
        .occurrences.find(
          (entry) =>
            engine.getSession(result.sessionId).nodes.find((node) => node.id === entry.nodeId)?.name === name,
        )!;
      await engine.expand(result.sessionId, occurrence.id);
    }

    const before = engine.getSession(result.sessionId);
    const leftOccurrence = before.occurrences.find(
      (entry) => before.nodes.find((node) => node.id === entry.nodeId)?.name === 'left',
    )!;
    engine.invalidate(result.sessionId);
    await engine.expand(result.sessionId, leftOccurrence.id);

    const after = engine.getSession(result.sessionId);
    expect(after.nodes.some((node) => node.name === 'shared')).toBe(true);
    expect(
      after.occurrences.some(
        (entry) => after.nodes.find((node) => node.id === entry.nodeId)?.name === 'shared',
      ),
    ).toBe(true);
  });

  it('repairs selection when the selected branch is discarded', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(20) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);
    const result = await engine.start(root, 'Workspace');
    const childOccurrence = engine
      .getSession(result.sessionId)
      .occurrences.find((entry) => entry.nodeId === symbolKey(child, 'Workspace'))!;
    engine.select(result.sessionId, childOccurrence.id);

    const patch = engine.discardBranch(result.sessionId, childOccurrence.id);

    expect(patch.selectedOccurrenceId).toBe(result.rootOccurrenceId);
    expect(engine.getSession(result.sessionId).selectedOccurrenceId).toBe(
      result.rootOccurrenceId,
    );
  });

  it('does not insert a node or edge when the edge budget is exhausted', async () => {
    const root = rootSymbol();
    const first = symbol({ name: 'first', qualifiedName: 'A.first', range: range(20) });
    const second = symbol({ name: 'second', qualifiedName: 'B.second', range: range(30) });
    const { engine, adapter } = makeEngine({ limits: { edges: 1 } });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(first), call(second)]);

    const result = await engine.start(root, 'Workspace');
    const session = engine.getSession(result.sessionId);

    expect(session.edges).toHaveLength(1);
    expect(session.nodes).toHaveLength(2);
    expect(session.occurrences).toHaveLength(2);
    expect(session.status.kind).toBe('limit');
  });

  it('does not insert a node or edge when the occurrence budget is exhausted', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(20) });
    const grandchild = symbol({
      name: 'grandchild',
      qualifiedName: 'B.grandchild',
      range: range(30),
    });
    const { engine, adapter } = makeEngine({ limits: { visibleOccurrences: 2 } });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);
    adapter.outgoing.set(keyOf(child), [call(grandchild)]);
    const result = await engine.start(root, 'Workspace');
    const childOccurrence = engine
      .getSession(result.sessionId)
      .occurrences.find((entry) => entry.nodeId === symbolKey(child, 'Workspace'))!;

    const patch = await engine.expand(result.sessionId, childOccurrence.id);
    const session = engine.getSession(result.sessionId);

    expect(patch.status?.kind).toBe('limit');
    expect(session.nodes).toHaveLength(2);
    expect(session.edges).toHaveLength(1);
    expect(session.occurrences).toHaveLength(2);
  });

  it('keeps provider handles out of serialized session data', async () => {
    const root = symbol({ handle: { privateProviderObject: true } });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), []);
    const result = await engine.start(root, 'Workspace');
    const serialized = JSON.stringify(engine.getSession(result.sessionId));
    expect(serialized).not.toContain('privateProviderObject');
    expect(serialized).not.toContain('"handle"');
  });

  it('marks an unresolved candidate as unavailable without mutating the graph', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'candidate', qualifiedName: 'A.candidate', range: range(20) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);
    const result = await engine.start(root, 'Workspace');
    const childOccurrence = engine
      .getSession(result.sessionId)
      .occurrences.find((entry) => entry.nodeId === symbolKey(child, 'Workspace'))!;
    adapter.outgoingError = Object.assign(new Error('No native call hierarchy.'), {
      name: 'CodeFlowUnresolved',
      code: 'CodeFlowUnresolved',
    });
    const before = engine.getSession(result.sessionId);
    const patch = await engine.expand(
      result.sessionId,
      childOccurrence.id,
      'trace-unresolved',
    );
    const after = engine.getSession(result.sessionId);

    expect(patch.status?.kind).toBe('unresolved');
    expect(
      after.nodes.find((node) => node.id === symbolKey(child, 'Workspace'))?.expansion,
    ).toBe('unavailable');
    expect(after.nodes).toHaveLength(before.nodes.length);
    expect(after.edges).toHaveLength(before.edges.length);
  });

  it('invalidates one language without clearing another language cache', async () => {
    const root = rootSymbol();
    const dartChild = symbol({
      name: 'dartChild',
      qualifiedName: 'Dart.child',
      language: 'dart',
      uri: 'file:///workspace/lib/dart_child.dart',
      range: range(20),
    });
    const tsChild = symbol({
      name: 'tsChild',
      qualifiedName: 'Ts.child',
      language: 'typescript',
      uri: 'file:///workspace/src/ts_child.ts',
      range: range(30),
    });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(dartChild), call(tsChild)]);
    adapter.documents.set(
      dartChild.uri,
      textDocument(dartChild.uri, 'void dartChild() {}'),
    );
    adapter.documents.set(
      tsChild.uri,
      textDocument(tsChild.uri, 'export function tsChild() {}'),
    );
    const result = await engine.start(root, 'Workspace');
    const session = engine.getSession(result.sessionId);
    const dartNode = session.nodes.find((node) => node.name === 'dartChild')!;
    const tsNode = session.nodes.find((node) => node.name === 'tsChild')!;
    await engine.loadSource(result.sessionId, dartNode.id);
    await engine.loadSource(result.sessionId, tsNode.id);

    engine.invalidate(result.sessionId, [tsChild.uri]);
    engine.diagnostics.clear();
    await engine.loadSource(result.sessionId, dartNode.id);
    await engine.loadSource(result.sessionId, tsNode.id);
    const sourceEvents = engine.diagnostics
      .snapshot()
      .events.filter((event) => event.type === 'source.requested');

    expect(sourceEvents.find((event) => event.symbolId === dartNode.id)?.cache).toBe('hit');
    expect(sourceEvents.find((event) => event.symbolId === tsNode.id)?.cache).toBe('miss');
  });

  it('returns bounded incoming callers without inserting them into the outgoing tree', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(20) });
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);
    adapter.incomingResults = [
      { symbol: root, callSites: [range(3)] },
      { symbol: root, callSites: [range(4)] },
    ];
    const result = await engine.start(root, 'Workspace');
    const childNode = engine
      .getSession(result.sessionId)
      .nodes.find((node) => node.name === 'child')!;
    const before = engine.getSession(result.sessionId);

    const callers = await engine.findCallers(result.sessionId, childNode.id);

    expect(callers.callers).toHaveLength(1);
    expect(callers.callers[0]?.node.name).toBe('registerPayment');
    expect(callers.callers[0]?.callSites).toHaveLength(2);
    const after = engine.getSession(result.sessionId);
    expect(after.occurrences).toHaveLength(before.occurrences.length);
    expect(after.nodes).toHaveLength(before.nodes.length);
  });

  it('bounds incoming callers and reports a partial result', async () => {
    const root = rootSymbol();
    const child = symbol({ name: 'child', qualifiedName: 'A.child', range: range(20) });
    const { engine, adapter } = makeEngine({ limits: { incomingCalls: 2 } });
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(child)]);
    adapter.incomingResults = Array.from({ length: 5 }, (_, index) => ({
      symbol: symbol({
        name: `caller${index}`,
        qualifiedName: `Caller${index}.caller`,
        range: range(30 + index),
      }),
      callSites: [range(3)],
    }));
    const result = await engine.start(root, 'Workspace');
    const childNode = engine
      .getSession(result.sessionId)
      .nodes.find((node) => node.name === 'child')!;

    const callers = await engine.findCallers(result.sessionId, childNode.id);

    expect(callers.callers).toHaveLength(2);
  });

  it('emits correlated diagnostics for start, expansion, cycles and source', async () => {
    const root = rootSymbol();
    const { engine, adapter } = makeEngine();
    adapter.prepareResults = [root];
    adapter.outgoing.set(keyOf(root), [call(root, 4)]);
    const result = await engine.start(root, 'Workspace', 'workspace-a', 'trace-start');
    const circular = engine
      .getSession(result.sessionId)
      .occurrences.find((entry) => entry.circular)!;
    await engine.expand(result.sessionId, circular.id, 'trace-cycle');
    await engine.loadSource(result.sessionId, result.rootNodeId, 'trace-source');
    const events = engine.diagnostics.snapshot().events;

    expect(events.some((event) => event.type === 'session.created')).toBe(true);
    expect(events.some((event) => event.type === 'calls.received')).toBe(true);
    expect(events.some((event) => event.type === 'cycle.detected')).toBe(true);
    expect(events.some((event) => event.type === 'source.requested')).toBe(true);
    expect(events.every((event) => typeof event.timestamp === 'string')).toBe(true);
  });
});
