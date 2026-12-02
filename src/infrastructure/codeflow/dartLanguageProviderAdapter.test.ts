import { describe, expect, it } from 'vitest';
import type { CodeFlowRange } from '../../shared/codeflow';
import {
  DartLanguageProviderAdapter,
  mapSymbolKind,
  rawSymbolKind,
  type DartProviderApi,
  type RawCallHierarchyItem,
  type RawDocument,
  type RawOutgoingCall,
  type RawSymbol,
} from './dartLanguageProviderAdapter';

const item = (name: string, line: number, kind = 5): RawCallHierarchyItem => ({
  name,
  kind,
  detail: 'PaymentCubit',
  uri: 'file:///workspace/lib/payment.dart',
  range: { startLine: line, startCharacter: 0, endLine: line + 2, endCharacter: 1 },
  selectionRange: { startLine: line, startCharacter: 2, endLine: line, endCharacter: 10 },
  handle: { raw: name },
});

class FakeApi implements DartProviderApi {
  prepareResult: RawCallHierarchyItem[] = [];
  outgoingResult: RawOutgoingCall[] = [];
  implementationResult: RawSymbol[] = [];
  documentResult: RawSymbol[] = [];
  searchResult: RawSymbol[] = [];
  opened: Array<{ uri: string; range: CodeFlowRange }> = [];
  outgoingInput: unknown;

  isDartExtensionAvailable(): boolean {
    return true;
  }

  async prepareCallHierarchy(): Promise<RawCallHierarchyItem[]> {
    return this.prepareResult;
  }

  async provideOutgoingCalls(value: unknown): Promise<RawOutgoingCall[]> {
    this.outgoingInput = value;
    return this.outgoingResult;
  }

  async executeImplementationProvider(): Promise<RawSymbol[]> {
    return this.implementationResult;
  }

  async executeDocumentSymbolProvider(): Promise<RawSymbol[]> {
    return this.documentResult;
  }

  async executeWorkspaceSymbolProvider(): Promise<RawSymbol[]> {
    return this.searchResult;
  }

  async openTextDocument(uri: string): Promise<RawDocument> {
    return {
      uri,
      languageId: 'dart',
      version: 1,
      lineCount: 10,
      getText: () => 'code',
    };
  }

  async isDartDocument(): Promise<boolean> {
    return true;
  }

  async openInEditor(uri: string, range: CodeFlowRange): Promise<void> {
    this.opened.push({ uri, range });
  }

  relativePath(uri: string): string {
    return uri.replace('file:///workspace/', '');
  }

  classify() {
    return { external: false, sdk: false, generated: false };
  }
}

describe('DartLanguageProviderAdapter', () => {
  it('reports Dart extension availability', async () => {
    const adapter = new DartLanguageProviderAdapter(new FakeApi());
    await expect(adapter.isAvailable()).resolves.toBe(true);
  });

  it('maps call-hierarchy items and preserves the provider handle', async () => {
    const api = new FakeApi();
    api.prepareResult = [item('registerPayment', 10)];
    const adapter = new DartLanguageProviderAdapter(api);

    const [result] = await adapter.prepare('file:///workspace/lib/payment.dart', {
      line: 10,
      character: 2,
    });

    expect(result?.name).toBe('registerPayment');
    expect(result?.qualifiedName).toBe('PaymentCubit.registerPayment');
    expect(result?.kind).toBe('method');
    expect(result?.handle).toEqual({ raw: 'registerPayment' });
  });

  it('merges outgoing calls to the same target and preserves all call sites', async () => {
    const api = new FakeApi();
    api.prepareResult = [item('registerPayment', 10)];
    const target = item('save', 30);
    api.outgoingResult = [
      { to: target, fromRanges: [range(11)] },
      { to: target, fromRanges: [range(12)] },
    ];
    const adapter = new DartLanguageProviderAdapter(api);
    const root = (
      await adapter.prepare('file:///workspace/lib/payment.dart', { line: 10, character: 2 })
    )[0]!;

    const calls = await adapter.outgoingCalls(root);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.callSites).toHaveLength(2);
    expect(api.outgoingInput).toEqual({ raw: 'registerPayment' });
  });

  it('reconstructs an item when no provider handle is available', async () => {
    const api = new FakeApi();
    const adapter = new DartLanguageProviderAdapter(api);
    const symbol = {
      name: 'save',
      qualifiedName: 'PaymentCubit.save',
      kind: 'method' as const,
      uri: 'file:///workspace/lib/payment.dart',
      relativePath: 'lib/payment.dart',
      range: range(30),
      selectionRange: range(30),
      external: false,
      sdk: false,
      generated: false,
    };

    await adapter.outgoingCalls(symbol);

    expect(api.outgoingInput).toMatchObject({ name: 'save', kind: 5 });
  });

  it('maps implementations and document symbols', async () => {
    const api = new FakeApi();
    api.implementationResult = [
      {
        name: 'PaymentRepositoryImpl',
        kind: 4,
        detail: 'PaymentRepositoryImpl',
        uri: 'file:///workspace/lib/payment_impl.dart',
        range: range(1),
        selectionRange: range(1),
      },
    ];
    api.documentResult = [
      {
        name: 'fields',
        kind: 7,
        containerName: 'PaymentCubit',
        uri: 'file:///workspace/lib/payment.dart',
        range: range(2),
        selectionRange: range(2),
      },
    ];
    const adapter = new DartLanguageProviderAdapter(api);

    const implementations = await adapter.implementations(
      'file:///workspace/lib/payment.dart',
      { line: 10, character: 2 },
    );
    const symbols = await adapter.documentSymbols('file:///workspace/lib/payment.dart');

    expect(implementations[0]?.ownerName).toBe('PaymentRepositoryImpl');
    expect(symbols[0]?.qualifiedName).toBe('PaymentCubit.fields');
  });

  it('maps workspace symbols and opens the editor', async () => {
    const api = new FakeApi();
    api.searchResult = [
      {
        name: 'register',
        kind: 5,
        containerName: 'PaymentCubit',
        uri: 'file:///workspace/lib/payment.dart',
        range: range(10),
        selectionRange: range(10),
      },
    ];
    const adapter = new DartLanguageProviderAdapter(api);

    const results = await adapter.workspaceSymbols('reg');
    await adapter.openInEditor('file:///workspace/lib/payment.dart', range(10));

    expect(results[0]?.relativePath).toBe('lib/payment.dart');
    expect(api.opened[0]?.uri).toBe('file:///workspace/lib/payment.dart');
  });

  it('maps symbol kinds and abstract details', () => {
    expect(mapSymbolKind(11)).toBe('function');
    expect(mapSymbolKind(8)).toBe('constructor');
    expect(mapSymbolKind(10)).toBe('interface');
    expect(mapSymbolKind(5, 'abstract class')).toBe('abstractMethod');
    expect(rawSymbolKind('interface')).toBe(10);
  });
});

function range(line: number): CodeFlowRange {
  return { startLine: line, startCharacter: 0, endLine: line, endCharacter: 20 };
}
