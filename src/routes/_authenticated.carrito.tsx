import {createFileRoute,Link,useNavigate} from '@tanstack/react-router';
import {useSuspenseQuery,useQuery,useQueryClient} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {useState,type FormEvent,type ReactNode} from 'react';
import {Plus,Minus,Trash2,Coins,Wallet,Users,ShieldCheck,CreditCard,CheckCircle2} from 'lucide-react';
import {toast} from 'sonner';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {accountOptions,catalogOptions} from '@/lib/store-queries';
import {changeCart,createOrder} from '@/lib/store.functions';
import {quoteCheckout} from '@/lib/wallet/wallet.functions';
import {money,priceFor,checkoutSchema,seo} from '@/lib/commerce';
import {useStore} from '@/components/StoreProvider';

export const Route=createFileRoute('/_authenticated/carrito')({head:()=>seo('Carrito','Revisa tus productos, canjea tus ANITRAX POINTS y paga con ANITRAX WALLET.'),loader:async({context})=>{await Promise.all([context.queryClient.ensureQueryData(accountOptions),context.queryClient.ensureQueryData(catalogOptions)])},component:Cart});
type ReferralCheckout={available:boolean;code:string|null;status:string|null;uses:number;points_generated:number};
type Region='br'|'sg'|'ind';

function Step({number,title,children}:{number:string;title:string;children:ReactNode}){return <section className="rounded-xl border border-border bg-card/60 p-5 shadow-sm"><div className="mb-4 flex items-center gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-primary-foreground">{number}</span><h2 className="font-heading text-xl font-bold">{title}</h2></div>{children}</section>}

