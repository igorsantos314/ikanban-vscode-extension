/**
 * Local Code Flow benchmark (synthetic graph).
 *
 * This measures Flow Engine construction/expansion/cache behavior. It does not
 * claim to measure a real language-provider request; that is recorded by the
 * instrumented Extension Host suite.
 */
const { FlowEngine } = require('../out/application/codeflow/flowEngine.js');
const { CODE_FLOW_LIMITS } = require('../out/shared/codeflow.js');

function range(line) {
  return {
    startLine: line,
    startCharacter: 0,
    endLine: line,
    endCharacter: 20,
  };
}

function symbol(name, line, language = 'typescript') {
  return {
    name,
    qualifiedName: `Bench.${name}`,
    ownerName: 'Bench',
    kind: 'method',
    language,
    uri: `file:///bench/${name}.ts`,
    relativePath: `bench/${name}.ts`,
    range: range(line),
    selectionRange: { ...range(line), startCharacter: 2, endCharacter: 8 },
    external: false,
    sdk: false,
    generated: false,
  };
}

const root = symbol('root', 0);
const children = Array.from({ length: 299 }, (_, index) =>
  symbol(`child${index}`, index + 1),
);
const outgoing = new Map();
outgoing.set(root, children.map((child) => ({ symbol: child, callSites: [range(1)] })));
for (let index = 0; index < 3; index += 1) {
  outgoing.set(
    children[index],
    children.map((target) => ({ symbol: target, callSites: [range(index + 2)] })),
  );
}

const adapter = {
  supportsLanguage: () => true,
  languageForUri: async () => 'typescript',
  isSupportedDocument: async () => true,
  isAvailable: async () => true,
  prepare: async () => ({ status: 'success', value: [root] }),
  outgoingCalls: async (value) => ({
    status: 'success',
    value: outgoing.get(value) ?? [],
  }),
  incomingCalls: async () => ({ status: 'empty', value: [] }),
  references: async () => ({ status: 'empty', value: [] }),
  implementations: async () => ({ status: 'empty', value: [] }),
  documentSymbols: async () => ({ status: 'empty', value: [] }),
  workspaceSymbols: async () => ({ status: 'empty', value: [] }),
  getDocument: async () => ({ uri: '', languageId: 'typescript', version: 1, lineCount: 1, getText: () => '' }),
  openInEditor: async () => undefined,
  relativePath: (uri) => uri,
};

async function main() {
  const now = () => Number(process.hrtime.bigint()) / 1e6;
  const memoryBefore = process.memoryUsage().heapUsed;
  const start = now();
  const engine = new FlowEngine(adapter);
  const started = await engine.start(root, 'bench', 'bench');
  const startMs = now() - start;
  const session = engine.getSession(started.sessionId);
  const expandStart = now();
  for (const occurrence of [...session.occurrences].slice(1, 4)) {
    await engine.expand(started.sessionId, occurrence.id);
  }
  const expandMs = now() - expandStart;
  const after = engine.getSession(started.sessionId);
  const report = engine.diagnosticsReport();
  const memoryAfter = process.memoryUsage().heapUsed;

  const lifecycleHeapBefore = process.memoryUsage().heapUsed;
  const lifecycleStart = now();
  for (let cycle = 0; cycle < 5; cycle += 1) {
    const cycleSession = await engine.start(root, 'bench', 'bench');
    const cycleOccurrences = engine.getSession(cycleSession.sessionId).occurrences;
    for (const occurrence of [...cycleOccurrences].slice(1, 3)) {
      await engine.expand(cycleSession.sessionId, occurrence.id);
    }
    engine.disposeSession(cycleSession.sessionId);
  }
  const lifecycleMs = now() - lifecycleStart;
  const lifecycleHeapDelta = process.memoryUsage().heapUsed - lifecycleHeapBefore;

  console.log(
    JSON.stringify(
      {
        environment: { node: process.version, platform: process.platform },
        limits: CODE_FLOW_LIMITS,
        startMs: Number(startMs.toFixed(2)),
        expandMs: Number(expandMs.toFixed(2)),
        nodes: after.nodes.length,
        edges: after.edges.length,
        occurrences: after.occurrences.length,
        cache: report.caches,
        extensionHostHeapDeltaBytes: memoryAfter - memoryBefore,
        lifecycle: {
          cycles: 5,
          durationMs: Number(lifecycleMs.toFixed(2)),
          heapDeltaBytes: lifecycleHeapDelta,
        },
        providerMeasurement:
          'synthetic fake adapter; real provider timing is in Extension Host diagnostics',
      },
      null,
      2,
    ),
  );
  engine.dispose();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
