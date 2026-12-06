const CENTRAL_ONE_BASE_URL = "https://portal.centraloneglobal.com/api/v1";

export type CentralOneErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    message_es?: string;
    request_id?: string;
    fields?: Array<{ field?: string; reason?: string }>;
    ip?: string;
  };
};

export type CentralOneTargetField = {
  key: string;
  label?: string;
  type?: "text" | "select" | string;
  options?: Array<{ value: string; label?: string }> | null;
};

export type CentralOneCatalogItem = {
  product_id: string;
  sku?: string;
  name: string;
  display_name?: string;
  category?: string;
  product_type?: string;
  section?: string;
  market?: string;
  region?: string;
  currency?: string;
  reseller_price?: string;
  status?: "active" | "out_of_stock" | string;
  product_family_id?: string;
  product_family_name?: string;
  requires_target?: boolean;
  target_fields?: string[];
  target_schema?: CentralOneTargetField[];
  in_stock?: boolean;
  available_stock?: number | null;
  price_updated_at?: string;
  updated_at?: string;
};

export type CentralOneCatalogResponse = {
  items: CentralOneCatalogItem[];
  in_stock?: boolean;
  available_stock?: number | null;
  price_updated_at?: string;
  request_id?: string;
};

export type CentralOneBalance = {
  available_balance: string;
  held_balance: string;
  total_balance: string;
  currency: string;
  request_id?: string;
};

export type CentralOnePlayerValidation = {
  success: boolean;
  status: "valid" | "invalid" | "unverified" | string;
  product_id: string;
  reason?: string;
  player?: {
    name?: string | null;
    level?: number | null;
    avatar_url?: string | null;
    clan?: string | null;
    region?: string | null;
  };
  request_id?: string;
};

export type CentralOneOrderItemInput = {
  catalog_item_id: string;
  quantity: number;
  target_payload?: Record<string, unknown>;
  expected_unit_price?: number;
};

export type CentralOneOrderRequest = {
  items: CentralOneOrderItemInput[];
  note?: string;
};

export type CentralOneOrderResponse = {
  id?: string;
  order?: {
    id?: string;
    reference_code?: string;
    status?: string;
    total_sale_amount?: string;
    currency?: string;
    created_at?: string;
    updated_at?: string;
  };
  status?: string;
  reference_code?: string;
  request_id?: string;
  [key: string]: unknown;
};

export class CentralOneConfigurationError extends Error {
  constructor(message = "Central One no está configurado en el servidor") {
    super(message);
    this.name = "CentralOneConfigurationError";
  }
}

export class CentralOneApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly retryAfter: string | null;
  readonly fields: Array<{ field?: string; reason?: string }>;

  constructor(status: number, payload: CentralOneErrorPayload, retryAfter: string | null) {
    const error = payload.error;
    super(error?.message_es || error?.message || `Central One respondió con HTTP ${status}`);
    this.name = "CentralOneApiError";
    this.status = status;
    this.code = error?.code || "unknown";
    this.requestId = error?.request_id || null;
    this.retryAfter = retryAfter;
    this.fields = error?.fields || [];
  }
}

function getApiKey() {
  const apiKey = process.env["CENTRAL_ONE_API_KEY"]?.trim();
  if (!apiKey) {
    throw new CentralOneConfigurationError(
      "Configura CENTRAL_ONE_API_KEY únicamente como secreto del servidor",
    );
  }
  return apiKey;
}

function validatePlayerId(playerId: string) {
  const value = playerId.trim();
  if (!value || value.length > 64) {
    throw new Error("El ID de jugador debe tener entre 1 y 64 caracteres");
  }
  return value;
}

function assertJsonSize(body: unknown, maxBytes: number) {
  const raw = JSON.stringify(body);
  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    throw new Error(`La petición supera el máximo de ${maxBytes} bytes de Central One`);
  }
  return raw;
}

async function centralOneRequest<T>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const apiKey = getApiKey();
  const raw = body === undefined ? undefined : assertJsonSize(body, 16 * 1024);
  const headers: Record<string, string> = {
    Accept: "application/json",
    Authorization: `Bearer ${apiKey}`,
    ...extraHeaders,
  };
  if (raw !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const request: RequestInit = {
    method,
    headers,
    signal: AbortSignal.timeout(30_000),
  };
  if (raw !== undefined) request.body = raw;
  const response = await fetch(`${CENTRAL_ONE_BASE_URL}${path}`, request);
  const requestId = response.headers.get("X-Request-Id");
  const text = await response.text();
  let payload: T | CentralOneErrorPayload = {};
  try {
    payload = text ? (JSON.parse(text) as T | CentralOneErrorPayload) : {};
  } catch {
    payload = {};
  }
  if (!response.ok) {
    const errorPayload = payload as CentralOneErrorPayload;
    if (requestId && errorPayload.error && !errorPayload.error.request_id) {
      errorPayload.error.request_id = requestId;
    }
    throw new CentralOneApiError(
      response.status,
      errorPayload,
      response.headers.get("Retry-After"),
    );
  }
  return payload as T;
}

