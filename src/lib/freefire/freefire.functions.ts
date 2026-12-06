import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { freeFireLookupSchema, freeFireRegionSchema, freeFireQuerySchema, callFreeFire, extractPlayerIdentity, getFreeFireRuntimeStatus, publicFreeFireError } from './freefire.api';

function rateKey(prefix: string, userId?: string) {
  if (userId) return `${prefix}:user:${userId}`;
  const forwarded = getRequestHeader('x-forwarded-for') ?? getRequestHeader('x-real-ip') ?? 'anonymous';
  return `${prefix}:ip:${forwarded.split(',')[0]?.trim() || 'anonymous'}`;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function attachPlayerAvatar(player: ReturnType<typeof extractPlayerIdentity>, requestKey: string) {
  const root = asRecord(player.info);
  const source = Object.keys(asRecord(root['basicInfo'])).length > 0 ? root : asRecord(root['data']);
  const profile = asRecord(source['profileInfo']);
  const avatarId = typeof profile['avatarId'] === 'string' || typeof profile['avatarId'] === 'number' ? String(profile['avatarId']) : '';
  if (!/^\d{1,30}$/.test(avatarId)) return player;
  try {
    const image = asRecord(await callFreeFire({ endpoint: 'image', itemID: avatarId }, requestKey));
    const contentType = typeof image['contentType'] === 'string' ? image['contentType'] : 'image/png';
    const data = typeof image['data'] === 'string' ? image['data'] : '';
    return data ? { ...player, avatarUrl: `data:${contentType};base64,${data}` } : player;
  } catch {
    return player;
  }
}

export const lookupFreeFire = createServerFn({ method: 'POST' })
  .inputValidator(v => z.object({ uid: freeFireLookupSchema.shape.uid, region: freeFireRegionSchema.optional() }).parse(v))
  .handler(async ({ data }) => {
    try {
      const regions = data.region ? [data.region] : (['br', 'sg', 'ind'] as const);
      let lastError: unknown;
      for (const region of regions) {
        try {
          const raw = await callFreeFire({ endpoint: 'info', uid: data.uid, region }, rateKey('lookup'));
          return { ok: true as const, player: extractPlayerIdentity(raw, data.uid, region), raw };
        } catch (error) {
          lastError = error;
          if (error instanceof Error && /límite|cuota|clave|integración|proveedor|disponible/i.test(error.message)) throw error;
        }
      }
      throw lastError ?? new Error('No se encontró información para ese LD.');
    } catch (error) {
      throw new Error(JSON.stringify(publicFreeFireError(error)));
    }
  });

export const queryFreeFire = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => freeFireQuerySchema.parse(v))
  .handler(async ({ context, data }) => {
    try {
      const raw = await callFreeFire(data, rateKey('account', context.userId));
      return { ok: true as const, endpoint: data.endpoint, data: raw };
    } catch (error) {
      throw new Error(JSON.stringify(publicFreeFireError(error)));
    }
  });

export const verifyAndSaveFreeFireProfile = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => freeFireLookupSchema.extend({ full_name: z.string().trim().min(2).max(80).optional() }).parse(v))
  .handler(async ({ context, data }) => {
    try {
      const raw = await callFreeFire({ endpoint: 'info', uid: data.uid, region: data.region }, rateKey('profile', context.userId));
      const player = extractPlayerIdentity(raw, data.uid, data.region);
      const update: {
        free_fire_id: string;
        free_fire_region: string;
        free_fire_nickname: string;
        free_fire_verified_at: string;
        username: string;
        full_name?: string;
      } = {
        free_fire_id: player.uid,
        free_fire_region: player.region,
        free_fire_nickname: player.nickname,
        free_fire_verified_at: new Date().toISOString(),
        username: player.nickname,
      };
      if (data.full_name) update['full_name'] = data.full_name;
      const { error } = await context.supabase.from('profiles').update(update).eq('id', context.userId);
      if (error) throw new Error('No se pudo guardar la identidad verificada.');
      await context.supabase.from('free_fire_verifications').insert({ user_id: context.userId, uid: player.uid, region: player.region, nickname: player.nickname, details: player.info, context: 'profile' });
      return { ok: true as const, player };
    } catch (error) {
      if (error instanceof Error && error.message === 'No se pudo guardar la identidad verificada.') throw error;
      throw new Error(JSON.stringify(publicFreeFireError(error)));
    }
  });

export const verifyCheckoutIdentity = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => freeFireLookupSchema.parse(v))
  .handler(async ({ context, data }) => {
    try {
      const raw = await callFreeFire({ endpoint: 'info', uid: data.uid, region: data.region }, rateKey('checkout', context.userId));
      const player = extractPlayerIdentity(raw, data.uid, data.region);
      await context.supabase.from('free_fire_verifications').insert({ user_id: context.userId, uid: player.uid, region: player.region, nickname: player.nickname, details: player.info, context: 'checkout' });
      return { ok: true as const, player };
    } catch (error) {
      throw new Error(JSON.stringify(publicFreeFireError(error)));
    }
  });

export const saveFreeFireVerification = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ uid: freeFireLookupSchema.shape.uid, region: freeFireRegionSchema.optional() }).parse(v))
  .handler(async ({ context, data }) => {
    try {
      const regions = data.region ? [data.region] : (['br', 'sg', 'ind'] as const);
      let player: ReturnType<typeof extractPlayerIdentity> | undefined;
      let lastError: unknown;
      for (const region of regions) {
        try {
          const raw = await callFreeFire({ endpoint: 'info', uid: data.uid, region }, rateKey('saved-profile', context.userId));
          player = await attachPlayerAvatar(extractPlayerIdentity(raw, data.uid, region), rateKey('saved-avatar', context.userId));
          break;
        } catch (error) {
          lastError = error;
          if (error instanceof Error && /límite|cuota|clave|integración|proveedor|disponible/i.test(error.message)) throw error;
        }
      }
      if (!player) throw lastError ?? new Error('No se encontró información para ese LD.');
      const existing = await context.supabase
        .from('free_fire_verifications')
        .select('uid,region,nickname,details')
        .eq('user_id', context.userId)
        .eq('uid', player.uid)
        .eq('region', player.region)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!existing.error && existing.data && typeof existing.data.details === 'object' && existing.data.details !== null && Object.keys(existing.data.details).length > 0) {
        return { ok: true as const, player };
      }
      const saved = await context.supabase.from('free_fire_verifications').insert({ user_id: context.userId, uid: player.uid, region: player.region, nickname: player.nickname, details: player.info, context: 'saved' });
      if (saved.error) throw new Error('No se pudo guardar este LD.');
      return { ok: true as const, player };
    } catch (error) {
      if (error instanceof Error && error.message === 'No se pudo guardar este LD.') throw error;
      throw new Error(JSON.stringify(publicFreeFireError(error)));
    }
  });

export const getFreeFireAdminStatus = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (role.error || role.data !== true) throw new Error('Acceso denegado');
    return getFreeFireRuntimeStatus();
  });

export function parseFreeFireError(error: unknown) {
  if (!(error instanceof Error)) return { code: 'PROVIDER_ERROR', message: 'No se pudo consultar Free Fire.' };
  try {
    const parsed = JSON.parse(error.message) as { code?: string; message?: string; retryAfter?: number };
    return { code: parsed.code ?? 'PROVIDER_ERROR', message: parsed.message ?? 'No se pudo consultar Free Fire.', retryAfter: parsed.retryAfter };
  } catch {
    return { code: 'PROVIDER_ERROR', message: error.message };
  }
}
