import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { maintenanceOptions } from '@/lib/maintenance-queries';
import { useStore } from './StoreProvider';
import logo from '@/assets/anitrax_logo.png.asset.json';
import mascot from '@/assets/mascot_character.jpg.asset.json';
import { Wrench } from 'lucide-react';

export function MaintenanceGate({ children }: { children: ReactNode }) {
  const { authReady } = useStore();
  const { data, isFetching, error, refetch } = useQuery({ ...maintenanceOptions, queryKey: ['maintenance'], enabled: authReady, placeholderData: previous => previous });
  const [login, setLogin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const path = useLocation({ select: l => l.pathname });
  const navigate = useNavigate();
  const maintenanceActive = data?.enabled === true && data.isAdmin !== true && !error;
  const allowed = !maintenanceActive;
  useEffect(() => {
    if (!allowed || path !== '/mantenimiento') return;
    navigate({ to: data?.isAdmin ? '/admin' : '/', replace: true });
  }, [allowed, path, data?.isAdmin, navigate]);
  if (allowed) return children;
  return <main className="maintenance-screen flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center text-foreground">
    <div className="maintenance-brand relative flex w-full max-w-xs items-end justify-center pr-14 sm:max-w-sm sm:pr-20">
      <Button variant="ghost" className="maintenance-logo h-auto shrink-0 rounded-full p-0 hover:bg-transparent" aria-label="Acceso de administración" title="Acceso de administración" onClick={() => setLogin(true)}>
        <img src={data?.logoUrl || logo.url} alt="ANITRAX STORE" className="h-48 w-48 rounded-full object-contain sm:h-60 sm:w-60" />
      </Button>
      <img src={mascot.url} alt="Personaje de ANITRAX" className="maintenance-mascot absolute bottom-0 right-0 h-28 w-28 rounded-full border-2 border-primary object-cover sm:h-36 sm:w-36" />
    </div>
    <p className="mt-6 max-w-sm text-sm font-bold italic text-foreground/90">TU JUEGO. TU ESTILO. TU PODER.</p>
    <div className="mt-8 flex items-center gap-2 text-primary"><Wrench className="h-5 w-5" aria-hidden="true" /><span className="text-xs font-bold uppercase">Pausa técnica</span></div>
    <h1 className="mt-3 font-heading text-3xl font-bold sm:text-4xl">En mantenimiento</h1>
    <div className="maintenance-divider mt-5 h-1 w-full max-w-xs rounded-full" aria-hidden="true" />
    <p className="mt-5 max-w-md whitespace-pre-wrap break-words text-base leading-relaxed text-muted-foreground" role="status">{data?.message ?? (isFetching ? 'Un momento…' : 'La tienda no está disponible temporalmente.')}</p>
    <Dialog open={login} onOpenChange={setLogin}><DialogContent className="max-w-sm"><DialogTitle>Acceso de administración</DialogTitle>
      <form className="space-y-4" onSubmit={async e => {
        e.preventDefault(); if (busy) return;
        const f = new FormData(e.currentTarget); setBusy(true); setMessage('');
        try {
          const result = await supabase.auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) });
          if (result.error) throw new Error('Revisa tu correo y contraseña.');
          const checked = await refetch();
          if (!checked.data?.isAdmin) { setMessage('El acceso está reservado a administradores.'); return; }
          setLogin(false); await navigate({ to: '/admin' });
        } catch (e) { setMessage(e instanceof Error ? e.message : 'No se pudo iniciar sesión.'); }
        finally { setBusy(false); }
      }}>
        <label className="field-label">Correo electrónico<Input name="email" type="email" autoComplete="username" required /></label>
        <label className="field-label">Contraseña<Input name="password" type="password" autoComplete="current-password" required /></label>
        {message && <p className="text-sm text-destructive" role="alert">{message}</p>}
        <Button className="w-full" disabled={busy}>{busy ? 'Verificando…' : 'Entrar'}</Button>
      </form>
    </DialogContent></Dialog>
  </main>;
}
