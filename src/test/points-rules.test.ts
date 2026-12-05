// @vitest-environment node
import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';
import { qaAccount, qaSession } from './qa-account';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const url = process.env['SUPABASE_DB_URL'];
const authUrl = process.env['SUPABASE_URL'];
const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
const db = url ? postgres(url, { max: 1, prepare: false, onnotice: () => {} }) : null;
const admin = authUrl && key ? createClient(authUrl, key, { auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith('sb_')) h.delete('Authorization'); h.set('apikey', key); return fetch(input, { ...init, headers: h }); } } }) : null;
let uid = '';
const rollback = new Error('rollback');
async function inRollback(run: (sql: postgres.TransactionSql) => Promise<void>) {
  try { await db!.begin(async sql => { await run(sql); throw rollback; }); } catch (e) { if (e !== rollback) throw e; }
}
let cfg = { purchase_mxn: 10, purchase_points: 1 };
const reward = (mxn: number) => Math.floor(mxn / cfg.purchase_mxn) * cfg.purchase_points;
async function setup(sql: postgres.TransactionSql) {
  const [c] = await sql`SELECT id FROM public.finance_customers WHERE profile_id=${uid}`;
  return String(c!['id']);
}
const balance = async (sql: postgres.TransactionSql, cid: string) => Number((await sql`SELECT coalesce(sum(points_delta),0) b FROM public.finance_points_movements WHERE customer_id=${cid}`)[0]!['b']);
async function order(sql: postgres.TransactionSql, total: number) {
  const [o] = await sql`INSERT INTO public.orders(user_id,total,currency,payment_method,free_fire_id,payment_instructions,status)
    VALUES(${uid},${total},'MXN','Prueba','123456789','x','Completado') RETURNING id`;
  return String(o!['id']);
}
const event = (sql: postgres.TransactionSql, id: string, status: string) =>
  sql`INSERT INTO public.order_events(order_id,actor_id,status) VALUES(${id},${uid},${status}::public.order_status)`;

afterAll(async () => { if (db) await db.end(); });

describe.skipIf(!db || !admin)('POINTS — reglas', () => {
  beforeAll(async () => {
    uid = await qaAccount();
    const [m] = await db!`SELECT config FROM public.finance_modules WHERE code='points' AND enabled`;
    cfg = m!['config'] as typeof cfg;
  }, 30000);

  it('da puntos por tramos completos de una compra de 125 MXN pagada y completada', () => inRollback(async sql => {
    const cid = await setup(sql); const base = await balance(sql, cid); const o = await order(sql, 125);
    await event(sql, o, 'Pago confirmado');
    expect(await balance(sql, cid)).toBe(await balance(sql, cid) >= 0 ? base + reward(125) : -1);
  }));

  it('no da puntos si el pago nunca se confirmó', () => inRollback(async sql => {
    const cid = await setup(sql); const base = await balance(sql, cid); const o = await order(sql, 125);
    await event(sql, o, 'Completado');
    expect(await balance(sql, cid)).toBe(base);
  }));

  it('no duplica puntos al repetir el evento', () => inRollback(async sql => {
    const cid = await setup(sql); const base = await balance(sql, cid); const o = await order(sql, 125);
    await event(sql, o, 'Pago confirmado'); await event(sql, o, 'Completado'); await event(sql, o, 'Completado');
    expect(await balance(sql, cid)).toBe(await balance(sql, cid) >= 0 ? base + reward(125) : -1);
  }));

  it('no da puntos a un pedido cancelado', () => inRollback(async sql => {
    const cid = await setup(sql); const base = await balance(sql, cid);
    const [o] = await sql`INSERT INTO public.orders(user_id,total,currency,payment_method,free_fire_id,payment_instructions,status)
      VALUES(${uid},125,'MXN','Prueba','123456789','x','Cancelado') RETURNING id`;
    await event(sql, String(o!['id']), 'Pago confirmado');
    expect(await balance(sql, cid)).toBe(base);
  }));

  it('nunca deja el saldo en negativo', () => inRollback(async sql => {
    const cid = await setup(sql); const base = await balance(sql, cid); const o = await order(sql, 125);
    const [op] = await sql`SELECT id FROM public.finance_operations WHERE customer_id=${cid} LIMIT 1`;
    if (!op) { await event(sql, o, 'Pago confirmado'); }
    const [any] = await sql`SELECT id FROM public.finance_operations WHERE customer_id=${cid} LIMIT 1`;
    await expect(sql`INSERT INTO public.finance_points_movements(customer_id,operation_id,points_delta) VALUES(${cid},${any!['id']},${-(base + reward(125) + 1)})`).rejects.toThrow();
  }));

  it('rechaza ajustes de puntos de un cliente sin rol de administrador', async () => {
    const client = await qaSession();
    const [c] = await db!`SELECT id FROM public.finance_customers WHERE profile_id=${uid}`;
    const { error } = await client.rpc('points_adjust', { _customer: String(c!['id']), _delta: 100, _reason: 'regalo', _key: 'clave-prueba-1' });
    expect(error?.message).toMatch(/administrativo/);
  });

  it('rechaza canjear más puntos del saldo disponible', async () => {
    const client = await qaSession();
    const { error } = await client.rpc('points_quote', { _currency: 'MXN', _points: 100000 });
    expect(error?.message).toMatch(/fuera de límites|insuficiente/);
  });
});
