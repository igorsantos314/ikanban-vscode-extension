import type {
  CodeFlowLanguage,
  CodeFlowPosition,
  CodeFlowRange,
  CodeFlowSymbolKind,
} from '../../shared/codeflow';
import type {
  LanguageProviderAdapter,
  ProviderCall,
  ProviderDocument,
  ProviderReference,
  ProviderSymbol,
} from '../../application/codeflow/ports';
import {
  providerArrayOutcome,
  providerUnavailable,
  type ProviderOutcome,
} from '../../application/codeflow/providerOutcome';
import { CodeFlowUnresolvedError } from '../../domain/errors';
import type {
  RawCallHierarchyItem,
  RawDocument,
  RawIncomingCall,
  RawOutgoingCall,
  RawSymbol,
} from './dartLanguageProviderAdapter';
import type { CodeFlowUriClassification } from './classify';

export interface TypeScriptProviderApi {
  isTypeScriptFeaturesAvailable(): boolean;
  prepareCallHierarchy(uri: string, position: CodeFlowPosition): Promise<RawCallHierarchyItem[]>;
  provideOutgoingCalls(item: unknown): Promise<RawOutgoingCall[]>;
  provideIncomingCalls(item: unknown): Promise<RawIncomingCall[]>;
  executeImplementationProvider(uri: string, position: CodeFlowPosition): Promise<RawSymbol[]>;
  executeReferenceProvider(uri: string, position: CodeFlowPosition): Promise<RawSymbol[]>;
  executeDocumentSymbolProvider(uri: string): Promise<RawSymbol[]>;
  executeWorkspaceSymbolProvider(query: string): Promise<RawSymbol[]>;
  openTextDocument(uri: string): Promise<RawDocument>;
  openInEditor(uri: string, range: CodeFlowRange): Promise<void>;
  relativePath(uri: string): string;
  languageForUri(uri: string): Promise<CodeFlowLanguage | undefined>;
  isSupportedDocument(uri: string): Promise<boolean>;
  classify(uri: string, language: CodeFlowLanguage): CodeFlowUriClassification;
}

const TYPESCRIPT_LANGUAGES: readonly CodeFlowLanguage[] = [
  'typescript',
  'typescriptreact',
  'javascript',
  'javascriptreact',
];

export class TypeScriptLanguageProviderAdapter implements LanguageProviderAdapter {
  private diagnostics:
    | {
        record(event: {
          type: 'hierarchy.prepared' | 'symbols.received';
          resultCount?: number;
          operation?: string;
          message?: string;
        }): void;
      }
    | undefined;

  constructor(private readonly api: TypeScriptProviderApi) {}

  attachDiagnostics(diagnostics: NonNullable<TypeScriptLanguageProviderAdapter['diagnostics']>): void {
    this.diagnostics = diagnostics;
  }

  supportsLanguage(language: CodeFlowLanguage): boolean {
    return TYPESCRIPT_LANGUAGES.includes(language);
  }

  languageForUri(uri: string): Promise<CodeFlowLanguage | undefined> {
    return this.api.languageForUri(uri);
  }

  isSupportedDocument(uri: string): Promise<boolean> {
    return this.api.isSupportedDocument(uri);
  }

  async isAvailable(): Promise<boolean> {
    return this.api.isTypeScriptFeaturesAvailable();
  }

  async prepare(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    if (!this.api.isTypeScriptFeaturesAvailable()) {
      return providerUnavailable(
        'TypeScript and JavaScript language features are unavailable. Enable the built-in language features to explore these files.',
      );
    }
    const items = await this.api.prepareCallHierarchy(uri, position);
    const language = await this.languageOf(uri);
    this.diagnostics?.record({
      type: 'hierarchy.prepared',
      operation: 'prepare',
      resultCount: items.length,
    });
    return providerArrayOutcome(
      (items ?? []).map((item) => this.mapItem(item, language)),
    );
  }

