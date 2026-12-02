import type { CodeFlowPosition, CodeFlowRange, CodeFlowSymbolKind } from '../../shared/codeflow';
import type {
  LanguageProviderAdapter,
  ProviderCall,
  ProviderDocument,
  ProviderSymbol,
} from '../../application/codeflow/ports';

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
  executeImplementationProvider(uri: string, position: CodeFlowPosition): Promise<RawSymbol[]>;
  executeDocumentSymbolProvider(uri: string): Promise<RawSymbol[]>;
  executeWorkspaceSymbolProvider(query: string): Promise<RawSymbol[]>;
  openTextDocument(uri: string): Promise<RawDocument>;
  isDartDocument(uri: string): Promise<boolean>;
  openInEditor(uri: string, range: CodeFlowRange): Promise<void>;
  relativePath(uri: string): string;
  classify(uri: string): { external: boolean; sdk: boolean; generated: boolean };
}

export class DartLanguageProviderAdapter implements LanguageProviderAdapter {
  constructor(private readonly api: DartProviderApi) {}

  async isAvailable(): Promise<boolean> {
    return this.api.isDartExtensionAvailable();
  }

  async prepare(uri: string, position: CodeFlowPosition): Promise<ProviderSymbol[]> {
    const items = await this.api.prepareCallHierarchy(uri, position);
    return (items ?? []).map((item) => this.mapItem(item));
  }

  async outgoingCalls(symbol: ProviderSymbol): Promise<ProviderCall[]> {
    const item = symbol.handle ?? this.toItem(symbol);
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
    return [...merged.values()];
  }

  async implementations(uri: string, position: CodeFlowPosition): Promise<ProviderSymbol[]> {
    const results = await this.api.executeImplementationProvider(uri, position);
    return (results ?? []).map((item) => this.mapSymbol(item));
  }

  async documentSymbols(uri: string): Promise<ProviderSymbol[]> {
    const results = await this.api.executeDocumentSymbolProvider(uri);
    return (results ?? []).map((item) => this.mapSymbol(item));
  }

  async workspaceSymbols(query: string): Promise<ProviderSymbol[]> {
    const results = await this.api.executeWorkspaceSymbolProvider(query);
    return (results ?? []).map((item) => this.mapSymbol(item));
  }

  getDocument(uri: string): Promise<ProviderDocument> {
    return this.api.openTextDocument(uri);
  }

  isDartDocument(uri: string): Promise<boolean> {
    return this.api.isDartDocument(uri);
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
      uri: item.uri,
      relativePath: this.api.relativePath(item.uri),
      range: item.range,
      selectionRange: item.selectionRange,
      ...(item.detail ? { detail: item.detail } : {}),
      ...(item.detail && /abstract/i.test(item.detail) ? { abstract: true } : {}),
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
      uri: item.uri,
      relativePath: this.api.relativePath(item.uri),
      range: item.range,
      selectionRange: item.selectionRange,
      ...(item.detail ? { detail: item.detail } : {}),
      ...(item.detail && /abstract/i.test(item.detail) ? { abstract: true } : {}),
      ...classification,
    };
  }

  private toItem(symbol: ProviderSymbol): RawCallHierarchyItem {
    return {
      name: symbol.name,
      kind: rawSymbolKind(symbol.kind),
      ...(symbol.ownerName ? { detail: symbol.ownerName } : {}),
      uri: symbol.uri,
      range: symbol.range,
      selectionRange: symbol.selectionRange,
    };
  }
}

export function mapSymbolKind(kind: number, detail?: string): CodeFlowSymbolKind {
  switch (kind) {
    case 11:
      return 'function';
    case 5:
      return detail && /abstract/i.test(detail) ? 'abstractMethod' : 'method';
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
      return /abstract/i.test(detail ?? '') ? 'abstractMethod' : 'unknown';
  }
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
