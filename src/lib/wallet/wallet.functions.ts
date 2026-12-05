import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { walletConfigSchema, walletOverviewSchema, walletAdminSchema, walletQuoteSchema, walletBuckets, walletKinds } from './wallet-schema';

const key = z.string().min(8).max(100);
const amount = z.number().finite().positive().max(100000000).refine(n => Math.round(n * 100) === n * 100 || Math.abs(Math.round(n * 100) - n * 100) < 1e-6, 'Usa como máximo dos decimales');

export const getWallet = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const r = await context.supabase.rpc('wallet_overview');
  if (r.error) throw new Error(r.error.message);
  return walletOverviewSchema.parse(r.data);
});

export const getWalletAdmin = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const r = await context.supabase.rpc('wallet_admin_overview');
  if (r.error) throw new Error(r.error.message);
  return walletAdminSchema.parse(r.data);
});

export const quoteCheckout = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ currency: z.enum(['MXN', 'USD']), points: z.number().int().min(0).max(100000000), useReal: z.boolean(), usePromo: z.boolean() }).parse(v))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc('wallet_quote', { _currency: data.currency, _points: data.points, _use_real: data.useReal, _use_promo: data.usePromo });
    if (r.error) throw new Error(r.error.message);
    return walletQuoteSchema.parse(r.data);
  });

export const requestRecharge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ amount, method: z.uuid(), reference: z.string().trim().min(2).max(200), receipt: z.string().min(1).max(500), key }).parse(v))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc('wallet_request_recharge', { _amount: data.amount, _method: data.method, _reference: data.reference, _receipt: data.receipt, _key: data.key });
    if (r.error) throw new Error(r.error.message);
    return r.data;
  });

export const reviewRecharge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ request: z.uuid(), approve: z.boolean(), resolution: z.string().trim().max(1000) }).refine(d => d.approve || d.resolution.length >= 2, 'Indica el motivo del rechazo').parse(v))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc('wallet_review_recharge', { _request: data.request, _approve: data.approve, _resolution: data.resolution });
    if (r.error) throw new Error(r.error.message);
    return true;
  });

export const adjustWallet = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ customer: z.uuid(), bucket: walletBuckets, delta: z.number().finite().min(-100000000).max(100000000).refine(n => n !== 0), kind: walletKinds, reason: z.string().trim().min(2).max(1000), key }).parse(v))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc('wallet_adjust', { _customer: data.customer, _bucket: data.bucket, _delta: data.delta, _kind: data.kind, _reason: data.reason, _key: data.key });
    if (r.error) throw new Error(r.error.message);
    return true;
  });

export const saveWalletConfig = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => walletConfigSchema.parse(v))
  .handler(async ({ context, data }) => {
    const r = await context.supabase.rpc('wallet_save_config', { _config: data });
    if (r.error) throw new Error(r.error.message);
    return true;
  });
