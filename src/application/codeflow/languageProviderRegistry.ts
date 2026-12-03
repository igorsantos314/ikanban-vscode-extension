import type { CodeFlowLanguage, CodeFlowPosition, CodeFlowRange } from '../../shared/codeflow';
import type {
  LanguageProviderAdapter,
  ProviderCall,
  ProviderDocument,
  ProviderReference,
  ProviderSymbol,
} from './ports';
import {
  providerArrayOutcome,
  providerUnavailable,
  type ProviderOutcome,
} from './providerOutcome';

/**
 * Routes language-provider operations to the adapter that owns the document
 * language. The Flow Engine and CodeFlowService stay language-independent.
 */
export class CompositeLanguageProviderAdapter implements LanguageProviderAdapter {
  constructor(private readonly adapters: readonly LanguageProviderAdapter[]) {}

  supportsLanguage(language: CodeFlowLanguage): boolean {
    return this.adapters.some((adapter) => adapter.supportsLanguage(language));
  }

  async languageForUri(uri: string): Promise<CodeFlowLanguage | undefined> {
    for (const adapter of this.adapters) {
      try {
        const language = await adapter.languageForUri(uri);
        if (language) {
          return language;
        }
      } catch {
        // Try the next provider; one missing provider must not disable another.
      }
    }
    return undefined;
  }

  async isSupportedDocument(uri: string): Promise<boolean> {
    return Boolean(await this.languageForUri(uri));
  }

  async isAvailable(): Promise<boolean> {
    for (const adapter of this.adapters) {
      if (await adapter.isAvailable()) {
        return true;
      }
    }
    return false;
  }

  async prepare(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const adapter = await this.adapterForUri(uri);
    if (!adapter) {
      return providerUnavailable(
        'Code Flow supports Dart, TypeScript, TSX, JavaScript and JSX files. This document language is not supported.',
      );
    }
    return adapter.prepare(uri, position);
  }

  async outgoingCalls(symbol: ProviderSymbol): Promise<ProviderOutcome<ProviderCall[]>> {
    const adapter = await this.adapterForLanguage(symbol.language, symbol.uri);
    if (!adapter) {
      return providerUnavailable(
        'No language provider is available for this symbol.',
      );
    }
    return adapter.outgoingCalls(symbol);
  }

  async incomingCalls(symbol: ProviderSymbol): Promise<ProviderOutcome<ProviderCall[]>> {
    const adapter = await this.adapterForLanguage(symbol.language, symbol.uri);
    if (!adapter) {
      return providerUnavailable(
        'No language provider is available for this symbol.',
      );
    }
    return adapter.incomingCalls(symbol);
  }

  async references(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderReference[]>> {
    const adapter = await this.adapterForUri(uri);
    if (!adapter) {
      return providerUnavailable(
        'No language provider is available for this document.',
      );
    }
    return adapter.references(uri, position);
  }

  async implementations(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const adapter = await this.adapterForUri(uri);
    if (!adapter) {
      return providerUnavailable(
        'No language provider is available for this document.',
      );
    }
    return adapter.implementations(uri, position);
  }

  async documentSymbols(uri: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const adapter = await this.adapterForUri(uri);
    if (!adapter) {
      return providerUnavailable(
        'No language provider is available for this document.',
      );
    }
    return adapter.documentSymbols(uri);
  }

  async workspaceSymbols(query: string): Promise<ProviderOutcome<ProviderSymbol[]>> {
    const values: ProviderSymbol[] = [];
    let partial = false;
    let message: string | undefined;
    let answered = false;
    for (const adapter of this.adapters) {
      try {
        const outcome = await adapter.workspaceSymbols(query);
        if (outcome.status === 'success' || outcome.status === 'empty' || outcome.status === 'partial') {
          answered = true;
          values.push(...(outcome.value ?? []));
          if (outcome.status === 'partial') {
            partial = true;
            message = outcome.message;
          }
        }
      } catch (error) {
        partial = true;
        message = error instanceof Error ? error.message : 'A language provider failed.';
      }
    }
    if (!answered) {
      return providerUnavailable('No language provider answered the symbol search.');
    }
    return providerArrayOutcome(values, {
      status: partial ? 'partial' : values.length > 0 ? 'success' : 'empty',
      ...(message ? { message } : {}),
    });
  }

  async getDocument(uri: string): Promise<ProviderDocument> {
    const adapter = await this.adapterForUri(uri);
    if (!adapter) {
      throw new Error('No language provider is available for this document.');
    }
    return adapter.getDocument(uri);
  }

  async openInEditor(uri: string, range: CodeFlowRange): Promise<void> {
    const adapter = (await this.adapterForUri(uri)) ?? this.adapters[0];
    if (!adapter) {
      throw new Error('No language provider is available for this document.');
    }
    return adapter.openInEditor(uri, range);
  }

  relativePath(uri: string): string {
    return this.adapters[0]?.relativePath(uri) ?? uri;
  }

  attachDiagnostics(diagnostics: Parameters<NonNullable<LanguageProviderAdapter['attachDiagnostics']>>[0]): void {
    for (const adapter of this.adapters) {
      adapter.attachDiagnostics?.(diagnostics);
    }
  }

  private async adapterForUri(uri: string): Promise<LanguageProviderAdapter | undefined> {
    const language = await this.languageForUri(uri);
    return language ? this.adapterForLanguage(language, uri) : undefined;
  }

  private async adapterForLanguage(
    language: CodeFlowLanguage | undefined,
    uri: string,
  ): Promise<LanguageProviderAdapter | undefined> {
    const resolved = language ?? (await this.languageForUri(uri));
    return resolved
      ? this.adapters.find((adapter) => adapter.supportsLanguage(resolved))
      : undefined;
  }
}
