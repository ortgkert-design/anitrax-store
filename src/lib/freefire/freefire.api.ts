import { z } from 'zod';

export const FREE_FIRE_API_BASE = 'https://developers.freefirecommunity.com/api/v1';
export const FREE_FIRE_USER_AGENT = 'AnitraxStore/1.0 (+https://anitrax.store)';
export const freeFireRegionSchema = z.enum(['br', 'sg', 'ind']);
export const freeFireUidSchema = z.string().regex(/^\d{5,15}$/, 'El UID debe tener entre 5 y 15 dígitos');

const endpointSchema = z.enum(['info', 'stats', 'bancheck', 'wishlist', 'guild', 'craftland', 'image']);
const cacheTtl: Record<FreeFireEndpoint, number> = {
  info: 5 * 60_000,
  stats: 5 * 60_000,
  bancheck: 10 * 60_000,
  wishlist: 10 * 60_000,
  guild: 5 * 60_000,
  craftland: 15 * 60_000,
  image: 60 * 60_000,
};

export type FreeFireEndpoint = z.infer<typeof endpointSchema>;
export type FreeFireRegion = z.infer<typeof freeFireRegionSchema>;
export type FreeFireJson = null | string | number | boolean | { [key: string]: FreeFireJson } | FreeFireJson[];

export const freeFireLookupSchema = z.object({
  uid: freeFireUidSchema,
  region: freeFireRegionSchema,
});

export const freeFireQuerySchema = z.discriminatedUnion('endpoint', [
  z.object({ endpoint: z.literal('info'), uid: freeFireUidSchema, region: freeFireRegionSchema }),
  z.object({ endpoint: z.literal('stats'), uid: freeFireUidSchema, region: freeFireRegionSchema }),
  z.object({ endpoint: z.literal('bancheck'), uid: freeFireUidSchema, lang: z.string().trim().min(2).max(8).optional() }),
  z.object({ endpoint: z.literal('wishlist'), uid: freeFireUidSchema, region: freeFireRegionSchema }),
  z.object({ endpoint: z.literal('guild'), region: freeFireRegionSchema }),
  z.object({ endpoint: z.literal('craftland'), region: freeFireRegionSchema, code: z.string().trim().min(4).max(120) }),
  z.object({ endpoint: z.literal('image'), itemID: z.string().trim().regex(/^\d{1,30}$/) }),
]);

export type FreeFireQuery = z.infer<typeof freeFireQuerySchema>;

export type FreeFirePublicErrorCode =
  | 'MISSING_KEY'
  | 'INVALID_KEY'
  | 'EXPIRED_KEY'
  | 'INACTIVE_KEY'
  | 'INVALID_PARAMETERS'
  | 'PLAYER_NOT_FOUND'
  | 'RATE_LIMIT'
  | 'QUOTA_EXHAUSTED'
  | 'FIREWALL'
  | 'PROVIDER_UNAVAILABLE'
  | 'PROVIDER_TIMEOUT'
  | 'PROVIDER_ERROR';

export class FreeFireError extends Error {
  readonly publicCode: FreeFirePublicErrorCode;
  readonly retryAfter: number | undefined;
  readonly providerCode: string | undefined;
  readonly status: number | undefined;

  constructor(message: string, publicCode: FreeFirePublicErrorCode, options: { retryAfter?: number | undefined; providerCode?: string | undefined; status?: number | undefined } = {}) {
    super(message);
    this.name = 'FreeFireError';
    this.publicCode = publicCode;
    this.retryAfter = options.retryAfter;
    this.providerCode = options.providerCode;
    this.status = options.status;
  }
}

type CacheEntry = { expiresAt: number; value: FreeFireJson };
const responseCache = new Map<string, CacheEntry>();
const requestWindows = new Map<string, { startedAt: number; count: number }>();
const errorHistory: Array<{ at: string; code: string; endpoint: string | undefined }> = [];
let totalRequests = 0;

function rememberError(code: string, endpoint?: string) {
  errorHistory.unshift({ at: new Date().toISOString(), code, endpoint });
  errorHistory.splice(20);
}

