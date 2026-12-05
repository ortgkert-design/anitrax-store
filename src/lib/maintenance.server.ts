import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

export function maintenanceClient(token?: string) {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('Tienda no disponible');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
        headers.set('apikey', key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export async function readMaintenance(token?: string) {
  const db = maintenanceClient(token);
  const { data, error } = await db.from('store_settings').select('maintenance_enabled,maintenance_message,logo_url').maybeSingle();
  if (error) throw new Error('No se pudo comprobar el mantenimiento');
  let isAdmin = false;
  if (token) {
    const user = await db.auth.getUser(token);
    if (!user.error && user.data.user) {
      const role = await db.rpc('has_role', { _user_id: user.data.user.id, _role: 'admin' });
      isAdmin = !role.error && role.data === true;
    }
  }
  let logoUrl = data?.logo_url ?? '';
  if (logoUrl.startsWith('brand/')) {
    const signed = await db.storage.from('store-images').createSignedUrl(logoUrl, 3600);
    logoUrl = signed.data?.signedUrl ?? '';
  }
  return { enabled: data?.maintenance_enabled ?? false, message: data?.maintenance_message ?? 'Estamos en mantenimiento. Volveremos pronto.', logoUrl, isAdmin };
}