import { describe, expect, it } from 'vitest';
import { LruCache } from './lruCache';

describe('LruCache', () => {
  it('retrieves values and evicts the least recently used entry', () => {
    const cache = new LruCache<string, string>({ maxEntries: 2 });
    cache.set('a', 'A');
    cache.set('b', 'B');
    expect(cache.get('a')).toBe('A');
    cache.set('c', 'C');
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe('A');
    expect(cache.get('c')).toBe('C');
    expect(cache.size).toBe(2);
  });

  it('evicts by estimated memory budget', () => {
    const cache = new LruCache<string, string>({
      maxEntries: 10,
      maxBytes: 5,
      sizeOf: (value) => (value as string).length,
    });
    cache.set('a', '123');
    cache.set('b', '456');
    cache.set('c', '789');
    expect(cache.size).toBe(1);
    expect(cache.get('c')).toBe('789');
    expect(cache.bytes).toBe(3);
  });

  it('deletes and clears entries', () => {
    const cache = new LruCache<string, string>({ maxEntries: 2 });
    cache.set('a', 'A');
    cache.delete('a');
    expect(cache.get('a')).toBeUndefined();
    cache.set('b', 'B');
    cache.clear();
    expect(cache.size).toBe(0);
    expect(cache.bytes).toBe(0);
  });
});
