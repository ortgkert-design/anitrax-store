import { z } from 'zod';

export const currencies = z.enum(['MXN', 'USD']);
export type Currency = z.infer<typeof currencies>;
export const statuses = ['Pendiente de pago', 'Pago en revisión', 'Pago confirmado', 'En proceso', 'Completado', 'Cancelado'] as const;
export const freeFireRegions = z.enum(['br', 'sg', 'ind']);
export type FreeFireRegion = z.infer<typeof freeFireRegions>;

const publicImage = (folders: string[]) => z.string().max(2000).refine((s) => s === '' || folders.some((folder) => s.startsWith(`${folder}/`)) || s.startsWith('https://'));

export const profileSchema = z.object({
  username: z.string().trim().min(2).max(40),
  free_fire_id: z.string().regex(/^$|^[0-9]{5,15}$/),
});

export const avatarSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(80),
  image_url: publicImage(['avatars']),
  active: z.boolean(),
  sort_order: z.number().int().min(-100000).max(100000),
});

export const checkoutSchema = z.object({ currency: currencies, ld: z.string().regex(/^[0-9]{5,15}$/), region: freeFireRegions.optional(), method: z.uuid().nullable(), points: z.number().int().min(0).max(100000000).optional(), key: z.string().min(8).max(100).optional(), use_real: z.boolean().optional(), use_promo: z.boolean().optional(), referral_code: z.string().trim().max(80).nullable().optional(), use_referral: z.boolean().optional() });
export const productSchema = z.object({ id: z.uuid(), name: z.string().trim().min(2).max(120), category_id: z.uuid(), description: z.string().max(2000), image_url: publicImage(['products', '/site-assets']), price_mxn: z.number().finite().min(0).max(9999999999), price_usd: z.number().finite().min(0).max(9999999999).nullable(), active: z.boolean(), available: z.boolean(), featured: z.boolean(), on_sale: z.boolean(), is_evo_max: z.boolean().default(false), evo_weapon_name: z.string().trim().max(120).default(''), evo_from_level: z.number().int().min(1).max(6).nullable().default(null), evo_to_level: z.number().int().min(2).max(8).nullable().default(null), evo_fragments_required: z.number().int().positive().nullable().default(null) }).superRefine((p, ctx) => { if (!p.is_evo_max) return; if (!p.evo_weapon_name || p.evo_from_level === null || p.evo_to_level === null || p.evo_fragments_required === null) { ctx.addIssue({ code: 'custom', message: 'Completa arma, niveles y fragmentos requeridos para Evo Max' }); return; } if (p.evo_to_level <= p.evo_from_level) ctx.addIssue({ code: 'custom', message: 'El nivel final debe ser mayor al nivel inicial' }); });
export const categorySchema = z.object({ id: z.uuid(), name: z.string().trim().min(2).max(80), slug: z.string().regex(/^[a-z0-9-]+$/).max(80), active: z.boolean(), sort_order: z.number().int() });
export const methodSchema = z.object({ id: z.uuid(), name: z.string().min(2).max(80), slug: z.string().regex(/^[a-z0-9-]+$/), active: z.boolean(), instructions: z.string().max(4000), receiving_details: z.string().max(2000), message: z.string().max(1000) }).refine((m) => !m.active || (m.instructions.trim().length > 0 && m.receiving_details.trim().length > 0), 'Completa instrucciones y datos de recepción antes de activar');
export const bannerSchema = z.object({ id: z.uuid(), eyebrow: z.string().trim().max(80), title: z.string().trim().min(2).max(120), description: z.string().max(300), image_url: publicImage(['banners', '/site-assets']), cta_label: z.string().trim().min(1).max(40), product_id: z.uuid().nullable(), link_url: z.string().max(2000).refine((s) => s === '' || s.startsWith('/') || s.startsWith('https://')), active: z.boolean(), sort_order: z.number().int() });
export const settingsSchema = z.object({ mxn_per_usd: z.number().finite().positive().nullable(), support_email: z.email(), whatsapp: z.string().regex(/^$|^[0-9]{8,15}$/), logo_url: publicImage(['brand']), profile_image_url: publicImage(['profile']), profile_cover_url: z.string().max(2000).refine((s) => s === '' || s.startsWith('profile-cover/') || s.startsWith('https://')), evo_max_enabled: z.boolean().default(false) });
export function priceFor(p: { price_mxn: number; price_usd: number | null }, c: Currency, rate: number | null) { return c === 'MXN' ? p.price_mxn : p.price_usd ?? (rate ? Math.round(p.price_mxn / rate * 100) / 100 : null); }
export function money(n: number | null, c: string) { return n === null ? 'Precio por configurar' : new Intl.NumberFormat('es-MX', { style: 'currency', currency: c }).format(n); }
export function seo(t: string, d: string) { const title = t + ' — ANITRAX STORE'; const image = 'https://anitrax-j2f6eqad.manus.space/anitrax-logo.png'; return { meta: [{ title }, { name: 'description', content: d }, { property: 'og:title', content: title }, { property: 'og:description', content: d }, { property: 'og:type', content: 'website' }, { property: 'og:image', content: image }, { name: 'twitter:card', content: 'summary_large_image' }, { name: 'twitter:image', content: image }] }; }
