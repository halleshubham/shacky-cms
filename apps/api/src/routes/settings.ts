import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { prisma } from '../plugins/prisma.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { sendMail } from '../services/email.js';
import { invalidateSettingsCache } from '../utils/settingsCache.js';

// requireAdmin lets both superadmin and editor through, but these keys hold
// live third-party credentials (AI provider key, SMTP password, Botsab/
// Resend/stock-photo API keys). An editor account needs to see THAT one is
// configured (to know whether e.g. AI generation will work) but not the
// plaintext value itself — only superadmin gets the real value back.
const SECRET_KEYS = new Set([
  'ai_api_key',
  'smtp_pass',
  'resend_api_key',
  'botsab_api_key',
  'stock_unsplash_key',
  'stock_pexels_key',
  'stock_pixabay_key',
]);

function redactSecretsForNonSuperadmin(req: FastifyRequest, out: Record<string, string>): Record<string, string> {
  if (req.user?.role === 'superadmin') return out;
  for (const key of SECRET_KEYS) {
    if (out[key]) out[key] = '***';
  }
  return out;
}

// Public site settings keys (returned without auth)
const PUBLIC_KEYS = [
  'site_title', 'site_description', 'site_logo', 'site_icon',
  'site_cover', 'site_lang', 'nav_primary', 'nav_secondary',
  'code_injection_head', 'code_injection_foot',
  'translation_enabled', 'translation_languages',
  'tts_enabled', 'tts_language',
  'header_show_title', 'header_show_tagline', 'header_show_editors',
  'newsletter_tagline', 'newsletter_editors',
  'homepage_sections',
  'site_theme', 'font_heading', 'font_body', 'font_title_size', 'font_body_size', 'footer_text', 'footer_show_publication',
  'google_tag_id', 'google_site_verification', 'adsense_client_id',
  'location_name', 'location_address', 'location_meeting_times', 'location_lat', 'location_lng',
  'social_facebook', 'social_instagram', 'social_whatsapp',
  'social_telegram', 'social_youtube', 'social_x',
  'popup_enabled', 'popup_image', 'popup_alt', 'popup_title', 'popup_text', 'popup_cta_label', 'popup_cta_url',
  'popup_size', 'popup_position', 'popup_delay', 'popup_id',
  'download_gate_form', 'download_gate_title', 'download_gate_intro', 'download_gate_consent',
];

const settingsRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /settings/public — no auth required (used by public frontend)
  fastify.get('/public', async (_req, reply) => {
    const rows = await prisma.setting.findMany({ where: { key: { in: PUBLIC_KEYS } } });
    const raw: Record<string, string> = {};
    for (const r of rows) raw[r.key] = r.value;
    const out: Record<string, unknown> = { ...raw };
    // Parse JSON fields
    if (raw.nav_primary) { try { out.nav_primary = JSON.parse(raw.nav_primary); } catch { /* keep raw */ } }
    if (raw.nav_secondary) { try { out.nav_secondary = JSON.parse(raw.nav_secondary); } catch { /* keep raw */ } }
    if (raw.homepage_sections) { try { out.homepage_sections = JSON.parse(raw.homepage_sections); } catch { out.homepage_sections = []; } }
    return reply.send(out);
  });

  // GET /settings — all settings, admin only (editor gets secret values redacted)
  fastify.get('/', { preHandler: [authenticate, requireAdmin] }, async (req, reply) => {
    const rows = await prisma.setting.findMany({ orderBy: { key: 'asc' } });
    const out: Record<string, string> = {};
    for (const r of rows) out[r.key] = r.value;
    return reply.send(redactSecretsForNonSuperadmin(req, out));
  });

  // PATCH /settings — upsert multiple settings
  fastify.patch('/', { preHandler: [authenticate, requireAdmin] }, async (req, reply) => {
    const body = z.record(z.string(), z.string()).parse(req.body);
    await Promise.all(
      Object.entries(body).map(([key, value]) =>
        prisma.setting.upsert({
          where: { key },
          create: { key, value: String(value) },
          update: { value: String(value) },
        }),
      ),
    );
    invalidateSettingsCache();
    return reply.send({ success: true });
  });

  // DELETE /settings/:key — remove a setting
  fastify.delete('/:key', { preHandler: [authenticate, requireAdmin] }, async (req, reply) => {
    const { key } = req.params as { key: string };
    await prisma.setting.deleteMany({ where: { key } });
    invalidateSettingsCache();
    return reply.send({ success: true });
  });

  // POST /settings/email/test — send a test email to verify config
  fastify.post('/email/test', { preHandler: [authenticate, requireAdmin] }, async (req, reply) => {
    const { to } = z.object({ to: z.string().email() }).parse(req.body);
    await sendMail({
      to,
      subject: 'Test email from Shacky CMS',
      html: '<p>This is a test email to confirm your email configuration is working correctly.</p>',
      text: 'This is a test email to confirm your email configuration is working correctly.',
    });
    return reply.send({ success: true });
  });

  // GET /settings/counts — row counts for every purgeable entity
  fastify.get('/counts', { preHandler: [authenticate, requireAdmin] }, async (_req, reply) => {
    const [posts, issues, categories, tags, authors, media, subscribers] = await Promise.all([
      prisma.post.count(),
      prisma.issue.count(),
      prisma.category.count(),
      prisma.tag.count(),
      prisma.author.count(),
      prisma.media.count(),
      prisma.subscriber.count(),
    ]);
    return reply.send({ posts, issues, categories, tags, authors, media, subscribers });
  });

  // POST /settings/purge — bulk delete all records of a given entity type
  fastify.post('/purge', { preHandler: [authenticate, requireAdmin] }, async (req, reply) => {
    const { entity } = z.object({
      entity: z.enum(['posts', 'issues', 'categories', 'tags', 'authors', 'media', 'subscribers']),
    }).parse(req.body);

    let count = 0;

    switch (entity) {
      case 'posts': {
        // PostAuthor / PostCategory / PostTag / Revision cascade from Post
        const r = await prisma.post.deleteMany();
        count = r.count;
        break;
      }
      case 'issues': {
        await prisma.post.updateMany({ data: { issueId: null } });
        const r = await prisma.issue.deleteMany();
        count = r.count;
        break;
      }
      case 'categories': {
        await prisma.postCategory.deleteMany();
        const r = await prisma.category.deleteMany();
        count = r.count;
        break;
      }
      case 'tags': {
        await prisma.postTag.deleteMany();
        const r = await prisma.tag.deleteMany();
        count = r.count;
        break;
      }
      case 'authors': {
        await prisma.postAuthor.deleteMany();
        const r = await prisma.author.deleteMany();
        count = r.count;
        break;
      }
      case 'media': {
        await prisma.post.updateMany({ data: { featuredMediaId: null } });
        await prisma.page.updateMany({ data: { featuredMediaId: null } });
        const r = await prisma.media.deleteMany();
        count = r.count;
        break;
      }
      case 'subscribers': {
        await prisma.subscriberListMember.deleteMany();
        const r = await prisma.subscriber.deleteMany();
        count = r.count;
        break;
      }
    }

    return reply.send({ deleted: count });
  });
};

export default settingsRoutes;
