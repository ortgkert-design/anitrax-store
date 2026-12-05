import { createClient } from '@supabase/supabase-js';
// Cuenta de prueba fija y reutilizada: los registros financieros son inmutables,
// así que una cuenta con ficha financiera ya no puede borrarse.
export const QA_EMAIL = 'qa-pruebas@anitrax.test';
export const QA_PASSWORD = 'Qa-Anitrax-Pruebas-2026!';
export function adminClient() {
  const url = process.env['SUPABASE_URL']; const key = process.env['SUPABASE_SERVICE_ROLE_KEY'];
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => {
    const h = new Headers(init?.headers); if (key.startsWith('sb_')) h.delete('Authorization'); h.set('apikey', key); return fetch(input, { ...init, headers: h });
  } } });
}
export async function qaAccount() {
  const admin = adminClient(); if (!admin) throw new Error('Falta acceso de prueba');
  const created = await admin.auth.admin.createUser({ email: QA_EMAIL, password: QA_PASSWORD, email_confirm: true, user_metadata: { username: 'Prueba QA' } });
  if (created.data.user) return created.data.user.id;
  for (let page = 1; page < 20; page++) {
    const list = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const user = list.data.users.find(u => u.email === QA_EMAIL); if (user) return user.id;
    if (list.data.users.length < 200) break;
  }
  throw new Error('No se pudo obtener la cuenta de prueba');
}
export async function qaSession() {
  const url = process.env['SUPABASE_URL']!; const anon = process.env['SUPABASE_PUBLISHABLE_KEY'] ?? process.env['VITE_SUPABASE_PUBLISHABLE_KEY'] ?? 'sb_publishable_skGmVuAtAaUFAWmDZqS1Aw_sujI8teK';
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await client.auth.signInWithPassword({ email: QA_EMAIL, password: QA_PASSWORD });
  if (error) throw error; return client;
}
