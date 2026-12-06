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
  const profileSettings = (data.settings ?? {}) as { profile_image_url?: string; profile_cover_url?: string };
  const profileImage = profileSettings.profile_image_url || mascot.url;
  const profileCover = profileSettings.profile_cover_url || mascot.url;
  const referral = (data.referral && typeof data.referral === 'object' && !Array.isArray(data.referral) ? data.referral : {}) as { code?: string | null; uses?: number; points_generated?: number };
  const savedAccounts = data.savedLds?.length ?? 0;

  return <main className="store-page max-w-5xl pb-8">
    <section className="relative min-h-[min(760px,calc(100svh-5rem))] overflow-hidden rounded-[2rem] border border-white/15 bg-black shadow-[0_30px_100px_-35px_color-mix(in_oklab,var(--primary)_80%,transparent)]" aria-label="Perfil de usuario">
      <img src={profileCover} alt="Portada del perfil" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.08)_0%,rgba(0,0,0,.08)_32%,rgba(0,0,0,.45)_62%,rgba(0,0,0,.94)_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_72%_18%,color-mix(in_oklab,var(--primary)_42%,transparent),transparent_28%)]" />
      <div className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/30 px-3 py-1 text-[10px] font-bold uppercase tracking-[.2em] text-white/80 backdrop-blur-md">ANITRAX</div>
      <div className="absolute bottom-5 right-3 z-10 flex flex-col items-center gap-4 text-white sm:bottom-8 sm:right-6">
        <div className="text-center"><div className="grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-black/30 text-xl font-bold backdrop-blur-md">{referral.uses ?? 0}</div><span className="mt-1 block text-[10px] font-semibold">Referidos</span></div>
        <Link to="/points" className="grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-primary/80 text-white shadow-lg backdrop-blur-md transition-transform hover:scale-105"><Users className="h-5 w-5" /></Link>
        <Link to="/wallet" className="grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-md transition-transform hover:scale-105"><WalletCards className="h-5 w-5" /></Link>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 p-5 pr-20 text-white sm:p-9 sm:pr-28">
        <div className="flex items-end gap-4">
          <div className="relative shrink-0"><img src={profileImage} alt="Foto de perfil" className="h-20 w-20 rounded-full border-4 border-white/80 object-cover shadow-2xl sm:h-24 sm:w-24" /><span className="absolute bottom-0 right-0 grid h-7 w-7 place-items-center rounded-full border-2 border-black bg-primary text-primary-foreground"><BadgeCheck className="h-3.5 w-3.5" /></span></div>
          <div className="min-w-0 pb-1"><h2 className="truncate font-heading text-2xl font-bold drop-shadow-lg sm:text-4xl">{displayName}</h2><p className="truncate text-sm text-white/75">@{username} · {profile?.email || 'Cuenta ANITRAX'}</p></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 font-mono backdrop-blur-md"><KeyRound className="h-3.5 w-3.5" />{profile?.customer_code || 'ANX'}</span>{profile?.free_fire_region && <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-3 py-1.5 backdrop-blur-md"><MapPin className="h-3.5 w-3.5" />{profile.free_fire_region}</span>}</div>
        <p className="mt-4 max-w-xl text-sm text-white/75">Tu espacio ANITRAX para compras, recompensas y saldo en un solo lugar.</p>
      </div>
    </section>

    <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumen de la cuenta">
      <Data label="Usuario" value={username} icon={<UserRound className="h-4 w-4" />} />
      <Data label="LD / UID" value={uid} mono />
      <Data label="Cuentas guardadas" value={String(savedAccounts)} icon={<Users className="h-4 w-4" />} />
      <Data label="Puntos por referidos" value={String(referral.points_generated ?? 0)} icon={<BadgeCheck className="h-4 w-4" />} />
    </section>

    <section className="mt-4" aria-label="Accesos de la cuenta">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-heading text-xl font-bold">Accesos rápidos</h2></div>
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
