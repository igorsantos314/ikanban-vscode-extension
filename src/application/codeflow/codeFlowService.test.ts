import { describe, expect, it, vi } from 'vitest';
import { CodeFlowService } from './codeFlowService';
import { range, symbol, FakeLanguageProviderAdapter } from '../../test/helpers/codeflow';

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
  it('rejects a non-Dart document', async () => {
    const { service: flow, adapter } = service();
    vi.spyOn(adapter, 'isDartDocument').mockResolvedValue(false);
    await expect(flow.resolveEntry(uri, { line: 10, character: 4 })).rejects.toThrow(
      /Dart files only/i,
    );
  });

  it('reports Dart extension unavailability before asking for a symbol', async () => {
    const { service: flow, adapter } = service();
    adapter.available = false;
    await expect(flow.resolveEntry(uri, { line: 10, character: 4 })).rejects.toThrow(
      /Dart extension is unavailable/i,
    );
    expect(adapter.calls).toEqual([]);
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
        return [root];
      }
      return [];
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
});
