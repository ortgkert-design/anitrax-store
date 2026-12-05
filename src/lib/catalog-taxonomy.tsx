import type { LucideIcon } from "lucide-react";
import { Gamepad2, Mail, Layers3, Tv2 } from "lucide-react";

export type CatalogCategory = { id: string; name: string; slug: string; active?: boolean };
export type CatalogProduct = { category_id: string; active?: boolean; available?: boolean };

export type CatalogPlatform = {
  slug: string;
  name: string;
  eyebrow: string;
  description: string;
  icon: LucideIcon;
  image?: string;
  accent: "crimson" | "violet" | "cyan" | "gold";
  categorySlugs: string[];
  subcategories: { slug: string; name: string }[];
};

export const catalogPlatforms: CatalogPlatform[] = [
  {
    slug: "free-fire",
    name: "Free Fire",
    eyebrow: "JUEGO DESTACADO",
    description: "Diamantes, pases, fragmentos y tarjetas para tu cuenta.",
    icon: Gamepad2,
    image: "/site-assets/fac9cc14d89be3ce.jpg",
    accent: "crimson",
    categorySlugs: [
      "free-fire",
      "freefire",
      "diamantes",
      "pases",
      "pase",
      "fragmentos",
      "tarjetas",
      "juegos",
    ],
    subcategories: [
      { slug: "diamantes", name: "Diamantes" },
      { slug: "pases", name: "Pases Elite" },
      { slug: "fragmentos", name: "Fragmentos" },
      { slug: "tarjetas", name: "Tarjetas" },
    ],
  },
  {
    slug: "streaming",
    name: "Streaming",
    eyebrow: "ENTRETENIMIENTO",
    description: "Próximamente: opciones de streaming listas para activar.",
    icon: Tv2,
    accent: "violet",
    categorySlugs: ["streaming", "netflix", "spotify", "disney", "prime-video", "hbo", "max"],
    subcategories: [],
  },
  {
    slug: "correos",
    name: "Correos",
    eyebrow: "PLATAFORMAS",
    description: "Próximamente: servicios de correo y herramientas digitales.",
    icon: Mail,
    accent: "cyan",
    categorySlugs: ["correos", "correo", "gmail", "outlook", "email"],
    subcategories: [],
  },
  {
    slug: "otros",
    name: "Más plataformas",
    eyebrow: "NUEVAS CATEGORÍAS",
    description: "Agrega nuevos juegos y servicios desde Administración.",
    icon: Layers3,
    accent: "gold",
    categorySlugs: [],
    subcategories: [],
  },
];

const normalize = (value: string) =>
  value
    .toLocaleLowerCase("es-MX")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "-");

export function platformForCategorySlug(slug: string) {
  const normalized = normalize(slug);
  return catalogPlatforms.find(
    (platform) => platform.slug !== "otros" && platform.categorySlugs.includes(normalized),
  );
}

export function productMatchesCategory(
  product: CatalogProduct,
  category: string,
  categories: CatalogCategory[],
) {
  if (category === "todo") return true;
  const productCategory = categories.find((item) => item.id === product.category_id);
  const productSlug = normalize(productCategory?.slug ?? "");
  const platform = catalogPlatforms.find((item) => item.slug === category);
  if (platform) return platform.categorySlugs.includes(productSlug);
  if (category === "otros") return !platformForCategorySlug(productSlug);
  return productSlug === normalize(category);
}

export function productCategoryName(product: CatalogProduct, categories: CatalogCategory[]) {
  return categories.find((item) => item.id === product.category_id)?.name ?? "Producto digital";
}

export function platformProductCount(
  platform: CatalogPlatform,
  products: CatalogProduct[],
  categories: CatalogCategory[],
) {
  return products.filter(
    (product) =>
      product.active !== false && productMatchesCategory(product, platform.slug, categories),
  ).length;
}

export function platformAvailableCount(
  platform: CatalogPlatform,
  products: CatalogProduct[],
  categories: CatalogCategory[],
) {
  return products.filter(
    (product) =>
      product.active !== false &&
      product.available !== false &&
      productMatchesCategory(product, platform.slug, categories),
  ).length;
}
