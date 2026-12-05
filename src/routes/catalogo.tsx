import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Search, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductGrid } from "@/components/ProductGrid";
import { CatalogPlatformCards } from "@/components/CatalogPlatformCards";
import { catalogOptions } from "@/lib/store-queries";
import { catalogPlatforms } from "@/lib/catalog-taxonomy";
import { seo } from "@/lib/commerce";
import capturedCSS from "../styles/pages/catalogo.css?raw";
import catalogShellCSS from "../styles/pages/catalogo-shell.css?raw";

export const Route = createFileRoute("/catalogo")({
  head: () =>
    seo(
      "Catálogo",
      "Explora juegos y plataformas: Free Fire, streaming, correos y más productos digitales.",
    ),
  validateSearch: (s: Record<string, unknown>) => ({
    cat: typeof s["cat"] === "string" ? s["cat"] : "todo",
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  component: Catalog,
});

function Catalog() {
  const { cat } = Route.useSearch();
  const [category, setCategory] = useState(cat);
  const [query, setQuery] = useState("");
  const { data } = useSuspenseQuery(catalogOptions);
  const activePlatform = useMemo(
    () => catalogPlatforms.find((platform) => platform.slug === category),
    [category],
  );
  const selectedCategory = data.categories.find((item) => item.slug === category);
  const sectionTitle = activePlatform?.name ?? selectedCategory?.name ?? "Todo el catálogo";

  useEffect(() => {
    setCategory(cat);
  }, [cat]);

  const selectCategory = (next: string) => {
    setCategory(next);
    setQuery("");
  };

  return (
    <>
      <style>
        {capturedCSS}
        {catalogShellCSS}
      </style>
      <main className="store-page catalog-page">
        <header className="catalog-hero">
          <div className="catalog-hero__copy">
            <span className="catalog-kicker">
              <Sparkles aria-hidden="true" /> CATÁLOGO ANITRAX
            </span>
            <h1 className="page-title">Todo tu entretenimiento, en un solo lugar.</h1>
            <p>
              Elige un juego o plataforma y encuentra sus productos con disponibilidad visible y
              compra rápida.
            </p>
          </div>
          <div className="catalog-hero__signal" aria-label="Catálogo protegido">
            <ShieldCheck aria-hidden="true" />
            <span>
              <strong>Catálogo protegido</strong>
              <small>Productos y disponibilidad actualizados desde el backend.</small>
            </span>
          </div>
        </header>

        <section aria-labelledby="platforms-title" className="catalog-platforms-section">
          <div className="catalog-section-heading">
            <div>
              <span className="catalog-section-heading__eyebrow">EXPLORA POR</span>
              <h2 id="platforms-title">Juegos y plataformas</h2>
            </div>
            <span className="catalog-section-heading__hint">Más categorías próximamente</span>
          </div>
          <CatalogPlatformCards categories={data.categories} products={data.products} />
        </section>

        <section className="catalog-browser" aria-labelledby="products-title">
          <div className="catalog-browser__topline">
            <div>
              <span className="catalog-section-heading__eyebrow">PRODUCTOS DISPONIBLES</span>
              <h2 id="products-title">{sectionTitle}</h2>
            </div>
            <span className="catalog-browser__result">
              {data.products.filter((product) => product.active !== false).length} productos en
              catálogo
            </span>
          </div>

          <div className="catalog-filters" role="tablist" aria-label="Filtrar por plataforma">
            <Button
              role="tab"
              aria-selected={category === "todo"}
              variant={category === "todo" ? "default" : "outline"}
              onClick={() => selectCategory("todo")}
            >
              Todo
            </Button>
            {catalogPlatforms.slice(0, 3).map((platform) => (
              <Button
                key={platform.slug}
                role="tab"
                aria-selected={category === platform.slug}
                variant={category === platform.slug ? "default" : "outline"}
                onClick={() => selectCategory(platform.slug)}
              >
                {platform.name}
              </Button>
            ))}
            {data.categories
              .filter(
                (item) =>
                  !catalogPlatforms.some((platform) => platform.categorySlugs.includes(item.slug)),
              )
              .map((item) => (
                <Button
                  key={item.id}
                  role="tab"
                  aria-selected={category === item.slug}
                  variant={category === item.slug ? "default" : "outline"}
                  onClick={() => selectCategory(item.slug)}
                >
                  {item.name}
                </Button>
              ))}
          </div>

          {activePlatform?.subcategories.length ? (
            <div
              className="catalog-subcategory-bar"
              aria-label={`Apartados de ${activePlatform.name}`}
            >
              <span className="catalog-subcategory-bar__label">Apartados</span>
              {activePlatform.subcategories.map((subcategory) => (
                <button
                  type="button"
                  key={subcategory.slug}
                  className={`catalog-subcategory ${category === subcategory.slug ? "catalog-subcategory--active" : ""}`}
                  onClick={() => selectCategory(subcategory.slug)}
                >
                  {subcategory.name}
                  <ArrowRight aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : null}

          <div className="catalog-search-row">
            <div className="catalog-search">
              <Search aria-hidden="true" />
              <Input
                aria-label="Buscar productos"
                placeholder="Buscar productos…"
                maxLength={120}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <span className="catalog-search-row__note">Stock visible por producto</span>
          </div>
          <ProductGrid category={category} query={query} />
        </section>
      </main>
    </>
  );
}
