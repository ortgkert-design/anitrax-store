import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { toast } from 'sonner';
import { Wallet, Gift, ShieldCheck, History, ClipboardList, PlusCircle, Ban } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ReceiptLink } from '@/components/ReceiptLink';
import { useStore } from '@/components/StoreProvider';
import { supabase } from '@/integrations/supabase/client';
import { catalogOptions } from '@/lib/store-queries';
import { walletOptions } from '@/lib/wallet/wallet-queries';
import { requestRecharge } from '@/lib/wallet/wallet.functions';
import { bucketLabels, walletMovementLabels, walletStatusLabels, walletReference } from '@/lib/wallet/wallet-schema';
import { money, seo } from '@/lib/commerce';
import logo from '@/assets/anitrax_logo.png.asset.json';

export const Route = createFileRoute('/_authenticated/wallet')({
  head: () => seo('ANITRAX WALLET', 'Tu saldo real y promocional, recargas e historial en ANITRAX STORE.'),
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(walletOptions), context.queryClient.ensureQueryData(catalogOptions)]); },
  component: WalletPage,
});

const receiptTypes = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
const when = (iso: string) => new Date(iso).toLocaleString('es-MX');

function WalletPage() {
  const { data: d } = useSuspenseQuery(walletOptions);
  const pending = d.requests.filter(r => r.status === 'pending').length;
  return <main className="store-page">
    <header className="flex flex-wrap items-center justify-between gap-5 border-b border-border pb-7">
      <div className="flex min-w-0 items-center gap-4">
        <img src={logo.url} alt="" className="h-20 w-20 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="font-heading text-lg font-bold">ANITRAX</p>
          <h1 className="font-heading text-4xl font-bold text-primary">WALLET</h1>
          <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4 shrink-0" />Saldo para tus compras en la tienda</p>
        </div>
      </div>
    </header>

    {!d.enabled && <p role="status" className="my-5 border-l-2 border-primary pl-4 text-sm">ANITRAX WALLET todavía no está disponible.</p>}

    <section className="grid gap-4 border-b border-border py-8 sm:grid-cols-2" aria-label="Saldos">
      <article className="rounded-lg border border-primary/60 bg-card p-5">
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><Wallet className="h-4 w-4 text-primary" />Saldo real</p>
        <p className="mt-2 break-words font-heading text-4xl font-bold" data-testid="wallet-recharged">{money(d.recharged, 'MXN')}</p>
        <p className="mt-2 text-xs text-muted-foreground">Proviene de tus recargas aprobadas.</p>
      </article>
      <article className="rounded-lg border border-border bg-card p-5">
        <p className="flex items-center gap-2 text-xs text-muted-foreground"><Gift className="h-4 w-4 text-primary" />Saldo promocional</p>
        <p className="mt-2 break-words font-heading text-4xl font-bold" data-testid="wallet-promotional">{money(d.promotional, 'MXN')}</p>
        <p className="mt-2 text-xs text-muted-foreground">Recompensas y promociones. Cubre hasta el {d.config.promo_max_percent} % de cada compra.</p>
      </article>
    </section>

    <Tabs defaultValue="recharge" className="pt-6">
      <TabsList className="mb-5 flex h-auto flex-wrap justify-start">
        <TabsTrigger value="recharge"><PlusCircle className="mr-2 h-4 w-4" />Recargar</TabsTrigger>
        <TabsTrigger value="requests"><ClipboardList className="mr-2 h-4 w-4" />Solicitudes{pending > 0 ? ` (${pending})` : ''}</TabsTrigger>
        <TabsTrigger value="history"><History className="mr-2 h-4 w-4" />Historial</TabsTrigger>
      </TabsList>

      <TabsContent value="recharge">{d.enabled && <RechargeForm min={d.config.recharge_min} max={d.config.recharge_max} />}</TabsContent>

      <TabsContent value="requests">
        {!d.requests.length ? <p className="py-8 text-sm text-muted-foreground">Aún no has solicitado recargas.</p> : d.requests.map(r => <article key={r.id} className="border-b border-border py-4 text-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
            <div className="min-w-0">
              <h3 className="font-semibold">Recarga de {money(r.amount, r.currency)}</h3>
              <p className="mt-1 break-words text-xs text-muted-foreground">{r.method_name} · Referencia {r.reference}</p>
              <p className="mt-1 text-xs text-muted-foreground">{when(r.created_at)}{r.reviewed_at ? ' · Revisada ' + when(r.reviewed_at) : ''}</p>
            </div>
            <strong className={r.status === 'approved' ? 'shrink-0 text-primary' : 'shrink-0'}>{walletStatusLabels[r.status] ?? r.status}</strong>
          </div>
          {r.resolution && <p className="mt-2 break-words text-xs">{r.status === 'rejected' ? 'Motivo: ' : 'Nota: '}{r.resolution}</p>}
          {r.status === 'pending' && <p className="mt-2 text-xs text-muted-foreground">El saldo se acredita solo cuando administración aprueba el pago.</p>}
          <ReceiptLink path={r.receipt_path} />
        </article>)}
      </TabsContent>

      <TabsContent value="history">
        {!d.movements.length ? <p className="py-8 text-sm text-muted-foreground">Todavía no hay movimientos.</p> : d.movements.map(m => <article key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 border-b border-border py-4">
          <div className="min-w-0">
            <h3 className="font-semibold">{walletMovementLabels[m.operation_type] ?? m.operation_type}{m.order_number ? ` · Pedido #${m.order_number}` : ''}</h3>
            <p className="mt-1 break-words text-xs text-muted-foreground">{bucketLabels[m.bucket]} · {walletStatusLabels[m.status] ?? m.status}</p>
            <p className="mt-1 break-words text-xs text-muted-foreground">{m.reason}</p>
            <p className="mt-2 text-xs text-muted-foreground">{when(m.created_at)} · Ref. <span className="font-mono">{walletReference(m.operation_id)}</span></p>
          </div>
          <strong className={m.amount_delta > 0 ? 'shrink-0 text-primary' : 'shrink-0 text-foreground'}>{m.amount_delta > 0 ? '+' : '−'}{money(Math.abs(m.amount_delta), m.currency)}</strong>
        </article>)}
      </TabsContent>
    </Tabs>

    <section className="mt-8 border-t border-border pt-6">
      <h2 className="font-heading text-xl font-bold">Condiciones de uso</h2>
      <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
        <li>El saldo real se acredita únicamente cuando administración verifica y aprueba tu recarga. Enviar un comprobante no acredita saldo.</li>
        <li>Recargas de {money(d.config.recharge_min, 'MXN')} a {money(d.config.recharge_max, 'MXN')}; hasta {d.config.max_pending_requests} solicitudes pendientes a la vez.</li>
        <li>El saldo promocional {d.config.promo_first ? 'se utiliza antes que el saldo real' : 'se utiliza después del saldo real'} y cubre hasta el {d.config.promo_max_percent} % de cada compra.</li>
        <li className="flex items-start gap-2"><Ban className="mt-0.5 h-4 w-4 shrink-0 text-primary" />Ningún saldo puede retirarse ni transferirse a otros clientes; solo sirve para comprar en ANITRAX STORE.</li>
        <li>Si un pedido se cancela, el saldo utilizado vuelve al mismo tipo de saldo. El historial no se borra.</li>
        <li>WALLET funciona en MXN.</li>
      </ul>
    </section>
  </main>;
}

