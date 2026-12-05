// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import { adminClient, qaAccount, qaSession } from './qa-account';

const admin = adminClient();
const url = process.env['SUPABASE_URL'];
const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
let original: { maintenance_enabled: boolean; maintenance_message: string } | null = null;
let roleId: string | null = null;
let userId = '';

describe.skipIf(!admin || !url || !key).sequential('Mantenimiento — seguridad real', () => {
  beforeAll(async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    userId = await qaAccount();
    const role = await admin.from('user_roles').select('id').eq('user_id', userId).eq('role', 'admin').maybeSingle();
    if (role.data) throw new Error('La cuenta de prueba no debe tener rol administrativo');
    const result = await admin.from('store_settings').select('maintenance_enabled,maintenance_message').single();
    if (result.error) throw result.error;
    original = result.data;
  });
  afterAll(async () => {
    if (!admin) return;
    if (original) await admin.from('store_settings').update(original).eq('id', true);
    if (roleId) await admin.from('user_roles').delete().eq('id', roleId);
  });
  it('al activarlo oculta productos y bloquea pedidos, recargas y cambios de ajustes del cliente', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const enabled = await admin.from('store_settings').update({ maintenance_enabled: true }).eq('id', true);
    expect(enabled.error).toBeNull();
    const user = await qaSession();
    const products = await user.from('products').select('id');
    expect(products.error).toBeNull(); expect(products.data).toEqual([]);
    const order = await user.rpc('checkout_wallet', { _currency: 'MXN', _ld: '123456789', _method: crypto.randomUUID(), _points: 0, _use_real: false, _use_promo: false, _key: crypto.randomUUID() });
    expect(order.error?.message).toBe('Tienda en mantenimiento');
    const recharge = await user.rpc('wallet_request_recharge', { _amount: 100, _method: crypto.randomUUID(), _reference: 'PRUEBA', _receipt: 'prueba', _key: crypto.randomUUID() });
    expect(recharge.error?.message).toBe('Tienda en mantenimiento');
    const changed = await user.from('store_settings').update({ maintenance_enabled: false }).eq('id', true).select('id');
    expect(changed.data ?? []).toEqual([]);
    const current = await admin.from('store_settings').select('maintenance_enabled').single();
    expect(current.data?.maintenance_enabled).toBe(true);
  });
  it('visitantes solo pueden leer estado, logo y mensaje, no el catálogo', async () => {
    if (!url || !key) throw new Error('Falta configuración de prueba');
    const anon = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers); if (key.startsWith('sb_')) headers.delete('Authorization'); headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } } });
    const status = await anon.from('store_settings').select('maintenance_enabled,maintenance_message,logo_url').single();
    expect(status.error).toBeNull(); expect(status.data?.maintenance_enabled).toBe(true);
    const products = await anon.from('products').select('id');
    expect(products.error).toBeNull(); expect(products.data).toEqual([]);
  });
  it('el administrador conserva acceso y puede desactivar mantenimiento para reabrir el catálogo', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const role = await admin.from('user_roles').insert({ user_id: userId, role: 'admin' }).select('id').single();
    if (role.error) throw role.error; roleId = role.data.id;
    const user = await qaSession();
    const products = await user.from('products').select('id');
    expect(products.error).toBeNull(); expect(products.data?.length).toBeGreaterThan(0);
    const changed = await user.from('store_settings').update({ maintenance_enabled: false }).eq('id', true).select('maintenance_enabled').single();
    expect(changed.error).toBeNull(); expect(changed.data?.maintenance_enabled).toBe(false);
    await admin.from('user_roles').delete().eq('id', roleId); roleId = null;
    const reopened = await user.from('products').select('id');
    expect(reopened.error).toBeNull(); expect(reopened.data?.length).toBeGreaterThan(0);
  });
});