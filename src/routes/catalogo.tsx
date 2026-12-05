import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Search, ShieldCheck, Sparkles } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CatalogPlatformCards } from "@/components/CatalogPlatformCards";
import { ProductGrid } from "@/components/ProductGrid";
import { catalogOptions } from "@/lib/store-queries";
import { catalogPlatforms, platformForCategorySlug } from "@/lib/catalog-taxonomy";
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
    product: typeof s["product"] === "string" ? s["product"] : undefined,
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogOptions),
  component: Catalog,
});

function Catalog() {
  const { cat, product } = Route.useSearch();
  const [category, setCategory] = useState(cat);
  const [query, setQuery] = useState("");
  const { data } = useSuspenseQuery(catalogOptions);
  const productTarget = data.products.find((item) => item.id === product);
  const productCategory = productTarget ? data.categories.find((item) => item.id === productTarget.category_id)?.slug : undefined;
  const selectedPlatform = useMemo(
    () =>
      catalogPlatforms.find(
        (platform) =>
          platform.slug === category ||
          platform.subcategories.some((subcategory) => subcategory.slug === category),
      ) ?? platformForCategorySlug(category),
    [category],
  );
  const selectedSubcategory = selectedPlatform?.subcategories.find(
    (subcategory) => subcategory.slug === category,
  );
  const selectedCategory = data.categories.find((item) => item.slug === category);
  const sectionTitle =
    selectedSubcategory?.name ?? selectedPlatform?.name ?? selectedCategory?.name ?? "Catálogo";
  const isHub = category === "todo";

  useEffect(() => {
    setCategory(productCategory ?? cat);
    setQuery("");
  }, [cat, productCategory]);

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
        <header className={`catalog-hero ${!isHub ? "catalog-hero--detail" : ""}`}>
          <div className="catalog-hero__copy">
            <span className="catalog-kicker">
              <Sparkles aria-hidden="true" /> {isHub ? "CATÁLOGO ANITRAX" : "CATÁLOGO · SECCIÓN"}
            </span>
            <h1 className="page-title">{isHub ? "Elige dónde quieres comprar." : sectionTitle}</h1>
            <p>
              {isHub
                ? "Selecciona un juego o plataforma para ver únicamente sus productos, precios y disponibilidad."
                : (selectedPlatform?.description ??
                  "Productos digitales listos para consultar y comprar.")}
            </p>
          </div>
          <div className="catalog-hero__signal" aria-label="Catálogo protegido">
            <ShieldCheck aria-hidden="true" />
            <span>
              <strong>Catálogo protegido</strong>
              <small>Disponibilidad y precios cargados desde el backend.</small>
            </span>
          </div>
        </header>

        {isHub ? (
          <section
            aria-labelledby="platforms-title"
            className="catalog-platforms-section catalog-platforms-section--hub"
          >
            <div className="catalog-section-heading">
              <div>
                <span className="catalog-section-heading__eyebrow">EXPLORA POR</span>
                <h2 id="platforms-title">Juegos y plataformas</h2>
              </div>
              <span className="catalog-section-heading__hint">
                Entra a una sección para ver sus productos
              </span>
            </div>
            <CatalogPlatformCards categories={data.categories} products={data.products} />
          </section>
        ) : (
          <section className="catalog-detail-nav" aria-label="Navegación del catálogo">
            <Link to="/catalogo" search={{ cat: "todo", product: undefined }} className="catalog-back-link">
              <ArrowLeft aria-hidden="true" /> Volver a plataformas
            </Link>
            {selectedPlatform && (
              <span className="catalog-detail-nav__current">
                {selectedPlatform.name} <ArrowRight aria-hidden="true" /> {sectionTitle}
              </span>
            )}
          </section>
        )}

        {!isHub && (
          <section
            className="catalog-browser catalog-browser--detail"
            aria-labelledby="products-title"
          >
            <div className="catalog-browser__topline">
              <div>
                <span className="catalog-section-heading__eyebrow">PRODUCTOS DE ESTA SECCIÓN</span>
                <h2 id="products-title">{sectionTitle}</h2>
              </div>
              <span className="catalog-browser__result">Compra rápida y entrega digital</span>
            </div>

            {selectedPlatform?.subcategories.length ? (
              <div
                className="catalog-subcategory-bar"
                aria-label={`Apartados de ${selectedPlatform.name}`}
              >
                <span className="catalog-subcategory-bar__label">Apartados</span>
                <button
                  type="button"
                  className={`catalog-subcategory ${category === selectedPlatform.slug ? "catalog-subcategory--active" : ""}`}
                  onClick={() => selectCategory(selectedPlatform.slug)}
                >
                  Todo {selectedPlatform.name}
                  <ArrowRight aria-hidden="true" />
                </button>
                {selectedPlatform.subcategories.map((subcategory) => (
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
                  placeholder={`Buscar en ${sectionTitle}…`}
                  maxLength={120}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <span className="catalog-search-row__note">
                Solo se muestran productos de esta sección
              </span>
            </div>
            <ProductGrid category={category} query={query} focusProductId={product} />
          </section>
        )}
      </main>
    </>
  );
}
