import { useEffect, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useStore } from '@/components/StoreProvider';
import { seo } from '@/lib/commerce';
import { lookupFreeFire } from '@/lib/freefire/freefire.functions';
import logo from '@/assets/anitrax_logo.png.asset.json';
import capturedCSS from '../styles/pages/auth.css?raw';

export const Route = createFileRoute('/auth')({
  head: () => seo('Entrar o registrarse', 'Accede a tu cuenta para comprar y gestionar tus pedidos.'),
  validateSearch: (s: Record<string, unknown>) => ({
    mode: s['mode'] === 'signup' ? 'signup' : 'login',
    redirect: typeof s['redirect'] === 'string' ? s['redirect'] : '/perfil',
    ...(typeof s['ref'] === 'string' ? { ref: s['ref'] } : {}),
  }),
  component: Auth,
});

type VerifiedPlayer = { uid: string; nickname: string; region: string };

function errorMessage(error: unknown) {
  if (!(error instanceof Error)) return 'No se pudo consultar Free Fire.';
  try {
    const parsed = JSON.parse(error.message) as { message?: string; retryAfter?: number };
    return parsed.retryAfter ? `${parsed.message ?? 'No se pudo consultar Free Fire.'} Espera ${parsed.retryAfter} segundos.` : parsed.message ?? error.message;
  } catch {
    return error.message;
  }
}

