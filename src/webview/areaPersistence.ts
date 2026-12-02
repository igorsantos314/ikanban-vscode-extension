export type ProductArea = 'board' | 'openSpec' | 'codeFlow';

const STORAGE_KEY = 'ikanban.activeArea';

export interface AreaStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function isProductArea(value: unknown): value is ProductArea {
  return value === 'board' || value === 'openSpec' || value === 'codeFlow';
}

export function readActiveArea(storage: AreaStorage | undefined = defaultStorage()): ProductArea | undefined {
  if (!storage) {
    return undefined;
  }
  try {
    const value = storage.getItem(STORAGE_KEY);
    return isProductArea(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function writeActiveArea(
  area: ProductArea,
  storage: AreaStorage | undefined = defaultStorage(),
): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(STORAGE_KEY, area);
  } catch {
    // Storage can be unavailable or full; the in-memory area still works.
  }
}

function defaultStorage(): AreaStorage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
