// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { adminClient, qaSession } from './qa-account';

const admin = adminClient();

describe.skipIf(!admin)('Restauración autorizada del remix', () => {
  it('restaura las cuatro categorías', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const result = await admin.from('categories').select('slug,active').order('sort_order');
    expect(result.error).toBeNull();
    expect(result.data).toEqual([
      { slug: 'diamantes', active: true }, { slug: 'pases', active: true },
      { slug: 'tarjetas', active: true }, { slug: 'juegos', active: true },
    ]);
  });

  it('restaura los diez productos con los precios MXN guardados', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const result = await admin.from('products').select('name,price_mxn,active,available');
    expect(result.error).toBeNull();
    expect(result.data).toHaveLength(10);
    expect(Object.fromEntries((result.data ?? []).map(p => [p.name, Number(p.price_mxn)]))).toEqual({
      '110 Diamantes': 15, '341 Diamantes': 41, '572 Diamantes': 66,
      '1166 Diamantes': 123, '2398 Diamantes': 240, '6160 Diamantes': 600,
      'Pase Booyah Premium': 43, 'Tarjeta semanal básica': 9,
      'Tarjeta semanal': 32.5, 'Tarjeta mensual': 137,
    });
    expect(result.data?.every(p => p.active && p.available)).toBe(true);
  });

  it('mantiene los cuatro métodos de pago desactivados', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const result = await admin.from('payment_methods').select('slug,active').order('slug');
    expect(result.error).toBeNull();
    expect(result.data).toEqual([
      { slug: 'binance', active: false }, { slug: 'oxxo', active: false },
      { slug: 'transferencia', active: false }, { slug: 'zelle', active: false },
    ]);
  });

  it('activa POINTS y WALLET y mantiene PAY y TRUST bloqueados', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const result = await admin.from('finance_modules').select('code,enabled').order('code');
    expect(result.error).toBeNull();
    expect(result.data).toEqual([
      { code: 'pay', enabled: false }, { code: 'points', enabled: true },
      { code: 'trust', enabled: false }, { code: 'wallet', enabled: true },
    ]);
  });

  it('restaura una sola fila de ajustes sin activar mantenimiento ni inventar cambio USD', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const result = await admin.from('store_settings').select('id,mxn_per_usd,maintenance_enabled');
    expect(result.error).toBeNull();
    expect(result.data).toEqual([{ id: true, mxn_per_usd: null, maintenance_enabled: false }]);
  });

  it('restaura las configuraciones financieras guardadas y no solo su activación', async () => {
    if (!admin) throw new Error('Falta acceso de prueba');
    const result = await admin.from('finance_modules').select('code,config').in('code', ['points', 'wallet']).order('code');
    expect(result.error).toBeNull();
    expect(result.data).toEqual([
      { code: 'points', config: {
        purchase_mxn: 10, purchase_points: 1, redemption_points: 100, redemption_mxn: 10,
        redemption_min_mxn: 50, max_discount_percent: 50, referrer_points: 50,
        new_customer_points: 25, referral_min_mxn: 100, referrals_enabled: true,
        expiry_days: null, usd_rate: null,
      } },
      { code: 'wallet', config: {
        recharge_min: 50, recharge_max: 5000, promo_max_percent: 50,
        promo_first: true, max_pending_requests: 3,
      } },
    ]);
  });

  it('el registro comprobado en pantalla crea perfil y ficha financiera sin conceder administrador', async () => {
    const client = await qaSession();
    const identity = await client.auth.getUser();
    expect(identity.error).toBeNull();
    const user = identity.data.user;
    if (!user) throw new Error('Falta la cuenta registrada');
    const profile = await client.from('profiles').select('id,username,free_fire_id').single();
    expect(profile.error).toBeNull();
    expect(profile.data).toEqual({ id: user.id, username: 'Prueba QA', free_fire_id: '123456789' });
    const customer = await client.from('finance_customers').select('profile_id,referral_code').single();
    expect(customer.error).toBeNull();
    expect(customer.data?.profile_id).toBe(user.id);
    expect(customer.data?.referral_code).toMatch(/^[A-Z0-9]+$/);
    const role = await client.rpc('has_role', { _user_id: user.id, _role: 'admin' });
    expect(role.error).toBeNull();
    expect(role.data).toBe(false);
    await client.auth.signOut();
  }, 30000);
});