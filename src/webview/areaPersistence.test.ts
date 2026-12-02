import { describe, expect, it, vi } from 'vitest';
import {
  isProductArea,
  readActiveArea,
  writeActiveArea,
  type AreaStorage,
} from './areaPersistence';

function storage(initial: Record<string, string> = {}): AreaStorage & {
  values: Record<string, string>;
} {
  const values = { ...initial };
  return {
    values,
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => {
      values[key] = value;
    },
  };
}

describe('area persistence', () => {
  it('reads a valid stored area', () => {
    expect(readActiveArea(storage({ 'ikanban.activeArea': 'codeFlow' }))).toBe('codeFlow');
    expect(readActiveArea(storage({ 'ikanban.activeArea': 'openSpec' }))).toBe('openSpec');
  });

  it('ignores missing or invalid values', () => {
    expect(readActiveArea(storage())).toBeUndefined();
    expect(readActiveArea(storage({ 'ikanban.activeArea': 'unknown' }))).toBeUndefined();
    expect(readActiveArea(undefined)).toBeUndefined();
  });

  it('writes the active area', () => {
    const target = storage();
    writeActiveArea('codeFlow', target);
    expect(target.values['ikanban.activeArea']).toBe('codeFlow');
  });

  it('survives storage failures', () => {
    const failing: AreaStorage = {
      getItem: vi.fn(() => {
        throw new Error('blocked');
      }),
      setItem: vi.fn(() => {
        throw new Error('blocked');
      }),
    };
    expect(readActiveArea(failing)).toBeUndefined();
    expect(() => writeActiveArea('board', failing)).not.toThrow();
  });

  it('validates area names', () => {
    expect(isProductArea('board')).toBe(true);
    expect(isProductArea('codeFlow')).toBe(true);
    expect(isProductArea('settings')).toBe(false);
    expect(isProductArea(undefined)).toBe(false);
  });
});
