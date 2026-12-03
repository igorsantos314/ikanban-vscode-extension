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

export interface RawCallHierarchyItem {
  name: string;
  kind: number;
  detail?: string;
  uri: string;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  handle?: unknown;
}

export interface RawOutgoingCall {
  to: RawCallHierarchyItem;
  fromRanges: CodeFlowRange[];
}

export interface RawIncomingCall {
  from: RawCallHierarchyItem;
  fromRanges: CodeFlowRange[];
}

export interface RawSymbol {
  name: string;
  kind: number;
  detail?: string;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  uri: string;
  containerName?: string;
}

export interface RawDocument {
  uri: string;
  languageId: string;
  version: number;
  lineCount: number;
  getText(range?: CodeFlowRange): string;
}

export interface DartProviderApi {
  isDartExtensionAvailable(): boolean;
  prepareCallHierarchy(uri: string, position: CodeFlowPosition): Promise<RawCallHierarchyItem[]>;
  provideOutgoingCalls(item: unknown): Promise<RawOutgoingCall[]>;
  provideIncomingCalls(item: unknown): Promise<RawIncomingCall[]>;
  executeImplementationProvider(uri: string, position: CodeFlowPosition): Promise<RawSymbol[]>;
  executeReferenceProvider(uri: string, position: CodeFlowPosition): Promise<RawSymbol[]>;
  executeDocumentSymbolProvider(uri: string): Promise<RawSymbol[]>;
  executeWorkspaceSymbolProvider(query: string): Promise<RawSymbol[]>;
  openTextDocument(uri: string): Promise<RawDocument>;
  isDartDocument(uri: string): Promise<boolean>;
  openInEditor(uri: string, range: CodeFlowRange): Promise<void>;
  relativePath(uri: string): string;
  classify(uri: string): { external: boolean; sdk: boolean; generated: boolean };
}

export class DartLanguageProviderAdapter implements LanguageProviderAdapter {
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

  constructor(private readonly api: DartProviderApi) {}

  attachDiagnostics(diagnostics: NonNullable<DartLanguageProviderAdapter['diagnostics']>): void {
    this.diagnostics = diagnostics;
  }

  supportsLanguage(language: CodeFlowLanguage): boolean {
    return language === 'dart';
  }

  async languageForUri(uri: string): Promise<CodeFlowLanguage | undefined> {
    return (await this.api.isDartDocument(uri)) ? 'dart' : undefined;
  }

  async isSupportedDocument(uri: string): Promise<boolean> {
    return this.api.isDartDocument(uri);
  }

  async isAvailable(): Promise<boolean> {
    return this.api.isDartExtensionAvailable();
  }

  async prepare(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    if (!this.api.isDartExtensionAvailable()) {
      return providerUnavailable(
        'The Dart extension is unavailable. Install it to explore Dart files.',
      );
    }
    const items = await this.api.prepareCallHierarchy(uri, position);
    this.diagnostics?.record({
      type: 'hierarchy.prepared',
      operation: 'prepare',
      resultCount: items.length,
    });
    return providerArrayOutcome((items ?? []).map((item) => this.mapItem(item)));
  }

  async outgoingCalls(symbol: ProviderSymbol): Promise<ProviderOutcome<ProviderCall[]>> {
    const item = symbol.handle ?? (await this.resolveHandle(symbol));
    if (!item) {
      throw new CodeFlowUnresolvedError(
        'The Dart provider could not prepare a call hierarchy for this symbol. Its source is still available.',
      );
    }
    const calls = await this.api.provideOutgoingCalls(item);
    const merged = new Map<string, ProviderCall>();
    for (const call of calls ?? []) {
      const target = this.mapItem(call.to);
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
        'The Dart provider could not prepare incoming calls for this symbol.',
      );
    }
    const calls = await this.api.provideIncomingCalls(item);
    const merged = new Map<string, ProviderCall>();
    for (const call of calls ?? []) {
      const caller = this.mapItem(call.from);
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
    const results = await this.api.executeReferenceProvider(uri, position);
    return providerArrayOutcome(
      (results ?? []).map((result) => ({
        uri: result.uri,
        range: result.range,
        selectionRange: result.selectionRange,
        language: 'dart' as const,
      })),
    );
  }

  async implementations(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    if (!this.api.isDartExtensionAvailable()) {
      return providerUnavailable(
        'The Dart extension is unavailable. Install it to resolve Dart implementations.',
      );
    }
    const results = await this.api.executeImplementationProvider(uri, position);
    const documentSymbols = new Map<string, RawSymbol[]>();
    const implementations: ProviderSymbol[] = [];
    for (const result of results ?? []) {
      const prepared = await this.prepareAt(result.uri, result.selectionRange);
      if (prepared) {
        implementations.push(this.mapItem(prepared));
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
      const declaration = findInnermostSymbol(symbols, result.range) ?? findNamedSymbol(symbols, result.name);
      implementations.push(
        declaration
          ? this.mapSymbol(declaration)
          : { ...this.mapSymbol(result), locationOnly: true },
      );
    }
    return providerArrayOutcome(implementations);
  }

  async documentSymbols(uri: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const results = await this.api.executeDocumentSymbolProvider(uri);
    this.diagnostics?.record({
      type: 'symbols.received',
      operation: 'documentSymbols',
      resultCount: results.length,
    });
    return providerArrayOutcome((results ?? []).map((item) => this.mapSymbol(item)));
  }

  async workspaceSymbols(query: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const results = await this.api.executeWorkspaceSymbolProvider(query);
    this.diagnostics?.record({
      type: 'symbols.received',
      operation: 'workspaceSymbols',
      resultCount: results.length,
    });
    return providerArrayOutcome((results ?? []).map((item) => this.mapSymbol(item)));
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

  private mapItem(item: RawCallHierarchyItem): ProviderSymbol {
    const classification = this.api.classify(item.uri);
    return {
      name: item.name,
      qualifiedName: item.detail ? `${item.detail}.${item.name}` : item.name,
      ...(item.detail ? { ownerName: item.detail } : {}),
      kind: mapSymbolKind(item.kind, item.detail),
      language: 'dart',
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

  private mapSymbol(item: RawSymbol): ProviderSymbol {
    const classification = this.api.classify(item.uri);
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
      kind: mapSymbolKind(item.kind, item.detail),
      language: 'dart',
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

export function mapSymbolKind(kind: number, detail?: string): CodeFlowSymbolKind {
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

export function rawSymbolKind(kind: CodeFlowSymbolKind): number {
  switch (kind) {
    case 'function':
      return 11;
    case 'method':
    case 'abstractMethod':
      return 5;
    case 'constructor':
      return 8;
    case 'interface':
      return 10;
    case 'class':
      return 4;
    case 'property':
      return 6;
    case 'field':
      return 7;
    default:
      return 0;
  }
}

function symbolKeyOf(symbol: ProviderSymbol): string {
  return `${symbol.uri}|${symbol.kind}|${symbol.range.startLine}:${symbol.range.startCharacter}|${symbol.qualifiedName}`;
}
