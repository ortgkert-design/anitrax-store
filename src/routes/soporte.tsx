import {createFileRoute,Link} from '@tanstack/react-router';import {useSuspenseQuery} from '@tanstack/react-query';import {Mail,MessageCircle,ShoppingBag,ChevronDown,Clock,ShieldCheck} from 'lucide-react';import {catalogOptions} from '@/lib/store-queries';import {seo} from '@/lib/commerce';
export const Route=createFileRoute('/soporte')({head:()=>seo('Soporte','Atención al cliente y ayuda con tus pedidos y pagos.'),loader:({context})=>context.queryClient.ensureQueryData(catalogOptions),component:Support});
const faqs:[string,string][]=[
['¿Cómo compro?','Elige un producto en el Catálogo, agrégalo al carrito, escribe tu LD y confirma el pedido. Después paga con el método indicado.'],
['¿Cómo envío mi comprobante?','Abre Mis compras, entra a tu pedido y adjunta una imagen o PDF del pago.'],
['¿Cuándo se entrega mi compra?','La entrega se procesa después de confirmar manualmente tu pago. Consulta el estado en Mis compras.'],
['¿Dónde encuentro mi LD?','Tu ID aparece en tu perfil dentro de Free Fire, debajo de tu nombre. Puedes guardarlo en Mi perfil.'],
['¿Qué pasa si puse mal mi LD?','Escríbenos lo antes posible con tu número de pedido para corregirlo antes de la entrega.'],
['¿Cómo funcionan los puntos?','Ganas 1 punto por cada $10 de compra pagada. Cada 100 puntos valen $10 de descuento, desde compras de $50 y hasta el 50 % del total.'],
['¿Cómo invito a un amigo?','Comparte tu código de referido de POINTS. Cuando tu amigo hace su primera compra pagada de $100 o más, tú ganas 50 puntos y él 25.'],
];
function Support(){const {data}=useSuspenseQuery(catalogOptions);const email=data.settings?.support_email;const wa=data.settings?.whatsapp;
return <main className="store-page max-w-3xl">
<h1 className="page-title">Soporte</h1><p className="mt-1 text-sm text-muted-foreground">¿Tienes un problema con tu pedido? Estamos para ayudarte.</p>
<section aria-label="Contacto" className="mt-5 grid gap-3 sm:grid-cols-2">
{wa&&<a href={'https://wa.me/'+encodeURIComponent(wa.replace(/\D/g,''))} target="_blank" rel="noreferrer" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-primary/60 bg-card p-4"><MessageCircle className="h-7 w-7 text-primary"/><div className="min-w-0"><p className="font-bold">WhatsApp</p><p className="truncate text-xs text-muted-foreground">Respuesta más rápida</p></div></a>}
{email&&<a href={'mailto:'+email} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border bg-card p-4"><Mail className="h-7 w-7 text-primary"/><div className="min-w-0"><p className="font-bold">Correo</p><p className="truncate text-xs text-muted-foreground">{email}</p></div></a>}
<Link to="/compras" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-lg border border-border bg-card p-4"><ShoppingBag className="h-7 w-7 text-primary"/><div className="min-w-0"><p className="font-bold">Mis compras</p><p className="truncate text-xs text-muted-foreground">Estado y comprobantes</p></div></Link>
</section>
<section className="mt-4 grid grid-cols-2 gap-3 text-xs text-muted-foreground"><p className="flex items-center gap-2 rounded-lg border border-border p-3"><Clock className="h-4 w-4 shrink-0 text-primary"/>Ten a la mano tu número de pedido</p><p className="flex items-center gap-2 rounded-lg border border-border p-3"><ShieldCheck className="h-4 w-4 shrink-0 text-primary"/>Nunca te pediremos tu contraseña</p></section>
<h2 className="mb-3 mt-7 font-heading text-xl font-bold">Preguntas frecuentes</h2>
<div className="divide-y divide-border rounded-lg border border-border bg-card">{faqs.map(([q,a])=><details key={q} className="group px-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold">{q}<ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180"/></summary><p className="pb-4 text-sm text-muted-foreground">{a}</p></details>)}</div>
</main>}
