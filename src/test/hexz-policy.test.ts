import { describe, expect, it } from "vitest";
import {
  BOOYAH_GIFT_MESSAGE,
  createHexzIdempotencyKey,
  isBooyahProductName,
  isFullyWalletPaidOrder,
  shouldAutoDeliverBooyah,
} from "@/lib/hexz/hexz.api";

describe("Política segura de entrega Hexz", () => {
  it("mantiene el mensaje fijo dentro del límite del proveedor", () => {
    expect(BOOYAH_GIFT_MESSAGE).toBe(
      "Gracias por tu preferencia. Anitrax Store agradece tu confianza. ¡Disfrutalo!",
    );
    expect([...BOOYAH_GIFT_MESSAGE].length).toBeLessThanOrEqual(120);
  });

  it("solo reconoce productos Pase Booyah", () => {
    expect(isBooyahProductName("Pase Booyah Premium")).toBe(true);
    expect(isBooyahProductName("110 Diamantes")).toBe(false);
    expect(isBooyahProductName("Fragmentos 50")).toBe(false);
  });

  it("distingue Wallet completamente pagada de un pago manual", () => {
    expect(
      isFullyWalletPaidOrder({
        status: "Pago confirmado",
        total: 31,
        wallet_recharged: 31,
        wallet_promotional: 0,
      }),
    ).toBe(true);
    expect(
      isFullyWalletPaidOrder({
        status: "Pendiente de pago",
        total: 31,
        wallet_recharged: 0,
        wallet_promotional: 0,
      }),
    ).toBe(false);
  });

  it("no incluye otros productos ni cantidades inventadas", () => {
    const order = {
      status: "Pago confirmado",
      total: 31,
      wallet_recharged: 31,
      wallet_promotional: 0,
    };
    expect(
      shouldAutoDeliverBooyah(order, [{ product_name: "Pase Booyah Premium", quantity: 1 }]),
    ).toBe(true);
    expect(shouldAutoDeliverBooyah(order, [{ product_name: "110 Diamantes", quantity: 1 }])).toBe(
      false,
    );
    expect(
      shouldAutoDeliverBooyah(order, [{ product_name: "Pase Booyah Premium", quantity: 2 }]),
    ).toBe(false);
  });

  it("genera una clave estable por pedido para evitar duplicados", () => {
    expect(createHexzIdempotencyKey("order-123")).toBe("anitrax-booyah-order-123");
  });
});
