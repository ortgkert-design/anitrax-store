import { createHexzBooyahOrder, getHexzOrder, HexzApiError } from "@/lib/hexz/hexz.api";
import {
  CentralOneApiError,
  CentralOneConfigurationError,
  createCentralOneOrder,
  getCentralOneOrder,
} from "@/lib/central-one/central-one.api";
import { ProviderStockUnavailableError, assertProviderStock } from "@/lib/provider-stock.server";

type SupabaseLike = {
  rpc: (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
  from: (table: string) => any;
};

type Delivery = {
  id: string;
  order_id: string;
  order_item_id: string;
  provider: "hexz" | "central_one" | "unmapped";
  provider_product_id: string | null;
  player_id: string;
  quantity: number;
  idempotency_key: string;
  status: string;
  provider_order_id?: string | null;
  provider_reference?: string | null;
  provider_status?: string | null;
  claim_action?: "create" | "status";
};

type ProviderResult = {
  status: "submitted" | "completed" | "failed_terminal";
  providerOrderId?: string | undefined;
  providerReference?: string | undefined;
  providerStatus?: string | undefined;
  requestId?: string | undefined;
  response: Record<string, unknown>;
};

function providerOrderId(payload: Record<string, any>) {
  return String(payload["id"] ?? payload["order"]?.["id"] ?? "").trim() || undefined;
}

function providerReference(payload: Record<string, any>) {
  return String(payload["reference_code"] ?? payload["order"]?.["reference_code"] ?? "").trim() || undefined;
}

function providerStatus(payload: Record<string, any>) {
  return String(payload["status"] ?? payload["order"]?.["status"] ?? "").trim() || undefined;
}

function requestId(payload: Record<string, any>) {
  return String(payload["request_id"] ?? "").trim() || undefined;
}

function deliveryStatus(status: string | undefined): ProviderResult["status"] {
  const normalized = (status ?? "").toLowerCase();
  if (["completed", "partially_completed", "delivered", "success", "successful"].includes(normalized)) {
    return "completed";
  }
  if (["failed", "cancelled", "canceled", "rejected"].includes(normalized)) {
    return "failed_terminal";
  }
  return "submitted";
}

function safeResponse(payload: Record<string, any>) {
  return {
    status: providerStatus(payload) ?? null,
    reference_code: providerReference(payload) ?? null,
    request_id: requestId(payload) ?? null,
  };
}

function isRetryableError(error: unknown) {
  if (error instanceof HexzApiError || error instanceof CentralOneApiError) {
    return error.status === 408 || error.status === 409 || error.status === 425 || error.status === 429 || error.status >= 500;
  }
  return error instanceof ProviderStockUnavailableError || (error instanceof Error && /timeout|temporarily|unavailable|maintenance|retry|out.of.stock/i.test(error.message));
}

function errorDetails(error: unknown) {
  if (error instanceof HexzApiError || error instanceof CentralOneApiError) {
    return { code: error.code, message: error.message, requestId: error.requestId ?? undefined };
  }
  if (error instanceof Error) return { code: "provider_error", message: error.message.slice(0, 500) };
  return { code: "provider_error", message: "Error desconocido del proveedor" };
}

async function finish(db: SupabaseLike, deliveryId: string, values: Record<string, unknown>) {
  const result = await db.rpc("finish_order_delivery", { _delivery_id: deliveryId, ...values });
  if (result.error) throw new Error(result.error.message);
  return result.data;
}

async function createOrRefreshDelivery(delivery: Delivery, dbForDelivery: SupabaseLike): Promise<ProviderResult> {
  if (delivery.provider === "hexz") {
    if (process.env["HEXZ_AUTO_PURCHASE_ENABLED"] !== "true") {
      throw new Error("AUTO_PURCHASE_DISABLED");
    }
    if (delivery.claim_action === "status") {
      if (!delivery.provider_order_id) throw new Error("HEXZ_ORDER_ID_MISSING");
      const payload = await getHexzOrder(delivery.provider_order_id);
      return {
        status: deliveryStatus(providerStatus(payload)),
        providerOrderId: providerOrderId(payload) ?? delivery.provider_order_id,
        providerReference: providerReference(payload),
        providerStatus: providerStatus(payload),
        requestId: requestId(payload),
        response: safeResponse(payload),
      };
    }
    await assertProviderStock(dbForDelivery, "hexz", delivery.provider_product_id ?? "");
    const payload = await createHexzBooyahOrder({
      playerId: delivery.player_id,
      idempotencyKey: delivery.idempotency_key,
      note: `ANITRAX order delivery ${delivery.order_id}`,
      productId: delivery.provider_product_id ?? undefined,
    });
    return {
      status: deliveryStatus(providerStatus(payload)),
      providerOrderId: providerOrderId(payload),
      providerReference: providerReference(payload),
      providerStatus: providerStatus(payload),
      requestId: requestId(payload),
      response: safeResponse(payload),
    };
  }

  if (delivery.provider === "central_one") {
    if (process.env["CENTRAL_ONE_AUTO_PURCHASE_ENABLED"] !== "true") {
      throw new Error("AUTO_PURCHASE_DISABLED");
    }
    if (delivery.claim_action === "status") {
      if (!delivery.provider_order_id) throw new Error("CENTRAL_ONE_ORDER_ID_MISSING");
      const payload = await getCentralOneOrder(delivery.provider_order_id);
      return {
        status: deliveryStatus(providerStatus(payload)),
        providerOrderId: providerOrderId(payload) ?? delivery.provider_order_id,
        providerReference: providerReference(payload),
        providerStatus: providerStatus(payload),
        requestId: requestId(payload),
        response: safeResponse(payload),
      };
    }
    await assertProviderStock(dbForDelivery, "central_one", delivery.provider_product_id ?? "");
    const payload = await createCentralOneOrder({
      productId: delivery.provider_product_id ?? "",
      playerId: delivery.player_id,
      orderId: delivery.id,
      quantity: delivery.quantity,
      note: `ANITRAX order delivery ${delivery.order_id}`,
    });
    return {
      status: deliveryStatus(providerStatus(payload)),
      providerOrderId: providerOrderId(payload),
      providerReference: providerReference(payload),
      providerStatus: providerStatus(payload),
      requestId: requestId(payload),
      response: safeResponse(payload),
    };
  }

  throw new Error("PROVIDER_NOT_MAPPED");
}

/**
 * Encola y procesa las entregas de una orden ya pagada. Todas las llamadas a
 * proveedores ocurren en el servidor y la función es segura para reintentos.
 */
export async function processOrderDeliveries(db: SupabaseLike, orderId: string) {
  const rows = await db.from("order_deliveries").select("*").eq("order_id", orderId).order("created_at");
  if (rows.error) throw new Error(rows.error.message);
  const results: unknown[] = [];

  for (const row of (rows.data ?? []) as Delivery[]) {
    const claimed = await db.rpc("claim_order_delivery", { _delivery_id: row.id });
    if (claimed.error) throw new Error(claimed.error.message);
    if (!claimed.data) continue;
    const delivery = claimed.data as Delivery;

    try {
      const result = await createOrRefreshDelivery(delivery, db);
      results.push(await finish(db, delivery.id, {
        _status: result.status,
        _provider_order_id: result.providerOrderId ?? null,
        _provider_reference: result.providerReference ?? null,
        _provider_status: result.providerStatus ?? null,
        _request_id: result.requestId ?? null,
        _response: result.response,
      }));
    } catch (error) {
      if (error instanceof Error && error.message === "AUTO_PURCHASE_DISABLED") {
        results.push(await finish(db, delivery.id, {
          _status: "blocked",
          _error_code: "auto_purchase_disabled",
          _error_message: "La entrega automática está desactivada por configuración.",
          _response: {},
        }));
        continue;
      }
      if (error instanceof CentralOneConfigurationError || error instanceof Error && /HEXZ|CENTRAL_ONE|configur/i.test(error.message)) {
        results.push(await finish(db, delivery.id, {
          _status: "blocked",
          _error_code: "provider_not_configured",
          _error_message: "Falta configurar el proveedor en el servidor.",
          _response: {},
        }));
        continue;
      }
      const details = errorDetails(error);
      results.push(await finish(db, delivery.id, {
        _status: isRetryableError(error) ? "failed_retryable" : "failed_terminal",
        _error_code: details.code,
        _error_message: details.message,
        _request_id: details.requestId ?? null,
        _response: {},
      }));
    }
  }

  return results;
}
