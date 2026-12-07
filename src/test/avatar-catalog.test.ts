import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { avatarSchema } from '@/lib/commerce';

const migration = readFileSync(
  resolve(process.cwd(), 'supabase/migrations/20261207120000_profile_avatars.sql'),
  'utf8',
);

describe('catálogo de avatares', () => {
  it('acepta una imagen almacenada en la carpeta avatars', () => {
    expect(avatarSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Avatar demo',
      image_url: 'avatars/demo.webp',
      active: true,
      sort_order: 0,
    })).toMatchObject({ name: 'Avatar demo', active: true });
  });

  it('acepta URLs HTTPS públicas y rechaza esquemas inseguros', () => {
    expect(() => avatarSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Avatar demo',
      image_url: 'https://evil.example/avatar.webp',
      active: true,
      sort_order: 0,
    })).not.toThrow();
    expect(() => avatarSchema.parse({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Avatar demo',
      image_url: 'javascript:alert(1)',
      active: true,
      sort_order: 0,
    })).toThrow();
  });

  it('exige que la RPC solo consulte avatares activos', () => {
    expect(migration).toContain('where id = _avatar_id and active');
    expect(migration).toContain("raise exception 'avatar_not_available'");
  });

  it('protege lectura y escritura mediante RLS y rol admin', () => {
    expect(migration).toContain('alter table public.profile_avatars enable row level security');
    expect(migration).toContain("using (active or public.has_role(auth.uid(), 'admin'::public.app_role))");
    expect(migration).toContain("with check (public.has_role(auth.uid(), 'admin'::public.app_role))");
  });

  it('limpia o actualiza la referencia de perfiles al eliminar o cambiar un avatar', () => {
    expect(migration).toContain('update public.profiles set avatar_url = null where avatar_url = old.image_url');
    expect(migration).toContain('update public.profiles set avatar_url = null where avatar_url = new.image_url');
    expect(migration).toContain('update public.profiles set avatar_url = new.image_url where avatar_url = old.image_url');
  });
});
