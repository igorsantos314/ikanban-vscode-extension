import { describe, expect, it } from 'vitest';
import { shortTaskId } from './formatTaskId';

describe('shortTaskId', () => {
  it('keeps the first 8 characters of a full UUID', () => {
    expect(shortTaskId('550e8400-e29b-41d4-a716-446655440000')).toBe('550e8400');
  });

  it('returns a value shorter than 8 characters unchanged', () => {
    expect(shortTaskId('abc')).toBe('abc');
  });

  it('returns an empty string for an empty id', () => {
    expect(shortTaskId('')).toBe('');
  });
});
