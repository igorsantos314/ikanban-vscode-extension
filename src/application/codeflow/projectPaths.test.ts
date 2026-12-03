import { describe, expect, it } from 'vitest';
import {
  escapeGlob,
  isExcludedPath,
  isPathInside,
  normalizeRelativePath,
  parentDirectories,
} from './projectPaths';

describe('project path validation', () => {
  it('normalizes workspace-relative paths', () => {
    expect(normalizeRelativePath('')).toBe('');
    expect(normalizeRelativePath('./')).toBe('');
    expect(normalizeRelativePath('src/payments/controller.ts')).toBe(
      'src/payments/controller.ts',
    );
    expect(normalizeRelativePath('src\\payments\\controller.ts')).toBe(
      'src/payments/controller.ts',
    );
  });

  it('rejects absolute paths, traversal and URIs', () => {
    expect(() => normalizeRelativePath('/etc/passwd')).toThrow(/relative paths/i);
    expect(() => normalizeRelativePath('src/../../etc')).toThrow(/traversal/i);
    expect(() => normalizeRelativePath('file:///etc/passwd')).toThrow(/relative paths/i);
    expect(() => normalizeRelativePath('src/\0bad.ts')).toThrow(/Invalid/i);
  });

  it('checks path containment with segment boundaries', () => {
    expect(isPathInside('/workspace/app', '/workspace/app/src/a.ts')).toBe(true);
    expect(isPathInside('/workspace/app', '/workspace/app')).toBe(true);
    expect(isPathInside('/workspace/app', '/workspace/application/a.ts')).toBe(false);
  });

  it('excludes default dependency directories and configured entries', () => {
    expect(isExcludedPath('node_modules/fastify/index.js')).toBe(true);
    expect(isExcludedPath('.git/config')).toBe(true);
    expect(isExcludedPath('src/generated/client.ts', ['src/generated'])).toBe(true);
    expect(isExcludedPath('src/payment.ts')).toBe(false);
  });

  it('escapes glob metacharacters in file searches', () => {
    expect(escapeGlob('pay[ment].ts')).toBe('pay\\[ment\\].ts');
    expect(escapeGlob('a*b?')).toBe('a\\*b\\?');
  });

  it('returns parent directories for cache invalidation', () => {
    expect(parentDirectories('src/payments/controller.ts')).toEqual([
      'src/payments',
      'src',
      '',
    ]);
  });
});
