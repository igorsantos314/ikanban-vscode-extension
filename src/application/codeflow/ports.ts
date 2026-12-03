import type {
  CodeFlowLanguage,
  CodeFlowPosition,
  CodeFlowRange,
  CodeFlowSymbolKind,
} from '../../shared/codeflow';
import type { ProviderOutcome } from './providerOutcome';

export interface ProviderSymbol {
  name: string;
  qualifiedName: string;
  ownerName?: string;
  kind: CodeFlowSymbolKind;
  language?: CodeFlowLanguage;
  uri: string;
  relativePath: string;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  detail?: string;
  abstract?: boolean;
  locationOnly?: boolean;
  external: boolean;
  sdk: boolean;
  generated: boolean;
  handle?: unknown;
}

export interface ProviderCall {
  symbol: ProviderSymbol;
  callSites: CodeFlowRange[];
}

export interface ProviderReference {
  uri: string;
  range: CodeFlowRange;
  selectionRange: CodeFlowRange;
  language?: CodeFlowLanguage;
}

export interface ProviderDocument {
  uri: string;
  languageId: string;
  version: number;
  lineCount: number;
  getText(range?: CodeFlowRange): string;
}

export interface LanguageProviderAdapter {
  attachDiagnostics?(diagnostics: {
    record(event: {
      type: 'hierarchy.prepared' | 'symbols.received';
      resultCount?: number;
      operation?: string;
      message?: string;
    }): void;
  }): void;
  supportsLanguage(language: CodeFlowLanguage): boolean;
  languageForUri(uri: string): Promise<CodeFlowLanguage | undefined>;
  isSupportedDocument(uri: string): Promise<boolean>;
  isAvailable(): Promise<boolean>;
  prepare(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>>;
  outgoingCalls(symbol: ProviderSymbol): Promise<ProviderOutcome<ProviderCall[]>>;
  incomingCalls(symbol: ProviderSymbol): Promise<ProviderOutcome<ProviderCall[]>>;
  references(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderReference[]>>;
  implementations(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>>;
  documentSymbols(uri: string): Promise<ProviderOutcome<ProviderSymbol[]>>;
  workspaceSymbols(query: string): Promise<ProviderOutcome<ProviderSymbol[]>>;
  getDocument(uri: string): Promise<ProviderDocument>;
  openInEditor(uri: string, range: CodeFlowRange): Promise<void>;
  relativePath(uri: string): string;
}