  async outgoingCalls(symbol: ProviderSymbol): Promise<ProviderOutcome<ProviderCall[]>> {
    const item = symbol.handle ?? (await this.resolveHandle(symbol));
    if (!item) {
      throw new CodeFlowUnresolvedError(
        'The TypeScript/JavaScript provider could not prepare a call hierarchy for this symbol. Its source is still available.',
      );
    }
    const calls = await this.api.provideOutgoingCalls(item);
    const language = symbol.language ?? (await this.languageOf(symbol.uri));
    const merged = new Map<string, ProviderCall>();
    for (const call of calls ?? []) {
      const target = this.mapItem(call.to, language);
      const key = symbolKeyOf(target);
      const existing = merged.get(key);
      if (existing) {
        existing.callSites.push(...call.fromRanges);
      } else {
        merged.set(key, { symbol: target, callSites: [...call.fromRanges] });
      }
    }
    return providerArrayOutcome([...merged.values()]);
  }

  async incomingCalls(symbol: ProviderSymbol): Promise<ProviderOutcome<ProviderCall[]>> {
    const item = symbol.handle ?? (await this.resolveHandle(symbol));
    if (!item) {
      throw new CodeFlowUnresolvedError(
        'The TypeScript/JavaScript provider could not prepare incoming calls for this symbol.',
      );
    }
    const calls = await this.api.provideIncomingCalls(item);
    const language = symbol.language ?? (await this.languageOf(symbol.uri));
    const merged = new Map<string, ProviderCall>();
    for (const call of calls ?? []) {
      const caller = this.mapItem(call.from, language);
      const key = symbolKeyOf(caller);
      const existing = merged.get(key);
      if (existing) {
        existing.callSites.push(...call.fromRanges);
      } else {
        merged.set(key, { symbol: caller, callSites: [...call.fromRanges] });
      }
    }
    return providerArrayOutcome([...merged.values()]);
  }

