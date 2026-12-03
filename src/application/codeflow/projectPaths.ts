export const DEFAULT_EXCLUDED_DIRECTORIES = [
  '.git',
  'node_modules',
  '.dart_tool',
  'build',
  'dist',
  'coverage',
  '.next',
  '.nuxt',
  '.cache',
  'target',
  'vendor',
] as const;

/**
 * Normalizes a workspace-relative path and rejects path traversal.
 * An empty string or "." means the workspace root.
 */
export function normalizeRelativePath(input: string): string {
  if (typeof input !== 'string' || input.includes('\0')) {
    throw new Error('Invalid workspace-relative path.');
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(input) || input.startsWith('/') || input.startsWith('\\')) {
    throw new Error('Code Flow accepts only workspace-relative paths.');
  }
  const normalized = input.replace(/\\/g, '/').replace(/^\.\/+/, '');
  const segments = normalized.split('/').filter((segment) => segment.length > 0);
  if (segments.some((segment) => segment === '..' || segment === '.')) {
    throw new Error('Code Flow rejects workspace path traversal.');
  }
  return segments.join('/');
}

export function isPathInside(rootPath: string, candidatePath: string): boolean {
  const root = normalizePath(rootPath);
  const candidate = normalizePath(candidatePath);
  return candidate === root || candidate.startsWith(`${root}/`);
}

export function isExcludedPath(
  relativePath: string,
  configuredExcludes: readonly string[] = [],
  defaults: readonly string[] = DEFAULT_EXCLUDED_DIRECTORIES,
): boolean {
  const segments = normalizeRelativePath(relativePath).split('/').filter(Boolean);
  if (segments.some((segment) => defaults.includes(segment))) {
    return true;
  }
  for (const pattern of configuredExcludes) {
    const normalized = pattern.replace(/\\/g, '/').replace(/^\*\*\//, '').replace(/\/\*\*$/, '');
    if (!normalized) {
      continue;
    }
    if (
      segments.includes(normalized) ||
      relativePath === normalized ||
      relativePath.startsWith(`${normalized}/`)
    ) {
      return true;
    }
  }
  return false;
}

export function escapeGlob(value: string): string {
  return value.replace(/[\\*?[\]{}()!+@]/g, (character) => `\\${character}`);
}

export function parentDirectories(relativePath: string): string[] {
  const segments = normalizeRelativePath(relativePath).split('/').filter(Boolean);
  const result: string[] = [];
  while (segments.length > 0) {
    segments.pop();
    result.push(segments.join('/'));
  }
  return result;
}

function normalizePath(value: string): string {
  return value.replace(/\\/g, '/').replace(/\/+$/, '') || '/';
}