function Cart(){
  const {data:a}=useSuspenseQuery(accountOptions);
  const {data:c}=useSuspenseQuery(catalogOptions);
  const {currency}=useStore();
  const qc=useQueryClient();
  const nav=useNavigate();
  const change=useServerFn(changeCart);
  const create=useServerFn(createOrder);
  const quote=useServerFn(quoteCheckout);
  const referral=(a.referral??{}) as ReferralCheckout;
  const [useReferral,setUseReferral]=useState(Boolean(referral.available&&referral.code));
  const [useReal,setUseReal]=useState(false);
  const [usePromo,setUsePromo]=useState(false);
  const [ld,setLd]=useState(a.profile?.free_fire_id??'');
  const region=(a.profile?.free_fire_region==='sg'||a.profile?.free_fire_region==='ind'||a.profile?.free_fire_region==='br'?a.profile.free_fire_region:'br') as Region;
  const [method,setMethod]=useState('');
  const [busy,setBusy]=useState(false);
  const [points,setPoints]=useState(0);
  const [key]=useState(()=>crypto.randomUUID());
  const cartKey=a.cart.map(i=>i.product_id+':'+i.quantity).join(',');
  const {data:q,error:quoteError,isFetching}=useQuery({queryKey:['points-quote',currency,points,cartKey,useReal,usePromo],queryFn:()=>quote({data:{currency,points,useReal,usePromo}}),enabled:a.cart.length>0,staleTime:15000});
  const w=q?.wallet;
  const walletUsed=!!w&&w.recharged+w.promotional>0;
  const needsMethod=!walletUsed||(w?.due??0)>0;
  const prices=a.cart.map(i=>i.products?priceFor(i.products,currency,c.settings?.mxn_per_usd??null):null);
  const total=prices.some(v=>v===null)?null:prices.reduce<number>((sum,v,i)=>sum+(v??0)*(a.cart[i]?.quantity??0),0);
  const selected=c.methods.find(m=>m.id===method);

  async function qty(product_id:string,quantity:number){setBusy(true);try{await change({data:{product_id,quantity}});await qc.invalidateQueries({queryKey:['account']})}catch(e){toast.error(e instanceof Error?e.message:'Error')}finally{setBusy(false)}}
  async function checkout(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const parsed=checkoutSchema.safeParse({currency,ld,method:needsMethod?method:null,points,key,use_real:useReal,use_promo:usePromo,region,referral_code:useReferral?referral.code:null,use_referral:useReferral});
    if(needsMethod&&!method){toast.error('Selecciona un método de pago');return;}
    if(!parsed.success){toast.error('Escribe un LD válido y revisa los datos del pedido');return;}
    setBusy(true);
    try{await create({data:parsed.data});await Promise.all(['account','points','points-quote','wallet','finance'].map(k=>qc.invalidateQueries({queryKey:[k]})));await nav({to:'/compras'});toast.success('Pedido creado')}catch(e){toast.error(e instanceof Error?e.message:'No se pudo crear el pedido')}finally{setBusy(false)}
  }

  return <main className="store-page pb-28"><div className="mb-8 max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Checkout seguro</p><h1 className="page-title mb-2">Finaliza tu compra</h1><p className="text-sm text-muted-foreground">Confirma tu carrito, indica el LD de entrega y elige cómo pagar. Todo se valida en backend antes de crear el pedido.</p></div>
    {!a.cart.length?<div className="rounded-xl border border-dashed border-border py-16 text-center"><p className="mb-4">Tu carrito está vacío.</p><Button asChild><Link to="/catalogo" search={{cat:'todo'}}>Explorar catálogo</Link></Button></div>:<div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-5"><Step number="1" title="Tus productos"><div className="divide-y divide-border">{a.cart.map((i,n)=><article key={i.id} className="flex gap-4 py-4 first:pt-0 last:pb-0"><img className="h-20 w-20 shrink-0 rounded-lg border border-border bg-background object-contain p-2" src={i.products?.image_url||'/site-assets/f891988db8690dfd.png'} alt="" width="80" height="80"/><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-3"><div><h3 className="font-heading text-lg font-bold">{i.products?.name??'Producto no disponible'}</h3><p className="text-sm text-muted-foreground">{money(prices[n]??null,currency)} cada uno</p></div><strong>{money((prices[n]??0)*i.quantity,currency)}</strong></div><div className="mt-3 flex items-center gap-2"><Button type="button" size="icon" variant="outline" aria-label="Reducir cantidad" disabled={busy} onClick={()=>qty(i.product_id,i.quantity-1)}><Minus/></Button><span className="min-w-6 text-center font-bold">{i.quantity}</span><Button type="button" size="icon" variant="outline" aria-label="Aumentar cantidad" disabled={busy||i.quantity>=99} onClick={()=>qty(i.product_id,i.quantity+1)}><Plus/></Button><Button type="button" size="icon" variant="ghost" aria-label="Eliminar producto" disabled={busy} onClick={()=>qty(i.product_id,0)}><Trash2/></Button></div></div></article>)}</div><div className="mt-5 flex items-center justify-between border-t border-border pt-4"><span className="text-sm text-muted-foreground">Subtotal</span><strong className="text-xl">{money(total,currency)}</strong></div></Step>
        <Step number="2" title="Datos de entrega"><div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="field-label">LD / UID de Free Fire<Input aria-label="ID de Free Fire (LD)" value={ld} onChange={e=>setLd(e.target.value.replace(/\D/g,''))} placeholder="Ej. 123456789" required inputMode="numeric" pattern="[0-9]{5,15}" maxLength={15}/><span className="mt-1 block text-xs font-normal text-muted-foreground">Debe tener entre 5 y 15 números.</span></label><div className="rounded-lg border border-primary/40 bg-primary/5 px-4 py-3 text-sm"><ShieldCheck className="mb-1 h-5 w-5 text-primary"/><p className="font-semibold">Entrega protegida</p><p className="text-xs text-muted-foreground">Nunca compartimos tu LD.</p></div></div>{a.profile?.free_fire_nickname&&<p className="mt-4 flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm"><CheckCircle2 className="h-4 w-4 text-primary"/>Cuenta vinculada: <strong>{a.profile.free_fire_nickname}</strong></p>}</Step>
        <Step number="3" title="Descuentos y saldo"><div className="space-y-4"><div className="rounded-lg border border-border p-4"><div className="mb-3 flex items-center gap-2"><Coins className="h-5 w-5 text-primary"/><h3 className="font-bold">ANITRAX POINTS</h3></div><p className="mb-3 text-xs text-muted-foreground">{q?.balance??'…'} disponibles · máximo {q?.max_points??'…'} en este pedido</p><label className="field-label">Puntos a utilizar<Input aria-label="Puntos a utilizar" type="number" min="0" step={q?.config.redemption_points??100} value={points} onChange={e=>setPoints(Number(e.target.value))}/></label>{q&&<p className="mt-2 text-sm text-primary">Descuento: {money(q.discount,currency)}</p>}{q?.incompatible&&<p className="mt-2 text-xs text-muted-foreground">El carrito contiene productos en oferta y no admite canje.</p>}{quoteError&&<p role="alert" className="mt-2 text-sm text-destructive">{quoteError.message}</p>}<Button asChild variant="link" size="sm" className="mt-2 px-0"><Link to="/points">Ver condiciones de puntos</Link></Button></div><div className="rounded-lg border border-border p-4"><div className="mb-3 flex items-center gap-2"><Wallet className="h-5 w-5 text-primary"/><h3 className="font-bold">ANITRAX WALLET</h3></div>{w?.active?<div className="space-y-3"><label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={usePromo} disabled={w.promotional_balance<=0} onChange={e=>setUsePromo(e.target.checked)}/><span>Usar saldo promocional<span className="block text-xs text-muted-foreground">Disponible: {money(w.promotional_balance,'MXN')}</span></span></label><label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1" checked={useReal} disabled={w.recharged_balance<=0} onChange={e=>setUseReal(e.target.checked)}/><span>Usar saldo real<span className="block text-xs text-muted-foreground">Disponible: {money(w.recharged_balance,'MXN')}</span></span></label></div>:<p className="text-xs text-muted-foreground">{currency==='USD'?'WALLET solo está disponible para compras en MXN.':'WALLET no está disponible por ahora.'}</p>}<Button asChild variant="link" size="sm" className="mt-2 px-0"><Link to="/wallet">Ver cartera y recargar</Link></Button></div>{referral.available&&referral.code&&<label className="flex items-start gap-3 rounded-lg border border-border p-4 text-sm"><input type="checkbox" className="mt-1" checked={useReferral} onChange={e=>setUseReferral(e.target.checked)}/><span><span className="flex items-center gap-2 font-bold"><Users className="h-4 w-4 text-primary"/>Usar código de referido <strong className="font-mono text-primary">{referral.code}</strong></span><span className="mt-1 block text-xs text-muted-foreground">Puedes quitarlo antes de crear el pedido.</span></span></label>}</div></Step>
      </div>
      <form className="space-y-5 xl:sticky xl:top-24" onSubmit={checkout}><Step number="4" title="Método de pago"><p className="mb-4 text-sm text-muted-foreground">{walletUsed?'Selecciona cómo cubrir el saldo restante.':'Selecciona el método que usarás para completar tu pedido.'}</p>{!needsMethod?<p className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 p-4 text-sm"><CheckCircle2 className="h-5 w-5 text-primary"/>Tu saldo WALLET cubre el pedido completo.</p>:<><div className="grid gap-3">{c.methods.map(m=><label key={m.id} className={'cursor-pointer rounded-lg border p-4 transition-colors '+(method===m.id?'border-primary bg-primary/10':'border-border bg-background hover:border-primary/60')}><span className="flex items-start gap-3"><input type="radio" name="method" value={m.id} checked={method===m.id} onChange={()=>setMethod(m.id)} className="mt-1"/><span><strong className="flex items-center gap-2"><CreditCard className="h-4 w-4 text-primary"/>{m.slug==='oxxo'?'OXXO':m.name}</strong><span className="mt-1 block text-xs text-muted-foreground">Pago revisado manualmente.</span></span></span></label>)}</div>{!c.methods.length&&<p className="text-sm text-muted-foreground">Los métodos de pago todavía no están configurados.</p>}{selected&&<div className="mt-4 rounded-lg border-l-2 border-primary bg-primary/5 p-4 text-sm"><h3 className="font-bold">{selected.name}</h3><p className="mt-2 whitespace-pre-wrap break-words">{selected.receiving_details}</p><p className="mt-2 whitespace-pre-wrap break-words">{selected.instructions}</p></div>}</>}</Step>
        <section className="rounded-xl border border-primary/40 bg-card p-5 shadow-sm"><div className="mb-4 flex items-center justify-between"><span className="text-sm text-muted-foreground">Total</span><strong className="text-2xl">{money(q?.total??total,currency)}</strong></div>{walletUsed&&w&&<div className="mb-4 flex items-center justify-between border-b border-border pb-4 text-sm"><span className="text-muted-foreground">Por pagar después del saldo</span><strong className="text-primary">{money(w.due,currency)}</strong></div>}<p className="mb-4 text-xs leading-relaxed text-muted-foreground">Al crear el pedido se reservan los descuentos y el saldo. El pago y el comprobante se revisan manualmente.</p><Button type="submit" className="w-full" size="lg" disabled={busy||(needsMethod&&!selected)||total===null||isFetching||!!quoteError}>{busy?'Creando pedido…':needsMethod?'Crear pedido':'Pagar con WALLET'}</Button></section>
      </form>
    </div>}
  </main>
}