  async references(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderReference[]>> {
    const language = await this.languageOf(uri);
    const results = await this.api.executeReferenceProvider(uri, position);
    return providerArrayOutcome(
      (results ?? []).map((result) => ({
        uri: result.uri,
        range: result.range,
        selectionRange: result.selectionRange,
        language,
      })),
    );
  }

  async implementations(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    if (!this.api.isTypeScriptFeaturesAvailable()) {
      return providerUnavailable(
        'TypeScript and JavaScript language features are unavailable. Enable them to resolve implementations.',
      );
    }
    const language = await this.languageOf(uri);
    const results = await this.api.executeImplementationProvider(uri, position);
    const documentSymbols = new Map<string, RawSymbol[]>();
    const implementations: ProviderSymbol[] = [];
    for (const result of results ?? []) {
      const prepared = await this.prepareAt(result.uri, result.selectionRange);
      if (prepared) {
        implementations.push(this.mapItem(prepared, language));
        continue;
      }
      let symbols = documentSymbols.get(result.uri);
      if (!symbols) {
        try {
          symbols = await this.api.executeDocumentSymbolProvider(result.uri);
        } catch {
          symbols = [];
        }
        documentSymbols.set(result.uri, symbols);
      }
      const declaration =
        findInnermostSymbol(symbols, result.range) ?? findNamedSymbol(symbols, result.name);
      implementations.push(
        declaration
          ? this.mapSymbol(declaration, language)
          : { ...this.mapSymbol(result, language), locationOnly: true },
      );
    }
    return providerArrayOutcome(implementations);
  }

  async documentSymbols(uri: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const language = await this.languageOf(uri);
    const results = await this.api.executeDocumentSymbolProvider(uri);
    this.diagnostics?.record({
      type: 'symbols.received',
      operation: 'documentSymbols',
      resultCount: results.length,
    });
    return providerArrayOutcome(
      (results ?? []).map((item) => this.mapSymbol(item, language)),
    );
  }

  async workspaceSymbols(query: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const results = await this.api.executeWorkspaceSymbolProvider(query);
    this.diagnostics?.record({
      type: 'symbols.received',
      operation: 'workspaceSymbols',
      resultCount: results.length,
    });
    const symbols: ProviderSymbol[] = [];
    for (const item of results ?? []) {
      symbols.push(this.mapSymbol(item, await this.languageOf(item.uri)));
    }
    return providerArrayOutcome(symbols);
  }

  getDocument(uri: string): Promise<ProviderDocument> {
    return this.api.openTextDocument(uri);
  }

  openInEditor(uri: string, range: CodeFlowRange): Promise<void> {
    return this.api.openInEditor(uri, range);
  }

  relativePath(uri: string): string {
    return this.api.relativePath(uri);
  }

  private async languageOf(uri: string): Promise<CodeFlowLanguage | undefined> {
    return this.api.languageForUri(uri);
  }

  private mapItem(
    item: RawCallHierarchyItem,
    language: CodeFlowLanguage | undefined,
  ): ProviderSymbol {
    const classification = this.api.classify(item.uri, language ?? 'typescript');
    return {
      name: item.name,
      qualifiedName: item.detail ? `${item.detail}.${item.name}` : item.name,
      ...(item.detail ? { ownerName: item.detail } : {}),
      kind: mapTypeScriptSymbolKind(item.kind, item.detail),
      language,
      uri: item.uri,
      relativePath: this.api.relativePath(item.uri),
      range: item.range,
      selectionRange: item.selectionRange,
      ...(item.detail ? { detail: item.detail } : {}),
      ...(item.detail && isAbstractDetail(item.detail) ? { abstract: true } : {}),
      ...classification,
      handle: item.handle ?? item,
    };
  }

  private mapSymbol(
    item: RawSymbol,
    language: CodeFlowLanguage | undefined,
  ): ProviderSymbol {
    const classification = this.api.classify(item.uri, language ?? 'typescript');
    return {
      name: item.name,
      qualifiedName: item.containerName
        ? `${item.containerName}.${item.name}`
        : item.detail
          ? `${item.detail}.${item.name}`
          : item.name,
      ...(item.containerName ?? item.detail
        ? { ownerName: item.containerName ?? item.detail }
        : {}),
      kind: mapTypeScriptSymbolKind(item.kind, item.detail),
      language,
      uri: item.uri,
      relativePath: this.api.relativePath(item.uri),
      range: item.range,
      selectionRange: item.selectionRange,
      ...(item.detail ? { detail: item.detail } : {}),
      ...(item.detail && isAbstractDetail(item.detail) ? { abstract: true } : {}),
      ...classification,
    };
  }

  private async resolveHandle(symbol: ProviderSymbol): Promise<unknown | undefined> {
    const prepared = await this.prepareAt(symbol.uri, symbol.selectionRange);
    return prepared?.handle ?? prepared;
  }

  private async prepareAt(
    uri: string,
    position: CodeFlowRange | CodeFlowPosition,
  ): Promise<RawCallHierarchyItem | undefined> {
    const target = 'startLine' in position
      ? { line: position.startLine, character: position.startCharacter }
      : position;
    try {
      const items = await this.api.prepareCallHierarchy(uri, target);
      return items?.[0];
    } catch {
      return undefined;
    }
  }
}

export function mapTypeScriptSymbolKind(
  kind: number,
  detail?: string,
): CodeFlowSymbolKind {
  switch (kind) {
    case 11:
      return 'function';
    case 5:
      return detail && isAbstractDetail(detail) ? 'abstractMethod' : 'method';
    case 8:
      return 'constructor';
    case 10:
      return 'interface';
    case 4:
      return 'class';
    case 6:
      return 'property';
    case 7:
      return 'field';
    case 12:
    case 13:
      return 'unknown';
    default:
      return detail && isAbstractDetail(detail) ? 'abstractMethod' : 'unknown';
  }
}

function isAbstractDetail(detail: string): boolean {
  return /^\s*abstract\b/i.test(detail.trim());
}

function findInnermostSymbol(
  symbols: readonly RawSymbol[],
  range: CodeFlowRange,
): RawSymbol | undefined {
  let best: RawSymbol | undefined;
  for (const symbol of symbols) {
    if (!rangeContains(symbol.range, range)) {
      continue;
    }
    if (!best || rangeContains(best.range, symbol.range)) {
      best = symbol;
    }
  }
  return best;
}

function findNamedSymbol(
  symbols: readonly RawSymbol[],
  name: string,
): RawSymbol | undefined {
  return symbols.find((symbol) => symbol.name === name);
}

function rangeContains(outer: CodeFlowRange, inner: CodeFlowRange): boolean {
  const afterStart =
    inner.startLine > outer.startLine ||
    (inner.startLine === outer.startLine && inner.startCharacter >= outer.startCharacter);
  const beforeEnd =
    inner.endLine < outer.endLine ||
    (inner.endLine === outer.endLine && inner.endCharacter <= outer.endCharacter);
  return afterStart && beforeEnd;
}

function symbolKeyOf(symbol: ProviderSymbol): string {
  return `${symbol.uri}|${symbol.kind}|${symbol.range.startLine}:${symbol.range.startCharacter}|${symbol.qualifiedName}`;
}
