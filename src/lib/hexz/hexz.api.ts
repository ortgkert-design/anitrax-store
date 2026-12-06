import { createHash, createHmac, randomUUID } from "node:crypto";

const HEXZ_BASE_URL = "https://distribution.hexzrecargas.com";
const HEXZ_API_PREFIX = "/api/v1";

/** Mensaje fijo solicitado para los regalos de Pase Booyah. */
export const BOOYAH_GIFT_MESSAGE =
  "Gracias por tu preferencia. Anitrax Store agradece tu confianza. ¡Disfrutalo!";

export type HexzErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    message_es?: string;
    request_id?: string;
    fields?: Array<{ field?: string; reason?: string }>;
  };
};

export type HexzCatalogItem = {
  product_id: string;
  sku?: string;
  name: string;
  family_id?: string;
  region?: string;
  section?: string;
  price?: string;
  currency?: string;
  accepts_gift_message?: boolean;
  in_stock?: boolean;
  available_stock?: number | null;
  status?: "active" | "out_of_stock" | string;
  stock_by_region?: unknown;
  target_schema?: unknown;
};

export type HexzOrderRequest = {
  items: Array<{
    catalog_item_id: string;
    quantity: 1;
    target_payload: { player_id: string };
    gift_message?: string;
  }>;
  note: string;
  on_failure?: "refund" | "retry";
};

export type HexzOrderResponse = {
  id?: string;
  order?: { id?: string; reference_code?: string; status?: string };
  status?: string;
  reference_code?: string;
  [key: string]: unknown;
};

export class HexzConfigurationError extends Error {
  constructor(message = "Hexz no está configurado en el servidor") {
    super(message);
    this.name = "HexzConfigurationError";
  }
}

export class HexzApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly retryAfter: string | null;

  constructor(status: number, payload: HexzErrorPayload, retryAfter: string | null) {
    const error = payload.error;
    super(error?.message_es || error?.message || `Hexz respondió con HTTP ${status}`);
    this.name = "HexzApiError";
    this.status = status;
    this.code = error?.code || "unknown";
    this.requestId = error?.request_id || null;
    this.retryAfter = retryAfter;
  }
}

function getConfig() {
  const fullKey = process.env["HEXZ_API_KEY"]?.trim();
  const keyId = process.env["HEXZ_KEY_ID"]?.trim();
  const secret = process.env["HEXZ_SECRET"]?.trim();
  const productId = process.env["HEXZ_BOOYAH_PRODUCT_ID"]?.trim();

  if (!fullKey && (!keyId || !secret)) {
    throw new HexzConfigurationError(
      "Configura HEXZ_API_KEY o HEXZ_KEY_ID junto con HEXZ_SECRET en el servidor",
    );
  }
  return { fullKey, keyId, secret, productId };
}

function rawBody(body: unknown) {
  return body === undefined ? "" : JSON.stringify(body);
}

function signedHeaders(method: string, path: string, raw: string, keyId: string, secret: string) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomUUID().replaceAll("-", "");
  const bodyHash = createHash("sha256").update(raw).digest("hex");
  const signingBase = [timestamp, nonce, method, path, bodyHash].join("\n");
  const signature = createHmac("sha256", secret).update(signingBase).digest("hex");

  return {
    "Content-Type": "application/json",
    "X-Hexz-Key": keyId,
    "X-Hexz-Timestamp": timestamp,
    "X-Hexz-Nonce": nonce,
    "X-Hexz-Signature": signature,
  };
}