function rateLimit(key: string) {
  const now = Date.now();
  const current = requestWindows.get(key);
  if (!current || now - current.startedAt >= 60_000) {
    requestWindows.set(key, { startedAt: now, count: 1 });
    return;
  }
  if (current.count >= 12) {
    throw new FreeFireError('Has alcanzado el límite temporal de consultas. Espera un minuto e inténtalo de nuevo.', 'RATE_LIMIT', { retryAfter: Math.ceil((60_000 - (now - current.startedAt)) / 1000) });
  }
  current.count += 1;
}

function queryString(query: FreeFireQuery): string {
  const params = new URLSearchParams();
  if ('uid' in query) params.set('uid', query.uid);
  if ('region' in query) params.set('region', query.region);
  if ('lang' in query && query.lang) params.set('lang', query.lang);
  if ('code' in query) params.set('code', query.code);
  if ('itemID' in query) params.set('itemID', query.itemID);
  return params.toString();
}

function providerMessage(code: string | undefined, status: number): { publicCode: FreeFirePublicErrorCode; message: string } {
  if (code === 'AUTH_001') return { publicCode: 'MISSING_KEY', message: 'La integración de Free Fire todavía no tiene configurada su clave.' };
  if (code === 'AUTH_002') return { publicCode: 'INVALID_KEY', message: 'La clave de Free Fire no es válida.' };
  if (code === 'AUTH_003') return { publicCode: 'INACTIVE_KEY', message: 'La clave de Free Fire está inactiva.' };
  if (code === 'AUTH_004') return { publicCode: 'EXPIRED_KEY', message: 'La clave de Free Fire está expirada.' };
  if (code === 'PARAM_001') return { publicCode: 'INVALID_PARAMETERS', message: 'El UID, la región o el parámetro enviado no es válido.' };
  if (code === 'RES_001' || status === 404) return { publicCode: 'PLAYER_NOT_FOUND', message: 'No se encontró información para esos datos.' };
  if (code === 'RATE_001' || code === 'FW_004' || status === 429) return { publicCode: 'RATE_LIMIT', message: 'El proveedor limitó temporalmente las consultas. Espera y vuelve a intentarlo.' };
  if (code === 'QUOTA_001') return { publicCode: 'QUOTA_EXHAUSTED', message: 'La cuota de la integración de Free Fire se agotó.' };
  if (code?.startsWith('FW_') || status === 403) return { publicCode: 'FIREWALL', message: 'El proveedor bloqueó la solicitud por sus reglas de seguridad.' };
  if (code === 'SYS_003' || status === 504) return { publicCode: 'PROVIDER_TIMEOUT', message: 'Free Fire tardó demasiado en responder.' };
  if (code === 'SYS_002' || status === 502) return { publicCode: 'PROVIDER_UNAVAILABLE', message: 'Free Fire no está disponible en este momento.' };
  return { publicCode: 'PROVIDER_ERROR', message: 'No se pudo consultar Free Fire en este momento.' };
}

async function readJson(response: Response): Promise<FreeFireJson> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as FreeFireJson;
  } catch {
    return { raw: text.slice(0, 500) };
  }
}

function retryAfter(response: Response, body: unknown): number | undefined {
  const header = Number(response.headers.get('retry-after') ?? '');
  if (Number.isFinite(header) && header > 0) return Math.min(header, 3600);
  if (typeof body === 'object' && body !== null && 'retryAfter' in body) {
    const value = Number(body.retryAfter);
    if (Number.isFinite(value) && value > 0) return Math.min(value, 3600);
  }
  return undefined;
}

function ensureServerSecret(): string {
  const key = process.env['FFC_API_KEY']?.trim() || process.env['FF_API_KEY']?.trim();
  if (!key) {
    rememberError('MISSING_KEY');
    throw new FreeFireError('La integración de Free Fire todavía no tiene configurada su clave.', 'MISSING_KEY');
  }
  return key;
}

