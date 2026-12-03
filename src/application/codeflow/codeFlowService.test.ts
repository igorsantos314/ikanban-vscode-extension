import { describe, expect, it, vi } from 'vitest';
import { CodeFlowService } from './codeFlowService';
import {
  FakeLanguageProviderAdapter,
  range,
  symbol,
  textDocument,
} from '../../test/helpers/codeflow';

const uri = 'file:///workspace/lib/payment.dart';
const root = symbol({
  name: 'registerPayment',
  qualifiedName: 'PaymentCubit.registerPayment',
  range: range(10, 0, 18, 1),
  selectionRange: range(10, 2, 10, 16),
});

function service(adapter = new FakeLanguageProviderAdapter()) {
  return { adapter, service: new CodeFlowService(adapter, 'Workspace') };
}

describe('CodeFlowService entry resolution', () => {
  it('rejects an unsupported document language', async () => {
    const { service: flow, adapter } = service();
    vi.spyOn(adapter, 'languageForUri').mockResolvedValue(undefined);
    await expect(flow.resolveEntry(uri, { line: 10, character: 4 })).rejects.toThrow(
      /supports Dart, TypeScript, TSX, JavaScript and JSX/i,
    );
  });

  it('reports provider unavailability with the provider message', async () => {
    const { service: flow, adapter } = service();
    vi.spyOn(adapter, 'prepare').mockResolvedValue({
      status: 'unavailable',
      message: 'The Dart extension is unavailable.',
    });
    await expect(flow.resolveEntry(uri, { line: 10, character: 4 })).rejects.toThrow(
      /Dart extension is unavailable/i,
    );
  });

  it('returns a direct call-hierarchy item from the cursor', async () => {
    const { service: flow, adapter } = service();
    adapter.prepareResults = [root];
    const result = await flow.resolveEntry(uri, { line: 10, character: 4 });
    expect(result[0]?.name).toBe('registerPayment');
  });

  it('falls back to the enclosing declaration and retries at its selection range', async () => {
    const { service: flow, adapter } = service();
    adapter.prepareResults = [];
    adapter.documentSymbolsResults = [root];
    const prepare = vi.spyOn(adapter, 'prepare').mockImplementation(async (_uri, position) => {
      if (
        position.line === root.selectionRange.startLine &&
        position.character === root.selectionRange.startCharacter
      ) {
        return { status: 'success', value: [root] };
      }
      return { status: 'empty', value: [] };
    });

    const result = await flow.resolveEntry(uri, { line: 12, character: 8 });

    expect(result[0]?.name).toBe('registerPayment');
    expect(prepare).toHaveBeenLastCalledWith(uri, {
      line: 10,
      character: 2,
    });
  });

  it('explains when the cursor is outside a function or method', async () => {
    const { service: flow, adapter } = service();
    adapter.prepareResults = [];
    adapter.documentSymbolsResults = [];
    await expect(flow.resolveEntry(uri, { line: 3, character: 0 })).rejects.toThrow(
      /inside a Dart function or method/i,
    );
  });

  it('explains when the provider has the enclosing symbol but no hierarchy', async () => {
    const { service: flow, adapter } = service();
    adapter.prepareResults = [];
    adapter.documentSymbolsResults = [root];
    await expect(flow.resolveEntry(uri, { line: 12, character: 8 })).rejects.toThrow(
      /no call hierarchy/i,
    );
  });

  it('reports provider failure at the cursor without leaking a raw error', async () => {
    const { service: flow, adapter } = service();
    adapter.prepareError = new Error('provider crashed');
    await expect(flow.resolveEntry(uri, { line: 10, character: 4 })).rejects.toThrow(
      /Dart analysis could not resolve/i,
    );
  });

  it('returns a nested document-symbol list with parent and depth', async () => {
    const { service: flow, adapter } = service();
    adapter.documentSymbolsResults = [
      symbol({
        name: 'PaymentCubit',
        qualifiedName: 'PaymentCubit',
        kind: 'class',
        range: range(0, 0, 40, 1),
        selectionRange: range(0, 6, 0, 18),
      }),
      symbol({
        name: 'registerPayment',
        qualifiedName: 'PaymentCubit.registerPayment',
        ownerName: 'PaymentCubit',
        range: range(4, 2, 8, 3),
        selectionRange: range(4, 15, 4, 30),
      }),
    ];

    const response = await flow.documentSymbols(uri);

    expect(response.language).toBe('dart');
    expect(response.symbols).toHaveLength(2);
    const method = response.symbols.find((entry) => entry.name === 'registerPayment');
    expect(method?.depth).toBe(1);
    expect(method?.parentId).toBe(response.symbols[0]?.id);
    expect(method?.callHierarchy).toBe('unknown');
  });

  it('previews a symbol source without creating a session', async () => {
    const { service: flow, adapter } = service();
    adapter.documents.set(
      uri,
      textDocument(uri, ['Future<void> register() {', '  return;', '}'].join('\n')),
    );

    const source = await flow.previewSource(
      uri,
      range(0, 0, 2, 1),
      range(0, 15, 0, 23),
    );

    expect(source.unavailable).toBeUndefined();
    expect(source.text).toContain('Future<void> register()');
    expect(flow.activeSessionId).toBeUndefined();
  });

  it('returns incoming callers at a location without a flow session', async () => {
    const { service: flow, adapter } = service();
    adapter.prepareResults = [root];
    adapter.incomingResults = [
      {
        symbol: symbol({
          name: 'caller',
          qualifiedName: 'Caller.caller',
          range: range(30),
          selectionRange: range(30, 2, 30, 8),
        }),
        callSites: [range(12)],
      },
    ];

    const response = await flow.findCallersAt(uri, { line: 10, character: 4 });

    expect(response.callers).toHaveLength(1);
    expect(response.callers[0]?.node.name).toBe('caller');
    expect(response.callers[0]?.callSites).toHaveLength(1);
    expect(flow.activeSessionId).toBeUndefined();
  });

  it('returns references as locations without call edges', async () => {
    const { service: flow, adapter } = service();
    adapter.referenceResults = [
      {
        uri,
        range: range(12),
        selectionRange: range(12, 2, 12, 10),
        language: 'dart',
      },
    ];

    const response = await flow.findReferences(uri, { line: 10, character: 4 });

    expect(response.references).toHaveLength(1);
    expect(response.references[0]?.relativePath).toBe('lib/payment.dart');
  });
});
