import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  PackageOpen,
  ShoppingCart,
  Sparkles,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { catalogOptions, accountOptions } from "@/lib/store-queries";
import { changeCart, getAccount } from "@/lib/store.functions";
import { money, priceFor } from "@/lib/commerce";
import {
  platformForCategorySlug,
  productCategoryName,
  productMatchesCategory,
} from "@/lib/catalog-taxonomy";
import { useStore } from "./StoreProvider";

type CartCache = {
  cart: Array<{ product_id: string; quantity: number; [key: string]: unknown }>;
  [key: string]: unknown;
};

export function ProductGrid({
  category = "todo",
  query = "",
  featured = false,
  featuredStyle = false,
  productIds,
  sale = false,
  bestSeller = false,
  focusProductId,
  evoMax = false,
}: {
    category?: string;
    query?: string;
    featured?: boolean;
    featuredStyle?: boolean;
    productIds?: string[];
    sale?: boolean;
  bestSeller?: boolean;
  focusProductId?: string | undefined;
  evoMax?: boolean;
}) {
  const { data } = useSuspenseQuery(catalogOptions);
  const { user, currency } = useStore();
  const accountQuery = useQuery({ ...accountOptions, enabled: Boolean(user) });
  const add = useServerFn(changeCart);
  const account = useServerFn(getAccount);
  const qc = useQueryClient();
  const [busy, setBusy] = useState("");
  const normalizedQuery = query.trim().toLocaleLowerCase("es-MX");
  const rows = data.products.filter(
    (p) =>
      p.active !== false &&
      (!productIds || productIds.includes(p.id)) &&
      productMatchesCategory(p, category, data.categories) &&
      p.name.toLocaleLowerCase("es-MX").includes(normalizedQuery) &&
      (!featured || p.featured) &&
      (!sale || p.on_sale) &&
      (!bestSeller || data.bestsellers.some((b) => b.product_id === p.id)),
  );

  useEffect(() => {
    if (!focusProductId) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`product-${focusProductId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [focusProductId, rows.length]);

  if (!rows.length) {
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
  }

  return (
    <div className="commerce-products product-grid">
      {rows.map((p) => {
        const price = priceFor(p, currency, data.settings?.mxn_per_usd ?? null);
        const productCategory = productCategoryName(p, data.categories);
        const categorySlug = data.categories.find((item) => item.id === p.category_id)?.slug ?? "";
        const platform = platformForCategorySlug(categorySlug);
        const CategoryIcon = platform?.icon ?? PackageOpen;
        const isAvailable = p.available !== false;
        const cachedCart = accountQuery.data?.cart ?? [];
        const cachedItem = cachedCart.find((item) => item.product_id === p.id);
        const inCart = cachedItem?.quantity ?? 0;

        return (
          <article
            id={`product-${p.id}`}
            key={p.id}
            className={`product-card product-card--premium ${featuredStyle ? "product-card--featured" : ""} ${evoMax ? "product-card--evo-max" : ""}`}
          >
            <div className="product-card__media">
              <span className="product-card__category">
                <Tag aria-hidden="true" />
                {productCategory}
              </span>
              {featuredStyle && (
                <span className="product-card__featured-badge">
                  <Sparkles aria-hidden="true" /> Destacado
                </span>
              )}
              {p.on_sale && (
                <span className="product-card__sale">
                  <Sparkles aria-hidden="true" /> Oferta
                </span>
              )}
              {p.image_url ? (
                <img src={p.image_url} alt={p.name} loading="lazy" />
              ) : (
                <div className="product-card__fallback">
                  <CategoryIcon aria-hidden="true" />
                  <span>{platform?.name ?? "Producto digital"}</span>
                </div>
              )}
            </div>
            <div className="product-card__body">
              <div className="product-card__identity">
                <span className="product-card__platform">
                  {platform?.name ?? "Producto digital"}
                </span>
                <span className="product-card__delivery">Entrega digital</span>
              </div>
              <h3>{p.name}</h3>
              {evoMax && p.is_evo_max ? (
                <details className="product-card__details">
                  <summary>Ver niveles y detalles</summary>
                  <div className="product-card__details-content">
                    <p className="font-semibold text-primary">Nivel {p.evo_from_level} → {p.evo_to_level}</p>
                    <p>{p.evo_fragments_required} fragmentos requeridos</p>
                    <p>{p.description || "Oferta de arma EVO con entrega segura."}</p>
                  </div>
                </details>
              ) : (
                <p className="product-card__description">
                  {p.description || "Producto digital con entrega rápida y validación segura."}
                </p>
              )}
              <div className="product-card__footer">
                <div className="product-card__price">
                  <strong>{money(price, currency)}</strong>
                  {p.on_sale && <span>Precio especial</span>}
                </div>
                <p
                  className={`product-card__availability ${isAvailable ? "product-card__availability--available" : "product-card__availability--empty"}`}
                >
                  <BadgeCheck aria-hidden="true" />
                  {isAvailable ? "Stock disponible" : "Agotado"}
                </p>
              </div>
            </div>
            {user ? (
              <Button
                size="sm"
                className="product-card__cta"
                disabled={busy === p.id || !isAvailable || price === null}
                onClick={async () => {
                  setBusy(p.id);
                  const previous = qc.getQueryData<CartCache>(["account"]);
                  try {
                    let old = cachedItem;
                    if (!old && !accountQuery.data) {
                      const current = await account();
                      old = current.cart.find((item) => item.product_id === p.id);
                    }
                    const quantity = Math.min(99, (old?.quantity ?? 0) + 1);
                    qc.setQueryData<CartCache | undefined>(["account"], (current) => {
                      if (!current) return current;
                      const exists = current.cart.some((item) => item.product_id === p.id);
                      return {
                        ...current,
                        cart: exists
                          ? current.cart.map((item) =>
                              item.product_id === p.id ? { ...item, quantity } : item,
                            )
                          : [
                              ...current.cart,
                              {
                                id: `optimistic-${p.id}`,
                                user_id: user.id,
                                product_id: p.id,
                                quantity,
                                products: p,
                              },
                            ],
                      };
                    });
                    await add({ data: { product_id: p.id, quantity } });
                    void qc.invalidateQueries({ queryKey: ["account"] });
                    toast.success(
                      quantity > 1 ? `Cantidad actualizada: ${quantity}` : "Añadido al carrito",
                    );
                  } catch (e) {
                    qc.setQueryData(["account"], previous);
                    toast.error(e instanceof Error ? e.message : "No se pudo añadir");
                  } finally {
                    setBusy("");
                  }
                }}
              >
                {busy === p.id ? (
                  "Añadiendo…"
                ) : inCart > 0 ? (
                  <>
                    <Check aria-hidden="true" /> En carrito ({inCart})
                  </>
                ) : (
                  <>
                    <ShoppingCart aria-hidden="true" /> {evoMax ? "Comprar" : "Añadir al carrito"}
                  </>
                )}
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline" className="product-card__cta">
                <Link to="/auth" search={{ mode: "login", redirect: "/catalogo" }}>
                  Iniciar sesión <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            )}
          </article>
        );
      })}
    </div>
  );
}
