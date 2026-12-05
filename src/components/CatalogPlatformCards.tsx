import { Link } from "@tanstack/react-router";
import { ArrowUpRight, CheckCircle2, Clock3 } from "lucide-react";
import type { CatalogCategory, CatalogProduct } from "@/lib/catalog-taxonomy";
import {
  catalogPlatforms,
  platformAvailableCount,
  platformProductCount,
} from "@/lib/catalog-taxonomy";

type Props = { categories: CatalogCategory[]; products: CatalogProduct[]; compact?: boolean };

export function CatalogPlatformCards({ categories, products, compact = false }: Props) {
  return (
    <div
      className={
        compact ? "catalog-platform-grid catalog-platform-grid--compact" : "catalog-platform-grid"
      }
    >
      {catalogPlatforms.map((platform) => {
        const Icon = platform.icon;
        const total = platformProductCount(platform, products, categories);
        const available = platformAvailableCount(platform, products, categories);
        const comingSoon = total === 0;
        return (
          <Link
            key={platform.slug}
            to="/catalogo"
            search={{ cat: platform.slug, product: undefined }}
            className={`catalog-platform-card catalog-platform-card--${platform.accent} ${comingSoon ? "catalog-platform-card--soon" : ""}`}
          >
            <div className="catalog-platform-card__glow" aria-hidden="true" />
            {platform.image ? (
              <img
                src={platform.image}
                alt=""
                className="catalog-platform-card__image"
                loading="lazy"
              />
            ) : (
              <div className="catalog-platform-card__icon">
                <Icon aria-hidden="true" />
              </div>
            )}
            <div className="catalog-platform-card__content">
              <span className="catalog-platform-card__eyebrow">{platform.eyebrow}</span>
              <h2>{platform.name}</h2>
              <p>{platform.description}</p>
              <div className="catalog-platform-card__meta">
                <span>
                  {comingSoon ? (
                    <>
                      <Clock3 aria-hidden="true" /> Próximamente
                    </>
                  ) : (
                    <>
                      <CheckCircle2 aria-hidden="true" /> {available} disponibles
                    </>
                  )}
                </span>
                <ArrowUpRight aria-hidden="true" />
              </div>
              {!comingSoon && (
                <span className="catalog-platform-card__count">{total} productos</span>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
