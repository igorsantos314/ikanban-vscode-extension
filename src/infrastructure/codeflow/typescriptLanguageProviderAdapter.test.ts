import { describe, expect, it } from 'vitest';
import type { CodeFlowLanguage, CodeFlowRange } from '../../shared/codeflow';
import { unwrapProviderOutcome } from '../../application/codeflow/providerOutcome';
import {
  TypeScriptLanguageProviderAdapter,
  mapTypeScriptSymbolKind,
  type TypeScriptProviderApi,
} from './typescriptLanguageProviderAdapter';
import type {
  RawCallHierarchyItem,
  RawDocument,
  RawIncomingCall,
  RawOutgoingCall,
  RawSymbol,
} from './dartLanguageProviderAdapter';

const uri = 'file:///workspace/ts-fastify/src/payment.controller.ts';

function item(name: string, line: number, kind = 5, detail = 'PaymentController'): RawCallHierarchyItem {
  return {
    name,
    kind,
    detail,
    uri,
    range: { startLine: line, startCharacter: 0, endLine: line + 3, endCharacter: 1 },
    selectionRange: { startLine: line, startCharacter: 2, endLine: line, endCharacter: 10 },
    handle: { raw: name },
  };
}

function range(line: number): CodeFlowRange {
  return { startLine: line, startCharacter: 0, endLine: line, endCharacter: 20 };
}

class FakeApi implements TypeScriptProviderApi {
  available = true;
  language: CodeFlowLanguage | undefined = 'typescript';
  prepareResult: RawCallHierarchyItem[] = [];
  outgoingResult: RawOutgoingCall[] = [];
  implementationResult: RawSymbol[] = [];
  documentResult: RawSymbol[] = [];
  searchResult: RawSymbol[] = [];
  outgoingInput: unknown;

  isTypeScriptFeaturesAvailable(): boolean {
    return this.available;
  }

  async prepareCallHierarchy(): Promise<RawCallHierarchyItem[]> {
    return this.prepareResult;
  }

  async provideOutgoingCalls(value: unknown): Promise<RawOutgoingCall[]> {
    this.outgoingInput = value;
    return this.outgoingResult;
  }

  async provideIncomingCalls(): Promise<RawIncomingCall[]> {
    return [];
  }

  async executeImplementationProvider(): Promise<RawSymbol[]> {
    return this.implementationResult;
  }

  async executeReferenceProvider(): Promise<RawSymbol[]> {
    return [];
  }

  async executeDocumentSymbolProvider(): Promise<RawSymbol[]> {
    return this.documentResult;
  }

  async executeWorkspaceSymbolProvider(): Promise<RawSymbol[]> {
    return this.searchResult;
  }

  async openTextDocument(value: string): Promise<RawDocument> {
    return {
      uri: value,
      languageId: 'typescript',
      version: 1,
      lineCount: 20,
      getText: () => 'const value = 1;',
    };
  }

  async languageForUri(): Promise<CodeFlowLanguage | undefined> {
    return this.language;
  }

  async isSupportedDocument(): Promise<boolean> {
    return Boolean(this.language);
  }

  async openInEditor(): Promise<void> {}

  relativePath(value: string): string {
    return value.replace('file:///workspace/', '');
  }

  classify() {
    return { external: false, sdk: false, generated: false };
  }
}

