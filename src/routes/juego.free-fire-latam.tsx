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
    id: "evo-max",
    title: "Evo Max",
    description: "Ofertas de armas EVO listas para comprar por nivel.",
    matches: () => false,
  },
  {
    id: "pase-de-nivel",
    title: "Mejoras De Nivel",
    description: "Paquetes para mejorar tu nivel en Free Fire.",
    matches: (value) => /paquete[- ]?de[- ]?mejora[- ]?de[- ]?nivel|mejora[- ]?de[- ]?nivel|pase[- ]?(de[- ]?)?nivel|nivel[- ]?pass/.test(value),
  },
  {
    id: "extras",
    title: "Extras",
    description: "Cajas EVO y el Pase Booyah.",
    matches: (value) => /caja|fragmentos?[- ]?evo|evo[- ]?fragment|booyah|pase/.test(value),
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
        <ProductGrid productIds={group.productIds} featuredStyle evoMax={group.id === "evo-max"} />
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
        group.id === "evo-max"
          ? Boolean(data.settings?.evo_max_enabled) && product.is_evo_max
          : !product.is_evo_max && (group.id === "extras"
            ? !productGroups.slice(0, -1).some((candidate) => candidate.matches(productSearchValue(product, data.categories)))
            : group.matches(productSearchValue(product, data.categories))),
      )
      .map((product) => ({ id: product.id, name: product.name }));
    return { ...group, products, productIds: products.map((product) => product.id) };
  });
  const visibleGroups = groups.filter((group) => group.id !== "evo-max" || Boolean(data.settings?.evo_max_enabled));
  const [selectedGroupId, setSelectedGroupId] = useState("diamantes");
  const activeGroup = visibleGroups.find((group) => group.id === selectedGroupId) ?? visibleGroups[0];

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

        <section className="overflow-hidden rounded-3xl border border-primary/40 bg-card shadow-glow">
          <div className="relative h-36 overflow-hidden sm:h-48">
            <img
              src="/site-assets/fac9cc14d89be3ce.jpg"
              alt="Free Fire LATAM"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/35 to-transparent" />
          </div>
          <div className="relative grid gap-5 px-5 py-6 sm:px-9 sm:py-8 lg:grid-cols-[1fr_180px] lg:items-center">
            <div className="max-w-2xl">
              <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-primary-foreground">
                <Zap className="h-3.5 w-3.5" /> Entrega automática
              </span>
              <h1 className="font-display text-4xl font-extrabold uppercase italic leading-none tracking-tight text-foreground sm:text-6xl">
                Free Fire <span className="text-primary">LATAM</span>
              </h1>
              <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-foreground/80">
                <span className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5">MXN</span>
                <span className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5">Pago revisado</span>
                <span className="rounded-full border border-border/70 bg-background/60 px-3 py-1.5">Soporte</span>
              </div>
            </div>
          </div>
        </section>
        {data.settings?.evo_max_enabled && (
          <img src="/site-assets/evo-max-banner.jpg" alt="Ofertas Evo Max" className="mt-4 h-24 w-full rounded-2xl border border-primary/30 object-cover sm:h-32" />
        )}

        <section className="mt-8" aria-labelledby="products-heading">
          <div className="mb-5 flex max-w-full gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Secciones de productos Free Fire">
            {visibleGroups.map((group) => {
              const selected = group.id === activeGroup?.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedGroupId(group.id)}
                  className={`min-h-9 shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${selected ? "border-primary bg-primary/15 text-foreground shadow-glow" : "border-border/70 bg-card/60 text-muted-foreground hover:border-primary/60 hover:text-foreground"}`}
                >
                  <span>{group.title}</span>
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
