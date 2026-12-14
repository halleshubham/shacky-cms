/**
 * Site-wide typography overrides (Admin → Settings → Appearance → Typography).
 *
 * Stored as plain settings: font_heading, font_body (preset ids), font_title_size
 * (article title, px) and font_body_size (article body, px). Empty = keep the theme's
 * own typography, so sites that never touch this are unaffected.
 * Only whitelisted font ids and clamped numbers ever reach the generated CSS.
 */
export const FONT_PRESETS: Record<string, { label: string; stack: string }> = {
  mukta: { label: 'Mukta (sans, Devanagari + Latin)', stack: "var(--font-mukta), 'Noto Sans Devanagari', system-ui, sans-serif" },
  'noto-serif-devanagari': { label: 'Noto Serif Devanagari (serif)', stack: "var(--font-noto-serif-devanagari), 'Noto Serif Devanagari', Georgia, serif" },
  playfair: { label: 'Playfair Display (serif, Latin)', stack: "var(--font-playfair), Georgia, serif" },
  garamond: { label: 'EB Garamond (serif, Latin)', stack: "var(--font-garamond), Georgia, serif" },
  montserrat: { label: 'Montserrat (sans, Latin)', stack: "var(--font-montserrat), system-ui, sans-serif" },
  archivo: { label: 'Archivo (poster sans, Latin)', stack: "var(--font-archivo), system-ui, sans-serif" },
  'source-serif': { label: 'Source Serif 4 (serif, Latin)', stack: "var(--font-source-serif), Georgia, serif" },
  system: { label: 'System UI', stack: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Devanagari', sans-serif" },
};

export const TITLE_SIZE_RANGE = { min: 20, max: 72 };
export const BODY_SIZE_RANGE = { min: 14, max: 28 };

export interface TypographySettings {
  font_heading?: string;
  font_body?: string;
  font_title_size?: string;
  font_body_size?: string;
}

function size(raw: string | undefined, { min, max }: { min: number; max: number }): number | null {
  const n = Number((raw || '').trim());
  if (!raw || !Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
}

/** CSS for the configured overrides, or '' when nothing is configured. */
export function typographyCss(s: TypographySettings): string {
  const rules: string[] = [];
  const heading = FONT_PRESETS[(s.font_heading || '').trim()];
  const body = FONT_PRESETS[(s.font_body || '').trim()];
  const titlePx = size(s.font_title_size, TITLE_SIZE_RANGE);
  const bodyPx = size(s.font_body_size, BODY_SIZE_RANGE);
  const root = '[data-site-typography]';

  // Themes set font-family on the wrapper and on headings/.prose, so these must win.
  if (body) {
    rules.push(`${root}, ${root} .prose, ${root} .prose :where(p, li, blockquote) { font-family: ${body.stack} !important; }`);
  }
  if (heading) {
    rules.push(`${root} :where(h1, h2, h3, h4, h5, h6), ${root} .prose :where(h1, h2, h3, h4) { font-family: ${heading.stack} !important; }`);
  }
  if (titlePx) {
    rules.push(`${root} [data-article-title] { font-size: ${titlePx}px !important; line-height: 1.25; }`);
  }
  if (bodyPx) {
    rules.push(`${root} [data-article-body] :where(p, li, blockquote) { font-size: ${bodyPx}px !important; }`);
  }
  return rules.join('\n');
}