export async function callFreeFire(query: FreeFireQuery, rateKey: string): Promise<FreeFireJson> {
  const parsed = freeFireQuerySchema.parse(query);
  const apiKey = ensureServerSecret();
  const url = `${FREE_FIRE_API_BASE}/${parsed.endpoint}?${queryString(parsed)}`;
  const cacheKey = `${parsed.endpoint}:${queryString(parsed)}`;
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) responseCache.delete(cacheKey);
  rateLimit(rateKey);
  totalRequests += 1;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { 'x-api-key': apiKey, 'User-Agent': FREE_FIRE_USER_AGENT, Accept: parsed.endpoint === 'image' ? 'image/png,image/jpeg,*/*' : 'application/json' },
      signal: controller.signal,
    });
    if (parsed.endpoint === 'image' && response.ok) {
      const contentType = response.headers.get('content-type')?.split(';')[0] || 'image/png';
      const data = Buffer.from(await response.arrayBuffer()).toString('base64');
      const value = { contentType, data };
      responseCache.set(cacheKey, { value, expiresAt: Date.now() + cacheTtl.image });
      return value;
    }
    const body = await readJson(response);
    if (!response.ok) {
      const providerCode = (() => {
        if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined;
        if ('code' in body && typeof body['code'] === 'string') return body['code'];
        const errorBody = body['error'];
        if (typeof errorBody === 'object' && errorBody !== null && !Array.isArray(errorBody) && 'code' in errorBody && typeof errorBody['code'] === 'string') return errorBody['code'];
        return undefined;
      })();
      const mapped = providerMessage(providerCode, response.status);
      const wait = retryAfter(response, body);
      rememberError(providerCode ?? `HTTP_${response.status}`, parsed.endpoint);
      throw new FreeFireError(mapped.message, mapped.publicCode, { retryAfter: wait, providerCode, status: response.status });
    }
    responseCache.set(cacheKey, { value: body, expiresAt: Date.now() + cacheTtl[parsed.endpoint] });
    return body;
  } catch (error) {
    if (error instanceof FreeFireError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      rememberError('SYS_003', parsed.endpoint);
      throw new FreeFireError('Free Fire tardó demasiado en responder.', 'PROVIDER_TIMEOUT', { providerCode: 'SYS_003' });
    }
    rememberError('SYS_002', parsed.endpoint);
    throw new FreeFireError('No se pudo conectar con Free Fire en este momento.', 'PROVIDER_UNAVAILABLE', { providerCode: 'SYS_002' });
  } finally {
    clearTimeout(timer);
  }
}

export function extractPlayerIdentity(value: FreeFireJson, requestedUid: string, region: FreeFireRegion) {
  const response = typeof value === 'object' && value !== null && !Array.isArray(value) ? value as { [key: string]: FreeFireJson } : {};
  const nested = typeof response['data'] === 'object' && response['data'] !== null && !Array.isArray(response['data']) ? response['data'] as { [key: string]: FreeFireJson } : response;
  const basic = typeof nested['basicInfo'] === 'object' && nested['basicInfo'] !== null && !Array.isArray(nested['basicInfo']) ? nested['basicInfo'] as { [key: string]: FreeFireJson } : {};
  const accountId = typeof basic['accountId'] === 'string' || typeof basic['accountId'] === 'number' ? String(basic['accountId']) : requestedUid;
  const nickname = typeof basic['nickname'] === 'string' ? basic['nickname'].trim() : '';
  if (!nickname || !accountId) {
    throw new FreeFireError('No se encontró un jugador con ese UID y región.', 'PLAYER_NOT_FOUND', { providerCode: 'RES_001', status: 404 });
  }
  const returnedRegion = typeof basic['region'] === 'string' ? basic['region'].trim().toLowerCase() : '';
  const normalizedRegion = freeFireRegionSchema.safeParse(returnedRegion).success ? returnedRegion as FreeFireRegion : region;
  return { uid: accountId, nickname, region: normalizedRegion, info: value };
}

export function getFreeFireRuntimeStatus() {
  return {
    configured: Boolean(process.env['FFC_API_KEY']?.trim() || process.env['FF_API_KEY']?.trim()),
    totalRequests,
    cacheEntries: responseCache.size,
    errors: errorHistory.map(item => ({ ...item })),
  };
}

export function publicFreeFireError(error: unknown) {
  if (error instanceof FreeFireError) return { code: error.publicCode, message: error.message, retryAfter: error.retryAfter };
  return { code: 'PROVIDER_ERROR' as const, message: 'No se pudo consultar Free Fire en este momento.' };
}
