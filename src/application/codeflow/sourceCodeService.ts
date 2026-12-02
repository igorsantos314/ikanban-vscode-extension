import { CODE_FLOW_MAX_SOURCE_BYTES, type CodeFlowNode, type CodeFlowRange, type CodeFlowSource } from '../../shared/codeflow';
import type { LanguageProviderAdapter, ProviderDocument, ProviderSymbol } from './ports';

export type SourceAdapter = Pick<LanguageProviderAdapter, 'getDocument' | 'documentSymbols'>;

export class SourceCodeService {
  constructor(
    private readonly adapter: SourceAdapter,
    private readonly maxBytes = CODE_FLOW_MAX_SOURCE_BYTES,
  ) {}

  async load(node: CodeFlowNode, knownSymbol?: ProviderSymbol): Promise<CodeFlowSource> {
    let document: ProviderDocument;
    try {
      document = await this.adapter.getDocument(node.uri);
    } catch {
      return unavailable(node, 'The document could not be opened.');
    }

    let range = isRangeValid(node.range, document) ? node.range : undefined;
    if (!range) {
      let candidates: ProviderSymbol[] = [];
      try {
        candidates = await this.adapter.documentSymbols(node.uri);
      } catch {
        candidates = [];
      }
      if (knownSymbol) {
        candidates = [knownSymbol, ...candidates];
      }
      const found = candidates.find((candidate) => matchesNode(candidate, node));
      if (found && isRangeValid(found.range, document)) {
        range = found.range;
      }
    }

    if (!range) {
      return unavailable(node, 'The complete source range is stale or could not be resolved safely.');
    }

    let text: string;
    try {
      text = document.getText(range);
    } catch {
      return unavailable(node, 'The source range could not be read from the document.');
    }

    const bytes = new TextEncoder().encode(text).length;
    if (bytes > this.maxBytes) {
      return {
        nodeId: node.id,
        text: '',
        startLine: range.startLine + 1,
        endLine: range.endLine + 1,
        language: 'dart',
        tooLarge: true,
        unavailable: `This symbol is too large to render inline (${bytes} bytes). Use Open in Editor.`,
      };
    }

    return {
      nodeId: node.id,
      text,
      startLine: range.startLine + 1,
      endLine: range.endLine + 1,
      language: 'dart',
    };
  }
}

export function isRangeValid(range: CodeFlowRange, document: Pick<ProviderDocument, 'lineCount'>): boolean {
  const values = [
    range.startLine,
    range.startCharacter,
    range.endLine,
    range.endCharacter,
  ];
  if (values.some((value) => !Number.isInteger(value) || value < 0)) {
    return false;
  }
  if (range.startLine > range.endLine) {
    return false;
  }
  if (range.startLine === range.endLine && range.startCharacter > range.endCharacter) {
    return false;
  }
  return range.endLine < Math.max(document.lineCount, 1);
}

function matchesNode(symbol: ProviderSymbol, node: CodeFlowNode): boolean {
  return (
    symbol.uri === node.uri &&
    (symbol.qualifiedName === node.qualifiedName ||
      (symbol.name === node.name &&
        symbol.selectionRange.startLine === node.selectionRange.startLine &&
        symbol.selectionRange.startCharacter === node.selectionRange.startCharacter))
  );
}

function unavailable(node: CodeFlowNode, message: string): CodeFlowSource {
  return {
    nodeId: node.id,
    text: '',
    startLine: node.range.startLine + 1,
    endLine: node.range.endLine + 1,
    language: 'dart',
    unavailable: message,
  };
}
