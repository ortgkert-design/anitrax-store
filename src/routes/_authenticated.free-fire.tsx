import { createFileRoute } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { Activity, Ban, BookHeart, Code2, Gamepad2, Image as ImageIcon, RefreshCw, Search, ShieldCheck, Swords, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { queryFreeFire } from '@/lib/freefire/freefire.functions';
import type { FreeFireJson, FreeFireEndpoint } from '@/lib/freefire/freefire.api';
import { freeFireRegions, seo } from '@/lib/commerce';

export const Route = createFileRoute('/_authenticated/free-fire')({
  head: () => seo('Consulta Free Fire', 'Consulta información real de una cuenta Free Fire mediante su UID.'),
  component: FreeFireLookup,
});

const endpointLabels: Array<{ key: FreeFireEndpoint; label: string; icon: typeof Search }> = [
  { key: 'info', label: 'Perfil', icon: Search },
  { key: 'stats', label: 'Estadísticas', icon: Swords },
  { key: 'bancheck', label: 'Baneo', icon: Ban },
  { key: 'wishlist', label: 'Deseos', icon: BookHeart },
  { key: 'guild', label: 'Clan', icon: Users },
  { key: 'craftland', label: 'Craftland', icon: Gamepad2 },
  { key: 'image', label: 'Imagen', icon: ImageIcon },
];

type QueryResult = { endpoint: FreeFireEndpoint; data: FreeFireJson };
type JsonObject = { [key: string]: FreeFireJson };

function objectValue(value: FreeFireJson | undefined, key: string): FreeFireJson | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value[key] : undefined;
}

function textValue(value: FreeFireJson | undefined): string | undefined {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
}

