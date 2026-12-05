import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, Save, SlidersHorizontal, Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ReceiptLink } from '@/components/ReceiptLink';
import { walletAdminOptions } from '@/lib/wallet/wallet-queries';
import { adjustWallet, reviewRecharge, saveWalletConfig } from '@/lib/wallet/wallet.functions';
import { walletConfigSchema, walletBuckets, walletKinds, bucketLabels, walletMovementLabels, walletStatusLabels, auditTableLabels, walletReference } from '@/lib/wallet/wallet-schema';
import { money, seo } from '@/lib/commerce';

export const Route = createFileRoute('/_authenticated/admin-wallet')({
  head: () => seo('Administrar WALLET', 'Recargas, saldos, ajustes auditados y configuración de ANITRAX WALLET.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(walletAdminOptions),
  errorComponent: () => <main className="store-page"><h1 className="page-title">Acceso restringido</h1><p>Se requiere administración autorizada.</p></main>,
  component: AdminWallet,
});

const when = (iso: string) => new Date(iso).toLocaleString('es-MX');
const selectClass = 'h-10 max-w-full rounded-md border border-border bg-background px-3';
const actionLabels: Record<string, string> = { INSERT: 'Alta', UPDATE: 'Cambio', DELETE: 'Baja' };

function AdminWallet() {
  const { data: d } = useSuspenseQuery(walletAdminOptions);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const review = useServerFn(reviewRecharge);
  const adjust = useServerFn(adjustWallet);
  const save = useServerFn(saveWalletConfig);
  const qc = useQueryClient();
  const name = (id: string | null) => d.customers.find(c => c.id === id)?.username ?? 'Cliente';
  const refresh = () => Promise.all(['wallet-admin', 'wallet', 'finance'].map(k => qc.invalidateQueries({ queryKey: [k] })));
  async function run(action: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try { await action(); await refresh(); toast.success(ok); return true; }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Operación rechazada'); return false; }
    finally { setBusy(false); }
  }
  const pending = d.requests.filter(r => r.status === 'pending');
  const reviewed = d.requests.filter(r => r.status !== 'pending');

  return <main className="store-page">
    <Button asChild variant="ghost" className="mb-4"><Link to="/admin"><ArrowLeft />Administración</Link></Button>
    <p className="text-xs font-bold text-primary">ÁREA DEL PROPIETARIO</p>
    <h1 className="page-title">ANITRAX WALLET</h1>
    <section className="mb-7 grid grid-cols-1 gap-5 border-y border-border py-5 sm:grid-cols-3">
      <div><p className="text-xs text-muted-foreground">Saldo real en circulación</p><strong className="font-heading text-2xl">{money(d.stats.recharged, 'MXN')}</strong></div>
      <div><p className="text-xs text-muted-foreground">Saldo promocional en circulación</p><strong className="font-heading text-2xl">{money(d.stats.promotional, 'MXN')}</strong></div>
      <div><p className="text-xs text-muted-foreground">Recargas por revisar</p><strong className="font-heading text-2xl">{d.stats.pending}</strong></div>
    </section>

    <Tabs defaultValue="requests">
      <TabsList className="mb-6 flex h-auto flex-wrap justify-start">
        <TabsTrigger value="requests">Recargas{pending.length ? ` (${pending.length})` : ''}</TabsTrigger>
        <TabsTrigger value="customers">Clientes</TabsTrigger>
        <TabsTrigger value="movements">Movimientos</TabsTrigger>
        <TabsTrigger value="adjust">Ajustes</TabsTrigger>
        <TabsTrigger value="audit">Auditoría</TabsTrigger>
        <TabsTrigger value="config"><SlidersHorizontal className="mr-2 h-4 w-4" />Configuración</TabsTrigger>
      </TabsList>

      <TabsContent value="requests">
        <h2 className="mb-3 font-heading text-xl font-bold">Pendientes de revisión</h2>
        {!pending.length && <p className="py-4 text-sm text-muted-foreground">No hay recargas por revisar.</p>}
        {pending.map(r => <form key={r.id} className="mb-4 space-y-3 rounded-lg border border-border bg-card p-4 text-sm" onSubmit={async e => {
          e.preventDefault();
          const approve = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'approve';
          const resolution = String(new FormData(e.currentTarget).get('resolution') ?? '').trim();
          if (!approve && resolution.length < 2) { toast.error('Indica el motivo del rechazo'); return; }
          await run(() => review({ data: { request: r.id, approve, resolution } }), approve ? 'Recarga aprobada y saldo acreditado' : 'Recarga rechazada');
        }}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0"><h3 className="break-words font-bold">{name(r.customer_id)}</h3><p className="mt-1 break-words text-xs text-muted-foreground">{r.method_name} · Referencia {r.reference}</p><p className="mt-1 text-xs text-muted-foreground">{when(r.created_at)}</p></div>
            <strong className="shrink-0 font-heading text-xl">{money(r.amount, r.currency)}</strong>
          </div>
          <ReceiptLink path={r.receipt_path} />
          <label className="field-label">Nota o motivo (obligatorio al rechazar)<Textarea name="resolution" maxLength={1000} /></label>
          <div className="flex flex-wrap gap-2"><Button name="decision" value="approve" disabled={busy}><Check />Aprobar y acreditar</Button><Button name="decision" value="reject" variant="outline" disabled={busy}><X />Rechazar</Button></div>
        </form>)}
        <h2 className="mb-3 mt-8 font-heading text-xl font-bold">Revisadas</h2>
        {!reviewed.length && <p className="py-4 text-sm text-muted-foreground">Aún no hay recargas revisadas.</p>}
        {reviewed.map(r => <article key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border py-4 text-sm">
          <div className="min-w-0"><h3 className="break-words font-bold">{name(r.customer_id)} · {money(r.amount, r.currency)}</h3><p className="mt-1 break-words text-xs text-muted-foreground">{r.method_name} · Referencia {r.reference}</p><p className="mt-1 text-xs text-muted-foreground">{when(r.created_at)}{r.reviewed_at ? ' · Revisada ' + when(r.reviewed_at) : ''}</p>{r.resolution && <p className="mt-1 break-words text-xs">{r.resolution}</p>}<ReceiptLink path={r.receipt_path} /></div>
          <strong className={r.status === 'approved' ? 'shrink-0 text-primary' : 'shrink-0'}>{walletStatusLabels[r.status] ?? r.status}</strong>
        </article>)}
      </TabsContent>

      <TabsContent value="customers">
        <Input aria-label="Buscar cliente WALLET" placeholder="Buscar cliente o código…" value={query} onChange={e => setQuery(e.target.value)} className="mb-4" />
        {d.customers.filter(c => (c.username + ' ' + c.customer_code).toLowerCase().includes(query.toLowerCase())).map(c => <article key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-4">
          <div className="min-w-0"><h2 className="break-words font-bold">{c.username}</h2><p className="text-xs text-muted-foreground">{c.customer_code}</p></div>
          <div className="shrink-0 text-right text-sm"><p><span className="text-xs text-muted-foreground">Real </span><strong>{money(c.recharged, 'MXN')}</strong></p><p><span className="text-xs text-muted-foreground">Promocional </span><strong>{money(c.promotional, 'MXN')}</strong></p></div>
        </article>)}
      </TabsContent>

      <TabsContent value="movements">
        {!d.movements.length && <p className="py-4 text-sm text-muted-foreground">Todavía no hay movimientos.</p>}
        {d.movements.map(m => <article key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 border-b border-border py-4 text-sm">
          <div className="min-w-0"><h2 className="break-words font-bold">{name(m.customer_id)} · {walletMovementLabels[m.operation_type] ?? m.operation_type}{m.order_number ? ` · Pedido #${m.order_number}` : ''}</h2><p className="mt-1 break-words text-xs text-muted-foreground">{bucketLabels[m.bucket]} · {walletStatusLabels[m.status] ?? m.status} · {m.reason}</p><p className="mt-1 text-xs text-muted-foreground">{when(m.created_at)} · Ref. <span className="font-mono">{walletReference(m.operation_id)}</span></p></div>
          <strong className={m.amount_delta > 0 ? 'shrink-0 text-primary' : 'shrink-0'}>{m.amount_delta > 0 ? '+' : '−'}{money(Math.abs(m.amount_delta), m.currency)}</strong>
        </article>)}
      </TabsContent>

      <TabsContent value="adjust">
        <form className="max-w-xl space-y-4" onSubmit={async e => {
          e.preventDefault();
          const form = e.currentTarget; const f = new FormData(form);
          const bucket = walletBuckets.safeParse(f.get('bucket')); const kind = walletKinds.safeParse(f.get('kind'));
          const delta = Math.round(Number(f.get('delta')) * 100) / 100; const reason = String(f.get('reason') ?? '').trim();
          if (!bucket.success || !kind.success || !Number.isFinite(delta) || delta === 0 || reason.length < 2) { toast.error('Indica cliente, importe distinto de cero y motivo'); return; }
          const ok = await run(() => adjust({ data: { customer: String(f.get('customer')), bucket: bucket.data, delta, kind: kind.data, reason, key } }), 'Ajuste registrado');
          if (ok) { setKey(crypto.randomUUID()); form.reset(); }
        }}>
          <h2 className="font-heading text-xl font-bold">Ajuste auditable</h2>
          <label className="field-label">Cliente<select name="customer" required className={selectClass}><option value="">Selecciona cliente</option>{d.customers.map(c => <option value={c.id} key={c.id}>{c.username} · {c.customer_code}</option>)}</select></label>
          <label className="field-label">Tipo de saldo<select name="bucket" className={selectClass} defaultValue="promotional"><option value="promotional">Saldo promocional</option><option value="recharged">Saldo real</option></select></label>
          <label className="field-label">Concepto<select name="kind" className={selectClass} defaultValue="manual_adjustment"><option value="manual_adjustment">Ajuste administrativo</option><option value="reward">Recompensa (solo promocional, solo acreditar)</option><option value="promotion">Promoción (solo promocional, solo acreditar)</option></select></label>
          <label className="field-label">Importe MXN (+ acreditar / − descontar)<Input name="delta" type="number" step="0.01" required /></label>
          <label className="field-label">Motivo obligatorio<Textarea name="reason" required minLength={2} maxLength={1000} /></label>
          <p className="text-xs text-muted-foreground">Cada ajuste queda registrado con tu usuario, fecha y motivo, y no puede editarse ni borrarse. Un descuento nunca deja el saldo en negativo.</p>
          <Button disabled={busy}>Registrar ajuste</Button>
        </form>
      </TabsContent>

      <TabsContent value="audit">
        {!d.audit.length && <p className="py-4 text-sm text-muted-foreground">Sin registros de auditoría.</p>}
        {d.audit.map(a => <article key={a.id} className="border-b border-border py-3 text-sm">
          <h2 className="break-words font-bold">{auditTableLabels[a.table_name] ?? a.table_name} · {actionLabels[a.action] ?? a.action}{a.kind ? ' · ' + (walletMovementLabels[a.kind] ?? a.kind) : ''}{a.status ? ' · ' + (walletStatusLabels[a.status] ?? a.status) : ''}</h2>
          <p className="mt-1 break-words text-xs text-muted-foreground">{a.customer_id ? name(a.customer_id) + ' · ' : ''}{a.amount ? money(Number(a.amount), 'MXN') + ' · ' : ''}{a.note}</p>
          <p className="mt-1 break-all text-xs text-muted-foreground">{when(a.created_at)} · Por {a.actor ?? 'sistema'} · Registro <span className="font-mono">{a.record_id}</span></p>
        </article>)}
      </TabsContent>

      <TabsContent value="config">
        <form key={JSON.stringify(d.config)} className="max-w-3xl space-y-5" onSubmit={async e => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const parsed = walletConfigSchema.safeParse({ recharge_min: Number(f.get('recharge_min')), recharge_max: Number(f.get('recharge_max')), promo_max_percent: Number(f.get('promo_max_percent')), promo_first: f.get('promo_first') === 'on', max_pending_requests: Number(f.get('max_pending_requests')) });
          if (!parsed.success) { toast.error('Revisa los valores: el máximo debe ser mayor o igual al mínimo'); return; }
          await run(() => save({ data: parsed.data }), 'Reglas guardadas');
        }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">Recarga mínima MXN<Input name="recharge_min" type="number" min="0.01" step="0.01" defaultValue={d.config.recharge_min} required /></label>
            <label className="field-label">Recarga máxima MXN<Input name="recharge_max" type="number" min="0.01" step="0.01" defaultValue={d.config.recharge_max} required /></label>
            <label className="field-label">Saldo promocional: máximo % por compra<Input name="promo_max_percent" type="number" min="0" max="100" step="1" defaultValue={d.config.promo_max_percent} required /></label>
            <label className="field-label">Recargas pendientes por cliente<Input name="max_pending_requests" type="number" min="1" max="20" step="1" defaultValue={d.config.max_pending_requests} required /></label>
          </div>
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="promo_first" defaultChecked={d.config.promo_first} />Descontar primero el saldo promocional</label>
          <p className="text-xs text-muted-foreground">Los cambios aplican a nuevas recargas y compras; no modifican movimientos anteriores.</p>
          <Button disabled={busy}><Save />Guardar reglas</Button>
        </form>
      </TabsContent>
    </Tabs>
  </main>;
}
