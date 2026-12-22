'use client';
import { useState, useEffect } from 'react';
import { Save, Key, Loader2, Globe, Camera, Sparkles, Upload, X, Image as ImageIcon, AlertTriangle, Mail, Plug, Trash2, Menu, Languages, Volume2 } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

// Public settings are cached (ISR, tag 'site-settings') on the public site — bust it after
// saving anything that feeds PublicHeader/PublicFooter/the homepage so changes show up immediately.
function revalidateSiteSettings() {
  fetch('/api/revalidate?tag=site-settings', { method: 'POST' }).catch(() => {});
}
import { useAuth } from '@/lib/auth';
import { NavMenuEditor } from '@/components/admin/NavMenuEditor';
import type { NavItem } from '@/lib/site-settings';
import { FONT_PRESETS, TITLE_SIZE_RANGE, BODY_SIZE_RANGE } from '@/lib/typography';

function migrateNavItems(items: any[]): NavItem[] {
  if (!Array.isArray(items)) return [];
  return items.map((item): NavItem => {
    if (item.type && item.value !== undefined) return item as NavItem;
    // Legacy format: { label, url } → { label, type: 'url', value: url }
    return { label: item.label || '', type: 'url', value: item.url || item.value || '' };
  });
}

const SECTIONS = [
  { id: 'site', label: 'Site & Branding' },
  { id: 'navigation', label: 'Navigation' },
  { id: 'social', label: 'Social Links' },
  { id: 'newsletter', label: 'Newsletter' },
  { id: 'translation', label: 'Translation' },
  { id: 'tts', label: 'Text to Speech' },
  { id: 'profile', label: 'My Profile' },
  { id: 'stock', label: 'Stock Photos' },
  { id: 'email', label: 'Email' },
  { id: 'ai', label: 'AI Configuration' },
  { id: '2fa', label: 'Two-Factor Auth' },
  { id: 'danger', label: 'Danger Zone' },
];

type PurgeEntity = 'posts' | 'issues' | 'categories' | 'tags' | 'authors' | 'media' | 'subscribers';
const PURGEABLE: { entity: PurgeEntity; label: string; description: string }[] = [
  { entity: 'posts',       label: 'All Posts',       description: 'Deletes every post, along with their authors, categories, tags and revisions.' },
  { entity: 'issues',      label: 'All Issues',       description: 'Deletes every issue. Posts are kept but detached from their issue.' },
  { entity: 'categories',  label: 'All Categories',   description: 'Deletes every category and removes category assignments from posts.' },
  { entity: 'tags',        label: 'All Tags',         description: 'Deletes every tag and removes tag assignments from posts.' },
  { entity: 'authors',     label: 'All Authors',      description: 'Deletes every author and removes author assignments from posts.' },
  { entity: 'media',       label: 'All Media',        description: 'Deletes all media records. Files in object storage are not removed. Posts are detached from their featured image.' },
  { entity: 'subscribers', label: 'All Subscribers',  description: 'Deletes all subscribers and list memberships.' },
];

