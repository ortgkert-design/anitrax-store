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

type VerifiedPlayer = { uid: string; nickname: string; region: 'br' | 'sg' | 'ind' };
type ReferralPreview = { valid: boolean; reason?: string; code?: string; owner?: { display_name: string; username: string; avatar_url?: string | null } | null };

function errorMessage(error: unknown) {
  if (!(error instanceof Error)) return 'No se pudo obtener el nombre de Free Fire.';
  try {
    const parsed = JSON.parse(error.message) as { message?: string; retryAfter?: number };
    return parsed.retryAfter ? `${parsed.message ?? 'No se pudo obtener el nombre de Free Fire.'} Espera ${parsed.retryAfter} segundos.` : parsed.message ?? error.message;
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
  const [referralCode, setReferralCode] = useState(search.ref ?? '');
  const [referralPreview, setReferralPreview] = useState<ReferralPreview | null>(null);
  const [uid, setUid] = useState('');
  const { user } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) return;
    navigate({ to: '/perfil', replace: true });
  }, [user, navigate]);

  useEffect(() => {
    if (!signup || reset) return;
    const normalizedUid = uid.trim();
    if (!/^\d{5,15}$/.test(normalizedUid)) {
      setPlayer(null);
      setChecking(false);
      setStatus(normalizedUid ? 'Escribe un LD de 5 a 15 números.' : '');
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setChecking(true);
      setStatus('Buscando el nombre…');
      try {
        const result = await lookup({ data: { uid: normalizedUid } }) as { player: VerifiedPlayer };
        if (!active) return;
        setPlayer(result.player);
        setStatus('');
      } catch (error) {
        if (!active) return;
        setPlayer(null);
        setStatus(errorMessage(error));
      } finally {
        if (active) setChecking(false);
      }
    }, 350);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [lookup, reset, signup, uid]);

  useEffect(() => {
    if (!signup || reset) return;
    const code = referralCode.trim().toUpperCase();
    if (!code) { setReferralPreview(null); return; }
    let active = true;
    const timer = window.setTimeout(async () => {
      const result = await (supabase as any).rpc('referral_code_preview', { _code: code });
      if (active) setReferralPreview((result.data ?? { valid: false, reason: 'invalid_code' }) as ReferralPreview);
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [referralCode, reset, signup]);

  return <>
    <style>{capturedCSS}</style>
    <main className="store-page flex min-h-[calc(100dvh-4rem)] max-w-2xl items-center justify-center py-8 sm:py-12">
      <section className="w-full rounded-xl border border-border bg-card p-5 shadow-[0_18px_50px_-32px_color-mix(in_oklab,var(--primary)_55%,transparent)] sm:p-8">
        <div className="mb-7 flex items-center justify-between gap-4 border-b border-border pb-5">
          <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">ANITRAX STORE</p><h1 className="page-title mb-0 mt-1">{reset ? 'Recuperar acceso' : signup ? 'Crear cuenta' : 'Iniciar sesión'}</h1></div>
          <img src={logo.url} alt="ANITRAX STORE" className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20" />
        </div>
        {signup && !reset && <p className="mb-6 text-sm leading-relaxed text-muted-foreground">Tu nombre de Free Fire aparecerá automáticamente al escribir tu LD.</p>}
        <form className="space-y-4" onSubmit={async e => {
          e.preventDefault();
          if (busy || checking) return;
          const f = new FormData(e.currentTarget);
          const email = String(f.get('email') ?? '').trim();
          if (!z.email().max(255).safeParse(email).success) { setStatus('Introduce un correo válido.'); return; }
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
                if (!player || player.uid !== uid.trim()) throw new Error('Escribe un LD válido para continuar.');
                const full_name = String(f.get('full_name') ?? '').trim();
                if (full_name.length < 2 || full_name.length > 80) throw new Error('Revisa tu nombre.');
                const phone = String(f.get('phone') ?? '').replace(/[\s\-()]/g, '');
                if (!/^\+?[0-9]{7,15}$/.test(phone)) throw new Error('Revisa tu número de teléfono.');
                if (referralCode.trim() && !referralPreview?.valid) throw new Error('El código de referido no es válido. Revisa el código o déjalo vacío.');
                const { data: su, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { username: player.nickname, full_name, free_fire_id: player.uid, free_fire_region: player.region, free_fire_nickname: player.nickname, free_fire_verified_at: new Date().toISOString(), phone, referral_code: String(f.get('referral_code') ?? '').trim().toUpperCase() } } });
                if (error) {
                  const m = error.message.toLowerCase();
                  throw new Error(m.includes('weak') || m.includes('pwned') || m.includes('guess') ? 'Esa contraseña es muy común. Elige otra.' : m.includes('already') || m.includes('registered') ? 'Ese correo ya tiene una cuenta. Inicia sesión.' : m.includes('password') ? 'La contraseña no es válida. Usa al menos 8 caracteres.' : m.includes('email') ? 'Revisa que el correo esté bien escrito.' : 'No se pudo crear la cuenta. Inténtalo de nuevo.');
                }
                if (su.session) await navigate({ to: '/perfil', replace: true });
                else setStatus('Cuenta creada. Confirma tu correo para iniciar sesión.');
              } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw new Error('Revisa tu correo y contraseña.');
                await navigate({ to: '/perfil', replace: true });
              }
            }
          } catch (error) {
            setStatus(error instanceof Error ? error.message : 'No se pudo completar la solicitud.');
          } finally {
            setBusy(false);
          }
        }}>
          {signup && !reset && <label className="field-label">Nombre completo<Input name="full_name" placeholder="Tu nombre" autoComplete="name" minLength={2} maxLength={80} required /></label>}
          {signup && !reset && <section className="space-y-3 rounded-lg border border-border bg-background p-4"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Nombre de Free Fire</p><p className="text-sm text-muted-foreground">Escribe tu LD y espera un momento para que aparezca el nombre real.</p></div><label className="field-label">LD / UID<Input name="free_fire_id" value={uid} onChange={e => { setUid(e.target.value.replace(/\D/g, '')); setPlayer(null); }} placeholder="Ej. 123456789" inputMode="numeric" pattern="[0-9]{5,15}" maxLength={15} required /></label>{checking && <p className="text-xs text-muted-foreground" role="status">Buscando nombre…</p>}{player && <div className="rounded-md border border-border bg-card p-3" role="status"><p className="text-xs text-muted-foreground">Nombre encontrado</p><p className="mt-1 font-heading text-xl font-bold">{player.nickname}</p><p className="font-mono text-xs text-muted-foreground">LD {player.uid}</p></div>}</section>}
          {signup && !reset && <label className="field-label">Número de teléfono<Input name="phone" type="tel" placeholder="Ej. 5512345678" autoComplete="tel" maxLength={20} required /></label>}
          {signup && !reset && <label className="field-label">Código de referido (opcional)<Input name="referral_code" value={referralCode} onChange={e => setReferralCode(e.target.value.toUpperCase())} readOnly={Boolean(search.ref)} maxLength={80} />{referralPreview?.valid && referralPreview.owner ? <span className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><img src={referralPreview.owner.avatar_url || logo.url} alt="" className="h-7 w-7 rounded-full object-cover" /><span>Invitado por <strong className="text-foreground">{referralPreview.owner.display_name}</strong> · @{referralPreview.owner.username}</span></span> : referralCode.trim() && referralPreview && <span className="mt-2 block text-xs text-destructive">{referralPreview.reason === 'own_code' ? 'No puedes usar tu propio código.' : 'No encontramos ese código.'}</span>}</label>}
          <label className="field-label">Correo electrónico<Input name="email" placeholder="Correo electrónico" type="email" autoComplete="email" required maxLength={255} /></label>
          {!reset && <label className="field-label">Contraseña<div className="flex gap-2"><Input name="password" placeholder="Contraseña" type={show ? 'text' : 'password'} required minLength={8} maxLength={128} autoComplete={signup ? 'new-password' : 'current-password'} /><Button type="button" variant="outline" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Ver'}</Button></div></label>}
          <Button disabled={busy || checking || (signup && !player)} className="w-full">{busy ? 'Procesando…' : reset ? 'Enviar enlace' : signup ? 'Registrarme' : 'Entrar'}</Button>
        </form>
        {status && <p role="status" className="mt-4 rounded-md border border-border bg-background p-3 text-sm text-muted-foreground">{status}</p>}
        {!reset && <div className="mt-5 border-t border-border pt-4 text-center text-sm">{signup ? '¿Ya tienes cuenta?' : '¿No tienes cuenta?'} <Link to="/auth" search={{ mode: signup ? 'login' : 'signup', redirect: '/perfil' }} className="font-semibold text-primary underline underline-offset-4">{signup ? 'Inicia sesión' : 'Regístrate aquí'}</Link></div>}
        <Button className="mt-3 w-full" variant="link" onClick={() => { setReset(!reset); setStatus(''); }}>{reset ? 'Volver a iniciar sesión' : '¿Olvidaste tu contraseña?'}</Button>
      </section>
    </main>
  </>;
}
