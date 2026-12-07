import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { payOverviewSchema, payPlanRequestSchema, payRequestSchema } from './pay-schema';

function logPayReadError(scope: string, error: { message?: string } | null) {
  if (error) console.error(`[PAY] ${scope}: ${error.message ?? 'database read failed'}`);
}

export const getPayOverview = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = context.supabase;
  const [module, customer, tiers, plans] = await Promise.all([
    db.from('finance_modules').select('enabled').eq('code', 'pay').maybeSingle(),
    db.from('finance_customers').select('id').eq('profile_id', context.userId).maybeSingle(),
    db.from('finance_pay_tiers').select('*').eq('enabled', true).order('max_credit_mxn'),
    db.from('finance_pay_plans').select('*').is('customer_id', null).eq('enabled', true).order('code'),
  ]);
  logPayReadError('finance_modules', module.error);
  logPayReadError('finance_customers', customer.error);
  logPayReadError('finance_pay_tiers', tiers.error);
  logPayReadError('finance_pay_plans', plans.error);

  const tierRows = tiers.data ?? [];
  const planRows = plans.data ?? [];
  const base = {
    enabled: module.data?.enabled === true,
    account: null,
    tier: null,
    tiers: tierRows,
    plans: planRows,
    contracts: [],
    installments: [],
    requests: [],
    evaluations: [],
    statements: [],
    delinquencies: [],
    restructures: [],
  };
  if (customer.error || !customer.data) return payOverviewSchema.parse(base);

  const [account, contracts, installments, requests, evaluations, statements, delinquencies, restructures] = await Promise.all([
    db.from('finance_pay_accounts').select('*').eq('customer_id', customer.data.id).eq('currency', 'MXN').maybeSingle(),
    db.from('finance_pay_plans').select('*').eq('customer_id', customer.data.id).order('created_at', { ascending: false }),
    db.from('finance_pay_installments').select('*').eq('customer_id', customer.data.id).order('due_at', { ascending: true, nullsFirst: false }).order('installment_number'),
    db.from('finance_requests').select('*, finance_modules!inner(code)').eq('customer_id', customer.data.id).eq('finance_modules.code', 'pay').order('created_at', { ascending: false }),
    db.from('finance_pay_evaluations').select('*').eq('customer_id', customer.data.id).order('evaluated_at', { ascending: false }).limit(25),
    db.from('finance_pay_statements').select('*').eq('customer_id', customer.data.id).order('period_end', { ascending: false }).limit(25),
    db.from('finance_pay_delinquencies').select('*').eq('customer_id', customer.data.id).order('created_at', { ascending: false }).limit(25),
    db.from('finance_pay_restructures').select('*').eq('customer_id', customer.data.id).order('proposed_at', { ascending: false }).limit(25),
  ]);
  logPayReadError('finance_pay_accounts', account.error);
  logPayReadError('finance_pay_plans customer', contracts.error);
  logPayReadError('finance_pay_installments', installments.error);
  logPayReadError('finance_requests pay', requests.error);
  logPayReadError('finance_pay_evaluations', evaluations.error);
  logPayReadError('finance_pay_statements', statements.error);
  logPayReadError('finance_pay_delinquencies', delinquencies.error);
  logPayReadError('finance_pay_restructures', restructures.error);

  const accountRow = account.data ?? null;
  const tier = tierRows.find(item => item.code === accountRow?.tier) ?? null;
  return payOverviewSchema.parse({
    enabled: module.data?.enabled === true,
    account: accountRow,
    tier,
    tiers: tierRows,
    plans: planRows,
    contracts: contracts.data ?? [],
    installments: installments.data ?? [],
    requests: requests.data ?? [],
    evaluations: evaluations.data ?? [],
    statements: statements.data ?? [],
    delinquencies: delinquencies.data ?? [],
    restructures: restructures.data ?? [],
  });
});

