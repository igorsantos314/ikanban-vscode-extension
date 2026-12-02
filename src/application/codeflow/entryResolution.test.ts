import { describe, expect, it } from 'vitest';
import { findEnclosingSymbol, rangeContainsPosition } from './entryResolution';
import { range, symbol } from '../../test/helpers/codeflow';

describe('findEnclosingSymbol', () => {
  const outer = symbol({
    name: 'registerPayment',
    kind: 'method',
    range: range(10, 0, 18, 1),
    selectionRange: range(10, 2, 10, 16),
  });
  const nested = symbol({
    name: 'callback',
    kind: 'function',
    range: range(13, 2, 15, 3),
    selectionRange: range(13, 8, 13, 16),
  });
  const other = symbol({
    name: 'other',
    kind: 'method',
    range: range(30, 0, 34, 1),
    selectionRange: range(30, 2, 30, 7),
  });

  it('finds a method from its name and body', () => {
    expect(findEnclosingSymbol([outer, other], { line: 10, character: 4 })?.name).toBe(
      'registerPayment',
    );
    expect(findEnclosingSymbol([outer, other], { line: 17, character: 2 })?.name).toBe(
      'registerPayment',
    );
  });

  it('finds the caller from a call site inside the body', () => {
    expect(findEnclosingSymbol([outer], { line: 12, character: 10 })?.name).toBe(
      'registerPayment',
    );
  });

  it('selects the innermost nested function', () => {
    expect(findEnclosingSymbol([outer, nested], { line: 14, character: 4 })?.name).toBe(
      'callback',
    );
  });

  it('returns undefined outside every resolvable symbol', () => {
    expect(findEnclosingSymbol([outer, other], { line: 25, character: 0 })).toBeUndefined();
    expect(findEnclosingSymbol([], { line: 10, character: 0 })).toBeUndefined();
  });

  it('ignores non-callable symbols even when they contain the cursor', () => {
    const owner = symbol({
      name: 'PaymentCubit',
      kind: 'class',
      range: range(0, 0, 60, 1),
      selectionRange: range(0, 6, 0, 18),
    });
    expect(findEnclosingSymbol([owner, outer], { line: 10, character: 4 })?.name).toBe(
      'registerPayment',
    );
  });

  it('checks range boundaries inclusively', () => {
    expect(
      rangeContainsPosition(range(1, 2, 3, 4), { line: 1, character: 2 }),
    ).toBe(true);
    expect(
      rangeContainsPosition(range(1, 2, 3, 4), { line: 3, character: 4 }),
    ).toBe(true);
    expect(
      rangeContainsPosition(range(1, 2, 3, 4), { line: 0, character: 9 }),
    ).toBe(false);
  });
});
