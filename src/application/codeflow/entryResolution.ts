import type { CodeFlowPosition } from '../../shared/codeflow';
import type { ProviderSymbol } from './ports';

const RESOLVABLE_KINDS = new Set<ProviderSymbol['kind']>([
  'function',
  'method',
  'abstractMethod',
  'constructor',
]);

export function findEnclosingSymbol(
  symbols: readonly ProviderSymbol[],
  position: CodeFlowPosition,
): ProviderSymbol | undefined {
  return symbols
    .filter(
      (symbol) =>
        RESOLVABLE_KINDS.has(symbol.kind) &&
        rangeContainsPosition(symbol.range, position),
    )
    .sort(compareByInnermost)[0];
}

export function rangeContainsPosition(
  range: ProviderSymbol['range'],
  position: CodeFlowPosition,
): boolean {
  const afterStart =
    position.line > range.startLine ||
    (position.line === range.startLine && position.character >= range.startCharacter);
  const beforeEnd =
    position.line < range.endLine ||
    (position.line === range.endLine && position.character <= range.endCharacter);
  return afterStart && beforeEnd;
}

function compareByInnermost(left: ProviderSymbol, right: ProviderSymbol): number {
  const leftSpan =
    (left.range.endLine - left.range.startLine) * 100_000 +
    (left.range.endCharacter - left.range.startCharacter);
  const rightSpan =
    (right.range.endLine - right.range.startLine) * 100_000 +
    (right.range.endCharacter - right.range.startCharacter);
  if (leftSpan !== rightSpan) {
    return leftSpan - rightSpan;
  }
  if (left.range.startLine !== right.range.startLine) {
    return right.range.startLine - left.range.startLine;
  }
  return right.range.startCharacter - left.range.startCharacter;
}