function Auth() {
  const search = Route.useSearch();
  const signup = search.mode === 'signup';
  const lookup = useServerFn(lookupFreeFire);
  const [reset, setReset] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState('');
  const [player, setPlayer] = useState<VerifiedPlayer | null>(null);
  const [region, setRegion] = useState<'br' | 'sg' | 'ind'>('br');
  const [uid, setUid] = useState('');
  const { user } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    switch (search.redirect) {
      case '/compras': navigate({ to: '/compras' }); break;
      case '/carrito': navigate({ to: '/carrito' }); break;
      case '/admin': navigate({ to: '/admin' }); break;
      case '/points': navigate({ to: '/points' }); break;
      case '/admin-points': navigate({ to: '/admin-points' }); break;
      case '/finance': navigate({ to: '/finance' }); break;
      case '/catalogo': navigate({ to: '/catalogo', search: { cat: 'todo' } }); break;
      default: navigate({ to: '/perfil' });
    }
  }, [user, search.redirect, navigate]);

  async function verifyAccount() {
    const parsedUid = z.string().regex(/^\d{5,15}$/).safeParse(uid.trim());
    if (!parsedUid.success) {
      setPlayer(null);
      setStatus('El UID debe tener entre 5 y 15 números.');
      return;
    }
    setChecking(true);
    setStatus('Consultando el nickname real de Free Fire…');
    try {
      const result = await lookup({ data: { uid: parsedUid.data, region } }) as { player: VerifiedPlayer };
      setPlayer(result.player);
      setStatus(`Cuenta verificada: ${result.player.nickname}`);
    } catch (error) {
      setPlayer(null);
      setStatus(errorMessage(error));
    } finally {
      setChecking(false);
    }
  }

  return <>
    <style>{capturedCSS}</style>
    <main className="store-page max-w-md">
      <Button asChild variant="ghost" className="mb-3"><Link to="/">Volver al inicio</Link></Button>
      <img src={logo.url} alt="ANITRAX STORE" className="mx-auto h-32 w-32 object-contain" />
      <h1 className="page-title mt-5 text-center">{reset ? 'Recuperar acceso' : signup ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
      {signup && !reset && <p className="mb-6 text-center text-sm text-muted-foreground">Tu usuario se tomará automáticamente del nickname real asociado a tu LD.</p>}
      <form className="space-y-4" onSubmit={async e => {
        e.preventDefault();
        if (busy || checking) return;
        const f = new FormData(e.currentTarget);
        const email = String(f.get('email') ?? '').trim();
        if (!z.email().max(255).safeParse(email).success) { setStatus('Introduce un correo válido'); return; }
        setBusy(true);
        setStatus('');
        try {
          if (reset) {
            const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/reset-password' });
            if (error) throw error;
            setStatus('Si existe una cuenta, recibirás un enlace de recuperación.');
          } else {
            const password = String(f.get('password') ?? '');
            if (password.length < 8 || password.length > 128) throw new Error('Usa entre 8 y 128 caracteres.');
            if (signup) {
              if (!player || player.uid !== uid.trim() || player.region !== region) throw new Error('Verifica tu LD antes de crear la cuenta.');
              const full_name = String(f.get('full_name') ?? '').trim();
              if (full_name.length < 2 || full_name.length > 80) throw new Error('Revisa tu nombre.');
              const phone = String(f.get('phone') ?? '').replace(/[\s\-()]/g, '');
              if (!/^\+?[0-9]{7,15}$/.test(phone)) throw new Error('Revisa tu número de teléfono.');
              const { data: su, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { username: player.nickname, full_name, free_fire_id: player.uid, free_fire_region: player.region, free_fire_nickname: player.nickname, free_fire_verified_at: new Date().toISOString(), phone, referral_code: String(f.get('referral_code') ?? '').trim().toUpperCase() } } });
              if (error) {
                const m = error.message.toLowerCase();
                throw new Error(m.includes('weak') || m.includes('pwned') || m.includes('guess') ? 'Esa contraseña es muy común y fácil de adivinar. Elige otra más única.' : m.includes('already') || m.includes('registered') ? 'Ese correo ya tiene una cuenta. Inicia sesión.' : m.includes('password') ? 'La contraseña no es válida. Usa al menos 8 caracteres.' : m.includes('email') ? 'Revisa que el correo esté bien escrito.' : 'No se pudo crear la cuenta. Inténtalo de nuevo.');
              }
              setStatus(su.session ? '¡Cuenta creada con identidad Free Fire verificada!' : 'Cuenta creada. Confirma tu correo para iniciar sesión.');
            } else {
              const { error } = await supabase.auth.signInWithPassword({ email, password });
              if (error) throw new Error('Revisa tu correo y contraseña.');
            }
          }
        } catch (error) {
          setStatus(error instanceof Error ? error.message : 'No se pudo completar la solicitud.');
        } finally {
          setBusy(false);
        }
      }}>
        {signup && !reset && <label className="field-label">Nombre completo<Input name="full_name" placeholder="Tu nombre" autoComplete="name" minLength={2} maxLength={80} required /></label>}
        {signup && !reset && <section className="space-y-3 rounded-lg border border-primary/50 bg-primary/5 p-4">
          <div><p className="text-xs font-bold uppercase tracking-wider text-primary">Identidad Free Fire</p><p className="text-sm text-muted-foreground">Escribe tu LD y el nickname aparecerá automáticamente desde la API.</p></div>
          <label className="field-label">LD / UID<Input name="free_fire_id" value={uid} onChange={e => { setUid(e.target.value.replace(/\D/g, '')); setPlayer(null); }} placeholder="Ej. 123456789" inputMode="numeric" pattern="[0-9]{5,15}" maxLength={15} required /></label>
          <label className="field-label">Región<select name="free_fire_region" value={region} onChange={e => { setRegion(e.target.value as typeof region); setPlayer(null); }} className="h-10 rounded-md border border-border bg-background px-3"><option value="br">BR — Brasil / LATAM</option><option value="sg">SG — Singapur y grupo SG</option><option value="ind">IND — India</option></select></label>
          <Button type="button" variant="outline" className="w-full" onClick={verifyAccount} disabled={checking || uid.length < 5}>{checking ? 'Consultando…' : 'Verificar LD y obtener nickname'}</Button>
          {player && <div className="rounded-md border border-primary bg-background p-3" role="status"><p className="text-xs text-primary">CUENTA VERIFICADA</p><p className="mt-1 font-heading text-xl font-bold">{player.nickname}</p><p className="font-mono text-xs text-muted-foreground">UID {player.uid} · {player.region.toUpperCase()}</p></div>}
        </section>}
        {signup && !reset && <label className="field-label">Número de teléfono<Input name="phone" type="tel" placeholder="Ej. 5512345678" autoComplete="tel" maxLength={20} required /></label>}
        {signup && !reset && <label className="field-label">Código de referido (opcional)<Input name="referral_code" defaultValue={search.ref} maxLength={12} /></label>}
        <label className="field-label">Correo electrónico<Input name="email" placeholder="Correo electrónico" type="email" autoComplete="email" required maxLength={255} /></label>
        {!reset && <label className="field-label">Contraseña<div className="flex gap-2"><Input name="password" placeholder="Contraseña" type={show ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete={signup ? 'new-password' : 'current-password'} /><Button type="button" variant="outline" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Ver'}</Button></div></label>}
        <Button disabled={busy || checking || (signup && !player)} className="w-full">{busy ? 'Procesando…' : reset ? 'Enviar enlace' : signup ? 'Registrarme' : 'Entrar'}</Button>
      </form>
      {status && <p role="status" className="mt-4 text-sm text-muted-foreground">{status}</p>}
      {!reset && <div className="mt-5 grid gap-2"><p className="mt-1 text-center text-sm">{signup ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?'} <Link to="/auth" search={{ mode: signup ? 'login' : 'signup', redirect: search.redirect }} className="text-primary underline">{signup ? 'Inicia sesión' : 'Regístrate aquí'}</Link></p></div>}
      <Button className="mt-3 w-full" variant="link" onClick={() => { setReset(!reset); setStatus(''); }}>{reset ? 'Volver a iniciar sesión' : '¿Olvidaste tu contraseña?'}</Button>
    </main>
  </>;
}
