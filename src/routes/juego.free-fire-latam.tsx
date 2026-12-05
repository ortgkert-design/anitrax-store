import { ArrowLeft, CheckCircle2, ShieldCheck, ShoppingCart, Zap } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { seo } from "@/lib/commerce";
import capturedCSS from "../styles/pages/index.css?raw";

export const Route = createFileRoute("/juego/free-fire-latam")({
  head: () => seo("Free Fire LATAM", "Compra diamantes, pases y tarjetas de Free Fire con entrega automática."),
  component: FreeFirePage,
});

const packs = [
  {
    id: "diamantes",
    name: "Diamantes Free Fire",
    detail: "Recarga rápida para tu cuenta LATAM",
    price: "Desde $15 MXN",
    image: "/site-assets/f891988db8690dfd.png",
    tone: "primary",
  },
  {
    id: "booyah",
    name: "Pases y Eventos",
    detail: "Pase Booyah Premium y eventos activos",
    price: "Desde $43 MXN",
    image: "/site-assets/675df43f865ee844.png",
    tone: "accent",
  },
  {
    id: "tarjetas",
    name: "Tarjetas Semanales",
    detail: "Beneficios semanales para tu cuenta",
    price: "Desde $9 MXN",
    image: "/site-assets/d795e4057559f7ca.png",
    tone: "primary",
  },
  {
    id: "d2398",
    name: "Packs Populares",
    detail: "Combos para subir de nivel más rápido",
    price: "Desde $123 MXN",
    image: "/site-assets/22689307c610bd86.png",
    tone: "accent",
  },
] as const;

function FreeFirePage() {
  return (
    <>
      <style>{capturedCSS}</style>
      <main className="store-page pb-24">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft /> Volver al inicio
            </Link>
          </Button>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" /> Pago seguro
          </span>
        </div>

        <section className="relative overflow-hidden rounded-3xl border border-primary/40 bg-card shadow-glow">
          <img
            src="/site-assets/fac9cc14d89be3ce.jpg"
            alt="Free Fire LATAM"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />
          <div className="relative grid gap-6 px-5 py-8 sm:px-9 sm:py-12 lg:grid-cols-[1fr_260px] lg:items-center">
            <div className="max-w-2xl">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary-foreground">
                <Zap className="h-3.5 w-3.5" /> Entrega automática
              </span>
              <h1 className="font-display text-4xl font-extrabold uppercase italic leading-none tracking-tight text-foreground sm:text-6xl">
                Free Fire <span className="text-primary">LATAM</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Elige tu recarga, comparte tu LD y recibe tus productos digitales sin salir de ANITRAX STORE.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-foreground/80">
                <span className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5">MXN</span>
                <span className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5">Pago revisado</span>
                <span className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5">Soporte en español</span>
              </div>
            </div>
            <img
              src="/site-assets/f891988db8690dfd.png"
              alt="Diamantes Free Fire"
              className="mx-auto h-44 w-44 object-contain mix-blend-lighten drop-shadow-[0_0_28px_rgba(240,57,57,.5)] sm:h-56 sm:w-56"
            />
          </div>
        </section>

        <section className="mt-8" aria-labelledby="packs-heading">
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Elige tu producto</p>
              <h2 id="packs-heading" className="mt-1 font-display text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
                Recargas y eventos
              </h2>
            </div>
            <span className="text-xs font-semibold text-muted-foreground">4 categorías activas</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {packs.map((pack) => (
              <article key={pack.id} className="glass-card group flex flex-col p-4 transition hover:-translate-y-1 hover:border-primary hover:shadow-glow">
                <div className="relative mb-3 flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-background/50">
                  <div className="pointer-events-none absolute inset-5 rounded-full bg-primary/20 blur-2xl" />
                  <img src={pack.image} alt="" className="relative h-36 w-36 object-contain mix-blend-lighten transition-transform duration-300 group-hover:scale-105" />
                </div>
                <h3 className="font-display text-lg font-bold leading-tight text-foreground">{pack.name}</h3>
                <p className="mt-1 min-h-10 text-xs leading-relaxed text-muted-foreground">{pack.detail}</p>
                <p className="mt-3 text-sm font-bold text-primary">{pack.price}</p>
                <Button asChild className="btn-brand mt-4 w-full rounded-full">
                  <Link to="/auth" search={{ mode: "login", redirect: "/catalogo" }}>
                    <ShoppingCart /> Comprar
                  </Link>
                </Button>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 grid gap-3 rounded-2xl border border-border/70 bg-card/60 p-4 text-sm sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div><strong className="block text-foreground">Entrega al instante</strong><span className="text-xs text-muted-foreground">Procesamos tu pedido después de validar el pago.</span></div>
          </div>
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div><strong className="block text-foreground">Compra protegida</strong><span className="text-xs text-muted-foreground">Tus datos y pedidos quedan vinculados a tu cuenta.</span></div>
          </div>
          <div className="flex items-start gap-3">
            <Zap className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div><strong className="block text-foreground">Soporte ANITRAX</strong><span className="text-xs text-muted-foreground">¿Dudas? <a href="/soporte" className="text-primary underline">Contáctanos</a>.</span></div>
          </div>
        </section>
      </main>
    </>
  );
}
