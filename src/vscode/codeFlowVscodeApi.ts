import {
  Position,
  Range,
  Selection,
  Uri,
  commands,
  extensions,
  window,
  workspace,
  type CallHierarchyItem,
  type DocumentSymbol,
  type Location,
  type LocationLink,
  type SymbolInformation,
} from 'vscode';
import type { CodeFlowPosition, CodeFlowRange } from '../shared/codeflow';
import type {
  DartProviderApi,
  RawCallHierarchyItem,
  RawDocument,
  RawIncomingCall,
  RawOutgoingCall,
  RawSymbol,
} from '../infrastructure/codeflow/dartLanguageProviderAdapter';
import {
  classifyDartUri,
  DEFAULT_GENERATED_DART_SUFFIXES,
  isReadableCodeFlowUri,
} from '../infrastructure/codeflow/classify';

export class VscodeDartProviderApi implements DartProviderApi {
  isDartExtensionAvailable(): boolean {
    return Boolean(extensions.getExtension('Dart-Code.dart-code'));
  }

  async prepareCallHierarchy(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<RawCallHierarchyItem[]> {
    const items = await commands.executeCommand<CallHierarchyItem[]>(
      'vscode.prepareCallHierarchy',
      Uri.parse(uri),
      new Position(position.line, position.character),
    );
    return (items ?? []).map(toRawItem);
  }

  async provideOutgoingCalls(item: unknown): Promise<RawOutgoingCall[]> {
    const calls = await commands.executeCommand<Array<{ to: CallHierarchyItem; fromRanges: Range[] }>>(
      'vscode.provideOutgoingCalls',
      item as CallHierarchyItem,
    );
    return (calls ?? []).map((call) => ({
      to: toRawItem(call.to),
      fromRanges: call.fromRanges.map(toRange),
    }));
  }

  async provideIncomingCalls(item: unknown): Promise<RawIncomingCall[]> {
    const calls = await commands.executeCommand<Array<{ from: CallHierarchyItem; fromRanges: Range[] }>>(
      'vscode.provideIncomingCalls',
      item as CallHierarchyItem,
    );
    return (calls ?? []).map((call) => ({
      from: toRawItem(call.from),
      fromRanges: call.fromRanges.map(toRange),
    }));
  }

  async executeReferenceProvider(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<RawSymbol[]> {
    const results = await commands.executeCommand<Array<Location | LocationLink>>(
      'vscode.executeReferenceProvider',
      Uri.parse(uri),
      new Position(position.line, position.character),
    );
    return (results ?? []).map((location) => locationToSymbol(location));
  }

  async executeImplementationProvider(
    uri: string,
    position: CodeFlowPosition,
  ): Promise<RawSymbol[]> {
    const results = await commands.executeCommand<Array<Location | LocationLink>>(
      'vscode.executeImplementationProvider',
      Uri.parse(uri),
      new Position(position.line, position.character),
    );
    return (results ?? []).map((location) => locationToSymbol(location));
  }

  async executeDocumentSymbolProvider(uri: string): Promise<RawSymbol[]> {
    const results = await commands.executeCommand<DocumentSymbol[]>(
      'vscode.executeDocumentSymbolProvider',
      Uri.parse(uri),
    );
    const symbols: RawSymbol[] = [];
    const visit = (items: DocumentSymbol[], owner?: string) => {
      for (const item of items) {
        symbols.push({
          name: item.name,
          kind: item.kind,
          ...(item.detail ? { detail: item.detail } : {}),
          ...(owner ? { containerName: owner } : {}),
          uri,
          range: toRange(item.range),
          selectionRange: toRange(item.selectionRange),
        });
        visit(item.children, item.name);
      }
    };
    visit(results ?? []);
    return symbols;
  }

  async executeWorkspaceSymbolProvider(query: string): Promise<RawSymbol[]> {
    const results = await commands.executeCommand<SymbolInformation[]>(
      'vscode.executeWorkspaceSymbolProvider',
      query,
    );
    return (results ?? []).map((symbol) => ({
      name: symbol.name,
      kind: symbol.kind,
      ...(symbol.containerName ? { containerName: symbol.containerName } : {}),
      ...(symbol.containerName ? { detail: symbol.containerName } : {}),
      uri: symbol.location.uri.toString(),
      range: toRange(symbol.location.range),
      selectionRange: toRange(symbol.location.range),
    }));
  }

  async openTextDocument(uri: string): Promise<RawDocument> {
    if (!isReadableCodeFlowUri(uri)) {
      throw new Error('Code Flow can read only local or untitled documents.');
    }
    const document = await workspace.openTextDocument(Uri.parse(uri));
    return {
      uri: document.uri.toString(),
      languageId: document.languageId,
      version: document.version,
      lineCount: document.lineCount,
      getText: (range?: CodeFlowRange) =>
        range
          ? document.getText(
              new Range(
                range.startLine,
                range.startCharacter,
                range.endLine,
                range.endCharacter,
              ),
            )
          : document.getText(),
    };
  }

  async isDartDocument(uri: string): Promise<boolean> {
    if (!isReadableCodeFlowUri(uri)) {
      return false;
    }
    try {
      const document = await workspace.openTextDocument(Uri.parse(uri));
      return document.languageId === 'dart';
    } catch {
      return false;
    }
  }

  async openInEditor(uri: string, range: CodeFlowRange): Promise<void> {
    if (!isReadableCodeFlowUri(uri)) {
      throw new Error('Code Flow can open only local or untitled documents.');
    }
    const document = await workspace.openTextDocument(Uri.parse(uri));
    const editor = await window.showTextDocument(document, { preview: false });
    const selection = new Selection(
      range.startLine,
      range.startCharacter,
      range.endLine,
      range.endCharacter,
    );
    editor.selection = selection;
    editor.revealRange(new Range(range.startLine, range.startCharacter, range.endLine, range.endCharacter));
  }

  relativePath(uri: string): string {
    return workspace.asRelativePath(Uri.parse(uri), false);
  }

  classify(uri: string): { external: boolean; sdk: boolean; generated: boolean } {
    const suffixes = workspace
      .getConfiguration('ikanban.codeFlow')
      .get<string[]>('generatedSuffixes', [...DEFAULT_GENERATED_DART_SUFFIXES]);
    return classifyDartUri(
      uri,
      workspace.workspaceFolders?.map((folder) => folder.uri.path) ?? [],
      suffixes,
    );
  }
}

function toRawItem(item: CallHierarchyItem): RawCallHierarchyItem {
  return {
    name: item.name,
    kind: item.kind,
    ...(item.detail ? { detail: item.detail } : {}),
    uri: item.uri.toString(),
    range: toRange(item.range),
    selectionRange: toRange(item.selectionRange),
    handle: item,
  };
}

function toRange(range: Range): CodeFlowRange {
  return {
    startLine: range.start.line,
    startCharacter: range.start.character,
    endLine: range.end.line,
    endCharacter: range.end.character,
  };
}

function locationToSymbol(location: Location | LocationLink): RawSymbol {
  const link = isLocationLink(location);
  const uri = (link ? location.targetUri : location.uri).toString();
  const range = link ? location.targetRange : location.range;
  const selectionRange = link
    ? location.targetSelectionRange ?? location.targetRange
    : location.range;
  const name = Uri.parse(uri).path.split('/').pop()?.replace(/\.dart$/i, '') ?? 'implementation';
  return {
    name,
    kind: 0,
    uri,
    range: toRange(range),
    selectionRange: toRange(selectionRange),
    containerName: name,
  };
}

function isLocationLink(location: Location | LocationLink): location is LocationLink {
  return 'targetUri' in location;
}
