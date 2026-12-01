import { createHash } from 'node:crypto';

interface CacheEntry<T> {
  hash: string;
  value: T;
}

export class OpenSpecParseCache {
  private readonly entries = new Map<string, CacheEntry<unknown>>();

  get<T>(path: string, text: string, create: () => T): T {
    const hash = createHash('sha256').update(text).digest('hex');
    const existing = this.entries.get(path);
    if (existing && existing.hash === hash) {
      return existing.value as T;
    }
    const value = create();
    this.entries.set(path, { hash, value });
    return value;
  }

  size(): number {
    return this.entries.size;
  }
}
