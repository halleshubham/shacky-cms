import { describe, expect, it } from 'vitest';
import { pick } from '../src/lib/popup';

describe('pick', () => {
  const sizes = ['sm', 'md', 'lg'] as const;
  it('keeps an allowed value', () => expect(pick('lg', sizes, 'md')).toBe('lg'));
  it('falls back for unknown or missing values', () => {
    expect(pick('huge', sizes, 'md')).toBe('md');
    expect(pick(undefined, sizes, 'md')).toBe('md');
    expect(pick('', sizes, 'md')).toBe('md');
  });
});
