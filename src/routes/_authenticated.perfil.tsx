import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ArrowUpRight, KeyRound, ShoppingBag, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { accountOptions } from '@/lib/store-queries';
import { seo } from '@/lib/commerce';
import mascot from '@/assets/mascot_character.jpg.asset.json';

export const Route = createFileRoute('/_authenticated/perfil')({
  head: () => seo('Mi perfil', 'Consulta tu perfil de cliente en ANITRAX STORE.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(accountOptions),
  component: Profile,
});

function Profile() {
  const { data } = useSuspenseQuery(accountOptions);
  const profile = data.profile;
  const displayName = profile?.full_name?.trim() || profile?.username || 'Cliente ANITRAX';
  const username = profile?.username || '—';
  const uid = profile?.free_fire_id || '—';

  return <main className="store-page max-w-2xl">
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_18px_50px_-32px_color-mix(in_oklab,var(--primary)_55%,transparent)]" aria-label="Perfil de usuario">
      <div className="relative h-36 overflow-hidden border-b border-border bg-background">
        <img src={mascot.url} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-[2px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/15 via-background/40 to-card" />
        <p className="absolute left-5 top-5 text-xs font-bold uppercase tracking-[0.22em] text-primary">ANITRAX STORE</p>
      </div>
      <div className="relative px-5 pb-6 sm:px-7">
        <img src={mascot.url} alt="Foto de perfil" className="-mt-14 h-24 w-24 rounded-2xl border-4 border-card object-cover shadow-lg shadow-primary/15" />
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">Mi perfil</p>
            <h1 className="mt-1 break-words font-heading text-3xl font-bold">{displayName}</h1>
            <p className="mt-1 break-all text-sm text-muted-foreground">{profile?.email}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 font-mono text-xs text-primary"><KeyRound className="h-3.5 w-3.5" />{profile?.customer_code || 'ANX'}</span>
        </div>
      </div>
    </section>

    <section className="mt-5 grid gap-3 sm:grid-cols-3" aria-label="Datos principales">
      <Data label="Nombre" value={displayName} icon={<UserRound className="h-4 w-4" />} />
      <Data label="Usuario" value={username} />
      <Data label="LD / UID" value={uid} mono />
    </section>

    <section className="mt-5 grid gap-3 sm:grid-cols-2" aria-label="Secciones de la cuenta">
      <Button asChild className="h-12 justify-between"><Link to="/compras"><span className="inline-flex items-center gap-2"><ShoppingBag className="h-4 w-4" />Mis compras</span><ArrowUpRight className="h-4 w-4" /></Link></Button>
      <Button asChild variant="outline" className="h-12 justify-between"><Link to="/points"><span>POINTS y referidos</span><ArrowUpRight className="h-4 w-4" /></Link></Button>
    </section>
  </main>;
}

function Data({ label, value, icon, mono = false }: { label: string; value: string; icon?: React.ReactNode; mono?: boolean }) {
  return <article className="min-w-0 rounded-xl border border-border bg-card p-4">
    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">{icon}{label}</p>
    <p className={`mt-2 truncate text-lg font-bold ${mono ? 'font-mono text-base' : 'font-heading'}`}>{value}</p>
  </article>;
}