/** Comprueba disponibilidad del servicio sin usar la llave ni modificar saldo. */
export async function checkCentralOneHealth() {
  const response = await fetch(`${CENTRAL_ONE_BASE_URL}/health`, {
    method: "GET",
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
  });
  const payload = (await response.json()) as { status?: string; request_id?: string };
  if (!response.ok) {
    throw new CentralOneApiError(response.status, {}, response.headers.get("Retry-After"));
  }
  return payload;
}

/** Lee el catálogo completo habilitado para la cuenta; nunca crea pedidos. */
export async function getCentralOneCatalog() {
  return centralOneRequest<CentralOneCatalogResponse>("GET", "/catalog?lang=es");
}

/** Lee el saldo del proveedor; no reserva ni consume fondos. */
export async function getCentralOneBalance() {
  return centralOneRequest<CentralOneBalance>("GET", "/balance");
}

/** Valida un LD sin crear pedido, reservar inventario ni tocar el saldo. */
export async function validateCentralOnePlayer(input: { productId: string; playerId: string }) {
  const productId = input.productId.trim();
  if (!productId) throw new Error("productId es obligatorio para validar el LD");
  const targetPayload = { player_id: validatePlayerId(input.playerId) };
  assertJsonSize({ product_id: productId, target_payload: targetPayload }, 2 * 1024);
  return centralOneRequest<CentralOnePlayerValidation>("POST", "/player/validate", {
    product_id: productId,
    target_payload: targetPayload,
  });
}

/**
 * Clasificación estricta del catálogo de Central One.
 * No inventa SKUs ni IDs: el resultado solo contiene productos entregados por el proveedor.
 */
export function isCentralOneFreeFireItem(item: CentralOneCatalogItem) {
  const family = `${item.product_family_id || ""} ${item.product_family_name || ""}`.toLowerCase();
  const game = `${item.name} ${item.display_name || ""}`.toLowerCase();
  return family.includes("free-fire") || family.includes("free fire") || game.includes("free fire");
}

export function isCentralOneDiamondsItem(item: CentralOneCatalogItem) {
  if (!isCentralOneFreeFireItem(item)) return false;
  const text = `${item.name} ${item.display_name || ""}`.toLowerCase();
  const section = `${item.section || ""} ${item.category || ""} ${item.product_type || ""}`.toLowerCase();
  return !/\bpin\b|gift\s*card|tarjeta\s*de\s*regalo/.test(`${text} ${section}`) && /diamante|diamond/.test(text);
}

/** Fragmentos de arma EVO; no incluye fragmentos genéricos no identificados como EVO/arma. */
export function isCentralOneFragmentsItem(item: CentralOneCatalogItem) {
  if (!isCentralOneFreeFireItem(item)) return false;
  const text = `${item.name} ${item.display_name || ""}`.toLowerCase();
  return /fragmento|fragment/.test(text) && /evo|arma|weapon/.test(text);
}

/** Pase de nivel, no Pase Booyah ni otros pases no autorizados. */
export function isCentralOneLevelPassItem(item: CentralOneCatalogItem) {
  if (!isCentralOneFreeFireItem(item)) return false;
  const text = `${item.name} ${item.display_name || ""}`.toLowerCase();
  return /pase\s*(de\s*)?nivel|level\s*pass/.test(text);
}

export function isCentralOneLatamItem(item: CentralOneCatalogItem) {
  return isCentralOneFreeFireItem(item) && item.region?.trim().toLowerCase() === "latam";
}

function centralOneLatamText(item: CentralOneCatalogItem) {
  return `${item.name} ${item.display_name || ""}`.toLowerCase();
}

export function isCentralOneLevelUpgradeItem(item: CentralOneCatalogItem) {
  if (!isCentralOneLatamItem(item)) return false;
  return /paquete\s+de\s+mejora\s+de\s+nivel|level\s+upgrade\s+package/.test(centralOneLatamText(item));
}

export function isCentralOneEvoBoxItem(item: CentralOneCatalogItem) {
  if (!isCentralOneLatamItem(item)) return false;
  return /caja\s*evo|evo\s*box|evo\s*crate/.test(centralOneLatamText(item));
}

export function isCentralOneEvoFragmentItem(item: CentralOneCatalogItem) {
  if (!isCentralOneLatamItem(item)) return false;
  const text = centralOneLatamText(item);
  return /fragmento|fragment/.test(text) && /evo/.test(text);
}

export function isCentralOneWeeklyBasicCardItem(item: CentralOneCatalogItem) {
  if (!isCentralOneLatamItem(item)) return false;
  return /tarjeta\s+semanal\s+b[aá]sica|basic\s+weekly\s+card/.test(centralOneLatamText(item));
}

