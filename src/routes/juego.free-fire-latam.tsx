import { useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, ShieldCheck, Zap } from "lucide-react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { ProductGrid } from "@/components/ProductGrid";
import { Button } from "@/components/ui/button";
import { catalogOptions } from "@/lib/store-queries";
import { seo } from "@/lib/commerce";
import capturedCSS from "../styles/pages/index.css?raw";
import catalogShellCSS from "../styles/pages/catalogo-shell.css?raw";

export const Route = createFileRoute("/juego/free-fire-latam")({
  head: () => seo("Free Fire LATAM", "Compra diamantes, pases y tarjetas de Free Fire con entrega automática."),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  component: FreeFirePage,
});

type ProductGroup = {
  id: string;
  title: string;
  description: string;
  matches: (value: string) => boolean;
};

type ProductGroupWithItems = ProductGroup & {
  products: Array<{ id: string; name: string }>;
  productIds: string[];
};

const productGroups: ProductGroup[] = [
  {
    id: "diamantes",
    title: "Diamantes",
    description: "Recargas de diamantes para tu cuenta de Free Fire.",
    matches: (value) => /diamante|diamond/.test(value),
  },
  {
    id: "tarjetas",
    title: "Tarjetas",
    description: "Tarjetas y beneficios para mantener activa tu cuenta.",
    matches: (value) => /tarjeta|card/.test(value),
  },
  {
    id: "pase-de-nivel",
    title: "Pase de nivel",
    description: "Pases y productos para avanzar en tus eventos y niveles.",
    matches: (value) => /pase[- ]?(de[- ]?)?nivel|nivel[- ]?pass/.test(value),
  },
  {
    id: "extras",
    title: "Extras",
    description: "Fragmentos EVO, cajas EVO y el Pase Booyah.",
    matches: (value) => /fragment|evo|caja|booyah|pase/.test(value),
  },
];

const normalize = (value: string) =>
  value
    .toLocaleLowerCase("es-MX")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "-");

function productSearchValue(product: { name: string; category_id: string }, categories: Array<{ id: string; name: string; slug: string }>) {
  const category = categories.find((item) => item.id === product.category_id);
  return normalize(`${product.name} ${category?.name ?? ""} ${category?.slug ?? ""}`);
}

function ProductGroupSection({ group }: { group: ProductGroupWithItems }) {
  return (
    <section aria-labelledby={`${group.id}-heading`}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h3 id={`${group.id}-heading`} className="font-display text-xl font-bold text-foreground sm:text-2xl">
            {group.title}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{group.description}</p>
        </div>
        <span className="shrink-0 text-xs font-semibold text-muted-foreground">
          {group.products.length} {group.products.length === 1 ? "producto" : "productos"}
        </span>
      </div>
      {group.products.length ? (
        <ProductGrid productIds={group.productIds} featuredStyle />
      ) : (
        <div className="catalog-empty-state">
          <p>Los productos de esta sección aparecerán cuando se activen en administración.</p>
        </div>
      )}
    </section>
  );
}

function FreeFirePage() {
  const { data } = useSuspenseQuery(catalogOptions);
  const groups: ProductGroupWithItems[] = productGroups.map((group) => {
    const products = data.products
      .filter((product) =>
        product.active !== false &&
        group.matches(productSearchValue(product, data.categories)),
      )
      .map((product) => ({ id: product.id, name: product.name }));
    return { ...group, products, productIds: products.map((product) => product.id) };
  });
  const [selectedGroupId, setSelectedGroupId] = useState(productGroups[0]?.id ?? "diamantes");
  const activeGroup = groups.find((group) => group.id === selectedGroupId) ?? groups[0];

  return (
    <>
      <style>{capturedCSS}</style>
      <style>{catalogShellCSS}</style>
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

        <section className="mt-8" aria-labelledby="products-heading">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Catálogo Free Fire</p>
            <h2 id="products-heading" className="mt-1 font-display text-2xl font-bold tracking-wide text-foreground sm:text-3xl">
              Elige tu producto
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">Productos reales del catálogo, con precio, imagen y disponibilidad actualizados.</p>
          </div>
          <div className="mb-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" role="tablist" aria-label="Secciones de productos Free Fire">
            {groups.map((group) => {
              const selected = group.id === activeGroup?.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedGroupId(group.id)}
                  className={`min-h-12 rounded-xl border px-3 py-2 text-left text-sm font-bold transition ${selected ? "border-primary bg-primary/15 text-foreground shadow-glow" : "border-border/70 bg-card/60 text-muted-foreground hover:border-primary/60 hover:text-foreground"}`}
                >
                  <span className="block">{group.title}</span>
                  <span className="mt-0.5 block text-[11px] font-medium opacity-75">
                    {group.products.length} {group.products.length === 1 ? "producto" : "productos"}
                  </span>
                </button>
              );
            })}
          </div>
          {activeGroup && <ProductGroupSection group={activeGroup} />}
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
