export interface LruCacheOptions {
  maxEntries: number;
  maxBytes?: number;
  sizeOf?: (value: unknown) => number;
  onEvict?: (key: unknown, value: unknown) => void;
}

interface Entry {
  value: unknown;
  bytes: number;
}

export class LruCache<K = string, V = unknown> {
  private readonly entries = new Map<K, Entry>();
  private totalBytes = 0;

  constructor(private readonly options: LruCacheOptions) {}

  get size(): number {
    return this.entries.size;
  }

  get bytes(): number {
    return this.totalBytes;
  }

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) {
      return undefined;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value as V;
  }

  set(key: K, value: V): void {
    const bytes = this.options.sizeOf?.(value) ?? 0;
    const existing = this.entries.get(key);
    if (existing) {
      this.totalBytes -= existing.bytes;
      this.entries.delete(key);
    }
    this.entries.set(key, { value, bytes });
    this.totalBytes += bytes;
    this.trim();
  }

  delete(key: K): void {
    const existing = this.entries.get(key);
    if (!existing) {
      return;
    }
    this.entries.delete(key);
    this.totalBytes -= existing.bytes;
  }

  deleteWhere(predicate: (key: K, value: V) => boolean): void {
    for (const [key, entry] of [...this.entries]) {
      if (predicate(key, entry.value as V)) {
        this.entries.delete(key);
        this.totalBytes -= entry.bytes;
      }
    }
  }

  clear(): void {
    this.entries.clear();
    this.totalBytes = 0;
  }

  private trim(): void {
    while (
      this.entries.size > this.options.maxEntries ||
      (this.options.maxBytes !== undefined && this.totalBytes > this.options.maxBytes)
    ) {
      const oldest = this.entries.keys().next();
      if (oldest.done) {
        return;
      }
      const entry = this.entries.get(oldest.value);
      this.entries.delete(oldest.value);
      this.totalBytes -= entry?.bytes ?? 0;
      this.options.onEvict?.(oldest.value, entry?.value);
    }
  }
}
