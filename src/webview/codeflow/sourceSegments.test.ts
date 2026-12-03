import { describe, expect, it } from 'vitest';
import { buildSourceLines } from './sourceSegments';

describe('source call-site segmentation', () => {
  it('splits a line around a call-site range', () => {
    const lines = buildSourceLines('await useCase.call(payment);', 1, [
      {
        edgeId: 'edge-1',
        range: {
          startLine: 0,
          startCharacter: 6,
          endLine: 0,
          endCharacter: 18,
        },
      },
    ]);
    expect(lines[0]?.segments.map((segment) => segment.text)).toEqual([
      'await ',
      'useCase.call',
      '(payment);',
    ]);
    expect(lines[0]?.segments[1]?.edgeId).toBe('edge-1');
  });

  it('handles a multi-line call site and preserves Unicode text', () => {
    const lines = buildSourceLines('const ação = foo(\n  value,\n);', 3, [
      {
        edgeId: 'edge-multi',
        range: {
          startLine: 2,
          startCharacter: 13,
          endLine: 4,
          endCharacter: 0,
        },
      },
    ]);
    expect(lines[0]?.segments.some((segment) => segment.edgeId === 'edge-multi')).toBe(
      true,
    );
    expect(lines[1]?.segments.every((segment) => segment.edgeId === 'edge-multi')).toBe(
      true,
    );
    expect(lines[0]?.segments.map((segment) => segment.text).join('')).toContain('ação');
  });

  it('merges overlapping ranges instead of creating invalid spans', () => {
    const lines = buildSourceLines('abcdef', 1, [
      {
        edgeId: 'one',
        range: { startLine: 0, startCharacter: 2, endLine: 0, endCharacter: 5 },
      },
      {
        edgeId: 'two',
        range: { startLine: 0, startCharacter: 3, endLine: 0, endCharacter: 6 },
      },
    ]);
    expect(lines[0]?.segments.map((segment) => segment.text).join('')).toBe('abcdef');
    expect(lines[0]?.segments.filter((segment) => segment.edgeId)).toHaveLength(1);
  });

  it('ignores out-of-range call sites', () => {
    const lines = buildSourceLines('abc', 1, [
      {
        edgeId: 'outside',
        range: { startLine: 9, startCharacter: 0, endLine: 9, endCharacter: 2 },
      },
    ]);
    expect(lines[0]?.hasCallSite).toBe(false);
  });
});
