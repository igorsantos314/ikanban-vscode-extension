import { describe, expect, it, vi } from 'vitest';
import { OpenSpecParseCache } from './parseCache';

describe('OpenSpecParseCache', () => {
  it('reuses an unchanged document and reparses changed content', () => {
    const cache = new OpenSpecParseCache();
    const create = vi.fn(() => ({ value: 'parsed' }));
    expect(cache.get('doc.md', 'same', create)).toEqual({ value: 'parsed' });
    expect(cache.get('doc.md', 'same', create)).toEqual({ value: 'parsed' });
    expect(create).toHaveBeenCalledTimes(1);
    cache.get('doc.md', 'changed', create);
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('keeps documents separate by path', () => {
    const cache = new OpenSpecParseCache();
    cache.get('one.md', 'text', () => 'one');
    expect(cache.get('two.md', 'text', () => 'two')).toBe('two');
    expect(cache.size()).toBe(2);
  });
});
