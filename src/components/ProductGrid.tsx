import { useState } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, PackageOpen, ShoppingCart, Tag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { catalogOptions } from "@/lib/store-queries";
import { changeCart, getAccount } from "@/lib/store.functions";
import { priceFor, money } from "@/lib/commerce";
import {
  platformForCategorySlug,
  productCategoryName,
  productMatchesCategory,
} from "@/lib/catalog-taxonomy";
import { useStore } from "./StoreProvider";

export function ProductGrid({
  category = "todo",
  query = "",
  featured = false,
  sale = false,
  bestSeller = false,
}: {
  category?: string;
  query?: string;
  featured?: boolean;
  sale?: boolean;
  bestSeller?: boolean;
}) {
  const { data } = useSuspenseQuery(catalogOptions);
  const { user, currency } = useStore();
  const add = useServerFn(changeCart);
  const account = useServerFn(getAccount);
  const qc = useQueryClient();
  const [busy, setBusy] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");
  const rows = data.products.filter(
    (p) =>
      p.active !== false &&
      productMatchesCategory(p, category, data.categories) &&
      p.name.toLocaleLowerCase("es-MX").includes(normalizedQuery) &&
      (!featured || p.featured) &&
      (!sale || p.on_sale) &&
      (!bestSeller || data.bestsellers.some((b) => b.product_id === p.id)),
  );
  if (!rows.length)
    return (
      <div className="catalog-empty-state">
        <PackageOpen aria-hidden="true" />
        <p>
          {sale
            ? "No hay ofertas activas por el momento."
            : bestSeller
              ? "Los más vendidos aparecerán al confirmar las primeras compras."
              : "No hay productos en esta selección."}
        </p>
      </div>
    );
  return (
    <div className="commerce-products grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {rows.map((p) => {
        const price = priceFor(p, currency, data.settings?.mxn_per_usd ?? null);
        const productCategory = productCategoryName(p, data.categories);
        const categorySlug = data.categories.find((item) => item.id === p.category_id)?.slug ?? "";
        const platform = platformForCategorySlug(categorySlug);
        const CategoryIcon = platform?.icon ?? PackageOpen;
        const isAvailable = p.available !== false;
        return (
          <article
            key={p.id}
            className="product-card flex min-w-0 flex-col rounded-lg border border-border bg-card p-3"
          >
            <div className="product-card__media">
              <span className="product-card__category">
                <Tag aria-hidden="true" />
                {productCategory}
              </span>
              {p.image_url ? (
                <img
                  src={p.image_url}
                  alt={p.name}
                  className="h-full w-full object-contain"
                  loading="lazy"
                />
              ) : (
                <div className="product-card__fallback">
                  <CategoryIcon aria-hidden="true" />
                  <span>{platform?.name ?? "Producto digital"}</span>
                </div>
              )}
            </div>
            <div className="product-card__body">
              <h3 className="font-heading text-base font-bold leading-tight">{p.name}</h3>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                {p.description || "Producto digital con entrega rápida."}
              </p>
              <div className="product-card__price">
                <strong>{money(price, currency)}</strong>
                {p.on_sale && <span>Oferta</span>}
              </div>
              <p
                className={`product-card__availability ${isAvailable ? "product-card__availability--available" : "product-card__availability--empty"}`}
              >
                <BadgeCheck aria-hidden="true" />
                {isAvailable ? "Stock disponible" : "Agotado"}
              </p>
            </div>
            {user ? (
              <Button
                size="sm"
                className="mt-3 w-full"
                disabled={busy === p.id || !isAvailable || price === null}
                onClick={async () => {
                  setBusy(p.id);
                  try {
                    const a = await account();
                    const old = a.cart.find((c) => c.product_id === p.id);
                    await add({
                      data: { product_id: p.id, quantity: Math.min(99, (old?.quantity ?? 0) + 1) },
                    });
                    await qc.invalidateQueries({ queryKey: ["account"] });
                    toast.success("Añadido al carrito");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "No se pudo añadir");
                  } finally {
                    setBusy("");
                  }
                }}
              >
                <ShoppingCart />
                Comprar
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline" className="mt-3 w-full">
                <Link to="/auth" search={{ mode: "login", redirect: "/catalogo" }}>
                  Comprar
                </Link>
              </Button>
            )}
          </article>
        );
      })}
    </div>
  );
}
