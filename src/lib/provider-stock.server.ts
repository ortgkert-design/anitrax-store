import { getCentralOneCatalog } from "@/lib/central-one/central-one.api";
import { getHexzCatalog } from "@/lib/hexz/hexz.api";

export type StockProvider = "hexz" | "central_one";

type Mapping = {
  product_id: string;
  provider: StockProvider;
  external_product_id: string;
  active: boolean;
  metadata?: Record<string, unknown> | null;
};

type CatalogItem = {
  product_id?: string;
  in_stock?: boolean;
  available_stock?: number | null;
  status?: string;
};

export class ProviderStockUnavailableError extends Error {
  readonly code = "provider_out_of_stock";
  readonly status = 409;

  constructor(provider: StockProvider, productId: string) {
    super(`El producto ${productId} no tiene stock disponible en ${provider}`);
    this.name = "ProviderStockUnavailableError";
  }
}

async function catalogFor(provider: StockProvider): Promise<CatalogItem[]> {
  const payload = provider === "hexz" ? await getHexzCatalog() : await getCentralOneCatalog();
  return Array.isArray(payload.items) ? payload.items : [];
}

function itemIsSellable(item: CatalogItem | undefined) {
  return Boolean(
    item &&
      item.in_stock === true &&
      item.status !== "out_of_stock" &&
      (item.available_stock === null || item.available_stock === undefined || item.available_stock > 0),
  );
}

async function mappingsFor(db: any, provider?: StockProvider) {
  let query = db
    .from("provider_product_mappings")
    .select("product_id,provider,external_product_id,active,metadata")
    .eq("active", true);
  if (provider) query = query.eq("provider", provider);
  const result = await query;
  if (result.error) throw new Error(result.error.message);
  return (result.data ?? []) as Mapping[];
}

/**
 * Reads provider catalogs server-side and mirrors only availability locally.
 * It never creates orders and fails closed when an item disappears from a catalog.
 */
export async function syncProviderStock(db: any, options: { force?: boolean } = {}) {
  const mappings = await mappingsFor(db);
  if (!options.force && mappings.length > 0) {
    const now = Date.now();
    const fresh = mappings.every((mapping) => {
      const value = mapping.metadata?.["stock_synced_at"];
      const timestamp = typeof value === "string" ? Date.parse(value) : Number.NaN;
      return Number.isFinite(timestamp) && now - timestamp < 5 * 60 * 1000;
    });
    if (fresh) return [];
  }
  const grouped = new Map<StockProvider, Mapping[]>();
  for (const mapping of mappings) {
    const rows = grouped.get(mapping.provider) ?? [];
    rows.push(mapping);
    grouped.set(mapping.provider, rows);
  }

  const summary: Array<{ provider: StockProvider; updated: number; available: number; unavailable: number }> = [];
  for (const [provider, rows] of grouped) {
    const items = await catalogFor(provider);
    const byId = new Map(items.filter((item) => item.product_id).map((item) => [item.product_id!, item]));
    let available = 0;
    let unavailable = 0;
    for (const mapping of rows) {
      const item = byId.get(mapping.external_product_id);
      const sellable = itemIsSellable(item);
      if (sellable) available += 1;
      else unavailable += 1;
      const metadata = {
        ...(mapping.metadata ?? {}),
        provider_in_stock: item?.in_stock === true,
        provider_available_stock: item?.available_stock ?? null,
        provider_status: item?.status ?? "missing",
        stock_synced_at: new Date().toISOString(),
      };
      const update = await db
        .from("products")
        .update({ available: sellable })
        .eq("id", mapping.product_id);
      if (update.error) throw new Error(update.error.message);
      const mappingUpdate = await db
        .from("provider_product_mappings")
        .update({ metadata, updated_at: new Date().toISOString() })
        .eq("product_id", mapping.product_id)
        .eq("provider", provider);
      if (mappingUpdate.error) throw new Error(mappingUpdate.error.message);
    }
    summary.push({ provider, updated: rows.length, available, unavailable });
  }
  return summary;
}

/** Validates stock immediately before a paid delivery is sent to a provider. */
export async function assertProviderStock(
  db: any,
  provider: StockProvider,
  externalProductId: string,
) {
  const mappings = await mappingsFor(db, provider);
  const mapping = mappings.find((row) => row.external_product_id === externalProductId);
  if (!mapping) throw new ProviderStockUnavailableError(provider, externalProductId);
  const items = await catalogFor(provider);
  const item = items.find((row) => row.product_id === externalProductId);
  if (!itemIsSellable(item)) throw new ProviderStockUnavailableError(provider, externalProductId);
  return item;
}
