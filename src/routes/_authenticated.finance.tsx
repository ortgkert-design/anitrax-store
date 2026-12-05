import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ArrowUpRight, Coins, Wallet, CreditCard, ShieldCheck, LockKeyhole, History, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { financeOverviewOptions } from '@/lib/finance/finance-queries';
import { seo } from '@/lib/commerce';
import logo from '@/assets/anitrax_logo.png.asset.json';

export const Route = createFileRoute('/_authenticated/finance')({
  head: () => seo('ANITRAX FINANCE', 'Tu espacio privado de puntos, cartera, pagos y confianza en ANITRAX STORE.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(financeOverviewOptions),
  component: Finance,
});

const modules = [
  { code: 'points', name: 'POINTS', category: 'Puntos · Recompensas · Referidos', Icon: Coins },
  { code: 'wallet', name: 'WALLET', category: 'Saldo real · Saldo promocional', Icon: Wallet },
  { code: 'pay', name: 'PAY', category: 'Planes · Crédito aprobado', Icon: CreditCard },
  { code: 'pay', name: 'PAY', category: 'Planes de pago · Crédito', Icon: CreditCard },
  { code: 'trust', name: 'TRUST', category: 'Niveles · Confianza', Icon: ShieldCheck },
] as const;

const statusLabels: Record<string, string> = {
  prepared: 'Preparado', pending: 'Pendiente', in_review: 'En revisión',
  approved: 'Aprobada', completed: 'Completada', rejected: 'Rechazada', cancelled: 'Cancelada',
};

function Finance() {
  const { data } = useSuspenseQuery(financeOverviewOptions);
  const points = modules[0];
  const wallet = modules[1];
  const walletOn = data.modules?.find(m => m.code === 'wallet')?.enabled === true;
  const payOn = data.modules?.find(m => m.code === 'pay')?.enabled === true;
  const others = modules.filter(m => (m.code === 'wallet' ? false : m.code === 'pay' ? false : true));
  return <main className="store-page max-w-3xl">
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-4">
      <div className="flex min-w-0 items-center gap-3">
        <img src={logo.url} alt="" className="h-12 w-12 shrink-0 object-contain" />
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold leading-tight"><span className="text-foreground">ANITRAX </span><span className="text-primary">FINANCE</span></h1>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><LockKeyhole className="h-3 w-3" />Centro financiero</p>
        </div>
      </div>
      <Button asChild variant="outline" size="sm"><Link to="/perfil">Perfil<ArrowUpRight /></Link></Button>
    </header>

    <section aria-label="Cuenta de cliente" className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-4">
      <div className="min-w-0"><p className="text-xs text-muted-foreground">Cliente</p><p className="mt-0.5 truncate font-semibold">{data.profile?.username}</p></div>
      <div className="min-w-0"><p className="text-xs text-muted-foreground">Código</p><p className="mt-0.5 truncate font-mono text-sm">{data.profile?.customer_code}</p></div>
    </section>

    <section aria-labelledby="finance-modules" className="mt-6">
      <h2 id="finance-modules" className="mb-3 font-heading text-lg font-bold">Tus módulos</h2>
      <Link to="/points" className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-primary/60 bg-card p-4">
        <points.Icon className="h-8 w-8 text-primary" />
        <div className="min-w-0"><h3 className="font-heading text-xl font-bold">{points.name}</h3><p className="truncate text-xs text-muted-foreground">{points.category}</p></div>
        <span className="flex items-center gap-1 text-sm font-semibold text-primary">Abrir<ArrowUpRight className="h-4 w-4" /></span>
      </Link>
      {walletOn && <Link to="/wallet" className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-primary/60 bg-card p-4">
        <wallet.Icon className="h-8 w-8 text-primary" />
        <div className="min-w-0"><h3 className="font-heading text-xl font-bold">{wallet.name}</h3><p className="truncate text-xs text-muted-foreground">{wallet.category}</p></div>
        <span className="flex items-center gap-1 text-sm font-semibold text-primary">Abrir<ArrowUpRight className="h-4 w-4" /></span>
      </Link>}
      {payOn && <Link to="/pay" className="mt-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-primary/60 bg-card p-4">
        <CreditCard className="h-8 w-8 text-primary" /><div className="min-w-0"><h3 className="font-heading text-xl font-bold">PAY</h3><p className="truncate text-xs text-muted-foreground">Planes · Crédito aprobado</p></div><span className="flex items-center gap-1 text-sm font-semibold text-primary">Abrir<ArrowUpRight className="h-4 w-4" /></span>
      </Link>}
      <div className={walletOn ? 'mt-3 grid grid-cols-2 gap-2' : 'mt-3 grid grid-cols-3 gap-2'}>
        {others.map(({ code, name, Icon }) => <article key={code} className="rounded-lg border border-border bg-card p-3 text-center opacity-70">
          <Icon className="mx-auto h-5 w-5 text-muted-foreground" />
          <h3 className="mt-1.5 font-heading text-sm font-bold">{name}</h3>
          <p className="text-[11px] text-muted-foreground">{data.modules?.find(m => m.code === code)?.enabled ? 'Activado' : 'Próximamente'}</p>
        </article>)}
      </div>
    </section>

    <section aria-label="Historial financiero" className="mt-6">
      <Tabs defaultValue="operations">
        <TabsList className="mb-2 grid w-full grid-cols-2">
          <TabsTrigger value="operations"><History className="mr-2 h-4 w-4" />Operaciones</TabsTrigger>
          <TabsTrigger value="requests"><ClipboardList className="mr-2 h-4 w-4" />Solicitudes</TabsTrigger>
        </TabsList>
        <TabsContent value="operations">
          <HistoryRows rows={data.operations} empty="No hay operaciones." />
        </TabsContent>
        <TabsContent value="requests">
          <HistoryRows rows={data.requests} empty="No hay solicitudes." />
        </TabsContent>
      </Tabs>
    </section>
  </main>;
}

function HistoryRows({ rows, empty }: { rows: Array<{ id: string; module: string; status: string; created_at: string }>; empty: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return <ul>{rows.map(row => <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-3 text-sm">
    <div><strong>ANITRAX {row.module.toUpperCase()}</strong><p className="mt-1 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString('es-MX')}</p></div>
    <span>{statusLabels[row.status] ?? row.status}</span>
  </li>)}</ul>;
}
