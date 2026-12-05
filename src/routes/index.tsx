import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {useSuspenseQuery} from '@tanstack/react-query';
import {Link} from '@tanstack/react-router';
import {catalogOptions} from '@/lib/store-queries';
import {ProductGrid} from '@/components/ProductGrid';
import {Button} from '@/components/ui/button';
import logo from '@/assets/anitrax_logo.png.asset.json';
import indexCssUrl from "../styles/pages/index.css?url";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{"title": "Anitrax Store — Recargas de diamantes y monedas para tus juegos"}, {"name": "description", "content": "Compra diamantes Free Fire, pases y tarjetas en Anitrax Store. Descubre el catálogo de recargas para tus juegos."}, {"property": "og:title", "content": "Anitrax Store — Recargas de diamantes y monedas para tus juegos"}, {"property": "og:description", "content": "Compra diamantes Free Fire, pases y tarjetas en Anitrax Store. Descubre el catálogo de recargas para tus juegos."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary_large_image"}], links: [{ rel: "stylesheet", href: indexCssUrl }] }),
  staticData: { importedDocument: { html: { "lang": "es" }, body: {  } } },
  loader:({context})=>context.queryClient.ensureQueryData(catalogOptions),
  component: Index,
});

function Index(){const {data}=useSuspenseQuery(catalogOptions);return <main><ImportedSectionDestacados banners={data.banners}/><ImportedSectionProductosDestacados/><ImportedSectionJuegosYRecargas/><section className="store-page py-6"><section className="mt-10"><h2 className="mb-4 font-heading text-2xl font-bold">Free Fire · Categorías</h2><div className="flex flex-wrap gap-2">{data.categories.map(c=><Button asChild key={c.id} size="sm" variant="outline"><Link to="/catalogo" search={{cat:c.slug,product:undefined}}>{c.name}</Link></Button>)}</div></section><section className="mt-10 border-y border-border py-6"><h2 className="mb-4 font-heading text-2xl font-bold">Ofertas especiales</h2><ProductGrid sale/></section><section className="mt-10"><h2 className="mb-4 font-heading text-2xl font-bold">Productos más vendidos</h2><ProductGrid bestSeller/></section><section className="mt-10"><h2 className="mb-4 font-heading text-2xl font-bold">Comprar en ANITRAX</h2><div className="grid gap-5 text-sm sm:grid-cols-3"><div><h3 className="mb-2 font-bold text-primary">Tu cuenta, protegida</h3><p className="text-muted-foreground">Tus pedidos y datos solo están disponibles para ti y el equipo autorizado.</p></div><div><h3 className="mb-2 font-bold text-primary">Pago revisado personalmente</h3><p className="text-muted-foreground">Cada comprobante se revisa antes de procesar la entrega.</p></div><div><h3 className="mb-2 font-bold text-primary">Atención al cliente</h3><Link to="/soporte" className="underline text-muted-foreground">Contactar soporte</Link></div></div></section><section className="mt-10 border-t border-border pt-6"><h2 className="mb-3 font-heading text-xl font-bold">Métodos de pago</h2>{data.methods.length?data.methods.map(m=><span key={m.id} className="mr-4 text-sm font-bold">{m.name}</span>):<p className="text-sm text-muted-foreground">Los métodos de pago se habilitarán al configurar los datos de recepción.</p>}</section></section></main>}

const countries = [{"flag": "🇲🇽", "name": "México", "code": "MXN"}, {"flag": "🇦🇷", "name": "Argentina", "code": "ARS"}, {"flag": "🇨🇴", "name": "Colombia", "code": "COP"}, {"flag": "🇨🇱", "name": "Chile", "code": "CLP"}, {"flag": "🇵🇪", "name": "Perú", "code": "PEN"}, {"flag": "🇧🇴", "name": "Bolivia", "code": "BOB"}, {"flag": "🇻🇪", "name": "Venezuela", "code": "USD"}, {"flag": "🇪🇨", "name": "Ecuador", "code": "USD"}, {"flag": "🇬🇹", "name": "Guatemala", "code": "GTQ"}, {"flag": "🇵🇾", "name": "Paraguay", "code": "PYG"}, {"flag": "🇺🇾", "name": "Uruguay", "code": "UYU"}, {"flag": "🇺🇸", "name": "Estados Unidos", "code": "USD"}] as const;

function ImportedHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const currentCountry = countries[selected] ?? countries[0];
  const closePanel = () => { setMenuOpen(false); setCountryOpen(false); triggerRef.current?.focus(); };
  const chooseCountry = (index: number) => { setSelected(index); closePanel(); };
  useEffect(() => {
    if (!menuOpen && !countryOpen) return;
    const previousFocus = document.activeElement;
    if (menuOpen) panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setMenuOpen(false); setCountryOpen(false); if (previousFocus instanceof HTMLElement) previousFocus.focus(); }
      if (event.key === "Tab" && menuOpen) {
        const nodes = panelRef.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled])');
        const first = nodes?.[0]; const last = nodes?.[nodes.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    if (menuOpen) document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [menuOpen, countryOpen]);
  return (
    <>
    <header className={"sticky top-0 z-40 \x62order-b \x62order-border/\x360 \x62g-background/\x392 \x62ackdrop-blur-xl"}>
      <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-4 sm:h-18 sm:px-6">
        <div className="flex items-center gap-2">
          <button className={"grid h-10 w-10 place-items-center rounded-xl \x62order \x62order-border/\x370 \x62g-card/\x380 text-foreground transition \x68over:\x62order-primary hover:text-primary"} ref={triggerRef} onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} type="button" aria-label="Abrir menú">
            <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16" />
              <path d="M4 12h16" />
              <path d="M4 19h16" />
            </svg>
          </button>
        </div>
        <a className="flex items-center justify-center" aria-current="page" aria-label="Anitrax Store inicio" href="/">
          <div className="inline-flex flex-col items-center text-center">
            <span className={"\x66ont-display font-bold italic tracking-tight text-foreground \x64rop-shadow-[\x30_2px_10px_rgba(\x30,\x30,\x30,\x30.\x385)] text-lg leading-none"}>ANITRAX</span>
            <span className={"mt-0.5 inline-flex items-center gap-1.5 \x66ont-display font-bold italic tracking-wide text-primary \x64rop-shadow-[\x30_0_16px_color-mix(\x69n_oklab,\x76ar(\x2d-primary)\x5f70%,\x74ransparent)] text-base leading-none"}>STORE<svg className="h-3.5 w-3.5 text-foreground" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg></span>
          </div>
        </a>
        <div className="flex items-center justify-end gap-2">
          <div className={"relative hidden \x73m:\x62lock"}>
            <button className={"inline-flex items-center justify-center whitespace-nowrap font-medium cursor-pointer transition-colors \x66ocus-visible:\x6futline-none \x66ocus-visible:\x72ing-1 \x66ocus-visible:\x72ing-ring \x64isabled:\x70ointer-events-none disabled:opacity-50 \x64isabled:\x63ursor-not-allowed [&\x5fsvg]:\x70ointer-events-none [&\x5fsvg]:\x73ize-4 [&\x5fsvg]:\x73hrink-0 \x68over:\x62g-accent hover:text-accent-foreground py-2 h-10 gap-1.5 rounded-xl \x62order \x62order-border/\x370 \x62g-card/\x380 px-2.5 text-xs"} aria-label="País" aria-expanded={countryOpen} onClick={() => setCountryOpen(!countryOpen)}>
              <span className="text-base">{currentCountry.flag}</span>
              <span className="font-semibold text-muted-foreground">{currentCountry.code}</span>
              <svg className="h-3.5 w-3.5 transition-transform" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {countryOpen && (<div className="animate-pop absolute right-0 top-12 z-50 max-h-80 w-56 overflow-auto rounded-xl border border-border bg-popover p-1 shadow-xl"><button onClick={() => chooseCountry(0)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs bg-primary/15 text-primary"><span className="text-lg">🇲🇽</span><span className="flex-1 text-left">México</span><span className="text-[10px] text-muted-foreground">MXN</span><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-check h-3.5 w-3.5" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg></button><button onClick={() => chooseCountry(1)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇦🇷</span><span className="flex-1 text-left">Argentina</span><span className="text-[10px] text-muted-foreground">ARS</span></button><button onClick={() => chooseCountry(2)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇨🇴</span><span className="flex-1 text-left">Colombia</span><span className="text-[10px] text-muted-foreground">COP</span></button><button onClick={() => chooseCountry(3)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇨🇱</span><span className="flex-1 text-left">Chile</span><span className="text-[10px] text-muted-foreground">CLP</span></button><button onClick={() => chooseCountry(4)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇵🇪</span><span className="flex-1 text-left">Perú</span><span className="text-[10px] text-muted-foreground">PEN</span></button><button onClick={() => chooseCountry(5)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇧🇴</span><span className="flex-1 text-left">Bolivia</span><span className="text-[10px] text-muted-foreground">BOB</span></button><button onClick={() => chooseCountry(6)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇻🇪</span><span className="flex-1 text-left">Venezuela</span><span className="text-[10px] text-muted-foreground">USD</span></button><button onClick={() => chooseCountry(7)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇪🇨</span><span className="flex-1 text-left">Ecuador</span><span className="text-[10px] text-muted-foreground">USD</span></button><button onClick={() => chooseCountry(8)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇬🇹</span><span className="flex-1 text-left">Guatemala</span><span className="text-[10px] text-muted-foreground">GTQ</span></button><button onClick={() => chooseCountry(9)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇵🇾</span><span className="flex-1 text-left">Paraguay</span><span className="text-[10px] text-muted-foreground">PYG</span></button><button onClick={() => chooseCountry(10)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇺🇾</span><span className="flex-1 text-left">Uruguay</span><span className="text-[10px] text-muted-foreground">UYU</span></button><button onClick={() => chooseCountry(11)} className="inline-flex items-center gap-2 whitespace-nowrap rounded-md font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 hover:bg-accent hover:text-accent-foreground py-2 h-10 w-full justify-start px-3 text-xs"><span className="text-lg">🇺🇸</span><span className="flex-1 text-left">Estados Unidos</span><span className="text-[10px] text-muted-foreground">USD</span></button></div>)}
          </div>
          <a className={"grid h-10 w-10 place-items-center rounded-xl \x62order \x62order-border/\x370 \x62g-card/\x380 text-foreground transition \x68over:\x62order-primary hover:text-primary"} aria-label="Mis pedidos" href="/compras" title="Mis pedidos">
            <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10.268 21a2 2 0 0 0 3.464 0" />
              <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
            </svg>
          </a>
        </div>
      </div>

    </header>
      {menuOpen && <div className="fixed inset-0 z-50 flex"><button type="button" className="import-menu-backdrop" aria-label="Cerrar menú lateral" onClick={closePanel} /><aside ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Menú" className="animate-slide-in relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-background p-5 shadow-glow"><div className="flex items-center justify-between border-b border-border pb-4"><div className="flex items-center gap-2.5"><img alt="" className="h-11 w-11 rounded-full border border-primary/60 bg-card object-cover" src={logo.url} /><div className="inline-flex flex-col items-start text-left"><span className="font-display font-bold italic tracking-tight text-foreground drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] text-lg leading-none">ANITRAX</span><span className="mt-0.5 inline-flex items-center gap-1.5 font-display font-bold italic tracking-wide text-primary drop-shadow-[0_0_16px_color-mix(in_oklab,var(--primary)_70%,transparent)] text-base leading-none">STORE<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-shopping-cart h-3.5 w-3.5 text-foreground" aria-hidden="true"><circle cx="8" cy="21" r="1"></circle><circle cx="19" cy="21" r="1"></circle><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"></path></svg></span></div></div><button type="button" aria-label="Cerrar menú" onClick={closePanel} className="grid h-9 w-9 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-x h-4 w-4" aria-hidden="true"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div><nav className="mt-4 flex-1 space-y-1.5" aria-label="Menú lateral"><a className="crimson-row flex items-center gap-3 px-3.5 py-3 text-sm font-semibold text-foreground border-primary bg-primary/15 text-primary" href="/" aria-current="page"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-house h-4 w-4 text-primary" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"></path><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg><span>Inicio</span></a><a className="crimson-row flex items-center gap-3 px-3.5 py-3 text-sm font-semibold text-foreground" href="/catalogo"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-package h-4 w-4 text-primary" aria-hidden="true"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"></path><path d="M12 22V12"></path><polyline points="3.29 7 12 12 20.71 7"></polyline><path d="m7.5 4.27 9 5.15"></path></svg><span>Catálogo</span></a><a className="crimson-row flex items-center gap-3 px-3.5 py-3 text-sm font-semibold text-foreground" href="/compras"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-shopping-bag h-4 w-4 text-primary" aria-hidden="true"><path d="M16 10a4 4 0 0 1-8 0"></path><path d="M3.103 6.034h17.794"></path><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"></path></svg><span>Mis Compras</span></a><a className="crimson-row flex items-center gap-3 px-3.5 py-3 text-sm font-semibold text-foreground" href="/perfil"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-user h-4 w-4 text-primary" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg><span>Mi Perfil</span></a><a className="crimson-row flex items-center gap-3 px-3.5 py-3 text-sm font-semibold text-foreground" href="/soporte"><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-headphones h-4 w-4 text-primary" aria-hidden="true"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"></path></svg><span>Soporte</span></a></nav><div className="border-t border-border pt-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">País y moneda</p><div className="grid max-h-36 grid-cols-2 gap-1.5 overflow-auto pr-1"><button onClick={() => chooseCountry(0)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-primary bg-primary/15 text-primary"><span>🇲🇽</span><span className="truncate font-semibold">MXN</span></button><button onClick={() => chooseCountry(1)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇦🇷</span><span className="truncate font-semibold">ARS</span></button><button onClick={() => chooseCountry(2)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇨🇴</span><span className="truncate font-semibold">COP</span></button><button onClick={() => chooseCountry(3)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇨🇱</span><span className="truncate font-semibold">CLP</span></button><button onClick={() => chooseCountry(4)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇵🇪</span><span className="truncate font-semibold">PEN</span></button><button onClick={() => chooseCountry(5)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇧🇴</span><span className="truncate font-semibold">BOB</span></button><button onClick={() => chooseCountry(6)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇻🇪</span><span className="truncate font-semibold">USD</span></button><button onClick={() => chooseCountry(7)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇪🇨</span><span className="truncate font-semibold">USD</span></button><button onClick={() => chooseCountry(8)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇬🇹</span><span className="truncate font-semibold">GTQ</span></button><button onClick={() => chooseCountry(9)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇵🇾</span><span className="truncate font-semibold">PYG</span></button><button onClick={() => chooseCountry(10)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇺🇾</span><span className="truncate font-semibold">UYU</span></button><button onClick={() => chooseCountry(11)} type="button" className="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-xs transition border-border/60 bg-card/60 text-muted-foreground hover:text-foreground"><span>🇺🇸</span><span className="truncate font-semibold">USD</span></button></div></div></aside></div>}
    </>
  );
}

type HomeBanner = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  image_url: string;
  cta_label: string;
  product_id: string | null;
  link_url: string;
  active: boolean;
  sort_order: number;
};

const fallbackBanners: HomeBanner[] = [
  { id: "fallback-1", eyebrow: "ANITRAX STORE", title: "TU JUEGO. TU ESTILO. TU PODER.", description: "Recargas digitales y productos para jugar sin complicaciones.", image_url: "/site-assets/8280199b9db5e213.jpg", cta_label: "Ver catálogo", product_id: null, link_url: "/catalogo", active: true, sort_order: 1 },
  { id: "fallback-2", eyebrow: "FREE FIRE LATAM", title: "Diamantes y eventos para tu cuenta", description: "Elige tu producto, comparte tu LD y compra de forma segura.", image_url: "/site-assets/fac9cc14d89be3ce.jpg", cta_label: "Ver Free Fire", product_id: null, link_url: "/juego/free-fire-latam", active: true, sort_order: 2 },
  { id: "fallback-3", eyebrow: "ENTREGA DIGITAL", title: "Compra rápido. Disfruta más.", description: "Explora nuestras categorías y encuentra tu próximo producto.", image_url: "/site-assets/675df43f865ee844.png", cta_label: "Explorar", product_id: null, link_url: "/catalogo", active: true, sort_order: 3 },
];

function ImportedSectionDestacados({banners}:{banners:HomeBanner[]}) {
  const slides = banners.length ? banners : fallbackBanners;
  const [current, setCurrent] = useState(0);
  useEffect(() => { if (current >= slides.length) setCurrent(0); }, [current, slides.length]);
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => setCurrent((value) => (value + 1) % slides.length), 5000);
    return () => window.clearInterval(timer);
  }, [slides.length]);
  const slide = slides[current] ?? slides[0];
  if (!slide) return null;
  const href = slide.product_id ? `/catalogo?product=${encodeURIComponent(slide.product_id)}` : (slide.link_url || "/catalogo");
  const external = href.startsWith("http://") || href.startsWith("https://");
  const move = (delta:number) => setCurrent((value) => (value + delta + slides.length) % slides.length);
  const content = <div className="relative flex h-full w-full items-center justify-between overflow-hidden px-3 sm:px-10">
    <img className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90 [-webkit-user-drag:none]" src={slide.image_url || fallbackBanners[0]?.image_url || ""} alt="" />
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background/30 via-background/45 to-background/85" />
    <div className="relative z-10 flex min-w-0 w-full items-center gap-3 sm:gap-8">
      <img className="h-24 w-24 shrink-0 object-contain mix-blend-lighten sm:h-48 sm:w-48" src={logo.url} alt="Anitrax Store" width="512" height="512" />
      <div className="min-w-0 max-w-xl text-left">
        <p className="font-display text-[9px] font-bold uppercase tracking-[0.18em] text-primary sm:text-xs">{slide.eyebrow || "ANITRAX STORE"}</p>
        <h1 className="mt-1 font-display text-xl font-extrabold uppercase italic leading-[0.95] tracking-tight text-foreground drop-shadow-[0_2px_10px_rgba(0,0,0,.85)] sm:text-4xl">{slide.title}</h1>
        {slide.description && <p className="mt-2 max-w-md text-[10px] leading-relaxed text-foreground/80 sm:text-sm">{slide.description}</p>}
        <span className="btn-brand press mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold shadow-glow sm:mt-5 sm:px-4 sm:py-2 sm:text-xs">{slide.cta_label || "Ver más"}<svg className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg></span>
      </div>
    </div>
  </div>;
  return <section className="mx-auto max-w-5xl px-4 pt-3 sm:px-6" aria-label="Destacados" aria-roledescription="carrusel">
    <div className="relative h-52 w-full overflow-hidden rounded-2xl border border-primary/40 bg-card shadow-glow sm:h-64 lg:h-72" aria-live="polite">
      {external ? <a className="block h-full" href={href} target="_blank" rel="noreferrer" aria-label={`${slide.title} — abrir enlace`}>{content}</a> : <a className="block h-full" href={href} aria-label={`${slide.title} — abrir`}>{content}</a>}
      {slides.length > 1 && <><button type="button" onClick={() => move(-1)} aria-label="Anuncio anterior" className="absolute left-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-border/60 bg-background/70 text-foreground backdrop-blur transition hover:border-primary hover:text-primary"><svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg></button><button type="button" onClick={() => move(1)} aria-label="Siguiente anuncio" className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full border border-border/60 bg-background/70 text-foreground backdrop-blur transition hover:border-primary hover:text-primary"><svg className="h-4 w-4" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg></button></>}
    </div>
    <div className="mt-2.5 flex justify-center gap-1.5" role="tablist" aria-label="Seleccionar anuncio">{slides.map((item,index) => <button key={item.id} className={`h-2 rounded-full transition-all ${index===current ? "w-5 bg-primary shadow-glow" : "w-2 bg-muted-foreground/45"}`} type="button" aria-label={`Anuncio ${index+1}`} aria-selected={index===current} role="tab" onClick={() => setCurrent(index)} />)}</div>
  </section>;
}

function ImportedSectionProductosDestacados() {
  return (
    <section className="mx-auto max-w-5xl px-4 pt-5 sm:px-6" aria-labelledby="destacados-heading">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 className={"flex items-center gap-2 whitespace-nowrap \x66ont-display text-lg font-bold tracking-wide text-foreground sm:text-2xl"} id="destacados-heading"><svg className="h-5 w-5 shrink-0 text-accent" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" /><path d="M5 21h14" /></svg>Productos Destacados</h2>
        <a className={"inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-bold uppercase tracking-wide text-primary \x68over:\x75nderline"} href="/catalogo">Ver todo <svg className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg></a>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <a className={"glass-card group flex flex-col justify-between p-3.5 transition \x68over:\x62order-primary \x68over:\x73hadow-glow"} href="/juego/free-fire-latam">
          <div className="relative mx-auto mb-2 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
            <div className={"pointer-events-none absolute inset-3 rounded-full \x62g-primary/\x320 \x62lur-2xl"} />
            <img className={"relative h-full w-full object-contain mix-blend-lighten transition-transform duration-300 \x67roup-hover:\x73cale-105 [-webkit-user-drag:none]"} src="/site-assets/f891988db8690dfd.png" alt="Diamantes Free Fire" width="256" height="256" />
          </div>
          <h3 className={"text-center \x66ont-display text-sm font-bold leading-tight text-foreground sm:text-base"}>Diamantes Free Fire</h3>
          <p className="mt-1 text-center text-xs font-medium text-muted-foreground">desde $15 MXN</p>
          <span className={"btn-brand press mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold \x73hadow-glow sm:text-sm"}>Comprar <svg className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg></span>
        </a>
        <a className={"glass-card group flex flex-col justify-between p-3.5 transition \x68over:\x62order-primary \x68over:\x73hadow-glow"} href="/juego/free-fire-latam?pack=booyah">
          <div className="relative mx-auto mb-2 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
            <div className={"pointer-events-none absolute inset-3 rounded-full \x62g-primary/\x320 \x62lur-2xl"} />
            <img className={"relative h-full w-full object-contain mix-blend-lighten transition-transform duration-300 \x67roup-hover:\x73cale-105 [-webkit-user-drag:none]"} src="/site-assets/675df43f865ee844.png" alt="Pases y Eventos" width="256" height="256" />
          </div>
          <h3 className={"text-center \x66ont-display text-sm font-bold leading-tight text-foreground sm:text-base"}>Pases y Eventos</h3>
          <p className="mt-1 text-center text-xs font-medium text-muted-foreground">desde $43 MXN</p>
          <span className={"btn-brand press mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold \x73hadow-glow sm:text-sm"}>Comprar <svg className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg></span>
        </a>
        <a className={"glass-card group flex flex-col justify-between p-3.5 transition \x68over:\x62order-primary \x68over:\x73hadow-glow"} href="/catalogo?cat=tarjetas">
          <div className="relative mx-auto mb-2 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
            <div className={"pointer-events-none absolute inset-3 rounded-full \x62g-primary/\x320 \x62lur-2xl"} />
            <img className={"relative h-full w-full object-contain mix-blend-lighten transition-transform duration-300 \x67roup-hover:\x73cale-105 [-webkit-user-drag:none]"} src="/site-assets/d795e4057559f7ca.png" alt="Tarjetas Semanales" width="256" height="256" />
          </div>
          <h3 className={"text-center \x66ont-display text-sm font-bold leading-tight text-foreground sm:text-base"}>Tarjetas Semanales</h3>
          <p className="mt-1 text-center text-xs font-medium text-muted-foreground">desde $9 MXN</p>
          <span className={"btn-brand press mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold \x73hadow-glow sm:text-sm"}>Comprar <svg className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg></span>
        </a>
        <a className={"glass-card group flex flex-col justify-between p-3.5 transition \x68over:\x62order-primary \x68over:\x73hadow-glow"} href="/juego/free-fire-latam?pack=d2398">
          <div className="relative mx-auto mb-2 flex h-28 w-28 items-center justify-center sm:h-32 sm:w-32">
            <div className={"pointer-events-none absolute inset-3 rounded-full \x62g-primary/\x320 \x62lur-2xl"} />
            <img className={"relative h-full w-full object-contain mix-blend-lighten transition-transform duration-300 \x67roup-hover:\x73cale-105 [-webkit-user-drag:none]"} src="/site-assets/22689307c610bd86.png" alt="Packs Populares" width="256" height="256" />
          </div>
          <h3 className={"text-center \x66ont-display text-sm font-bold leading-tight text-foreground sm:text-base"}>Packs Populares</h3>
          <p className="mt-1 text-center text-xs font-medium text-muted-foreground">desde $123 MXN</p>
          <span className={"btn-brand press mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold \x73hadow-glow sm:text-sm"}>Comprar <svg className="h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></svg></span>
        </a>
      </div>
    </section>
  );
}

function ImportedSectionJuegosYRecargas() {
  return (
    <section className="mx-auto max-w-5xl px-4 pb-6 pt-7 sm:px-6" aria-labelledby="juegos-heading">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className={"flex items-center gap-2 \x66ont-display text-lg font-bold tracking-wide text-foreground sm:text-xl"} id="juegos-heading"><svg className="h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="6" x2="10" y1="11" y2="11" /><line x1="8" x2="8" y1="9" y2="13" /><line x1="15" x2="15.01" y1="12" y2="12" /><line x1="18" x2="18.01" y1="10" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg>Juegos y Recargas</h2>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><svg className="h-3.5 w-3.5 text-primary" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></svg>{" "}🇲🇽{" "}MXN</span>
      </div>
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        <a className={"game-tile group relative aspect-[4/3] overflow-hidden rounded-xl \x62order \x62order-border \x62g-card \x62order-primary/\x370 \x73hadow-glow"} href="/juego/free-fire-latam">
          <img className="absolute inset-0 h-full w-full object-cover [-webkit-user-drag:none]" src="/site-assets/fac9cc14d89be3ce.jpg" alt="" loading="lazy" width="448" height="376" />
          <div className="tile-shade absolute inset-0" />
          <span className={"absolute left-1.5 top-1.5 \x72ounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase bg-primary text-primary-foreground"}>Activo</span>
          <h3 className={"absolute \x69nset-x-0 bottom-0 p-1.5 text-center text-[10px] font-extrabold uppercase leading-tight sm:text-xs"}>FREE FIRE LATAM</h3>
        </a>
        <div className={"game-tile group relative aspect-[4/3] overflow-hidden rounded-xl \x62order \x62order-border \x62g-card \x63ursor-not-allowed opacity-55 \x67rayscale"} aria-disabled="true">
          <img className="absolute inset-0 h-full w-full object-cover [-webkit-user-drag:none]" src="/site-assets/e38c998c152f1cc0.jpg" alt="" loading="lazy" width="448" height="376" />
          <div className="tile-shade absolute inset-0" />
          <span className={"absolute left-1.5 top-1.5 \x72ounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase \x62g-secondary text-muted-foreground"}>Pronto</span>
          <h3 className={"absolute \x69nset-x-0 bottom-0 p-1.5 text-center text-[10px] font-extrabold uppercase leading-tight sm:text-xs"}>MOBILE LEGENDS</h3>
        </div>
        <div className={"game-tile group relative aspect-[4/3] overflow-hidden rounded-xl \x62order \x62order-border \x62g-card \x63ursor-not-allowed opacity-55 \x67rayscale"} aria-disabled="true">
          <img className="absolute inset-0 h-full w-full object-cover [-webkit-user-drag:none]" src="/site-assets/65b01dfef937e0df.jpg" alt="" loading="lazy" width="448" height="376" />
          <div className="tile-shade absolute inset-0" />
          <span className={"absolute left-1.5 top-1.5 \x72ounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase \x62g-secondary text-muted-foreground"}>Pronto</span>
          <h3 className={"absolute \x69nset-x-0 bottom-0 p-1.5 text-center text-[10px] font-extrabold uppercase leading-tight sm:text-xs"}>BLOOD STRIKE</h3>
        </div>
        <div className={"game-tile group relative aspect-[4/3] overflow-hidden rounded-xl \x62order \x62order-border \x62g-card \x63ursor-not-allowed opacity-55 \x67rayscale"} aria-disabled="true">
          <img className="absolute inset-0 h-full w-full object-cover [-webkit-user-drag:none]" src="/site-assets/65b01dfef937e0df.jpg" alt="" loading="lazy" width="448" height="376" />
          <div className="tile-shade absolute inset-0" />
          <span className={"absolute left-1.5 top-1.5 \x72ounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase \x62g-secondary text-muted-foreground"}>Pronto</span>
          <h3 className={"absolute \x69nset-x-0 bottom-0 p-1.5 text-center text-[10px] font-extrabold uppercase leading-tight sm:text-xs"}>ARENA BREAKOUT: INFINITE</h3>
        </div>
        <div className={"game-tile group relative aspect-[4/3] overflow-hidden rounded-xl \x62order \x62order-border \x62g-card \x63ursor-not-allowed opacity-55 \x67rayscale"} aria-disabled="true">
          <img className="absolute inset-0 h-full w-full object-cover [-webkit-user-drag:none]" src="/site-assets/65b01dfef937e0df.jpg" alt="" loading="lazy" width="448" height="376" />
          <div className="tile-shade absolute inset-0" />
          <span className={"absolute left-1.5 top-1.5 \x72ounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase \x62g-secondary text-muted-foreground"}>Pronto</span>
          <h3 className={"absolute \x69nset-x-0 bottom-0 p-1.5 text-center text-[10px] font-extrabold uppercase leading-tight sm:text-xs"}>ARENA BREAKOUT</h3>
        </div>
        <div className={"game-tile group relative aspect-[4/3] overflow-hidden rounded-xl \x62order \x62order-border \x62g-card \x63ursor-not-allowed opacity-55 \x67rayscale"} aria-disabled="true">
          <img className="absolute inset-0 h-full w-full object-cover [-webkit-user-drag:none]" src="/site-assets/65b01dfef937e0df.jpg" alt="" loading="lazy" width="448" height="376" />
          <div className="tile-shade absolute inset-0" />
          <span className={"absolute left-1.5 top-1.5 \x72ounded px-1.5 py-0.5 text-[8px] font-extrabold uppercase \x62g-secondary text-muted-foreground"}>Pronto</span>
          <h3 className={"absolute \x69nset-x-0 bottom-0 p-1.5 text-center text-[10px] font-extrabold uppercase leading-tight sm:text-xs"}>DELTA FORCE (PC)</h3>
        </div>
      </div>
      <div className={"mt-5 flex items-center justify-center gap-2 rounded-xl \x62order \x62order-border/\x370 \x62g-card/\x370 px-4 py-2.5 text-xs font-semibold text-muted-foreground"}><svg className="h-4 w-4 text-primary" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" /></svg>Pago seguro · Entrega automática al instante</div>
    </section>
  );
}

function ImportedNavNavegaciNPrincipal() {
  return (
    <nav className={"fixed \x69nset-x-0 bottom-0 z-40 \x62order-t \x62order-border/\x380 \x62g-background/\x395 pb-[env(safe-area-inset-bottom)] \x62ackdrop-blur-xl"} aria-label="Navegación principal">
      <div className="mx-auto flex max-w-lg items-center gap-1 px-2 py-1.5">
        <a className={"flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold tracking-tight text-muted-foreground transition-all hover:text-foreground \x62g-brand text-primary-foreground \x73hadow-glow hover:text-primary-foreground"} aria-current="page" href="/">
          <svg className="h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
            <path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
          <span className="truncate">Inicio</span>
        </a>
        <a className="flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold tracking-tight text-muted-foreground transition-all hover:text-foreground" href="/catalogo">
          <svg className="h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" />
            <path d="M12 22V12" />
            <polyline points="3.29 7 12 12 20.71 7" />
            <path d="m7.5 4.27 9 5.15" />
          </svg>
          <span className="truncate">Catálogo</span>
        </a>
        <a className="flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold tracking-tight text-muted-foreground transition-all hover:text-foreground" href="/compras">
          <svg className="h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M16 10a4 4 0 0 1-8 0" />
            <path d="M3.103 6.034h17.794" />
            <path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z" />
          </svg>
          <span className="truncate">Mis Compras</span>
        </a>
        <a className="flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold tracking-tight text-muted-foreground transition-all hover:text-foreground" href="/perfil">
          <svg className="h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span className="truncate">Perfil</span>
        </a>
        <a className="flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[10px] font-semibold tracking-tight text-muted-foreground transition-all hover:text-foreground" href="/soporte">
          <svg className="h-5 w-5 shrink-0" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
          </svg>
          <span className="truncate">Soporte</span>
        </a>
      </div>
    </nav>
  );
}
