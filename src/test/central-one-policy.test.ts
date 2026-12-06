import { describe, expect, it } from "vitest";
import {
  buildCentralOneOrderRequest,
  createCentralOneIdempotencyKey,
  getCentralOneAvailability,
  getCentralOneFreeFireDiamonds,
  getCentralOneFreeFireFragments,
  getCentralOneFreeFireLevelPasses,
  getCentralOneLatamAdminCatalog,
  isCentralOneEvoBoxItem,
  isCentralOneEvoFragmentItem,
  isCentralOneLatamItem,
  isCentralOneLevelUpgradeItem,
  isCentralOneMonthlyCardItem,
  isCentralOneWeeklyBasicCardItem,
  isCentralOneWeeklyCardItem,
  isCentralOneLevelPassItem,
  isCentralOneFreeFireItem,
  isCentralOneSellable,
  isCentralOneTerminalStatus,
  shouldExposeCentralOneStock,
} from "@/lib/central-one/central-one.api";
import type { CentralOneCatalogItem } from "@/lib/central-one/central-one.api";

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
    const diamondPin = { ...diamonds, product_id: "diamond-pin", name: "Free Fire PIN de Diamantes", section: "pin" };
    const items = [diamonds, fragments, weaponFragments, levelPass, booyahPass, genericFragments, otherGame];
    expect(isCentralOneFreeFireItem(diamonds)).toBe(true);
    expect(getCentralOneFreeFireDiamonds(items)).toEqual([diamonds]);
    expect(getCentralOneFreeFireDiamonds([...items, diamondPin])).toEqual([diamonds]);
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

  it("muestra en el panel únicamente las categorías LATAM solicitadas", () => {
    const latamItems: CentralOneCatalogItem[] = [
      { ...diamonds, region: "LATAM" },
      { ...levelPass, name: "Paquete de mejora de nivel - Nivel", region: "LATAM" },
      { ...levelPass, product_id: "evo-box", name: "Free Fire Caja EVO", region: "LATAM" },
      { ...levelPass, product_id: "evo-fragment", name: "Free Fire Fragmentos EVO", region: "LATAM" },
      { ...levelPass, product_id: "weekly-basic", name: "Tarjeta semanal básica", region: "LATAM" },
      { ...levelPass, product_id: "weekly", name: "Tarjeta semanal", region: "LATAM" },
      { ...levelPass, product_id: "monthly", name: "Tarjeta mensual", region: "LATAM" },
    ];
    const usItem = { ...latamItems[0]!, product_id: "diamond-us", region: "US" };
    expect(isCentralOneLatamItem(latamItems[0]!)).toBe(true);
    expect(isCentralOneLatamItem(usItem)).toBe(false);
    expect(isCentralOneLevelUpgradeItem(latamItems[1]!)).toBe(true);
    expect(isCentralOneEvoBoxItem(latamItems[2]!)).toBe(true);
    expect(isCentralOneEvoFragmentItem(latamItems[3]!)).toBe(true);
    expect(isCentralOneWeeklyBasicCardItem(latamItems[4]!)).toBe(true);
    expect(isCentralOneWeeklyCardItem(latamItems[5]!)).toBe(true);
    expect(isCentralOneMonthlyCardItem(latamItems[6]!)).toBe(true);
    expect(getCentralOneLatamAdminCatalog([...latamItems, usItem]).diamonds).toEqual([latamItems[0]!]);
  });

  it("rechaza LD vacío y no genera una compra parcial", () => {
    expect(() =>
      buildCentralOneOrderRequest({ productId: diamonds.product_id, playerId: "   " }),
    ).toThrow();
  });

  it("transmite la cantidad interna de paquetes sin cambiar el producto visible", () => {
    expect(
      buildCentralOneOrderRequest({
        productId: "cfc76430-4c67-4f86-bd69-ddb53d66bacc",
        playerId: "123456789",
        quantity: 4,
      }).items[0],
    ).toMatchObject({
      catalog_item_id: "cfc76430-4c67-4f86-bd69-ddb53d66bacc",
      quantity: 4,
      target_payload: { player_id: "123456789" },
    });
    expect(() =>
      buildCentralOneOrderRequest({ productId: "evo", playerId: "123456789", quantity: 0 }),
    ).toThrow();
  });

  it("genera idempotencia estable y respeta estados terminales", () => {
    expect(createCentralOneIdempotencyKey("order_123")).toBe("anitrax-central-one-order_123");
    expect(isCentralOneTerminalStatus("completed")).toBe(true);
    expect(isCentralOneTerminalStatus("processing")).toBe(false);
  });
});