async function hexzRequest<T>(method: "GET" | "POST", path: string, body?: unknown, extraHeaders: Record<string, string> = {}): Promise<T> {
  const config = getConfig();
  const raw = rawBody(body);
  const headers =
    config.keyId && config.secret
      ? signedHeaders(method, path, raw, config.keyId, config.secret)
      : {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.fullKey}`,
        };
  Object.assign(headers, extraHeaders);

  const request: RequestInit = {
    method,
    headers,
    signal: AbortSignal.timeout(30_000),
  };
  if (raw) request.body = raw;
  const response = await fetch(`${HEXZ_BASE_URL}${path}`, request);
  const text = await response.text();
  let payload: T | HexzErrorPayload = {};
  try {
    payload = text ? (JSON.parse(text) as T | HexzErrorPayload) : {};
  } catch {
    payload = {};
  }
  if (!response.ok) {
    throw new HexzApiError(
      response.status,
      payload as HexzErrorPayload,
      response.headers.get("Retry-After"),
    );
  }
  return payload as T;
}

/**
 * Lectura de catálogo para sincronizaciones administrativas. No crea pedidos.
 */
export async function getHexzCatalog() {
  return hexzRequest<{ items: HexzCatalogItem[] }>(
    "GET",
    `${HEXZ_API_PREFIX}/catalog?family=free-fire&section=pass`,
  );
}

/**
 * Crea el pedido del proveedor. Esta función no se invoca desde pruebas ni desde el cliente.
 * La activación queda protegida por HEXZ_AUTO_PURCHASE_ENABLED y se conectará al flujo de
 * pago únicamente cuando Lovable agregue el almacenamiento persistente del pedido externo.
 */
export async function createHexzBooyahOrder(input: {
  playerId: string;
  idempotencyKey: string;
  note: string;
  productId?: string | undefined;
}) {
  const config = getConfig();
  if (process.env["HEXZ_AUTO_PURCHASE_ENABLED"] !== "true") {
    throw new HexzConfigurationError(
      "La compra automática de Hexz está desactivada; no se creó ningún pedido",
    );
  }
  if (!/^.{8,255}$/.test(input.idempotencyKey)) {
    throw new Error("Idempotency-Key inválida para Hexz");
  }
  const productId = input.productId?.trim() || config.productId;
  if (!productId) {
    throw new HexzConfigurationError("Configura el product_id de Pase Booyah en el mapeo del producto");
  }

  const payload: HexzOrderRequest = {
    items: [
      {
        catalog_item_id: productId,
        quantity: 1,
        target_payload: { player_id: input.playerId },
        gift_message: BOOYAH_GIFT_MESSAGE,
      },
    ],
    note: input.note,
    on_failure: "retry",
  };

  return hexzRequest<HexzOrderResponse>("POST", `${HEXZ_API_PREFIX}/orders`, payload, {
    "Idempotency-Key": input.idempotencyKey,
  });
}

/** Consulta un pedido ya enviado sin volver a crearlo ni afectar el saldo. */
export async function getHexzOrder(providerOrderId: string) {
  const id = providerOrderId.trim();
  if (!id) throw new Error("El identificador externo de Hexz es obligatorio");
  return hexzRequest<HexzOrderResponse>("GET", `${HEXZ_API_PREFIX}/orders/${encodeURIComponent(id)}`);
}

export function isBooyahProductName(name: string) {
  return /pase\s+booyah/i.test(name.trim());
}

export function isFullyWalletPaidOrder(order: {
  status: string;
  total: number;
  wallet_recharged: number;
  wallet_promotional: number;
}) {
  return (
    order.status === "Pago confirmado" &&
    order.total > 0 &&
    order.wallet_recharged + order.wallet_promotional >= order.total
  );
}

export function shouldAutoDeliverBooyah(
  order: {
    status: string;
    total: number;
    wallet_recharged: number;
    wallet_promotional: number;
  },
  items: Array<{ product_name: string; quantity: number }>,
) {
  return (
    isFullyWalletPaidOrder(order) &&
    items.length > 0 &&
    items.every((item) => item.quantity === 1 && isBooyahProductName(item.product_name))
  );
}

export function createHexzIdempotencyKey(orderId: string) {
  return `anitrax-booyah-${orderId}`;
}
