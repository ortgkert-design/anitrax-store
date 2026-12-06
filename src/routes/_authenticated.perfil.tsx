import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ArrowUpRight, BadgeCheck, KeyRound, MapPin, ShoppingBag, UserRound, Users, WalletCards } from 'lucide-react';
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
  const referral = (data.referral && typeof data.referral === 'object' && !Array.isArray(data.referral) ? data.referral : {}) as { code?: string | null; uses?: number; points_generated?: number };
  const savedAccounts = data.savedLds?.length ?? 0;

  return <main className="store-page max-w-4xl pb-10">
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">Cuenta ANITRAX</p>
        <h1 className="mt-1 font-heading text-3xl font-bold tracking-tight sm:text-4xl">Mi perfil</h1>
        <p className="mt-2 text-sm text-muted-foreground">Administra tus datos, compras y beneficios desde un solo lugar.</p>
      </div>
      <span className="hidden items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary sm:inline-flex"><BadgeCheck className="h-4 w-4" /> Cuenta activa</span>
    </div>

    <section className="relative overflow-hidden rounded-3xl border border-primary/30 bg-card shadow-[0_20px_60px_-32px_color-mix(in_oklab,var(--primary)_65%,transparent)]" aria-label="Perfil de usuario">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_90%_0%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent_42%)]" />
      <div className="relative h-36 overflow-hidden border-b border-border bg-background sm:h-44" aria-label="Portada animada">
        <img src={mascot.url} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-[1px]" />
        <div className="absolute inset-0 bg-[linear-gradient(115deg,color-mix(in_oklab,var(--background)_88%,transparent),color-mix(in_oklab,var(--primary)_22%,transparent),color-mix(in_oklab,var(--background)_72%,transparent))]" />
        <div className="absolute -right-12 -top-20 h-64 w-64 animate-pulse rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 h-64 w-64 animate-[spin_20s_linear_infinite] rounded-full border border-primary/25" />
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
      </div>
      <div className="relative grid gap-6 p-5 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-7">
        <div className="relative mx-auto sm:mx-0">
          <img src={mascot.url} alt="Foto de perfil" className="h-24 w-24 rounded-3xl border-4 border-card object-cover shadow-xl shadow-primary/15" />
          <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full border-4 border-card bg-primary text-primary-foreground"><BadgeCheck className="h-3.5 w-3.5" /></span>
        </div>
        <div className="min-w-0 text-center sm:text-left">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Bienvenido de nuevo</p>
          <h2 className="mt-1 break-words font-heading text-2xl font-bold sm:text-3xl">{displayName}</h2>
          <p className="mt-1 break-all text-sm text-muted-foreground">{profile?.email || 'Correo no disponible'}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 py-1.5 font-mono text-xs text-primary"><KeyRound className="h-3.5 w-3.5" />{profile?.customer_code || 'ANX'}</span>
            {profile?.free_fire_region && <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 py-1.5 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{profile.free_fire_region}</span>}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-background/50 p-4 text-center sm:min-w-36">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Referidos</p>
          <p className="mt-1 font-heading text-3xl font-bold text-primary">{referral.uses ?? 0}</p>
          <p className="text-xs text-muted-foreground">compras registradas</p>
        </div>
      </div>
    </section>

    <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumen de la cuenta">
      <Data label="Usuario" value={username} icon={<UserRound className="h-4 w-4" />} />
      <Data label="LD / UID" value={uid} mono />
      <Data label="Cuentas guardadas" value={String(savedAccounts)} icon={<Users className="h-4 w-4" />} />
      <Data label="Puntos por referidos" value={String(referral.points_generated ?? 0)} icon={<BadgeCheck className="h-4 w-4" />} />
    </section>

    <section className="mt-6" aria-label="Accesos de la cuenta">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-heading text-xl font-bold">Accesos rápidos</h2><span className="text-xs text-muted-foreground">Todo lo que necesitas</span></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <QuickLink to="/compras" icon={<ShoppingBag />} title="Mis compras" text="Pedidos y estados" />
        <QuickLink to="/points" icon={<Users />} title="POINTS y referidos" text={`${referral.points_generated ?? 0} puntos generados`} />
        <QuickLink to="/wallet" icon={<WalletCards />} title="ANITRAX Wallet" text="Consulta tu saldo" />
      </div>
    </section>

    {referral.code && <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Tu código de invitación</p><p className="mt-1 font-mono text-xl font-bold tracking-wide">{referral.code}</p><p className="mt-1 text-sm text-muted-foreground">Comparte tu código y consulta tus recompensas en POINTS.</p></div>
      <Button asChild variant="outline" className="shrink-0"><Link to="/points">Ver referidos <ArrowUpRight className="h-4 w-4" /></Link></Button>
    </section>}
  </main>;
}

function QuickLink({ to, icon, title, text }: { to: '/compras' | '/points' | '/wallet'; icon: React.ReactNode; title: string; text: string }) {
  return <Button asChild variant="outline" className="group h-auto min-h-20 justify-between rounded-2xl p-4 text-left"><Link to={to}><span className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary [&>svg]:h-5 [&>svg]:w-5">{icon}</span><span className="min-w-0"><strong className="block truncate text-sm">{title}</strong><small className="mt-1 block truncate text-xs font-normal text-muted-foreground">{text}</small></span></span><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link></Button>;
}

function Data({ label, value, icon, mono = false }: { label: string; value: string; icon?: React.ReactNode; mono?: boolean }) {
  return <article className="min-w-0 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/35"><p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">{icon}{label}</p><p className={`mt-2 truncate text-lg font-bold ${mono ? 'font-mono text-base' : 'font-heading'}`}>{value}</p></article>;
}
