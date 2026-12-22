import Script from 'next/script';
import { PublicHeader } from '@/components/public/PublicHeader';
import { PublicFooter } from '@/components/public/PublicFooter';
import { EventPopup } from '@/components/public/EventPopup';
import { pick } from '@/lib/popup';
import { DownloadGate } from '@/components/public/DownloadGate';
import { getSiteSettings } from '@/lib/site-settings';
import { uiStrings } from '@/lib/ui-strings';
import { typographyCss } from '@/lib/typography';

const API = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL;

async function getCategories() {
  try {
    const res = await fetch(`${API}/api/public/categories`, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    return res.json();
  } catch {
    return [];
  }
}

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [categories, settings] = await Promise.all([getCategories(), getSiteSettings()]);
  const siteName = settings.site_title || 'Shacky CMS';
  const editorsList = (settings.newsletter_editors || '').split('\n').map((s) => s.trim()).filter(Boolean);

  const tagId = /^[A-Za-z]{1,3}-[A-Za-z0-9]{4,20}$/.test((settings.google_tag_id || '').trim()) ? settings.google_tag_id!.trim() : '';

  const adsenseId = /^ca-pub-\d{10,20}$/.test((settings.adsense_client_id || '').trim()) ? settings.adsense_client_id!.trim() : '';

  const typoCss = typographyCss(settings);

  return (
    <div
      className="min-h-screen flex flex-col bg-background text-foreground"
      data-theme={settings.site_theme || 'default'}
      data-site-typography
    >
      {typoCss && <style dangerouslySetInnerHTML={{ __html: typoCss }} />}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        {uiStrings(settings.site_lang).skipToContent}
      </a>
      <PublicHeader
        navItems={settings.nav_primary}
        categories={categories}
        siteTitle={siteName}
        siteLogo={settings.site_logo}
        showTitle={settings.header_show_title}
        tagline={settings.header_show_tagline ? settings.newsletter_tagline : undefined}
        editors={settings.header_show_editors ? editorsList : undefined}
        settings={settings}
        lang={settings.site_lang}
      />

      <main id="main-content" data-site-main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
        {children}
      </main>

      {settings.download_gate_form?.trim() && (
        <DownloadGate
          formSlug={settings.download_gate_form.trim()}
          title={settings.download_gate_title}
          intro={settings.download_gate_intro}
          consent={settings.download_gate_consent}
          lang={settings.site_lang}
        />
      )}

      {settings.popup_enabled === 'true' && (settings.popup_image?.trim() || settings.popup_title?.trim() || settings.popup_text?.trim()) && (
        <EventPopup
          image={settings.popup_image?.trim() || undefined}
          alt={settings.popup_alt?.trim()}
          title={settings.popup_title?.trim()}
          text={settings.popup_text?.trim()}
          ctaLabel={settings.popup_cta_label?.trim()}
          ctaUrl={settings.popup_cta_url?.trim()}
          size={pick(settings.popup_size, ['sm', 'md', 'lg'] as const, 'md')}
          position={pick(settings.popup_position, ['center', 'bottom-right', 'bottom-left', 'top-right', 'top-left'] as const, 'center')}
          delay={Number.isFinite(Number(settings.popup_delay)) && settings.popup_delay ? Number(settings.popup_delay) : 1.2}
          id={settings.popup_id?.trim()}
          lang={settings.site_lang}
        />
      )}

      {adsenseId && (
        // Plain server-rendered tag (not next/script) so AdSense's crawler sees it in the initial HTML.
        // eslint-disable-next-line @next/next/no-sync-scripts
        <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseId}`} crossOrigin="anonymous" />
      )}

      {tagId && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${tagId}`} strategy="afterInteractive" />
          <Script id="google-tag" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${tagId}');`}
          </Script>
        </>
      )}

      <PublicFooter
        navItems={settings.nav_secondary}
        categories={categories}
        siteName={siteName}
        settings={settings}
        lang={settings.site_lang}
        footerText={settings.footer_text}
        showPublication={settings.footer_show_publication}
      />
    </div>
  );
}
