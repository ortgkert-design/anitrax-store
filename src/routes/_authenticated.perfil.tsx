import { createFileRoute, Link } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { ArrowUpRight, BadgeCheck, KeyRound, MapPin, ShoppingBag, UserRound, Users, WalletCards } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { accountOptions } from '@/lib/store-queries';
import { setReferral } from '@/lib/points/points.functions';
import { setProfileAvatar } from '@/lib/store.functions';
import { seo } from '@/lib/commerce';
import mascot from '@/assets/mascot_character.jpg.asset.json';
import { toast } from 'sonner';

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
  const profileImage = profile?.avatar_url || profileSettings.profile_image_url || mascot.url;
  const profileCover = profileSettings.profile_cover_url || mascot.url;
  const profileCoverIsVideo = /\.(mp4|webm|ogg|mov)(?:[?#]|$)/i.test(profileCover);
  const referral = (data.referral && typeof data.referral === 'object' && !Array.isArray(data.referral) ? data.referral : {}) as { code?: string | null; linked_code?: string | null; linked_owner?: { display_name?: string; username?: string; avatar_url?: string | null } | null; uses?: number; purchases?: number; points_generated?: number };
  const [referralInput, setReferralInput] = useState(referral.linked_code ?? '');
  const [referralBusy, setReferralBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const saveReferral = useServerFn(setReferral);
  const saveAvatar = useServerFn(setProfileAvatar);
  const qc = useQueryClient();
  const savedAccounts = data.savedLds?.length ?? 0;

  return <main className="store-page max-w-5xl pb-8">
    <section className="relative -mx-4 h-[clamp(230px,42vw,420px)] overflow-hidden border-y border-border bg-black shadow-[0_24px_70px_-38px_color-mix(in_oklab,var(--primary)_55%,transparent)] sm:-mx-6" aria-label="Perfil de usuario">
      {profileCoverIsVideo ? <video src={profileCover} aria-label="Portada animada del perfil" className="absolute inset-0 h-full w-full object-cover" autoPlay muted loop playsInline preload="metadata" poster={mascot.url} /> : <img src={profileCover} alt="Portada del perfil" className="absolute inset-0 h-full w-full object-cover" />}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.04)_0%,rgba(0,0,0,.12)_42%,rgba(0,0,0,.82)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/45 to-transparent" />
      <div className="absolute left-5 top-5 text-xs font-bold uppercase tracking-[.22em] text-white/85 sm:left-8 sm:top-7">ANITRAX STORE</div>
      <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-white sm:p-8 lg:px-10">
        <div className="flex items-end gap-4">
          <div className="relative shrink-0"><img src={profileImage} alt="Foto de perfil" className="h-16 w-16 rounded-full border-4 border-white/90 object-cover shadow-2xl sm:h-20 sm:w-20" /><span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2 border-black bg-primary text-primary-foreground"><BadgeCheck className="h-3.5 w-3.5" /></span></div>
          <div className="min-w-0 pb-1"><h2 className="truncate font-heading text-2xl font-bold drop-shadow-lg sm:text-4xl">{displayName}</h2><p className="truncate text-sm text-white/75">@{username}</p></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-3 py-1.5 font-mono backdrop-blur-md"><KeyRound className="h-3.5 w-3.5" />{profile?.customer_code || 'ANX'}</span>{profile?.free_fire_region && <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-3 py-1.5 backdrop-blur-md"><MapPin className="h-3.5 w-3.5" />{profile.free_fire_region}</span>}<span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-3 py-1.5 backdrop-blur-md">{referral.uses ?? 0} referidos</span></div>
        <nav className="mt-4 flex max-w-xl gap-2 border-t border-white/20 pt-3" aria-label="Navegación del perfil"><Link to="/compras" className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-bold text-black transition hover:bg-white/85"><ShoppingBag className="h-4 w-4" />Compras</Link><Link to="/points" className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground transition hover:brightness-110"><Users className="h-4 w-4" />POINTS</Link><Link to="/wallet" className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/30 bg-black/35 px-3 py-2 text-xs font-bold text-white backdrop-blur-md transition hover:bg-black/55"><WalletCards className="h-4 w-4" />Wallet</Link></nav>
      </div>
    </section>

    <section className="mt-5 grid grid-cols-2 border-y border-border py-3 sm:grid-cols-4" aria-label="Resumen de la cuenta">
      <Data label="Usuario" value={username} icon={<UserRound className="h-4 w-4" />} />
      <Data label="LD / UID" value={uid} mono />
      <Data label="Cuentas guardadas" value={String(savedAccounts)} icon={<Users className="h-4 w-4" />} />
      <Data label="Puntos por referidos" value={String(referral.points_generated ?? 0)} icon={<BadgeCheck className="h-4 w-4" />} />
    </section>

    <section className="mt-5 border-b border-border py-4" aria-label="Elegir avatar">
      <div className="flex flex-wrap items-end justify-between gap-2"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Tu avatar</p><p className="mt-1 text-sm text-muted-foreground">Elige una imagen del catálogo para tu perfil y tus referidos.</p></div>{profile?.avatar_url && <Button variant="ghost" size="sm" disabled={avatarBusy} onClick={async () => { setAvatarBusy(true); try { await saveAvatar({ data: { id: null } }); await qc.invalidateQueries({ queryKey: ['account'] }); toast.success('Avatar retirado'); } catch (error) { toast.error(error instanceof Error ? error.message : 'No se pudo retirar el avatar'); } finally { setAvatarBusy(false); } }}>Usar predeterminado</Button>}</div>
      {data.avatars?.length ? <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">{data.avatars.map((avatar) => { const selected = profile?.avatar_url === avatar.image_url; return <button key={avatar.id} type="button" disabled={avatarBusy || selected} onClick={async () => { setAvatarBusy(true); try { await saveAvatar({ data: { id: avatar.id } }); await qc.invalidateQueries({ queryKey: ['account'] }); toast.success('Avatar actualizado'); } catch (error) { toast.error(error instanceof Error ? error.message : 'No se pudo guardar el avatar'); } finally { setAvatarBusy(false); } }} className={`group relative aspect-square overflow-hidden rounded-xl border-2 bg-muted/20 transition ${selected ? 'border-primary ring-2 ring-primary/25' : 'border-border hover:border-primary/60'}`} aria-label={`Elegir avatar ${avatar.name}`} aria-pressed={selected}><img src={avatar.image_url} alt={avatar.name} className="h-full w-full object-cover transition group-hover:scale-105" />{selected && <span className="absolute inset-x-1 bottom-1 rounded-full bg-primary px-1 py-0.5 text-center text-[9px] font-bold text-primary-foreground">Actual</span>}</button>; })}</div> : <p className="mt-3 text-sm text-muted-foreground">El catálogo de avatares aún no está disponible.</p>}
    </section>
    {referral.code && <section className="mt-5 flex flex-col gap-3 border-b border-border py-4 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Tu código de invitación</p><p className="mt-1 font-mono text-xl font-bold tracking-wide">{referral.code}</p><p className="mt-1 text-sm text-muted-foreground">Comparte tu código y consulta tus recompensas en POINTS.</p></div>
      <Button asChild variant="outline" className="shrink-0"><Link to="/points">Ver referidos <ArrowUpRight className="h-4 w-4" /></Link></Button>
    </section>}
    <section className="mt-5 border-b border-border py-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Código vinculado a tu cuenta</p>
      {referral.linked_owner && <div className="mt-3 flex items-center gap-3"><img src={referral.linked_owner.avatar_url || mascot.url} alt="" className="h-10 w-10 rounded-full object-cover" /><div><strong>{referral.linked_owner.display_name}</strong><p className="text-xs text-muted-foreground">@{referral.linked_owner.username}</p></div></div>}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row"><Input value={referralInput} onChange={e => setReferralInput(e.target.value.toUpperCase())} placeholder="Código de otro usuario" maxLength={80} aria-label="Código referido vinculado" /><Button disabled={referralBusy} onClick={async () => { setReferralBusy(true); try { await saveReferral({ data: { code: referralInput.trim() || null } }); await qc.invalidateQueries({ queryKey: ['account'] }); toast.success(referralInput.trim() ? 'Código vinculado' : 'Código retirado'); } catch (error) { toast.error(error instanceof Error ? error.message : 'No se pudo actualizar el código'); } finally { setReferralBusy(false); } }}>{referralBusy ? 'Guardando…' : referralInput.trim() ? 'Cambiar código' : 'Quitar código'}</Button></div>
      <p className="mt-2 text-xs text-muted-foreground">Puedes cambiarlo o quitarlo. Solo se muestra el nombre y la foto pública del dueño; nunca su correo o teléfono.</p>
    </section>
  </main>;
}

function QuickLink({ to, icon, title, text }: { to: '/compras' | '/points' | '/wallet'; icon: React.ReactNode; title: string; text: string }) {
  return <Button asChild variant="outline" className="group h-auto min-h-20 justify-between rounded-2xl p-4 text-left"><Link to={to}><span className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary [&>svg]:h-5 [&>svg]:w-5">{icon}</span><span className="min-w-0"><strong className="block truncate text-sm">{title}</strong><small className="mt-1 block truncate text-xs font-normal text-muted-foreground">{text}</small></span></span><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></Link></Button>;
}

function Data({ label, value, icon, mono = false }: { label: string; value: string; icon?: React.ReactNode; mono?: boolean }) {
  return <article className="min-w-0 border-r border-border px-3 first:pl-0 last:border-r-0 sm:px-4"><p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{icon}{label}</p><p className={`mt-1 truncate text-base font-bold ${mono ? 'font-mono text-sm' : 'font-heading'}`}>{value}</p></article>;
}