describe('TypeScriptLanguageProviderAdapter', () => {
  it('supports the TypeScript and JavaScript language family', () => {
    const adapter = new TypeScriptLanguageProviderAdapter(new FakeApi());
    expect(adapter.supportsLanguage('typescript')).toBe(true);
    expect(adapter.supportsLanguage('typescriptreact')).toBe(true);
    expect(adapter.supportsLanguage('javascript')).toBe(true);
    expect(adapter.supportsLanguage('javascriptreact')).toBe(true);
    expect(adapter.supportsLanguage('dart')).toBe(false);
  });

  it('maps a call-hierarchy item, language and native handle', async () => {
    const api = new FakeApi();
    api.prepareResult = [item('registerPayment', 10)];
    const adapter = new TypeScriptLanguageProviderAdapter(api);

    const [result] = unwrapProviderOutcome(
      await adapter.prepare(uri, { line: 10, character: 2 }),
      'prepare',
    ).value;

    expect(result?.name).toBe('registerPayment');
    expect(result?.qualifiedName).toBe('PaymentController.registerPayment');
    expect(result?.language).toBe('typescript');
    expect(result?.kind).toBe('method');
    expect(result?.handle).toEqual({ raw: 'registerPayment' });
  });

  it('maps arrow functions assigned to variables without inventing a function kind', () => {
    expect(mapTypeScriptSymbolKind(12, 'const create = () => {}')).toBe('unknown');
    expect(mapTypeScriptSymbolKind(13, 'const create = () => {}')).toBe('unknown');
    expect(mapTypeScriptSymbolKind(11)).toBe('function');
    expect(mapTypeScriptSymbolKind(10)).toBe('interface');
  });

  it('uses a native handle for outgoing calls and merges repeated call sites', async () => {
    const api = new FakeApi();
    api.prepareResult = [item('registerPayment', 10)];
    api.outgoingResult = [
      { to: item('execute', 20, 5, 'RegisterPaymentUseCase'), fromRanges: [range(11)] },
      { to: item('execute', 20, 5, 'RegisterPaymentUseCase'), fromRanges: [range(12)] },
    ];
    const adapter = new TypeScriptLanguageProviderAdapter(api);
    const root = unwrapProviderOutcome(
      await adapter.prepare(uri, { line: 10, character: 2 }),
      'prepare',
    ).value[0]!;

    const calls = unwrapProviderOutcome(await adapter.outgoingCalls(root), 'calls').value;

    expect(calls).toHaveLength(1);
    expect(calls[0]?.callSites).toHaveLength(2);
    expect(api.outgoingInput).toEqual({ raw: 'registerPayment' });
  });

  it('resolves an implementation with document symbols when prepare fails', async () => {
    const api = new FakeApi();
    api.implementationResult = [
      {
        name: 'payment_repository_impl',
        kind: 0,
        uri: 'file:///workspace/ts-fastify/src/payment.repository.impl.ts',
        range: range(10),
        selectionRange: range(10),
      },
    ];
    api.documentResult = [
      {
        name: 'register',
        kind: 5,
        containerName: 'PaymentRepositoryImpl',
        uri: 'file:///workspace/ts-fastify/src/payment.repository.impl.ts',
        range: { startLine: 8, startCharacter: 0, endLine: 15, endCharacter: 1 },
        selectionRange: { startLine: 10, startCharacter: 2, endLine: 10, endCharacter: 10 },
      },
    ];
    const adapter = new TypeScriptLanguageProviderAdapter(api);

    const [candidate] = unwrapProviderOutcome(
      await adapter.implementations(uri, { line: 5, character: 2 }),
      'implementations',
    ).value;

    expect(candidate?.ownerName).toBe('PaymentRepositoryImpl');
    expect(candidate?.kind).toBe('method');
    expect(candidate?.range.startLine).toBe(8);
  });

  it('marks an unresolved implementation as location-only', async () => {
    const api = new FakeApi();
    api.implementationResult = [
      {
        name: 'payment_repository_impl',
        kind: 0,
        uri: 'file:///workspace/ts-fastify/src/payment.repository.impl.ts',
        range: range(10),
        selectionRange: range(10),
      },
    ];
    const adapter = new TypeScriptLanguageProviderAdapter(api);

    const [candidate] = unwrapProviderOutcome(
      await adapter.implementations(uri, { line: 5, character: 2 }),
      'implementations',
    ).value;
    expect(candidate?.locationOnly).toBe(true);
    expect(candidate?.kind).toBe('unknown');
  });

  it('reports unavailable when TypeScript features are disabled', async () => {
    const api = new FakeApi();
    api.available = false;
    const adapter = new TypeScriptLanguageProviderAdapter(api);

    const outcome = await adapter.prepare(uri, { line: 1, character: 1 });

    expect(outcome.status).toBe('unavailable');
    expect(outcome.message).toMatch(/TypeScript and JavaScript language features are unavailable/);
  });

  it('reports an empty provider result distinctly from unsupported', async () => {
    const api = new FakeApi();
    const adapter = new TypeScriptLanguageProviderAdapter(api);

    const outcome = await adapter.documentSymbols(uri);

    expect(outcome.status).toBe('empty');
    expect(outcome.value).toEqual([]);
  });
});
