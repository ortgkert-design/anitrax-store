import { describe, expect, it } from "vitest";
import {
  buildCentralOneOrderRequest,
  createCentralOneIdempotencyKey,
  getCentralOneAvailability,
  getCentralOneFreeFireDiamonds,
  getCentralOneFreeFireFragments,
  getCentralOneFreeFireLevelPasses,
  isCentralOneLevelPassItem,
  isCentralOneFreeFireItem,
  isCentralOneSellable,
  isCentralOneTerminalStatus,
  shouldExposeCentralOneStock,
} from "@/lib/central-one/central-one.api";

const diamonds = {
  product_id: "diamond-110",
  name: "Free Fire 110 Diamantes",
  display_name: "Free Fire 110 Diamantes",
  product_family_id: "free-fire",
  product_type: "game_topup",
  status: "active" as const,
  in_stock: true,
  available_stock: 7,
};

const fragments = {
  product_id: "fragment-10",
  name: "Free Fire 10 Fragmentos",
  display_name: "Free Fire 10 Fragmentos",
  product_family_id: "free-fire",
  product_type: "game_topup",
  status: "active" as const,
  in_stock: true,
  available_stock: null,
};

const otherGame = {
  product_id: "other-100",
  name: "Otro juego 100 Diamantes",
  product_family_id: "other-game",
  status: "active" as const,
  in_stock: true,
  available_stock: 4,
};

const levelPass = {
  product_id: "level-pass",
  name: "Free Fire Pase de nivel",
  product_family_id: "free-fire",
  status: "active" as const,
  in_stock: true,
};

const booyahPass = {
  product_id: "booyah-pass",
  name: "Free Fire Pase Booyah",
  product_family_id: "free-fire",
  status: "active" as const,
  in_stock: true,
};

const genericFragments = {
  product_id: "generic-fragments",
  name: "Free Fire Fragmentos",
  product_family_id: "free-fire",
  status: "active" as const,
  in_stock: true,
};

describe("Política segura de Central One", () => {
  it("separa las tres categorías autorizadas y excluye las demás", () => {
    const weaponFragments = { ...fragments, product_id: "weapon-fragments", name: "Free Fire Fragmentos de arma EVO" };
    const items = [diamonds, fragments, weaponFragments, levelPass, booyahPass, genericFragments, otherGame];
    expect(isCentralOneFreeFireItem(diamonds)).toBe(true);
    expect(getCentralOneFreeFireDiamonds(items)).toEqual([diamonds]);
    expect(getCentralOneFreeFireFragments(items)).toEqual([weaponFragments]);
    expect(getCentralOneFreeFireLevelPasses(items)).toEqual([levelPass]);
    expect(isCentralOneLevelPassItem(booyahPass)).toBe(false);
    expect(isCentralOneFreeFireItem(otherGame)).toBe(false);
  });

  it("no inventa stock y diferencia null de cero", () => {
    expect(isCentralOneSellable(diamonds)).toBe(true);
    expect(getCentralOneAvailability(diamonds)).toEqual({
      inStock: true,
      availableStock: 7,
      status: "active",
    });
    expect(getCentralOneAvailability(fragments).availableStock).toBeNull();
    expect(isCentralOneSellable({ ...diamonds, in_stock: false, available_stock: 0 })).toBe(false);
    expect(shouldExposeCentralOneStock(diamonds)).toBe(true);
    expect(shouldExposeCentralOneStock(levelPass)).toBe(true);
    expect(shouldExposeCentralOneStock(booyahPass)).toBe(false);
    expect(shouldExposeCentralOneStock(genericFragments)).toBe(false);
    expect(shouldExposeCentralOneStock(otherGame)).toBe(false);
  });

  it("construye la validación de pedido con LD dentro de target_payload", () => {
    expect(
      buildCentralOneOrderRequest({
        productId: diamonds.product_id,
        playerId: "123456789",
        expectedUnitPrice: 0.86,
        note: "pedido interno 42",
      }),
    ).toEqual({
      items: [
        {
          catalog_item_id: "diamond-110",
          quantity: 1,
          target_payload: { player_id: "123456789" },
          expected_unit_price: 0.86,
        },
      ],
      note: "pedido interno 42",
    });
  });

  it("rechaza LD vacío y no genera una compra parcial", () => {
    expect(() =>
      buildCentralOneOrderRequest({ productId: diamonds.product_id, playerId: "   " }),
    ).toThrow();
  });

  it("genera idempotencia estable y respeta estados terminales", () => {
    expect(createCentralOneIdempotencyKey("order_123")).toBe("anitrax-central-one-order_123");
    expect(isCentralOneTerminalStatus("completed")).toBe(true);
    expect(isCentralOneTerminalStatus("processing")).toBe(false);
  });
});