function RechargeForm({ min, max }: { min: number; max: number }) {
  const { user } = useStore();
  const { data: catalog } = useSuspenseQuery(catalogOptions);
  const send = useServerFn(requestRecharge);
  const qc = useQueryClient();
  const [method, setMethod] = useState('');
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const rechargeMethods = catalog.methods.filter(m => m.slug === 'zelle' || m.name.toLowerCase().includes('zelle'));
  const selectedRechargeMethod = rechargeMethods.find(m => m.id === method);
  if (!rechargeMethods.length) return <p className="py-8 text-sm text-muted-foreground">Las recargas por Zelle se habilitarán cuando administración configure ese método.</p>;
  return <form className="max-w-xl space-y-5" onSubmit={async e => {
    e.preventDefault();
    if (!user) return;
    const form = e.currentTarget;
    const f = new FormData(form);
    const amount = Math.round(Number(f.get('amount')) * 100) / 100;
    const reference = String(f.get('reference') ?? '').trim();
    const file = f.get('receipt');
    if (!Number.isFinite(amount) || amount < min || amount > max) { toast.error(`El importe debe estar entre ${money(min, 'MXN')} y ${money(max, 'MXN')}`); return; }
    if (!selectedRechargeMethod) { toast.error('Elige Zelle para recargar Wallet'); return; }
    if (!(file instanceof File) || !file.size || file.size > 5242880 || !receiptTypes.includes(file.type) || reference.length < 2 || reference.length > 200) { toast.error('Usa una imagen o PDF de hasta 5 MB y una referencia válida'); return; }
    setBusy(true);
    try {
      const path = `${user.id}/wallet/${key}/${crypto.randomUUID()}.${file.type === 'application/pdf' ? 'pdf' : file.type.split('/')[1]}`;
      const { error } = await supabase.storage.from('payment-receipts').upload(path, file, { contentType: file.type });
      if (error) throw error;
      await send({ data: { amount, method: selectedRechargeMethod.id, reference, receipt: path, key } });
      setKey(crypto.randomUUID()); setMethod(''); form.reset();
      await Promise.all(['wallet', 'finance'].map(k => qc.invalidateQueries({ queryKey: [k] })));
      toast.success('Solicitud enviada. Se acreditará cuando sea aprobada.');
    } catch (err) { toast.error(err instanceof Error ? err.message : 'No se pudo enviar la solicitud'); }
    finally { setBusy(false); }
  }}>
    <h2 className="font-heading text-2xl font-bold">Solicitar recarga</h2>
    <label className="field-label">Importe a recargar (MXN)<Input name="amount" type="number" inputMode="decimal" min={min} max={max} step="0.01" required placeholder={`${min} – ${max}`} /></label>
    <fieldset>
      <legend className="mb-3 text-sm font-semibold">Método de pago</legend>
      <div className="grid gap-2">{rechargeMethods.map(m => <label key={m.id} className={'rounded-lg border p-3 text-sm ' + (method === m.id ? 'border-primary bg-primary/10' : 'border-border bg-card')}>
        <input type="radio" name="method" value={m.id} checked={method === m.id} onChange={() => setMethod(m.id)} className="mr-2" /><strong>{m.slug === 'oxxo' ? 'OXXO' : m.name}</strong>
      </label>)}</div>
    </fieldset>
    {selectedRechargeMethod && <section className="border-l-2 border-primary pl-3 text-sm"><h3 className="font-bold">{selectedRechargeMethod.name}</h3><p className="whitespace-pre-wrap break-words">{selectedRechargeMethod.receiving_details}</p><p className="mt-2 whitespace-pre-wrap">{selectedRechargeMethod.instructions}</p></section>}
    <label className="field-label">Referencia del pago<Input name="reference" required minLength={2} maxLength={200} /></label>
    <label className="field-label">Comprobante (imagen o PDF, máximo 5 MB)<Input name="receipt" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" required /></label>
    <p className="text-xs text-muted-foreground">Tu solicitud queda pendiente de revisión. El saldo se acredita solo después de la aprobación de administración.</p>
    <Button disabled={busy}>Enviar solicitud de recarga</Button>
  </form>;
}
