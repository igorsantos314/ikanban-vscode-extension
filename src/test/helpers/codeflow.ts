import type {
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
  type ProviderOutcome,
} from '../../application/codeflow/providerOutcome';

export function range(
  startLine: number,
  startCharacter = 0,
  endLine = startLine,
  endCharacter = 20,
): CodeFlowRange {
  return { startLine, startCharacter, endLine, endCharacter };
}

export function symbol(
  overrides: Partial<ProviderSymbol> & { name?: string } = {},
): ProviderSymbol {
  const name = overrides.name ?? 'register';
  const uri = overrides.uri ?? 'file:///workspace/lib/payment.dart';
  return {
    name,
    qualifiedName: overrides.qualifiedName ?? `PaymentCubit.${name}`,
    ownerName: overrides.ownerName ?? 'PaymentCubit',
    kind: (overrides.kind ?? 'method') as CodeFlowSymbolKind,
    language: overrides.language ?? 'dart',
    uri,
    relativePath: overrides.relativePath ?? 'lib/payment.dart',
    range: overrides.range ?? range(10),
    selectionRange: overrides.selectionRange ?? range(10, 2, 10, 10),
    external: overrides.external ?? false,
    sdk: overrides.sdk ?? false,
    generated: overrides.generated ?? false,
    ...(overrides.abstract !== undefined ? { abstract: overrides.abstract } : {}),
    ...(overrides.detail ? { detail: overrides.detail } : {}),
    ...(overrides.handle ? { handle: overrides.handle } : {}),
  };
}

export function textDocument(
  uri = 'file:///workspace/lib/payment.dart',
  text = [
    'class PaymentCubit {',
    '  Future<void> registerPayment() async {',
    '    await useCase.call();',
    '  }',
    '}',
  ].join('\n'),
  version = 1,
): ProviderDocument {
  const lines = text.split('\n');
  return {
    uri,
    languageId: 'dart',
    version,
    lineCount: lines.length,
    getText: (target?: CodeFlowRange) => {
      if (!target) {
        return text;
      }
      const selected = lines.slice(target.startLine, target.endLine + 1);
      if (selected.length === 0) {
        return '';
      }
      selected[0] = selected[0]!.slice(target.startCharacter);
      const last = selected.length - 1;
      selected[last] = selected[last]!.slice(0, Math.max(0, target.endCharacter - (last === 0 ? target.startCharacter : 0)));
      return selected.join('\n');
    },
  };
}

export class FakeLanguageProviderAdapter implements LanguageProviderAdapter {
  prepareResults: ProviderSymbol[] = [];
  documentSymbolsResults: ProviderSymbol[] = [];
  implementationResults: ProviderSymbol[] = [];
  workspaceSymbolResults: ProviderSymbol[] = [];
  incomingResults: ProviderCall[] = [];
  referenceResults: ProviderReference[] = [];
  outgoing = new Map<string, ProviderCall[]>();
  documents = new Map<string, ProviderDocument>();
  prepareError: Error | undefined;
  outgoingError: Error | undefined;
  implementationError: Error | undefined;
  opened: Array<{ uri: string; range: CodeFlowRange }> = [];
  calls: string[] = [];
  available = true;

  constructor() {
    this.documents.set('file:///workspace/lib/payment.dart', textDocument());
  }

  supportsLanguage(): boolean {
    return true;
  }

  async languageForUri(uri: string): Promise<'dart' | undefined> {
    return uri.endsWith('.dart') ? 'dart' : undefined;
  }

  async isSupportedDocument(uri: string): Promise<boolean> {
    return uri.endsWith('.dart');
  }

  async isAvailable(): Promise<boolean> {
    return this.available;
  }

  async prepare(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    this.calls.push(`prepare:${uri}:${position.line}:${position.character}`);
    if (this.prepareError) {
      throw this.prepareError;
    }
    return providerArrayOutcome(this.prepareResults);
  }

  async outgoingCalls(
    symbolValue: ProviderSymbol,
  ): Promise<ProviderOutcome<ProviderCall[]>> {
    this.calls.push(`outgoing:${symbolValue.name}`);
    if (this.outgoingError) {
      throw this.outgoingError;
    }
    return providerArrayOutcome(this.outgoing.get(keyOf(symbolValue)) ?? []);
  }

  async incomingCalls(
    symbolValue: ProviderSymbol,
  ): Promise<ProviderOutcome<ProviderCall[]>> {
    this.calls.push(`incoming:${symbolValue.name}`);
    if (this.outgoingError) {
      throw this.outgoingError;
    }
    return providerArrayOutcome(this.incomingResults);
  }

  async references(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderReference[]>> {
    this.calls.push(`references:${uri}:${position.line}`);
    return providerArrayOutcome(this.referenceResults);
  }

  async implementations(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    this.calls.push(`implementations:${uri}:${position.line}`);
    if (this.implementationError) {
      throw this.implementationError;
    }
    return providerArrayOutcome(this.implementationResults);
  }

  async documentSymbols(uri: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    this.calls.push(`documentSymbols:${uri}`);
    return providerArrayOutcome(this.documentSymbolsResults);
  }

  async workspaceSymbols(query: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    this.calls.push(`search:${query}`);
    return providerArrayOutcome(this.workspaceSymbolResults);
  }

  async getDocument(uri: string): Promise<ProviderDocument> {
    this.calls.push(`document:${uri}`);
    const document = this.documents.get(uri);
    if (!document) {
      throw new Error(`No document: ${uri}`);
    }
    return document;
  }

  async openInEditor(uri: string, target: CodeFlowRange): Promise<void> {
    this.opened.push({ uri, range: target });
  }

  relativePath(uri: string): string {
    return uri.replace('file:///workspace/', '');
  }
}

export function keyOf(symbolValue: ProviderSymbol): string {
  return `${symbolValue.uri}|${symbolValue.kind}|${symbolValue.range.startLine}:${symbolValue.range.startCharacter}|${symbolValue.qualifiedName}`;
}
