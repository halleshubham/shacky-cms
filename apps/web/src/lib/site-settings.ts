export interface NavItem {
  label: string;
  type: 'url' | 'category' | 'tag' | 'page' | 'dropdown';
  value: string;
  children?: Omit<NavItem, 'children'>[];
}

export interface SiteSettings {
  site_title?: string;
  site_description?: string;
  site_logo?: string;
  site_icon?: string;
  /** Public-site theme id (see apps/web/src/styles/themes). Empty/'default' = original look. */
  site_theme?: string;
  /** Typography overrides (see lib/typography.ts). Empty = theme default. */
  font_heading?: string;
  font_body?: string;
  font_title_size?: string;
  font_body_size?: string;
  /** BCP-47 language of the UI chrome (en | mr | hi). Drives <html lang> and UI strings. */
  site_lang?: string;
  footer_text?: string;
  footer_show_publication?: boolean;
  /** Google tag / GA4 measurement id (G-…, GT-…). Rendered on public pages only. */
  google_tag_id?: string;
  /** Google Search Console verification token(s), comma or space separated. */
  google_site_verification?: string;
  /** Google AdSense publisher id (ca-pub-…). Loads the AdSense script on public pages only. */
  adsense_client_id?: string;
  nav_primary?: NavItem[];
  nav_secondary?: NavItem[];
  translation_enabled?: boolean;
  translation_languages?: string;
  tts_enabled?: boolean;
  tts_language?: string;
  header_show_title?: boolean;
  header_show_tagline?: boolean;
  header_show_editors?: boolean;
  newsletter_tagline?: string;
  newsletter_editors?: string;
  homepage_sections?: import('./page-builder').Section[];
  /** Slug of the CMS form that collects name/mobile/email before a document download. Empty = no gate. */
  download_gate_form?: string;
  download_gate_title?: string;
  download_gate_intro?: string;
  download_gate_consent?: string;
  /** Physical location shown as a "Visit us" block with a map in the footer. Empty address = hidden. */
  location_name?: string;
  location_address?: string;
  location_meeting_times?: string;
  location_lat?: string;
  location_lng?: string;
  /** Announcement popup. Shown when popup_enabled === 'true' and it has an image, title or text. */
  popup_enabled?: string;
  popup_image?: string;
  popup_alt?: string;
  popup_title?: string;
  popup_text?: string;
  popup_cta_label?: string;
  popup_cta_url?: string;
  /** sm | md | lg */
  popup_size?: string;
  /** center | bottom-right | bottom-left | top-right | top-left */
  popup_position?: string;
  /** Seconds after page load. */
  popup_delay?: string;
  /** Change to re-show the popup to visitors who already closed the previous one. */
  popup_id?: string;
  // Social links
  social_facebook?: string;
  social_instagram?: string;
  social_whatsapp?: string;
  social_telegram?: string;
  social_youtube?: string;
  social_x?: string;
}

export function navItemHref(item: NavItem | Omit<NavItem, 'children'>): string {
  switch (item.type) {
    case 'category': return `/category/${item.value}`;
    case 'tag':      return `/tag/${item.value}`;
    case 'page':     return `/${item.value}`;
    case 'dropdown': return '#';
    default:         return item.value;
  }
}

const API_URL = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

function migrateNavItems(items: unknown): NavItem[] {
  if (!Array.isArray(items)) return [];
  return items.map((item): NavItem => {
    if (item.type && item.value !== undefined) return item as NavItem;
    return { label: item.label || '', type: 'url', value: item.url || item.value || '' };
  });
}

export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const res = await fetch(`${API_URL}/api/settings/public`, {
      next: { revalidate: 60, tags: ['site-settings'] },
    });
    if (!res.ok) return {};
    const raw = await res.json();
    return {
      ...raw,
      nav_primary: raw.nav_primary ? migrateNavItems(raw.nav_primary) : undefined,
      nav_secondary: raw.nav_secondary ? migrateNavItems(raw.nav_secondary) : undefined,
      translation_enabled: raw.translation_enabled === 'true',
      translation_languages: raw.translation_languages || 'mr,hi',
      tts_enabled: raw.tts_enabled === 'true',
      tts_language: raw.tts_language || 'mr-IN',
      header_show_title: raw.header_show_title === 'true',
      header_show_tagline: raw.header_show_tagline === 'true',
      header_show_editors: raw.header_show_editors === 'true',
      footer_show_publication: raw.footer_show_publication !== 'false',
    } as SiteSettings;
  } catch {
    return {};
  }
}