function FreeFireLookup() {
  const query = useServerFn(queryFreeFire);
  const [endpoint, setEndpoint] = useState<FreeFireEndpoint>('info');
  const [uid, setUid] = useState('');
  const [region, setRegion] = useState<'br' | 'sg' | 'ind'>('br');
  const [code, setCode] = useState('');
  const [itemID, setItemID] = useState('');
  const [result, setResult] = useState<QueryResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function consult() {
    setBusy(true);
    try {
      let data: Record<string, string> = { endpoint, region };
      if (endpoint === 'info' || endpoint === 'stats' || endpoint === 'wishlist' || endpoint === 'bancheck') data = endpoint === 'bancheck' ? { endpoint, uid } : { endpoint, uid, region };
      if (endpoint === 'guild') data = { endpoint, region };
      if (endpoint === 'craftland') data = { endpoint, region, code };
      if (endpoint === 'image') data = { endpoint, itemID };
      const response = await query({ data } as never) as { endpoint: FreeFireEndpoint; data: FreeFireJson };
      setResult(response);
    } catch (error) {
      let message = error instanceof Error ? error.message : 'No se pudo consultar Free Fire.';
      try {
        const parsed = JSON.parse(message) as { message?: string; retryAfter?: number };
        message = parsed.retryAfter ? `${parsed.message ?? message} Espera ${parsed.retryAfter} segundos.` : parsed.message ?? message;
      } catch { /* use the readable server message */ }
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const basic = objectValue(result?.data, 'basicInfo');
  const clan = objectValue(result?.data, 'clanBasicInfo');
  const image = result?.endpoint === 'image' && typeof result.data === 'object' && result.data !== null && !Array.isArray(result.data) ? result.data as JsonObject : null;

  return <main className="store-page max-w-4xl">
    <header className="border-b border-border pb-5">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-primary">ANITRAX DATA HUB</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4"><div><h1 className="page-title mb-1">CONSULTA FREE FIRE</h1><p className="text-sm text-muted-foreground">Consulta información real de tu cuenta mediante UID y región.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs text-primary"><ShieldCheck className="h-4 w-4" />Backend protegido</span></div>
    </header>

    <section className="mt-5 rounded-xl border border-primary/40 bg-card p-5" aria-label="Formulario de consulta">
      <div className="grid gap-4 md:grid-cols-[1fr_180px_auto]">
        <label className="field-label">UID / LD<Input value={uid} onChange={e => setUid(e.target.value.replace(/\D/g, ''))} inputMode="numeric" pattern="[0-9]{5,15}" maxLength={15} placeholder="Ej. 123456789" /></label>
        <label className="field-label">Región<select value={region} onChange={e => setRegion(e.target.value as typeof region)} className="h-10 rounded-md border border-border bg-background px-3"><option value="br">BR</option><option value="sg">SG</option><option value="ind">IND</option></select></label>
        <div className="flex items-end"><Button onClick={consult} disabled={busy || ((endpoint !== 'guild' && endpoint !== 'image') && uid.length < 5) || (endpoint === 'craftland' && code.trim().length < 4) || (endpoint === 'image' && itemID.trim().length < 1)}><Search className="mr-2 h-4 w-4" />{busy ? 'Consultando…' : 'Consultar'}</Button></div>
      </div>
      {endpoint === 'craftland' && <label className="field-label mt-4">Código de mapa Craftland<Input value={code} onChange={e => setCode(e.target.value)} placeholder="Código del mapa" /></label>}
      {endpoint === 'image' && <label className="field-label mt-4">itemID<Input value={itemID} onChange={e => setItemID(e.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="ID del recurso" /></label>}
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Endpoints Free Fire">{endpointLabels.map(item => { const Icon = item.icon; return <Button key={item.key} type="button" size="sm" variant={endpoint === item.key ? 'default' : 'outline'} onClick={() => { setEndpoint(item.key); setResult(null); }}><Icon className="mr-1.5 h-4 w-4" />{item.label}</Button>; })}</div>
    </section>

    {result && <section className="mt-5 space-y-5" aria-live="polite">
      {result.endpoint === 'info' && <article className="rounded-xl border border-primary/50 bg-primary/5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">Perfil devuelto por la API</p><h2 className="mt-1 font-heading text-3xl font-bold">{textValue(objectValue(basic, 'nickname')) ?? 'Sin nickname devuelto'}</h2><p className="mt-1 font-mono text-sm text-muted-foreground">UID {textValue(objectValue(basic, 'accountId')) ?? '—'} · {textValue(objectValue(basic, 'region')) ?? region.toUpperCase()}</p></div><Button variant="outline" size="sm" onClick={consult} disabled={busy}><RefreshCw className="mr-2 h-4 w-4" />Actualizar</Button></div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{(['level', 'liked', 'rank', 'csRank'] as const).map(key => { const value = textValue(objectValue(basic, key)); return value !== undefined ? <div key={key} className="rounded-lg border border-border bg-background p-3"><p className="text-xs text-muted-foreground">{key === 'liked' ? 'Likes' : key === 'csRank' ? 'Rango CS' : key === 'rank' ? 'Rango' : 'Nivel'}</p><p className="mt-1 font-heading text-xl font-bold">{value}</p></div> : null; })}</div>
        {clan && <div className="mt-4 rounded-lg border border-border bg-background p-4"><p className="text-xs font-bold uppercase tracking-wider text-primary">Clan</p><p className="mt-1 font-heading text-xl font-bold">{textValue(objectValue(clan, 'clanName')) ?? 'Nombre no devuelto'}</p><p className="mt-1 text-sm text-muted-foreground">{['clanLevel', 'memberNum', 'capacity'].map(key => textValue(objectValue(clan, key)) ? `${key}: ${textValue(objectValue(clan, key))}` : null).filter(Boolean).join(' · ')}</p></div>}
      </article>}
      {result.endpoint === 'image' && image && typeof image['data'] === 'string' && typeof image['contentType'] === 'string' && <article className="rounded-xl border border-border bg-card p-5"><p className="mb-4 text-xs font-bold uppercase tracking-wider text-primary">Imagen real devuelta por la API</p><img src={`data:${image['contentType']};base64,${image['data']}`} alt="Recurso de Free Fire devuelto por la API" className="max-h-80 max-w-full rounded-lg object-contain" /></article>}
      <article className="rounded-xl border border-border bg-card p-5"><div className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary" /><h2 className="font-heading text-xl font-bold">Datos recibidos: {result.endpoint}</h2></div><JsonViewer value={result.data} /></article>
    </section>}
    {!result && <div className="mt-8 rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground"><Code2 className="mx-auto mb-3 h-8 w-8 text-primary" /><p>Elige un endpoint y pulsa Consultar. No se ejecutan consultas automáticas.</p></div>}
  </main>;
}

function JsonViewer({ value, depth = 0 }: { value: FreeFireJson; depth?: number }) {
  if (value === null || typeof value !== 'object') return <span className="font-mono text-sm text-primary">{String(value)}</span>;
  if (depth > 3) return <span className="text-xs text-muted-foreground">Contenido anidado recibido</span>;
  if (Array.isArray(value)) return <ul className="ml-4 space-y-1 border-l border-border pl-3">{value.map((item, index) => <li key={index}><JsonViewer value={item} depth={depth + 1} /></li>)}</ul>;
  return <dl className="mt-4 space-y-2">{Object.entries(value).map(([key, item]) => <div key={key} className="grid gap-2 border-b border-border/70 pb-2 sm:grid-cols-[180px_1fr]"><dt className="break-all font-mono text-xs text-muted-foreground">{key}</dt><dd className="break-words"><JsonViewer value={item} depth={depth + 1} /></dd></div>)}</dl>;
}
