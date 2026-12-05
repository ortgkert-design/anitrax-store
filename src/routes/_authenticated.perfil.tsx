import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { BadgeCheck, ExternalLink, Gamepad2, KeyRound, MapPin, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { accountOptions } from '@/lib/store-queries';
import { verifyAndSaveFreeFireProfile } from '@/lib/freefire/freefire.functions';
import { freeFireRegions, seo } from '@/lib/commerce';
import mascot from '@/assets/mascot_character.jpg.asset.json';

export const Route = createFileRoute('/_authenticated/perfil')({
  head: () => seo('Mi perfil', 'Consulta tu identidad de cliente y tu cuenta Free Fire verificada.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(accountOptions),
  component: Profile,
});

type Player = { uid: string; nickname: string; region: string };

function Profile() {
  const { data } = useSuspenseQuery(accountOptions);
  const verify = useServerFn(verifyAndSaveFreeFireProfile);
  const qc = useQueryClient();
  const initialRegion = freeFireRegions.safeParse(data.profile?.free_fire_region).success ? data.profile.free_fire_region as 'br' | 'sg' | 'ind' : 'br';
  const [uid, setUid] = useState(data.profile?.free_fire_id ?? '');
  const [region, setRegion] = useState<'br' | 'sg' | 'ind'>(initialRegion);
  const [busy, setBusy] = useState(false);
  const verified = Boolean(data.profile?.free_fire_verified_at && data.profile?.free_fire_nickname);
  const nickname = data.profile?.free_fire_nickname || data.profile?.username || 'Aún no verificado';

  async function saveIdentity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get('full_name') ?? '').trim();
    setBusy(true);
    try {
      const result = await verify({ data: { uid: uid.trim(), region, ...(fullName ? { full_name: fullName } : {}) } }) as { player: Player };
      await qc.invalidateQueries({ queryKey: ['account'] });
      toast.success(`Identidad guardada: ${result.player.nickname}`);
    } catch (error) {
      let message = error instanceof Error ? error.message : 'No se pudo verificar la cuenta.';
      try { message = (JSON.parse(message) as { message?: string }).message ?? message; } catch { /* server message already readable */ }
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="store-page max-w-3xl">
    <header className="relative overflow-hidden rounded-xl border border-border bg-card p-5 sm:p-7">
      <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <img src={mascot.url} alt="Personaje ANITRAX" className="h-24 w-24 rounded-2xl border border-primary/40 object-cover shadow-lg shadow-primary/10" />
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Cuenta ANITRAX</p>
          <h1 className="page-title mb-1 mt-1">Mi perfil</h1>
          <p className="break-all text-sm text-muted-foreground">{data.profile?.email}</p>
          <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 font-mono text-xs text-primary"><KeyRound className="h-3.5 w-3.5" />{data.profile?.customer_code}</p>
        </div>
      </div>
    </header>

    <section className="mt-5 grid gap-4 sm:grid-cols-2" aria-label="Identidad de cuenta">
      <article className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 text-primary"><UserRound className="h-5 w-5" /><p className="text-xs font-bold uppercase tracking-wider">Nombre personal</p></div>
        <p className="mt-3 font-heading text-2xl font-bold">{data.profile?.full_name || 'Sin nombre capturado'}</p>
        <p className="mt-1 text-xs text-muted-foreground">Este es el nombre que proporcionaste a ANITRAX.</p>
      </article>
      <article className="rounded-xl border border-primary/50 bg-primary/5 p-5">
        <div className="flex items-center gap-2 text-primary"><BadgeCheck className="h-5 w-5" /><p className="text-xs font-bold uppercase tracking-wider">Usuario Free Fire</p></div>
        <p className="mt-3 truncate font-heading text-2xl font-bold">{nickname}</p>
        <p className="mt-1 text-xs text-muted-foreground">Se obtiene automáticamente desde el LD verificado.</p>
      </article>
    </section>

    <section className="mt-5 rounded-xl border border-border bg-card p-5" aria-labelledby="free-fire-identity-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-wider text-primary">Identidad vinculada</p><h2 id="free-fire-identity-title" className="mt-1 font-heading text-2xl font-bold">Free Fire</h2></div>
        {verified ? <span className="inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary/10 px-3 py-1 text-xs font-bold text-primary"><ShieldCheck className="h-4 w-4" />Verificada</span> : <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">Pendiente</span>}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4 border-y border-border py-4 sm:grid-cols-4">
        <div><p className="text-xs text-muted-foreground">Nickname</p><p className="mt-1 truncate font-semibold">{nickname}</p></div>
        <div><p className="text-xs text-muted-foreground">LD / UID</p><p className="mt-1 font-mono text-sm">{data.profile?.free_fire_id || '—'}</p></div>
        <div><p className="text-xs text-muted-foreground">Región</p><p className="mt-1 font-semibold">{data.profile?.free_fire_region ? data.profile.free_fire_region.toUpperCase() : '—'}</p></div>
        <div><p className="text-xs text-muted-foreground">Última verificación</p><p className="mt-1 text-sm">{data.profile?.free_fire_verified_at ? new Date(data.profile.free_fire_verified_at).toLocaleDateString('es-MX') : '—'}</p></div>
      </div>
      <form className="mt-5 space-y-4" onSubmit={saveIdentity}>
        <p className="text-sm text-muted-foreground">Para cambiar de cuenta, introduce un nuevo LD y región. ANITRAX volverá a consultar la API antes de guardar el nickname.</p>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <label className="field-label">LD / UID<Input value={uid} onChange={e => setUid(e.target.value.replace(/\D/g, ''))} inputMode="numeric" pattern="[0-9]{5,15}" maxLength={15} required /></label>
          <label className="field-label">Región<select value={region} onChange={e => setRegion(e.target.value as typeof region)} className="h-10 rounded-md border border-border bg-background px-3"><option value="br">BR</option><option value="sg">SG</option><option value="ind">IND</option></select></label>
        </div>
        <label className="field-label">Nombre personal<Input name="full_name" defaultValue={data.profile?.full_name} minLength={2} maxLength={80} /></label>
        <Button disabled={busy}>{busy ? 'Verificando cuenta…' : 'Consultar y guardar identidad'}</Button>
      </form>
    </section>

    <div className="mt-5 flex flex-wrap gap-3">
      <Button asChild variant="outline"><Link to="/free-fire"><Gamepad2 className="mr-2 h-4 w-4" />Consulta Free Fire<ExternalLink className="ml-2 h-4 w-4" /></Link></Button>
      <Button asChild variant="outline"><Link to="/points">Mis puntos y referidos</Link></Button>
    </div>
    <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />La región debe coincidir con la cuenta para que la verificación sea confiable.</p>
  </main>;
}
