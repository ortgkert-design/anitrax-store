// @vitest-environment node
import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';
import { qaAccount } from './qa-account';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const url = process.env['SUPABASE_DB_URL'];
const authUrl = process.env['SUPABASE_URL'];
const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
const db = url ? postgres(url, { max: 1, prepare: false, onnotice: () => {} }) : null;
const admin = authUrl && key ? createClient(authUrl, key, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith('sb_')) headers.delete('Authorization');
    headers.set('apikey', key);
    return fetch(input, { ...init, headers });
  } },
}) : null;
let profileId: string | undefined;
const rollback = new Error('Rollback de prueba');
const connection = () => { if (!db) throw new Error('Falta conexión de prueba'); return db; };
async function inRollback(run: (sql: postgres.TransactionSql) => Promise<void>) {
  try { await connection().begin(async sql => { await run(sql); throw rollback; }); }
  catch (error) { if (error !== rollback) throw error; }
}
async function customer(sql: postgres.TransactionSql) {
  if (!profileId) throw new Error('Falta cuenta temporal de prueba');
  const [row] = await sql`SELECT id FROM public.finance_customers WHERE profile_id=${profileId}`;
  if (!row) throw new Error('Falta cliente financiero de prueba');
  return String(row['id']);
}

afterAll(async () => { if (db) await db.end(); });