export function isCentralOneWeeklyCardItem(item: CentralOneCatalogItem) {
  if (!isCentralOneLatamItem(item) || isCentralOneWeeklyBasicCardItem(item)) return false;
  return /tarjeta\s+semanal|weekly\s+card/.test(centralOneLatamText(item));
}

export function isCentralOneMonthlyCardItem(item: CentralOneCatalogItem) {
  if (!isCentralOneLatamItem(item)) return false;
  return /tarjeta\s+mensual|monthly\s+card/.test(centralOneLatamText(item));
}

export function getCentralOneLatamAdminCatalog(items: CentralOneCatalogItem[]) {
  return {
    diamonds: items.filter((item) => isCentralOneLatamItem(item) && isCentralOneDiamondsItem(item)),
    levelUpgrades: items.filter(isCentralOneLevelUpgradeItem),
    evoBoxes: items.filter(isCentralOneEvoBoxItem),
    evoFragments: items.filter(isCentralOneEvoFragmentItem),
    weeklyBasicCards: items.filter(isCentralOneWeeklyBasicCardItem),
    weeklyCards: items.filter(isCentralOneWeeklyCardItem),
    monthlyCards: items.filter(isCentralOneMonthlyCardItem),
  };
}

export function getCentralOneFreeFireDiamonds(items: CentralOneCatalogItem[]) {
  return items.filter(isCentralOneDiamondsItem);
}

export function getCentralOneFreeFireFragments(items: CentralOneCatalogItem[]) {
  return items.filter(isCentralOneFragmentsItem);
}

export function getCentralOneFreeFireLevelPasses(items: CentralOneCatalogItem[]) {
  return items.filter(isCentralOneLevelPassItem);
}

export function isCentralOneSellable(item: CentralOneCatalogItem) {
  return item.status === "active" && item.in_stock === true;
}

export function getCentralOneAvailability(item: CentralOneCatalogItem) {
  return {
    inStock: item.in_stock === true,
    availableStock: item.available_stock ?? null,
    status: item.status || "unknown",
  };
}

export function buildCentralOneOrderRequest(input: {
  productId: string;
  playerId: string;
  quantity?: number;
  expectedUnitPrice?: number;
  note?: string;
}): CentralOneOrderRequest {
  const productId = input.productId.trim();
  if (!productId) throw new Error("productId es obligatorio");
  const quantity = input.quantity ?? 1;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
    throw new Error("quantity debe ser un entero entre 1 y 100");
  }
  const targetPayload = { player_id: validatePlayerId(input.playerId) };
  const request: CentralOneOrderRequest = {
    items: [
      {
        catalog_item_id: productId,
        quantity,
        target_payload: targetPayload,
        ...(input.expectedUnitPrice === undefined
          ? {}
          : { expected_unit_price: input.expectedUnitPrice }),
      },
    ],
    ...(input.note ? { note: input.note.slice(0, 500) } : {}),
  };
  assertJsonSize(request, 16 * 1024);
  return request;
}

/** Crea un pedido de Central One; solo debe llamarse desde el backend de entregas. */
export async function createCentralOneOrder(input: {
  productId: string;
  playerId: string;
  orderId: string;
  quantity?: number;
  expectedUnitPrice?: number;
  note?: string;
}) {
  const payload = buildCentralOneOrderRequest(input);
  return centralOneRequest<CentralOneOrderResponse>("POST", "/orders", payload, {
    "Idempotency-Key": createCentralOneIdempotencyKey(input.orderId),
  });
}

/** Consulta un pedido ya creado sin volver a cobrar ni crear otro pedido. */
export async function getCentralOneOrder(providerOrderId: string) {
  const id = providerOrderId.trim();
  if (!id) throw new Error("El identificador externo de Central One es obligatorio");
  return centralOneRequest<CentralOneOrderResponse>("GET", `/orders/${encodeURIComponent(id)}`);
}

export function createCentralOneIdempotencyKey(orderId: string) {
  const normalized = orderId.trim();
  if (!/^[A-Za-z0-9_-]{1,240}$/.test(normalized)) {
    throw new Error("El identificador interno no puede formar una Idempotency-Key válida");
  }
  const key = `anitrax-central-one-${normalized}`;
  if (key.length < 8 || key.length > 255) {
    throw new Error("La Idempotency-Key de Central One debe tener entre 8 y 255 caracteres");
  }
  return key;
}

export function isCentralOneTerminalStatus(status: string) {
  return ["completed", "partially_completed", "failed", "cancelled"].includes(status);
}

export function shouldExposeCentralOneStock(item: CentralOneCatalogItem) {
  return (
    isCentralOneDiamondsItem(item) ||
    isCentralOneFragmentsItem(item) ||
    isCentralOneLevelPassItem(item)
  );
}