export default function SettingsPage() {
  const { user, refresh } = useAuth();
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [enablingTotp, setEnablingTotp] = useState(false);
  const [setupMode, setSetupMode] = useState(false);
  const [disableMode, setDisableMode] = useState(false);
  const [disableCode, setDisableCode] = useState('');
  const [disablingTotp, setDisablingTotp] = useState(false);

  // Site settings
  const [siteTitle, setSiteTitle] = useState('');
  const [siteDescription, setSiteDescription] = useState('');
  const [siteLogo, setSiteLogo] = useState('');
  const [siteFavicon, setSiteFavicon] = useState('');
  const [navPrimary, setNavPrimary] = useState<NavItem[]>([]);
  const [navSecondary, setNavSecondary] = useState<NavItem[]>([]);
  const [savingNav, setSavingNav] = useState(false);
  const [codeHead, setCodeHead] = useState('');
  const [codeFoot, setCodeFoot] = useState('');
  const [headerShowTitle, setHeaderShowTitle] = useState(false);
  const [headerShowTagline, setHeaderShowTagline] = useState(false);
  const [headerShowEditors, setHeaderShowEditors] = useState(false);
  const [siteTheme, setSiteTheme] = useState('default');
  const [fontHeading, setFontHeading] = useState('');
  const [fontBody, setFontBody] = useState('');
  const [fontTitleSize, setFontTitleSize] = useState('');
  const [fontBodySize, setFontBodySize] = useState('');
  const [siteLang, setSiteLang] = useState('en');
  const [footerText, setFooterText] = useState('');
  const [popup, setPopup] = useState({ enabled: false, image: '', alt: '', title: '', text: '', ctaLabel: '', ctaUrl: '', size: 'md', position: 'center', delay: '', id: '' });
  const setPop = (k: keyof typeof popup, v: string | boolean) => setPopup((p) => ({ ...p, [k]: v }));
  const [locName, setLocName] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [locTimes, setLocTimes] = useState('');
  const [locLat, setLocLat] = useState('');
  const [locLng, setLocLng] = useState('');
  const [googleTagId, setGoogleTagId] = useState('');
  const [adsenseClientId, setAdsenseClientId] = useState('');
  const [googleVerification, setGoogleVerification] = useState('');
  const [footerShowPublication, setFooterShowPublication] = useState(true);
  const [gateForm, setGateForm] = useState('');
  const [gateTitle, setGateTitle] = useState('');
  const [gateIntro, setGateIntro] = useState('');
  const [gateConsent, setGateConsent] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  // Social links
  const [socialFacebook, setSocialFacebook] = useState('');
  const [socialInstagram, setSocialInstagram] = useState('');
  const [socialWhatsapp, setSocialWhatsapp] = useState('');
  const [socialTelegram, setSocialTelegram] = useState('');
  const [socialYoutube, setSocialYoutube] = useState('');
  const [socialX, setSocialX] = useState('');
  const [savingSocial, setSavingSocial] = useState(false);

  // Profile
  const [profileName, setProfileName] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Stock photo API keys
  const [stockUnsplash, setStockUnsplash] = useState('');
  const [stockPexels, setStockPexels] = useState('');
  const [stockPixabay, setStockPixabay] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  // Newsletter / WhatsApp settings
  const [nlTagline, setNlTagline] = useState('');
  const [nlEditors, setNlEditors] = useState('');
  const [nlAbout, setNlAbout] = useState('');
  const [nlFacebook, setNlFacebook] = useState('');
  const [nlSubscribeUrl, setNlSubscribeUrl] = useState('');
  const [nlWaGroups, setNlWaGroups] = useState('');
  const [nlWaChannels, setNlWaChannels] = useState('');
  const [savingNl, setSavingNl] = useState(false);

  // TTS settings
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [ttsLanguage, setTtsLanguage] = useState('mr-IN');
  const [savingTts, setSavingTts] = useState(false);

  // Translation settings
  const [translationEnabled, setTranslationEnabled] = useState(false);
  const [translationLanguages, setTranslationLanguages] = useState('mr,hi');
  const [savingTranslation, setSavingTranslation] = useState(false);

  // Email configuration
  const [emailProvider, setEmailProvider] = useState<'smtp' | 'resend'>('smtp');
  const [emailFrom, setEmailFrom] = useState('');
  const [emailFromName, setEmailFromName] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState('587');
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [resendApiKey, setResendApiKey] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  // AI configuration
  const [aiProvider, setAiProvider] = useState<'openai' | 'gemini' | 'ollama' | 'groq'>('openai');
  const [aiApiKey, setAiApiKey] = useState('');
  const [aiApiUrl, setAiApiUrl] = useState('http://localhost:11434');
  const [aiTextModel, setAiTextModel] = useState('');
  const [aiImageModel, setAiImageModel] = useState('');
  const [aiModels, setAiModels] = useState<Record<string, { text: string[]; image: string[] }>>({
    openai: { text: [], image: [] }, gemini: { text: [], image: [] },
    groq: { text: [], image: [] }, ollama: { text: [], image: [] },
  });
  const [aiConfigured, setAiConfigured] = useState(false);
  const [savingAI, setSavingAI] = useState(false);
  const [fetchingOllamaModels, setFetchingOllamaModels] = useState(false);

  useEffect(() => {
    api.get<any>('/api/auth/me').then((me) => setProfileName(me.name || '')).catch(() => {});
    api.get<any>('/api/settings').then((s) => {
      setSiteTitle(s.site_title || '');
      setSiteDescription(s.site_description || '');
      setSiteLogo(s.site_logo || '');
      setSiteFavicon(s.site_icon || '');
      try { setNavPrimary(migrateNavItems(s.nav_primary ? (typeof s.nav_primary === 'string' ? JSON.parse(s.nav_primary) : s.nav_primary) : [])); } catch { setNavPrimary([]); }
      try { setNavSecondary(migrateNavItems(s.nav_secondary ? (typeof s.nav_secondary === 'string' ? JSON.parse(s.nav_secondary) : s.nav_secondary) : [])); } catch { setNavSecondary([]); }
      setCodeHead(s.code_injection_head || '');
      setCodeFoot(s.code_injection_foot || '');
      setHeaderShowTitle(s.header_show_title === 'true');
      setHeaderShowTagline(s.header_show_tagline === 'true');
      setHeaderShowEditors(s.header_show_editors === 'true');
      setSiteTheme(s.site_theme || 'default');
      setFontHeading(s.font_heading || '');
      setFontBody(s.font_body || '');
      setFontTitleSize(s.font_title_size || '');
      setFontBodySize(s.font_body_size || '');
      setSiteLang(s.site_lang || 'en');
      setFooterText(s.footer_text || '');
      setPopup({ enabled: s.popup_enabled === 'true', image: s.popup_image || '', alt: s.popup_alt || '', title: s.popup_title || '', text: s.popup_text || '',
        ctaLabel: s.popup_cta_label || '', ctaUrl: s.popup_cta_url || '', size: s.popup_size || 'md', position: s.popup_position || 'center', delay: s.popup_delay || '', id: s.popup_id || '' });
      setLocName(s.location_name || '');
      setLocAddress(s.location_address || '');
      setLocTimes(s.location_meeting_times || '');
      setLocLat(s.location_lat || '');
      setLocLng(s.location_lng || '');
      setGoogleTagId(s.google_tag_id || '');
      setAdsenseClientId(s.adsense_client_id || '');
      setGoogleVerification(s.google_site_verification || '');
      setFooterShowPublication(s.footer_show_publication !== 'false');
      setGateForm(s.download_gate_form || '');
      setGateTitle(s.download_gate_title || '');
      setGateIntro(s.download_gate_intro || '');
      setGateConsent(s.download_gate_consent || '');
      setStockUnsplash(s.stock_unsplash_key ? '••••••••' : '');
      setStockPexels(s.stock_pexels_key ? '••••••••' : '');
      setStockPixabay(s.stock_pixabay_key ? '••••••••' : '');
      setNlTagline(s.newsletter_tagline || '');
      setNlEditors(s.newsletter_editors || '');
      setNlAbout(s.newsletter_about || '');
      setNlFacebook(s.newsletter_facebook || '');
      setNlSubscribeUrl(s.newsletter_subscribe_url || '');
      setNlWaGroups(s.newsletter_wa_groups || '');
      setNlWaChannels(s.newsletter_wa_channels || '');
      setTtsEnabled(s.tts_enabled === 'true');
      setTtsLanguage(s.tts_language || 'mr-IN');
      setTranslationEnabled(s.translation_enabled === 'true');
      setTranslationLanguages(s.translation_languages || 'mr,hi');
      setSocialFacebook(s.social_facebook || '');
      setSocialInstagram(s.social_instagram || '');
      setSocialWhatsapp(s.social_whatsapp || '');
      setSocialTelegram(s.social_telegram || '');
      setSocialYoutube(s.social_youtube || '');
      setSocialX(s.social_x || '');
      setEmailProvider((s.email_provider as 'smtp' | 'resend') || 'smtp');
      setEmailFrom(s.email_from || '');
      setEmailFromName(s.email_from_name || '');
      setSmtpHost(s.smtp_host || '');
      setSmtpPort(s.smtp_port || '587');
      setSmtpUser(s.smtp_user || '');
      setSmtpPass(s.smtp_pass ? '••••••••' : '');
      setResendApiKey(s.resend_api_key ? '••••••••' : '');
    }).catch(() => {});
    api.get<any>('/api/ai/config').then((cfg) => {
      if (cfg.configured) {
        setAiConfigured(true);
        setAiProvider(cfg.provider);
        // Normalize to bullet-masked so the guard consistently catches it
        if (cfg.apiKeyMasked) setAiApiKey(`••••${cfg.apiKeyMasked.slice(-4)}`);
        if (cfg.apiUrl) setAiApiUrl(cfg.apiUrl);
        setAiTextModel(cfg.textModel || '');
        setAiImageModel(cfg.imageModel || '');
      }
    }).catch(() => {});
    api.get<any>('/api/ai/models').then(setAiModels).catch(() => {});
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const payload: any = {};
      if (profileName) payload.name = profileName;
      if (newPassword) { payload.currentPassword = currentPassword; payload.newPassword = newPassword; }
      await api.patch('/api/auth/me', payload);
      toast.success('Profile updated');
      setCurrentPassword(''); setNewPassword('');
    } catch (err: any) { toast.error(err?.message || 'Update failed'); }
    finally { setSavingProfile(false); }
  };

  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.patch('/api/settings', {
        site_title: siteTitle,
        site_description: siteDescription,
        site_logo: siteLogo,
        site_icon: siteFavicon,
        code_injection_head: codeHead,
        code_injection_foot: codeFoot,
        header_show_title: String(headerShowTitle),
        header_show_tagline: String(headerShowTagline),
        header_show_editors: String(headerShowEditors),
        site_theme: siteTheme,
        font_heading: fontHeading,
        font_body: fontBody,
        font_title_size: fontTitleSize.trim(),
        font_body_size: fontBodySize.trim(),
        site_lang: siteLang,
        footer_text: footerText,
        popup_enabled: String(popup.enabled),
        popup_image: popup.image.trim(),
        popup_alt: popup.alt.trim(),
        popup_title: popup.title.trim(),
        popup_text: popup.text.trim(),
        popup_cta_label: popup.ctaLabel.trim(),
        popup_cta_url: popup.ctaUrl.trim(),
        popup_size: popup.size,
        popup_position: popup.position,
        popup_delay: popup.delay.trim(),
        popup_id: popup.id.trim(),
        location_name: locName.trim(),
        location_address: locAddress.trim(),
        location_meeting_times: locTimes.trim(),
        location_lat: locLat.trim(),
        location_lng: locLng.trim(),
        google_tag_id: googleTagId.trim(),
        adsense_client_id: adsenseClientId.trim(),
        google_site_verification: googleVerification.trim(),
        footer_show_publication: String(footerShowPublication),
        download_gate_form: gateForm.trim(),
        download_gate_title: gateTitle.trim(),
        download_gate_intro: gateIntro.trim(),
        download_gate_consent: gateConsent.trim(),
      });
      revalidateSiteSettings();
      toast.success('Site settings saved');
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingSettings(false); }
  };

  const saveNavSettings = async () => {
    setSavingNav(true);
    try {
      await api.patch('/api/settings', {
        nav_primary: JSON.stringify(navPrimary),
        nav_secondary: JSON.stringify(navSecondary),
      });
      revalidateSiteSettings();
      toast.success('Navigation saved');
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingNav(false); }
  };

  const saveSocialLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSocial(true);
    try {
      await api.patch('/api/settings', {
        social_facebook: socialFacebook,
        social_instagram: socialInstagram,
        social_whatsapp: socialWhatsapp,
        social_telegram: socialTelegram,
        social_youtube: socialYoutube,
        social_x: socialX,
      });
      revalidateSiteSettings();
      toast.success('Social links saved');
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingSocial(false); }
  };

  const saveNewsletterSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNl(true);
    try {
      await api.patch('/api/settings', {
        newsletter_tagline: nlTagline,
        newsletter_editors: nlEditors,
        newsletter_about: nlAbout,
        newsletter_facebook: nlFacebook,
        newsletter_subscribe_url: nlSubscribeUrl,
        newsletter_wa_groups: nlWaGroups,
        newsletter_wa_channels: nlWaChannels,
      });
      revalidateSiteSettings();
      toast.success('Newsletter settings saved');
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingNl(false); }
  };

  const saveTtsSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTts(true);
    try {
      await api.patch('/api/settings', {
        tts_enabled: String(ttsEnabled),
        tts_language: ttsLanguage,
      });
      revalidateSiteSettings();
      toast.success('TTS settings saved');
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingTts(false); }
  };

  const saveTranslationSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTranslation(true);
    try {
      await api.patch('/api/settings', {
        translation_enabled: String(translationEnabled),
        translation_languages: translationLanguages,
      });
      revalidateSiteSettings();
      toast.success('Translation settings saved');
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingTranslation(false); }
  };

  const saveStockKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStock(true);
    try {
      const payload: Record<string, string> = {};
      if (stockUnsplash && !stockUnsplash.startsWith('•')) payload.stock_unsplash_key = stockUnsplash;
      if (stockPexels && !stockPexels.startsWith('•')) payload.stock_pexels_key = stockPexels;
      if (stockPixabay && !stockPixabay.startsWith('•')) payload.stock_pixabay_key = stockPixabay;
      if (Object.keys(payload).length > 0) {
        await api.patch('/api/settings', payload);
        toast.success('Stock photo API keys saved');
      }
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingStock(false); }
  };

  const saveEmailConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEmail(true);
    try {
      const payload: Record<string, string> = {
        email_provider: emailProvider,
        email_from: emailFrom,
        email_from_name: emailFromName,
      };
      if (emailProvider === 'smtp') {
        payload.smtp_host = smtpHost;
        payload.smtp_port = smtpPort;
        payload.smtp_user = smtpUser;
        if (smtpPass && !smtpPass.startsWith('•')) payload.smtp_pass = smtpPass;
      } else {
        if (resendApiKey && !resendApiKey.startsWith('•')) payload.resend_api_key = resendApiKey;
      }
      await api.patch('/api/settings', payload);
      if (smtpPass && !smtpPass.startsWith('•')) setSmtpPass('••••••••');
      if (resendApiKey && !resendApiKey.startsWith('•')) setResendApiKey('••••••••');
      toast.success('Email settings saved');
    } catch (err: any) { toast.error(err?.message || 'Save failed'); }
    finally { setSavingEmail(false); }
  };

  const sendTestEmail = async () => {
    if (!user?.email) { toast.error('No email address on your account'); return; }
    setSendingTest(true);
    try {
      await api.post('/api/settings/email/test', { to: user.email });
      toast.success(`Test email sent to ${user.email}`);
    } catch (err: any) { toast.error(err?.message || 'Failed to send test email'); }
    finally { setSendingTest(false); }
  };

  const uploadImage = async (file: File, setter: (url: string) => void, setUploading: (v: boolean) => void) => {
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const result = await api.upload<{ url: string }>('/api/media/upload', form);
      setter(result.url);
      toast.success('Uploaded');
    } catch (err: any) { toast.error(err?.message || 'Upload failed'); }
    finally { setUploading(false); }
  };

  const saveAIConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    // Key is "new" only if it was typed (not masked). Masked = starts with •.
    const keyIsNew = aiProvider !== 'ollama' && !!aiApiKey && !aiApiKey.startsWith('•');
    // Require a key only on first-time setup (not already configured)
    if (aiProvider !== 'ollama' && !aiConfigured && !keyIsNew) {
      toast.error('Enter your API key to save'); return;
    }
    setSavingAI(true);
    try {
      await api.post('/api/ai/config', {
        provider: aiProvider,
        // Only include apiKey when user actually typed a new one — never re-send the masked placeholder
        ...(keyIsNew ? { apiKey: aiApiKey } : {}),
        apiUrl: aiProvider === 'ollama' ? aiApiUrl : undefined,
        textModel: aiTextModel || undefined,
        imageModel: (aiProvider === 'openai' || aiProvider === 'gemini') ? (aiImageModel || undefined) : undefined,
      });
      setAiConfigured(true);
      if (keyIsNew) setAiApiKey(`••••${aiApiKey.slice(-4)}`);
      toast.success('AI configuration saved');
    } catch (err: any) { toast.error(err?.message || 'Failed'); }
    finally { setSavingAI(false); }
  };

  const removeAIConfig = async () => {
    if (!confirm('Remove AI configuration?')) return;
    try {
      await api.delete('/api/ai/config');
      setAiConfigured(false); setAiApiKey(''); setAiTextModel(''); setAiImageModel('');
      toast.success('AI configuration removed');
    } catch (err: any) { toast.error(err?.message || 'Failed'); }
  };

  const refreshOllamaModels = async () => {
    setFetchingOllamaModels(true);
    try {
      const data = await api.get<any>(`/api/ai/models?ollamaUrl=${encodeURIComponent(aiApiUrl)}`);
      setAiModels(data);
      toast.success(`Found ${data.ollama?.text?.length || 0} Ollama model(s)`);
    } catch { toast.error('Could not reach Ollama server'); }
    finally { setFetchingOllamaModels(false); }
  };


  const setupTotp = async () => {
    const data = await api.post<any>('/api/auth/totp/setup');
    setQrCode(data.qrCode);
    setTotpSecret(data.secret);
    setSetupMode(true);
  };

  const verifyTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnablingTotp(true);
    try {
      await api.post('/api/auth/totp/verify', { code: totpCode });
      toast.success('2FA enabled successfully');
      setSetupMode(false);
      setQrCode(null);
      setTotpCode('');
      await refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Invalid code');
    } finally {
      setEnablingTotp(false);
    }
  };

  const disableTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    setDisablingTotp(true);
    try {
      await api.post('/api/auth/totp/disable', { code: disableCode });
      toast.success('2FA disabled');
      setDisableMode(false);
      setDisableCode('');
      await refresh();
    } catch (err: any) {
      toast.error(err?.message || 'Invalid code');
    } finally {
      setDisablingTotp(false);
    }
  };


  // Danger Zone
  const [counts, setCounts] = useState<Record<PurgeEntity, number> | null>(null);
  const [purgeTarget, setPurgeTarget] = useState<PurgeEntity | null>(null);
  const [purgeConfirm, setPurgeConfirm] = useState('');
  const [purging, setPurging] = useState(false);

  useEffect(() => {
    api.get<Record<PurgeEntity, number>>('/api/settings/counts').then(setCounts).catch(() => {});
  }, []);

  const openPurge = (entity: PurgeEntity) => { setPurgeTarget(entity); setPurgeConfirm(''); };
  const closePurge = () => { if (!purging) { setPurgeTarget(null); setPurgeConfirm(''); } };

  const confirmPurge = async () => {
    if (!purgeTarget || purgeConfirm !== 'DELETE') return;
    setPurging(true);
    try {
      const { deleted } = await api.post<{ deleted: number }>('/api/settings/purge', { entity: purgeTarget });
      toast.success(`Deleted ${deleted} ${purgeTarget}`);
      setCounts((prev) => prev ? { ...prev, [purgeTarget]: 0 } : prev);
      closePurge();
    } catch (err: any) {
      toast.error(err?.message || 'Delete failed');
    } finally {
      setPurging(false);
    }
  };

  return (
    <>
    <div className="flex gap-8 items-start">
      {/* Quick-nav sidebar */}
      <nav className="hidden lg:flex flex-col gap-0.5 w-44 shrink-0 sticky top-0">
        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-2 px-2">Jump to</p>
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="text-sm text-muted-foreground hover:text-foreground px-2 py-1.5 rounded hover:bg-muted transition-colors"
          >
            {s.label}
          </a>
        ))}
        <div className="mt-3 pt-3 border-t border-border">
          <a
            href="/admin/integrations"
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground px-2 py-1.5 rounded hover:bg-muted transition-colors"
          >
            <Plug className="h-3.5 w-3.5" /> Integrations
          </a>
        </div>
      </nav>

      <div className="flex-1 max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      {/* Site & Branding */}
      <Card id="site">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Globe className="h-4 w-4" /> Site &amp; Branding</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={saveSiteSettings} className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Site Title</Label>
              <Input value={siteTitle} onChange={(e) => setSiteTitle(e.target.value)} placeholder="Shacky CMS" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Site Description</Label>
              <textarea value={siteDescription} onChange={(e) => setSiteDescription(e.target.value)} rows={2}
                placeholder="An independent weekly publication…"
                className="w-full text-sm bg-background border border-input rounded-md p-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>

            {/* Logo upload */}
            <div className="space-y-2">
              <Label className="text-xs">Logo</Label>
              <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f, setSiteLogo, setUploadingLogo); e.target.value = ''; }} />
              {siteLogo ? (
                <div className="flex items-center gap-3 p-2 border border-border rounded-md">
                  {/* Checkered background shows PNG transparency */}
                  <div className="rounded overflow-hidden shrink-0"
                    style={{ backgroundImage: 'repeating-conic-gradient(#80808022 0% 25%, transparent 0% 50%)', backgroundSize: '10px 10px' }}>
                    <img src={siteLogo} alt="Logo" className="h-10 w-auto max-w-[140px] object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground truncate">{siteLogo.split('/').pop()}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => logoInputRef.current?.click()} disabled={uploadingLogo}>
                      {uploadingLogo ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />} Replace
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground" onClick={() => setSiteLogo('')}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => logoInputRef.current?.click()} disabled={uploadingLogo}
                  className="flex items-center gap-2 w-full border-2 border-dashed border-border rounded-md px-4 py-3 text-sm text-muted-foreground hover:border-primary hover:text-foreground transition-colors">
                  {uploadingLogo ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                  {uploadingLogo ? 'Uploading…' : 'Upload logo image'}
                  <span className="text-xs ml-auto opacity-60">PNG (transparent), SVG, WebP</span>
                </button>
              )}
              <Input value={siteLogo} onChange={(e) => setSiteLogo(e.target.value)} placeholder="Or paste a URL…" className="text-xs" />
              {siteLogo && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    id="header-show-title"
                    type="checkbox"
                    checked={headerShowTitle}
                    onChange={(e) => setHeaderShowTitle(e.target.checked)}
                    className="h-4 w-4 rounded border-input"
                  />
                  <Label htmlFor="header-show-title" className="text-xs cursor-pointer">
                    Show site title next to logo in header
                  </Label>
                </div>
              )}
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="header-show-tagline"
                  type="checkbox"
                  checked={headerShowTagline}
                  onChange={(e) => setHeaderShowTagline(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="header-show-tagline" className="text-xs cursor-pointer">
                  Show tagline in site header (uses the tagline set below under Newsletter)
                </Label>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="header-show-editors"
                  type="checkbox"
                  checked={headerShowEditors}
                  onChange={(e) => setHeaderShowEditors(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="header-show-editors" className="text-xs cursor-pointer">
                  Show editors line in site header (uses the editors list set below under Newsletter)
                </Label>
              </div>
            </div>

            {/* Typography */}
            <div className="space-y-3 rounded-md border border-border p-3">
              <div>
                <Label className="text-xs font-semibold">Typography</Label>
                <p className="text-xs text-muted-foreground">Overrides the theme&apos;s fonts and article sizes on the public site. Leave on &ldquo;Theme default&rdquo; / empty to keep the theme&apos;s own look.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="font-heading" className="text-xs">Title / heading font</Label>
                  <select id="font-heading" value={fontHeading} onChange={(e) => setFontHeading(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Theme default</option>
                    {Object.entries(FONT_PRESETS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="font-body" className="text-xs">Text (body) font</Label>
                  <select id="font-body" value={fontBody} onChange={(e) => setFontBody(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="">Theme default</option>
                    {Object.entries(FONT_PRESETS).map(([id, f]) => <option key={id} value={id}>{f.label}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="font-title-size" className="text-xs">Article title size (px, {TITLE_SIZE_RANGE.min}–{TITLE_SIZE_RANGE.max})</Label>
                  <Input id="font-title-size" type="number" inputMode="numeric" min={TITLE_SIZE_RANGE.min} max={TITLE_SIZE_RANGE.max}
                    placeholder="Theme default" value={fontTitleSize} onChange={(e) => setFontTitleSize(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="font-body-size" className="text-xs">Article text size (px, {BODY_SIZE_RANGE.min}–{BODY_SIZE_RANGE.max})</Label>
                  <Input id="font-body-size" type="number" inputMode="numeric" min={BODY_SIZE_RANGE.min} max={BODY_SIZE_RANGE.max}
                    placeholder="Theme default" value={fontBodySize} onChange={(e) => setFontBodySize(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Appearance */}
            <div className="space-y-3 rounded-md border border-border p-3">
              <Label className="text-xs font-semibold">Appearance</Label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="site-theme" className="text-xs">Theme</Label>
                  <select id="site-theme" value={siteTheme} onChange={(e) => setSiteTheme(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="default">Default (Neo Classic)</option>
                    <option value="samvidhan">Samvidhan — saffron / terracotta, Devanagari</option>
                    <option value="lokayat">Lokayat — newsprint, ink &amp; signal red, poster headlines</option>
                    <option value="thet">Thet — ink black &amp; signal red, heavy Devanagari headlines</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="site-lang" className="text-xs">Site language</Label>
                  <select id="site-lang" value={siteLang} onChange={(e) => setSiteLang(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm">
                    <option value="en">English</option>
                    <option value="mr">मराठी (Marathi)</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                  <p className="text-[11px] text-muted-foreground">Sets the page language and the labels in the header, footer and search.</p>
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="footer-text" className="text-xs">Footer text</Label>
                <Input id="footer-text" value={footerText} onChange={(e) => setFooterText(e.target.value)}
                  placeholder="Leave blank for “© year Site name. All rights reserved.”" className="text-sm" />
              </div>
              <div className="space-y-3 rounded-md border border-border p-3">
                <p className="text-xs font-medium">Announcement popup</p>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={popup.enabled} onChange={(e) => setPop('enabled', e.target.checked)} />
                  Show the popup on the public site
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="popup-image" className="text-xs">Poster image URL (optional)</Label>
                    <Input id="popup-image" value={popup.image} onChange={(e) => setPop('image', e.target.value)} placeholder="/popups/event.jpg or a Media Library URL" className="text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="popup-alt" className="text-xs">Poster description (for screen readers)</Label>
                    <Input id="popup-alt" value={popup.alt} onChange={(e) => setPop('alt', e.target.value)} placeholder="" className="text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="popup-title" className="text-xs">Title (optional)</Label>
                    <Input id="popup-title" value={popup.title} onChange={(e) => setPop('title', e.target.value)} placeholder="" className="text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="popup-id" className="text-xs">Popup version</Label>
                    <Input id="popup-id" value={popup.id} onChange={(e) => setPop('id', e.target.value)} placeholder="e.g. jan-2027-camp" className="text-sm" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="popup-text" className="text-xs">Text (optional)</Label>
                  <textarea id="popup-text" value={popup.text} onChange={(e) => setPop('text', e.target.value)} rows={3}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="popup-cta-label" className="text-xs">Button label (optional)</Label>
                    <Input id="popup-cta-label" value={popup.ctaLabel} onChange={(e) => setPop('ctaLabel', e.target.value)} placeholder="Register now" className="text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="popup-cta-url" className="text-xs">Link (button and poster)</Label>
                    <Input id="popup-cta-url" value={popup.ctaUrl} onChange={(e) => setPop('ctaUrl', e.target.value)} placeholder="https://… or /page-slug" className="text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="popup-size" className="text-xs">Size</Label>
                    <select id="popup-size" value={popup.size} onChange={(e) => setPop('size', e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"><option value="sm">Small</option><option value="md">Medium</option><option value="lg">Large</option></select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="popup-position" className="text-xs">Position</Label>
                    <select id="popup-position" value={popup.position} onChange={(e) => setPop('position', e.target.value)} className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"><option value="center">Centre (with dimmed backdrop)</option><option value="bottom-right">Bottom right</option><option value="bottom-left">Bottom left</option><option value="top-right">Top right</option><option value="top-left">Top left</option></select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="popup-delay" className="text-xs">Show after (seconds)</Label>
                    <Input id="popup-delay" value={popup.delay} onChange={(e) => setPop('delay', e.target.value)} placeholder="1.2" className="text-sm" />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">Visitors see it once per browsing session: closing it hides it until they close the tab or browser, then it shows again on their next visit. Changing the version shows it again straight away to anyone who closed the old one. Corner positions don’t block the page.</p>
              </div>
              <div className="space-y-3 rounded-md border border-border p-3">
                <p className="text-xs font-medium">“Visit us” block (footer + map)</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="loc-name" className="text-xs">Place name</Label>
                    <Input id="loc-name" value={locName} onChange={(e) => setLocName(e.target.value)} placeholder="Lokayat Hall" className="text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="loc-times" className="text-xs">Meeting times</Label>
                    <Input id="loc-times" value={locTimes} onChange={(e) => setLocTimes(e.target.value)} placeholder="Every Sunday, 5 to 7:30 pm" className="text-sm" />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="loc-address" className="text-xs">Address (leave blank to hide the block)</Label>
                  <Input id="loc-address" value={locAddress} onChange={(e) => setLocAddress(e.target.value)} className="text-sm" />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="loc-lat" className="text-xs">Latitude</Label>
                    <Input id="loc-lat" value={locLat} onChange={(e) => setLocLat(e.target.value)} placeholder="18.509484" className="text-sm" />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="loc-lng" className="text-xs">Longitude</Label>
                    <Input id="loc-lng" value={locLng} onChange={(e) => setLocLng(e.target.value)} placeholder="73.8304743" className="text-sm" />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">Right-click the spot in Google Maps to copy its coordinates. With coordinates set, the footer shows a map and a “Get directions” link.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="google-tag-id" className="text-xs">Google tag ID</Label>
                  <Input id="google-tag-id" value={googleTagId} onChange={(e) => setGoogleTagId(e.target.value)} placeholder="G-XXXXXXXXXX or GT-XXXXXXX" className="text-sm" />
                  <p className="text-[11px] text-muted-foreground">Analytics on public pages (not the admin).</p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="google-verification" className="text-xs">Search Console verification</Label>
                  <Input id="google-verification" value={googleVerification} onChange={(e) => setGoogleVerification(e.target.value)} placeholder="token(s), comma separated" className="text-sm" />
                  <p className="text-[11px] text-muted-foreground">The content value of google-site-verification.</p>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="adsense-client-id" className="text-xs">AdSense publisher ID</Label>
                  <Input id="adsense-client-id" value={adsenseClientId} onChange={(e) => setAdsenseClientId(e.target.value)} placeholder="ca-pub-0000000000000000" className="text-sm" />
                  <p className="text-[11px] text-muted-foreground">Loads the Google AdSense script on public pages (not the admin).</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input id="footer-show-publication" type="checkbox" checked={footerShowPublication}
                  onChange={(e) => setFooterShowPublication(e.target.checked)} className="h-4 w-4 rounded border-input" />
                <Label htmlFor="footer-show-publication" className="text-xs cursor-pointer">
                  Show “Home / All Issues” column in the footer (turn off for non-magazine sites)
                </Label>
              </div>
            </div>

            {/* Download gate */}
            <div className="space-y-3 rounded-md border border-border p-3">
              <div>
                <Label className="text-xs font-semibold">Download gate</Label>
                <p className="text-[11px] text-muted-foreground">
                  Ask visitors for name, mobile and email once per browser before they download a document (PDF, Word, PowerPoint, Excel, ZIP).
                  Create a form under Forms with the fields <code>name</code>, <code>mobile</code>, <code>email</code>, <code>file</code>, <code>page</code>, <code>consent</code>, then enter its slug here.
                  Leave blank to turn it off. File links stay public, so links already shared elsewhere keep working.
                </p>
              </div>
              <div className="space-y-1">
                <Label htmlFor="gate-form" className="text-xs">Form slug</Label>
                <Input id="gate-form" value={gateForm} onChange={(e) => setGateForm(e.target.value)} placeholder="download-access" className="text-sm" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="gate-title" className="text-xs">Dialog title (optional)</Label>
                  <Input id="gate-title" value={gateTitle} onChange={(e) => setGateTitle(e.target.value)} className="text-sm" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gate-intro" className="text-xs">Dialog intro (optional)</Label>
                  <Input id="gate-intro" value={gateIntro} onChange={(e) => setGateIntro(e.target.value)} className="text-sm" />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="gate-consent" className="text-xs">Consent wording (optional)</Label>
                <Input id="gate-consent" value={gateConsent} onChange={(e) => setGateConsent(e.target.value)} className="text-sm" />
              </div>
            </div>

            {/* Favicon upload */}
            <div className="space-y-2">
              <Label className="text-xs">Favicon</Label>
              <input ref={faviconInputRef} type="file" accept="image/*" className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadImage(f, setSiteFavicon, setUploadingFavicon); e.target.value = ''; }} />
              {siteFavicon ? (
                <div className="flex items-center gap-3 p-2 border border-border rounded-md bg-muted/30">
                  <img src={siteFavicon} alt="Favicon" className="h-8 w-8 object-contain rounded" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground truncate">{siteFavicon.split('/').pop()}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button type="button" size="sm" variant="outline" className="h-7 gap-1 text-xs" onClick={() => faviconInputRef.current?.click()} disabled={uploadingFavicon}>
                      {uploadingFavicon ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />} Replace
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground" onClick={() => setSiteFavicon('')}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => faviconInputRef.current?.click()} disabled={uploadingFavicon}
                  className="flex items-center gap-2 w-full border-2 border-dashed border-border rounded-md px-4 py-3 text-sm text-muted-foreground hover:border-primary hover:text-foreground transition-colors">
                  {uploadingFavicon ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                  {uploadingFavicon ? 'Uploading…' : 'Upload favicon'}
                  <span className="text-xs ml-auto opacity-60">32×32 or 64×64 recommended</span>
                </button>
              )}
              <Input value={siteFavicon} onChange={(e) => setSiteFavicon(e.target.value)} placeholder="Or paste a URL…" className="text-xs" />
            </div>


            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Code Injection &lt;head&gt;</Label>
                <textarea value={codeHead} onChange={(e) => setCodeHead(e.target.value)} rows={3}
                  placeholder="<!-- Analytics, etc -->"
                  className="w-full text-xs font-mono bg-background border border-input rounded-md p-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Code Injection &lt;/body&gt;</Label>
                <textarea value={codeFoot} onChange={(e) => setCodeFoot(e.target.value)} rows={3}
                  placeholder="<!-- Footer scripts -->"
                  className="w-full text-xs font-mono bg-background border border-input rounded-md p-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
              </div>
            </div>
            <Button type="submit" disabled={savingSettings} className="gap-2">
              {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Navigation */}
      <Card id="navigation">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Menu className="h-4 w-4" /> Navigation</CardTitle></CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <div>
              <p className="text-sm font-medium">Header Menu</p>
              <p className="text-xs text-muted-foreground mt-0.5">Links shown in the top navigation bar. Drag ↑↓ to reorder.</p>
            </div>
            <NavMenuEditor value={navPrimary} onChange={setNavPrimary} />
          </div>

          <div className="space-y-2">
            <div>
              <p className="text-sm font-medium">Footer Menu</p>
              <p className="text-xs text-muted-foreground mt-0.5">Links shown in the site footer.</p>
            </div>
            <NavMenuEditor value={navSecondary} onChange={setNavSecondary} />
          </div>

          <Button onClick={saveNavSettings} disabled={savingNav} className="gap-2">
            {savingNav ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Navigation
          </Button>
        </CardContent>
      </Card>

      {/* Social Links */}
      <Card id="social">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Globe className="h-4 w-4" /> Social Links</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Social profile URLs shown in the site header and footer. Leave blank to hide an icon.
          </p>
          <form onSubmit={saveSocialLinks} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="social_facebook">Facebook</Label>
                <Input id="social_facebook" placeholder="https://facebook.com/yourpage" value={socialFacebook} onChange={(e) => setSocialFacebook(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="social_instagram">Instagram</Label>
                <Input id="social_instagram" placeholder="https://instagram.com/yourhandle" value={socialInstagram} onChange={(e) => setSocialInstagram(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="social_whatsapp">WhatsApp</Label>
                <Input id="social_whatsapp" placeholder="https://wa.me/919876543210" value={socialWhatsapp} onChange={(e) => setSocialWhatsapp(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="social_telegram">Telegram</Label>
                <Input id="social_telegram" placeholder="https://t.me/yourchannel" value={socialTelegram} onChange={(e) => setSocialTelegram(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="social_youtube">YouTube</Label>
                <Input id="social_youtube" placeholder="https://youtube.com/@yourchannel" value={socialYoutube} onChange={(e) => setSocialYoutube(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="social_x">X (Twitter)</Label>
                <Input id="social_x" placeholder="https://x.com/yourhandle" value={socialX} onChange={(e) => setSocialX(e.target.value)} />
              </div>
            </div>
            <Button type="submit" disabled={savingSocial} className="gap-2">
              {savingSocial ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Social Links
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Newsletter & WhatsApp */}
      <Card id="newsletter">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Mail className="h-4 w-4" /> Newsletter &amp; WhatsApp</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Configure the branding and links used when generating HTML newsletters and WhatsApp messages from campaigns.
          </p>
          <form onSubmit={saveNewsletterSettings} className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Tagline</Label>
              <Input value={nlTagline} onChange={(e) => setNlTagline(e.target.value)} placeholder="India's oldest Socialist Weekly!" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Editors (one per line, e.g. "Editor: Dr. G.G. Parikh")</Label>
              <textarea value={nlEditors} onChange={(e) => setNlEditors(e.target.value)} rows={3}
                placeholder={"Editor: Dr. G.G. Parikh\nAssociate Editor: Neeraj Jain\nManaging Editor: Guddi"}
                className="w-full text-sm bg-background border border-input rounded-md p-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">About (short paragraph used in email footer and WhatsApp footer)</Label>
              <textarea value={nlAbout} onChange={(e) => setNlAbout(e.target.value)} rows={3}
                placeholder="An independent socialist journal raising its voice of principled dissent…"
                className="w-full text-sm bg-background border border-input rounded-md p-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Facebook URL</Label>
                <Input value={nlFacebook} onChange={(e) => setNlFacebook(e.target.value)} placeholder="https://facebook.com/yourpage" type="url" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Subscribe Page URL</Label>
                <Input value={nlSubscribeUrl} onChange={(e) => setNlSubscribeUrl(e.target.value)} placeholder="https://yoursite.com/subscribe" type="url" />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">WhatsApp Groups — Digest footer (JSON)</Label>
              <p className="text-xs text-muted-foreground">Array of groups shown at the bottom of each digest part.</p>
              <textarea value={nlWaGroups} onChange={(e) => setNlWaGroups(e.target.value)} rows={3}
                placeholder={'[{"label":"Group 1","url":"https://chat.whatsapp.com/..."},{"label":"Group 2","url":"..."}]'}
                className="w-full text-xs font-mono bg-background border border-input rounded-md p-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">WhatsApp Channels — Per-article footer (JSON)</Label>
              <p className="text-xs text-muted-foreground">Each channel generates its own set of per-article messages with a custom footer.</p>
              <textarea value={nlWaChannels} onChange={(e) => setNlWaChannels(e.target.value)} rows={5}
                placeholder={'[{"id":"abhivyakti","name":"Abhivyakti","links":[{"label":"Join English Channel","url":"https://..."},{"label":"Join Marathi Channel","url":"https://..."}]}]'}
                className="w-full text-xs font-mono bg-background border border-input rounded-md p-2 resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>

            <Button type="submit" disabled={savingNl} className="gap-2">
              {savingNl ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Newsletter Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Translation */}
      <Card id="translation">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Languages className="h-4 w-4" /> Translation</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Show language buttons on article pages so readers can translate content using Google Translate.
          </p>
          <form onSubmit={saveTranslationSettings} className="space-y-4">
            <div className="flex items-center gap-3">
              <input
                id="translation-enabled"
                type="checkbox"
                checked={translationEnabled}
                onChange={(e) => setTranslationEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <Label htmlFor="translation-enabled" className="text-sm font-medium cursor-pointer">
                Enable browser translation buttons
              </Label>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Languages (comma-separated codes)</Label>
              <Input
                value={translationLanguages}
                onChange={(e) => setTranslationLanguages(e.target.value)}
                placeholder="mr,hi"
                className="max-w-xs text-sm font-mono"
                disabled={!translationEnabled}
              />
              <p className="text-xs text-muted-foreground">e.g. <code>mr</code> = Marathi, <code>hi</code> = Hindi. Default: <code>mr,hi</code></p>
            </div>
            <Button type="submit" disabled={savingTranslation} className="gap-2">
              {savingTranslation ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Translation Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Text to Speech */}
      <Card id="tts">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Volume2 className="h-4 w-4" /> Text to Speech</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Show a Play button on article pages so readers can listen to articles using the browser&apos;s built-in speech engine. No API key required.
          </p>
          <form onSubmit={saveTtsSettings} className="space-y-4">
            <div className="flex items-center gap-3">
              <input
                id="tts-enabled"
                type="checkbox"
                checked={ttsEnabled}
                onChange={(e) => setTtsEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              <Label htmlFor="tts-enabled" className="text-sm font-medium cursor-pointer">
                Enable text-to-speech on articles
              </Label>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Language / voice code</Label>
              <Input
                value={ttsLanguage}
                onChange={(e) => setTtsLanguage(e.target.value)}
                placeholder="mr-IN"
                className="max-w-xs text-sm font-mono"
                disabled={!ttsEnabled}
              />
              <p className="text-xs text-muted-foreground">
                BCP-47 code: <code>mr-IN</code> = Marathi, <code>hi-IN</code> = Hindi, <code>en-US</code> = English.
                Voice availability depends on the reader&apos;s OS and browser.
              </p>
            </div>
            <Button type="submit" disabled={savingTts} className="gap-2">
              {savingTts ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save TTS Settings
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Profile */}
      <Card id="profile">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Key className="h-4 w-4" /> My Profile</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Display Name</Label>
              <Input value={profileName} onChange={(e) => setProfileName(e.target.value)} placeholder="Your name" />
            </div>
            <div className="border-t border-border pt-4 space-y-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Change Password</p>
              <div className="space-y-1">
                <Label className="text-xs">Current Password</Label>
                <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="••••••••••••" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">New Password (min 12 chars)</Label>
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••••••" />
              </div>
            </div>
            <Button type="submit" disabled={savingProfile} className="gap-2">
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Profile
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Stock Photos */}
      <Card id="stock">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Camera className="h-4 w-4" /> Stock Photos API Keys</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Connect free stock photo services to search and use copyright-free images in your posts.
            <strong> Wikimedia Commons works without any key.</strong>
          </p>
          <form onSubmit={saveStockKeys} className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-black" />
                Unsplash Access Key
              </Label>
              <Input
                value={stockUnsplash}
                onChange={(e) => setStockUnsplash(e.target.value)}
                placeholder="Paste your Unsplash Client-ID key…"
                type={stockUnsplash.startsWith('•') ? 'password' : 'text'}
                onFocus={(e) => { if (e.target.value.startsWith('•')) setStockUnsplash(''); }}
              />
              <p className="text-xs text-muted-foreground">
                Get a free key at <a href="https://unsplash.com/developers" target="_blank" rel="noopener noreferrer" className="text-primary underline">unsplash.com/developers</a>
              </p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#05A081]" />
                Pexels API Key
              </Label>
              <Input
                value={stockPexels}
                onChange={(e) => setStockPexels(e.target.value)}
                placeholder="Paste your Pexels API key…"
                type={stockPexels.startsWith('•') ? 'password' : 'text'}
                onFocus={(e) => { if (e.target.value.startsWith('•')) setStockPexels(''); }}
              />
              <p className="text-xs text-muted-foreground">
                Get a free key at <a href="https://www.pexels.com/api/" target="_blank" rel="noopener noreferrer" className="text-primary underline">pexels.com/api</a>
              </p>
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#2EC66E]" />
                Pixabay API Key
              </Label>
              <Input
                value={stockPixabay}
                onChange={(e) => setStockPixabay(e.target.value)}
                placeholder="Paste your Pixabay API key…"
                type={stockPixabay.startsWith('•') ? 'password' : 'text'}
                onFocus={(e) => { if (e.target.value.startsWith('•')) setStockPixabay(''); }}
              />
              <p className="text-xs text-muted-foreground">
                Get a free key at <a href="https://pixabay.com/api/docs/" target="_blank" rel="noopener noreferrer" className="text-primary underline">pixabay.com/api</a>
              </p>
            </div>
            <Button type="submit" disabled={savingStock} className="gap-2">
              {savingStock ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save API Keys
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Email */}
      <Card id="email">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Mail className="h-4 w-4" /> Email</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={saveEmailConfig} className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Provider</Label>
              <div className="flex gap-3">
                {(['smtp', 'resend'] as const).map((p) => (
                  <label key={p} className={`flex items-center gap-2 px-3 py-2 rounded-md border cursor-pointer text-sm transition-colors ${emailProvider === p ? 'border-primary bg-primary/5 text-primary font-medium' : 'border-border text-muted-foreground hover:border-muted-foreground'}`}>
                    <input type="radio" name="emailProvider" value={p} checked={emailProvider === p}
                      onChange={() => setEmailProvider(p)} className="sr-only" />
                    {p === 'smtp' ? 'SMTP' : 'Resend'}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">From email</Label>
                <Input className="h-8 text-sm" placeholder="noreply@yourdomain.com" value={emailFrom} onChange={(e) => setEmailFrom(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">From name</Label>
                <Input className="h-8 text-sm" placeholder="My Publication" value={emailFromName} onChange={(e) => setEmailFromName(e.target.value)} />
              </div>
            </div>

            {/* min-h matches SMTP section height to prevent layout shift when switching providers */}
            <div className="min-h-[136px]">
              {emailProvider === 'smtp' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2 space-y-1">
                      <Label className="text-xs">SMTP Host</Label>
                      <Input className="h-8 text-sm" placeholder="smtp.example.com" value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Port</Label>
                      <Input className="h-8 text-sm" type="number" placeholder="587" value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">SMTP Username</Label>
                      <Input className="h-8 text-sm" placeholder="user@example.com" value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">SMTP Password</Label>
                      <Input className="h-8 text-sm" type="password" placeholder={smtpPass.startsWith('•') ? 'Saved — type to change' : 'Password'} value={smtpPass} onFocus={(e) => { if (e.target.value.startsWith('•')) setSmtpPass(''); }} onChange={(e) => setSmtpPass(e.target.value)} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <Label className="text-xs">Resend API Key</Label>
                  <Input className="h-8 text-sm" type="password" placeholder={resendApiKey.startsWith('•') ? 'Saved — type to change' : 're_xxxxxxxxxx'} value={resendApiKey} onFocus={(e) => { if (e.target.value.startsWith('•')) setResendApiKey(''); }} onChange={(e) => setResendApiKey(e.target.value)} />
                  <p className="text-xs text-muted-foreground">Get a free key at <a href="https://resend.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">resend.com</a></p>
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <Button type="submit" disabled={savingEmail} className="gap-2">
                {savingEmail ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
              </Button>
              <Button type="button" variant="outline" disabled={sendingTest} onClick={sendTestEmail} className="gap-2">
                {sendingTest ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Send test email
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* AI Configuration */}
      <Card id="ai">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" /> AI Configuration</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Connect an AI provider to enable article writing assistance, SEO suggestions, and featured image generation.
          </p>
          <form onSubmit={saveAIConfig} className="space-y-4">
            {/* Provider selector */}
            <div className="space-y-1">
              <Label className="text-xs">Provider</Label>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { id: 'openai',  label: 'OpenAI',         sub: 'GPT-4o · DALL-E · paid' },
                  { id: 'gemini',  label: 'Google Gemini',  sub: 'Gemini · Imagen · paid' },
                  { id: 'groq',    label: 'Groq',           sub: 'Llama · Mixtral · free' },
                  { id: 'ollama',  label: 'Ollama',         sub: 'Local models · free' },
                ] as const).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => { setAiProvider(p.id); setAiTextModel(''); setAiImageModel(''); }}
                    className={`py-2 px-3 rounded-md border text-left transition-colors ${
                      aiProvider === p.id ? 'border-primary bg-primary/5 text-primary' : 'border-border text-muted-foreground hover:text-foreground hover:border-border/80'
                    }`}
                  >
                    <div className="text-sm font-medium">{p.label}</div>
                    <div className="text-xs opacity-60 mt-0.5">{p.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Ollama: URL field */}
            {aiProvider === 'ollama' ? (
              <div className="space-y-1">
                <Label className="text-xs">Ollama Server URL</Label>
                <div className="flex gap-2">
                  <Input
                    value={aiApiUrl}
                    onChange={(e) => setAiApiUrl(e.target.value)}
                    placeholder="http://localhost:11434"
                  />
                  <Button
                    type="button" variant="outline" size="sm"
                    onClick={refreshOllamaModels}
                    disabled={fetchingOllamaModels}
                    className="shrink-0 gap-1.5"
                  >
                    {fetchingOllamaModels ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Fetch models
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Install from <a href="https://ollama.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">ollama.com</a>. Run <code className="bg-muted px-1 rounded">ollama pull llama3.2</code> to download a model.
                </p>
              </div>
            ) : (
              /* API Key for all other providers */
              <div className="space-y-1">
                <Label className="text-xs">
                  {aiProvider === 'openai' ? 'OpenAI' : aiProvider === 'gemini' ? 'Gemini' : 'Groq'} API Key
                </Label>
                <Input
                  value={aiApiKey}
                  onChange={(e) => setAiApiKey(e.target.value)}
                  onFocus={(e) => { if (e.target.value.startsWith('•')) setAiApiKey(''); }}
                  placeholder={aiProvider === 'openai' ? 'sk-…' : aiProvider === 'groq' ? 'gsk_…' : 'AI…'}
                  type={aiApiKey.startsWith('•') ? 'password' : 'text'}
                />
                <p className="text-xs text-muted-foreground">
                  {aiProvider === 'openai' && <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">platform.openai.com/api-keys</a>}
                  {aiProvider === 'gemini' && <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-primary underline">aistudio.google.com/app/apikey</a>}
                  {aiProvider === 'groq' && <><a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-primary underline">console.groq.com/keys</a> — free tier, very fast</>}
                </p>
              </div>
            )}

            {/* Model selectors */}
            <div className={`grid gap-3 ${(aiProvider === 'openai' || aiProvider === 'gemini') ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <div className="space-y-1">
                <Label className="text-xs">Text / Writing Model</Label>
                {aiProvider === 'ollama' ? (
                  <Input
                    value={aiTextModel}
                    onChange={(e) => setAiTextModel(e.target.value)}
                    placeholder="e.g. llama3.2"
                    className="text-sm"
                  />
                ) : (
                  <select
                    value={aiTextModel}
                    onChange={(e) => setAiTextModel(e.target.value)}
                    className="w-full h-9 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">— default —</option>
                    {(aiModels[aiProvider]?.text || []).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                )}
              </div>
              {(aiProvider === 'openai' || aiProvider === 'gemini') && (
                <div className="space-y-1">
                  <Label className="text-xs">Image Generation Model</Label>
                  <select
                    value={aiImageModel}
                    onChange={(e) => setAiImageModel(e.target.value)}
                    className="w-full h-9 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">— default —</option>
                    {(aiModels[aiProvider]?.image || []).map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {(aiProvider === 'groq' || aiProvider === 'ollama') && (
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                Image generation is not supported with {aiProvider === 'ollama' ? 'Ollama' : 'Groq'}. Use OpenAI or Gemini to generate featured images.
              </p>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={savingAI} className="gap-2">
                {savingAI ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save AI Config
              </Button>
              {aiConfigured && (
                <Button type="button" variant="outline" onClick={removeAIConfig} className="text-destructive hover:text-destructive border-destructive/30">
                  Remove
                </Button>
              )}
            </div>

            {aiConfigured && (
              <div className="flex items-center gap-1.5 text-xs text-green-600">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                AI configured · {
                  aiProvider === 'openai' ? 'OpenAI' :
                  aiProvider === 'gemini' ? 'Google Gemini' :
                  aiProvider === 'groq' ? 'Groq (free)' : 'Ollama (local)'
                } is ready
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Two-Factor Auth */}
      <Card id="2fa">
        <CardHeader>
          <CardTitle className="text-base">Two-Factor Authentication</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {user?.totpEnabled ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-green-600">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                2FA is enabled on your account
              </div>
              {disableMode ? (
                <form onSubmit={disableTotp} className="flex gap-2 items-start">
                  <Input
                    placeholder="Enter your 6-digit code to confirm"
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value)}
                    maxLength={6}
                    inputMode="numeric"
                    className="max-w-xs"
                  />
                  <Button type="submit" variant="destructive" disabled={disablingTotp || disableCode.length < 6}>
                    {disablingTotp ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm Disable'}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => { setDisableMode(false); setDisableCode(''); }}>Cancel</Button>
                </form>
              ) : (
                <Button onClick={() => setDisableMode(true)} variant="outline" className="text-destructive hover:text-destructive gap-2">
                  Disable 2FA
                </Button>
              )}
            </div>
          ) : setupMode ? (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Scan this QR code with your authenticator app:</p>
              {qrCode && <img src={qrCode} alt="TOTP QR Code" className="w-48 h-48 border rounded" />}
              <p className="text-xs font-mono bg-muted p-2 rounded break-all">Secret: {totpSecret}</p>
              <form onSubmit={verifyTotp} className="flex gap-2">
                <Input
                  placeholder="Enter 6-digit code"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  maxLength={6}
                  inputMode="numeric"
                  className="max-w-xs"
                />
                <Button type="submit" disabled={enablingTotp || totpCode.length < 6}>
                  {enablingTotp ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify & Enable'}
                </Button>
              </form>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Add an extra layer of security to your account.</p>
              <Button onClick={setupTotp} variant="outline" className="gap-2">
                <Key className="h-4 w-4" /> Set up 2FA
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Danger Zone */}
      <Card id="danger" className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-4 w-4" /> Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          <p className="text-sm text-muted-foreground mb-4">
            Permanently delete all records of a given type. These actions are irreversible.
          </p>
          <div className="divide-y border border-destructive/20 rounded-lg">
            {PURGEABLE.map(({ entity, label, description }) => (
              <div key={entity} className="flex items-center justify-between px-4 py-3 gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{label}
                    {counts && (
                      <span className="ml-2 text-xs text-muted-foreground font-normal">
                        ({counts[entity].toLocaleString()} records)
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openPurge(entity)}
                  className="shrink-0 text-destructive border-destructive/40 hover:bg-destructive hover:text-destructive-foreground"
                  disabled={counts?.[entity] === 0}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete All
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      </div>
    </div>

    {/* Purge confirmation dialog */}
    <Dialog open={!!purgeTarget} onOpenChange={(open) => { if (!open) closePurge(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Delete {PURGEABLE.find((p) => p.entity === purgeTarget)?.label}?
          </DialogTitle>
          <DialogDescription>
            {PURGEABLE.find((p) => p.entity === purgeTarget)?.description}
            {' '}This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          <Label className="text-sm">Type <span className="font-mono font-bold">DELETE</span> to confirm</Label>
          <Input
            value={purgeConfirm}
            onChange={(e) => setPurgeConfirm(e.target.value)}
            placeholder="DELETE"
            autoComplete="off"
            className="font-mono"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={closePurge} disabled={purging}>Cancel</Button>
          <Button
            variant="destructive"
            onClick={confirmPurge}
            disabled={purgeConfirm !== 'DELETE' || purging}
            className="gap-2"
          >
            {purging ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {purging ? 'Deleting…' : 'Delete permanently'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
