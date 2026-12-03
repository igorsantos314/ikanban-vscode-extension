import { describe, expect, it, vi } from 'vitest';
import type { CodeFlowLanguage } from '../../shared/codeflow';
import type {
  LanguageProviderAdapter,
  ProviderDocument,
  ProviderSymbol,
} from './ports';
import { providerArrayOutcome, type ProviderOutcome } from './providerOutcome';
import { CompositeLanguageProviderAdapter } from './languageProviderRegistry';
import { symbol, range } from '../../test/helpers/codeflow';

function adapterFor(language: CodeFlowLanguage): LanguageProviderAdapter {
  const value = symbol({
    name: `${language}Fn`,
    qualifiedName: `${language}.fn`,
    uri: `file:///workspace/${language}.ts`,
    language,
    range: range(1),
  });
  const document: ProviderDocument = {
    uri: value.uri,
    languageId: language,
    version: 1,
    lineCount: 5,
    getText: () => 'code',
  };
  return {
    supportsLanguage: (candidate) => candidate === language,
    languageForUri: async (uri) => (uri.includes(language) ? language : undefined),
    isSupportedDocument: async (uri) => uri.includes(language),
    isAvailable: async () => true,
    prepare: vi.fn(async () => providerArrayOutcome([value])),
    outgoingCalls: vi.fn(async () => providerArrayOutcome([])),
    incomingCalls: vi.fn(async () => providerArrayOutcome([])),
    references: vi.fn(async () => providerArrayOutcome([])),
    implementations: vi.fn(async () => providerArrayOutcome([value])),
    documentSymbols: vi.fn(async () => providerArrayOutcome([value])),
    workspaceSymbols: vi.fn(async () => providerArrayOutcome([value])),
    getDocument: async () => document,
    openInEditor: async () => undefined,
    relativePath: (uri) => uri,
  };
}

describe('CompositeLanguageProviderAdapter', () => {
  it('routes prepare and symbol operations by document language', async () => {
    const dart = adapterFor('dart');
    const typescript = adapterFor('typescript');
    const registry = new CompositeLanguageProviderAdapter([dart, typescript]);

    const prepared = await registry.prepare('file:///workspace/typescript.ts', {
      line: 1,
      character: 1,
    });
    const symbols = await registry.documentSymbols('file:///workspace/dart.dart');

    expect(prepared.status).toBe('success');
    expect(prepared.value?.[0]?.name).toBe('typescriptFn');
    expect(symbols.value?.[0]?.name).toBe('dartFn');
    expect(dart.documentSymbols).toHaveBeenCalledOnce();
    expect(typescript.documentSymbols).not.toHaveBeenCalled();
  });

  it('routes outgoing calls using the symbol language', async () => {
    const dart = adapterFor('dart');
    const typescript = adapterFor('typescript');
    const registry = new CompositeLanguageProviderAdapter([dart, typescript]);
    const symbolValue = symbol({
      name: 'fn',
      qualifiedName: 'TypeScript.fn',
      uri: 'file:///workspace/typescript.ts',
      language: 'typescript',
    });

    await registry.outgoingCalls(symbolValue);

    expect(typescript.outgoingCalls).toHaveBeenCalledOnce();
    expect(dart.outgoingCalls).not.toHaveBeenCalled();
  });

  it('returns an explicit unavailable outcome for unsupported documents', async () => {
    const registry = new CompositeLanguageProviderAdapter([adapterFor('dart')]);
    const outcome = await registry.prepare('file:///workspace/readme.md', {
      line: 1,
      character: 1,
    });
    expect(outcome.status).toBe('unavailable');
    expect(outcome.message).toMatch(/not supported/);
  });

  it('merges workspace symbol results from every language provider', async () => {
    const registry = new CompositeLanguageProviderAdapter([
      adapterFor('dart'),
      adapterFor('typescript'),
    ]);
    const result: ProviderOutcome<ProviderSymbol[]> =
      await registry.workspaceSymbols('fn');
    expect(result.status).toBe('success');
    expect(result.value?.map((entry) => entry.language).sort()).toEqual([
      'dart',
      'typescript',
    ]);
  });
});
