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
    const image = asRecord(await Promise.race([
      callFreeFire({ endpoint: 'image', itemID: avatarId }, requestKey),
      new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('avatar lookup timeout')), 1800);
      }),
    ]));
    const contentType = typeof image['contentType'] === 'string' ? image['contentType'] : 'image/png';
    const data = typeof image['data'] === 'string' ? image['data'] : '';
    if (!data) {
      console.warn('[FREE_FIRE] avatar response did not include image data');
      return player;
    }
    return { ...player, avatarUrl: `data:${contentType};base64,${data}` };
  } catch (error) {
    console.warn('[FREE_FIRE] avatar lookup failed', error instanceof Error ? error.message : 'unknown error');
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
      let player: Awaited<ReturnType<typeof attachPlayerAvatar>> | undefined;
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
      const currentProfile = await context.supabase
        .from('profiles')
        .select('free_fire_id')
        .eq('id', context.userId)
        .single();
      const saveResult = await (context.supabase as any).rpc('save_free_fire_account', {
        _uid: player.uid,
        _region: player.region,
        _nickname: player.nickname,
        _details: player.info ?? {},
        _avatar_url: 'avatarUrl' in player ? player.avatarUrl : '',
        _context: 'carrito',
        _make_default: !currentProfile.data?.free_fire_id,
      });
      if (saveResult.error) throw new Error('No se pudo guardar este LD.');
      if (currentProfile.data?.free_fire_id === player.uid) {
        const profileUpdate = await context.supabase
          .from('profiles')
          .update({
            free_fire_region: player.region,
            free_fire_nickname: player.nickname,
            free_fire_verified_at: new Date().toISOString(),
          })
          .eq('id', context.userId)
          .eq('free_fire_id', player.uid);
        if (profileUpdate.error) console.warn('[FREE_FIRE] linked profile cache update skipped', profileUpdate.error.message);
      }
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
