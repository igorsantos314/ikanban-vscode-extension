import type {
  CodeFlowPosition,
  CodeFlowRange,
  CodeFlowSymbolKind,
} from '../../shared/codeflow';

export interface ProviderSymbol {
  name: string;
  qualifiedName: string;
  ownerName?: string;
  kind: CodeFlowSymbolKind;
  uri: string;
  relativePath: string;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  detail?: string;
  abstract?: boolean;
  external: boolean;
  sdk: boolean;
  generated: boolean;
  handle?: unknown;
}

export interface ProviderCall {
  symbol: ProviderSymbol;
  callSites: CodeFlowRange[];
}

export interface ProviderDocument {
  uri: string;
  languageId: string;
  version: number;
  lineCount: number;
  getText(range?: CodeFlowRange): string;
}

export interface LanguageProviderAdapter {
  isAvailable(): Promise<boolean>;
  prepare(uri: string, position: CodeFlowPosition): Promise<ProviderSymbol[]>;
  outgoingCalls(symbol: ProviderSymbol): Promise<ProviderCall[]>;
  implementations(uri: string, position: CodeFlowPosition): Promise<ProviderSymbol[]>;
  documentSymbols(uri: string): Promise<ProviderSymbol[]>;
  workspaceSymbols(query: string): Promise<ProviderSymbol[]>;
  getDocument(uri: string): Promise<ProviderDocument>;
  isDartDocument(uri: string): Promise<boolean>;
  openInEditor(uri: string, range: CodeFlowRange): Promise<void>;
  relativePath(uri: string): string;
}