async function assertPayMutationsEnabled(db: any) {
  const result = await db.from('finance_modules').select('enabled, config').eq('code', 'pay').maybeSingle();
  if (result.error) throw new Error('No se pudo verificar el estado de ANITRAX PAY');
  if (result.data?.enabled === false) throw new Error('ANITRAX PAY está desactivado en staging; no se generan créditos ni cobros.');
  if (result.data?.config?.parameters_status !== 'approved') throw new Error('ANITRAX PAY está en modo manual; los parámetros financieros aún no están aprobados.');
}

export const requestPayCredit = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => payRequestSchema.parse(v)).handler(async ({ context, data }) => {
    await assertPayMutationsEnabled(context.supabase);
    const r = await context.supabase.rpc('pay_request_credit', { _idempotency_key: data.idempotencyKey, _details: data.details as any });
    if (r.error) throw new Error(r.error.message); return r.data;
  });
export const requestPayPlan = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => payPlanRequestSchema.parse(v)).handler(async ({ context, data }) => {
    await assertPayMutationsEnabled(context.supabase);
    const r = await context.supabase.rpc('pay_request_plan', { _plan_code: data.planCode, _principal: data.principal, _initial_payment: data.initialPayment, _idempotency_key: data.idempotencyKey, _details: {} });
    if (r.error) throw new Error(r.error.message); return r.data;
  });
export const getPayAdminOverview = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = context.supabase;
  const role = await db.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (role.error || role.data !== true) throw new Error('Acceso denegado');
  const [requests, accounts, tiers, evaluations, delinquencies, statements, restructures] = await Promise.all([
    db.from('finance_requests').select('*, finance_modules!inner(code)').eq('finance_modules.code', 'pay').order('created_at', { ascending: false }),
    db.from('finance_pay_accounts').select('*').order('created_at', { ascending: false }),
    db.from('finance_pay_tier_rules').select('*').order('code'),
    db.from('finance_pay_evaluations').select('*').order('evaluated_at', { ascending: false }).limit(100),
    db.from('finance_pay_delinquencies').select('*').order('created_at', { ascending: false }).limit(100),
    db.from('finance_pay_statements').select('*').order('period_end', { ascending: false }).limit(100),
    db.from('finance_pay_restructures').select('*').order('proposed_at', { ascending: false }).limit(100),
  ]);
  logPayReadError('admin finance_requests pay', requests.error);
  logPayReadError('admin finance_pay_accounts', accounts.error);
  return { requests: requests.data ?? [], accounts: accounts.data ?? [], tiers: tiers.data ?? [], evaluations: evaluations.data ?? [], delinquencies: delinquencies.data ?? [], statements: statements.data ?? [], restructures: restructures.data ?? [] };
});
export const reviewPayRequest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ request: z.uuid(), approve: z.boolean(), resolution: z.string().max(1000).default('') }).parse(v))
  .handler(async ({ context, data }) => { await assertPayMutationsEnabled(context.supabase); const r = await context.supabase.rpc('pay_review_request', { _request: data.request, _approve: data.approve, _resolution: data.resolution }); if (r.error) throw new Error(r.error.message); return r.data; });
export const setPayCreditLimit = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ customer: z.uuid(), limit: z.number().min(0).max(100000), tier: z.enum(['bronce','plata','oro','diamante']), suspended: z.boolean() }).parse(v))
  .handler(async ({ context, data }) => { await assertPayMutationsEnabled(context.supabase); const r = await context.supabase.rpc('pay_set_credit_limit', { _customer: data.customer, _limit: data.limit, _tier: data.tier, _suspended: data.suspended }); if (r.error) throw new Error(r.error.message); return r.data; });
export const recordPayPayment = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(v => z.object({ installment: z.uuid(), reference: z.string().min(2).max(200) }).parse(v))
  .handler(async ({ context, data }) => { await assertPayMutationsEnabled(context.supabase); const r = await context.supabase.rpc('pay_record_payment', { _installment: data.installment, _reference: data.reference }); if (r.error) throw new Error(r.error.message); return r.data; });