describe.skipIf(!db || !admin)('FINANCE — estructura y seguridad de la parte 1', () => {
  beforeAll(async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    profileId = await qaAccount();
    const rows = await connection()`SELECT id FROM public.profiles WHERE id=${profileId}`;
    expect(rows).toHaveLength(1);
  }, 30000);

  it('mantiene los cuatro módulos, con POINTS y WALLET activos y PAY y TRUST bloqueados', async () => {
    const rows = await connection()`SELECT code,enabled FROM public.finance_modules ORDER BY code`;
    expect(rows.map(r => [r['code'],r['enabled']])).toEqual([
      ['pay',false],['points',true],['trust',false],['wallet',true],
    ]);
    const constraints = await connection()`SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
      WHERE conrelid='public.finance_modules'::regclass AND conname='finance_inactive_others'`;
    expect(String(constraints[0]?.['definition'])).toContain("ARRAY['points'::text, 'wallet'::text]");
    expect(String(constraints[0]?.['definition'])).toContain('(enabled = false)');
  });

  it('activa RLS en las trece tablas sin lectura anónima ni escritura de navegador', async () => {
    const rows = await connection()`SELECT c.relname,c.relrowsecurity,
      has_table_privilege('anon',c.oid,'SELECT') AS anon_read,
      has_table_privilege('authenticated',c.oid,'SELECT') AS customer_read,
      has_table_privilege('authenticated',c.oid,'INSERT,UPDATE,DELETE') AS browser_write,
      has_table_privilege('service_role',c.oid,'INSERT,UPDATE,DELETE') AS server_write
      FROM pg_class c WHERE c.relnamespace='public'::regnamespace AND c.relname LIKE 'finance_%' AND c.relkind='r'`;
    expect(rows).toHaveLength(13);
    for (const row of rows) {
      expect(row['relrowsecurity']).toBe(true);
      expect(row['anon_read']).toBe(false);
      expect(row['customer_read']).toBe(true);
      expect(row['browser_write']).toBe(false);
      expect(row['server_write']).toBe(row['relname'] !== 'finance_audit_log');
    }
    const writes = await connection()`SELECT policyname FROM pg_policies WHERE schemaname='public'
      AND tablename LIKE 'finance_%' AND cmd <> 'SELECT' AND permissive='PERMISSIVE'`;
    expect(writes).toHaveLength(0);
  });

  it('reutiliza un solo perfil por cliente y rechaza duplicarlo', async () => {
    await inRollback(async sql => {
      await customer(sql);
      await expect(sql`INSERT INTO public.finance_customers(profile_id) VALUES(${profileId ?? ''})`)
        .rejects.toMatchObject({ code: '23505' });
    });
  });

  it('limita las políticas de cliente al propietario y reserva auditoría a administradores', async () => {
    const policies = await connection()`SELECT tablename,qual,roles FROM pg_policies
      WHERE schemaname='public' AND tablename LIKE 'finance_%' AND permissive='PERMISSIVE'`;
    expect(policies).toHaveLength(13);
    for (const policy of policies) {
      expect(policy['roles']).toEqual(['authenticated']);
      const table = String(policy['tablename']);
      const qual = String(policy['qual']);
      if (table === 'finance_modules') continue;
      if (table === 'finance_customers') expect(qual).toContain('profile_id = auth.uid()');
      else if (table === 'finance_audit_log') expect(qual).toBe("has_role(auth.uid(), 'admin'::app_role)");
      else expect(qual).toContain('finance_can_read(customer_id)');
    }
    const [fn] = await connection()`SELECT prosrc FROM pg_proc WHERE oid='public.finance_can_read(uuid)'::regprocedure`;
    expect(fn?.['prosrc']).toContain('profile_id = auth.uid()');
    expect(fn?.['prosrc']).toContain("public.has_role(auth.uid(),'admin')");
  });

  it('añade mantenimiento como restricción sin conceder acceso adicional a FINANCE', async () => {
    const policies = await connection()`SELECT cmd,qual,with_check FROM pg_policies
      WHERE schemaname='public' AND tablename LIKE 'finance_%' AND permissive='RESTRICTIVE'`;
    expect(policies).toHaveLength(13);
    for (const policy of policies) {
      expect(policy['cmd']).toBe('ALL');
      expect(String(policy['qual'])).toContain('maintenance_can_access()');
      expect(String(policy['with_check'])).toContain('maintenance_can_access()');
    }
  });

  it('rechaza crear una cuenta de crédito mientras PAY está inactivo', async () => {
    await inRollback(async sql => {
      const id = await customer(sql);
      await expect(sql`INSERT INTO public.finance_pay_accounts(customer_id,currency)
        VALUES(${id},'MXN')`).rejects.toMatchObject({ code: '55000' });
    });
  });

  it('audita automáticamente el alta de la ficha financiera', async () => {
    const id = await connection().begin(sql => customer(sql));
    const [entry] = await connection()`SELECT old_data,new_data FROM public.finance_audit_log
      WHERE record_id=${id} AND action='INSERT'`;
    expect(entry?.['old_data']).toBeNull();
    expect(entry?.['new_data']?.['profile_id']).toBe(profileId);
    expect(entry?.['new_data']?.['status']).toBe('prepared');
  });

  it('conserva los disparadores que impiden reescribir auditoría y movimientos', async () => {
    const rows = await connection()`SELECT tgrelid::regclass::text AS target,pg_get_triggerdef(oid) AS definition
      FROM pg_trigger WHERE NOT tgisinternal AND tgname='finance_immutable'`;
    expect(rows.map(r => r['target']).sort()).toEqual([
      'finance_audit_log','finance_points_movements','finance_trust_assessments','finance_wallet_movements',
    ]);
    for (const row of rows) {
      expect(row['definition']).toContain('BEFORE DELETE OR UPDATE');
      expect(row['definition']).toContain('finance_prevent_rewrite()');
    }
    const [fn] = await connection()`SELECT prosrc FROM pg_proc WHERE oid='public.finance_prevent_rewrite()'::regprocedure`;
    expect(fn?.['prosrc']).toContain('RAISE EXCEPTION');
    expect(fn?.['prosrc']).toContain("ERRCODE = '55000'");
  });

  it('separa moneda y origen de cartera y exige claves de operación únicas', async () => {
    const rows = await connection()`SELECT conrelid::regclass::text AS target,pg_get_constraintdef(oid) AS definition
      FROM pg_constraint WHERE conrelid IN ('public.finance_wallet_accounts'::regclass,'public.finance_operations'::regclass,
        'public.finance_requests'::regclass,'public.finance_points_movements'::regclass,'public.finance_wallet_movements'::regclass)`;
    const definitions = rows.map(r => [String(r['target']),String(r['definition'])]);
    expect(definitions).toContainEqual(['finance_wallet_accounts','UNIQUE (customer_id, currency, bucket)']);
    expect(definitions).toContainEqual(['finance_operations','UNIQUE (customer_id, module, idempotency_key)']);
    expect(definitions).toContainEqual(['finance_requests','UNIQUE (customer_id, module, idempotency_key)']);
    expect(definitions).toContainEqual(['finance_points_movements','UNIQUE (operation_id)']);
    expect(definitions).toContainEqual(['finance_wallet_movements','UNIQUE (operation_id)']);
    expect(definitions.some(([table,def]) => table === 'finance_wallet_accounts' && def?.includes("'recharged'") && def.includes("'promotional'"))).toBe(true);
  });
});
