import { describe, it, expect } from 'vitest';
import { typographyCss } from '../src/lib/typography';

describe('typographyCss', () => {
  it('emits nothing when unconfigured', () => {
    expect(typographyCss({})).toBe('');
  });
  it('ignores unknown font ids (no CSS injection)', () => {
    expect(typographyCss({ font_heading: 'x; } body { display:none', font_body: 'nope' })).toBe('');
  });
  it('maps known fonts and clamps sizes', () => {
    const css = typographyCss({ font_heading: 'mukta', font_title_size: '500', font_body_size: '1' });
    expect(css).toContain('var(--font-mukta)');
    expect(css).toContain('font-size: 72px');
    expect(css).toContain('font-size: 14px');
  });
  it('ignores non-numeric sizes', () => {
    expect(typographyCss({ font_title_size: 'abc; color:red' })).toBe('');
  });
});
