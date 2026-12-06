import { describe, expect, it } from "vitest";
import { calculateEvoFragmentBundle, evoMaxOfferForLevels, evoMaxPackagesForWeapon, evoMaxPriceForFragments } from "@/lib/evo-max/bundle";

describe("calculateEvoFragmentBundle", () => {
  it("usa un paquete exacto cuando existe", () => {
    expect(calculateEvoFragmentBundle(500)).toMatchObject({ supplied: 500, surplus: 0, packages: [{ packageSize: 500, quantity: 1 }] });
  });

  it("combina paquetes para cubrir el requerimiento", () => {
    expect(calculateEvoFragmentBundle(560)).toMatchObject({
      supplied: 560,
      surplus: 0,
      packages: [
        { packageSize: 500, quantity: 1 },
        { packageSize: 50, quantity: 1 },
        { packageSize: 10, quantity: 1 },
      ],
    });
  });

  it("minimiza el excedente cuando no hay suma exacta", () => {
    expect(calculateEvoFragmentBundle(501)).toMatchObject({ supplied: 510, surplus: 9 });
  });

  it("rechaza cantidades no positivas o fraccionarias", () => {
    expect(() => calculateEvoFragmentBundle(0)).toThrow();
    expect(() => calculateEvoFragmentBundle(1.5)).toThrow();
  });
});

describe("evoMaxPriceForFragments", () => {
  it("aplica la tabla de venta exclusivamente a las cantidades configuradas", () => {
    expect([30, 60, 120].map(evoMaxPriceForFragments)).toEqual([28.5, 57, 114]);
    expect([240, 260, 400, 600, 700].map(evoMaxPriceForFragments)).toEqual([168, 182, 280, 420, 490]);
  });

  it("no inventa precios para cantidades fuera de la tabla", () => {
    expect(evoMaxPriceForFragments(90)).toBeNull();
    expect(evoMaxPriceForFragments(1450)).toBeNull();
  });
});

describe("evoMaxPackagesForWeapon", () => {
  it("ofrece los tres tramos estándar", () => {
    expect(evoMaxPackagesForWeapon("AK47")).toEqual([
      { fromLevel: 1, toLevel: 3, fragments: 90, priceMxn: 85.5 },
      { fromLevel: 3, toLevel: 5, fragments: 360, priceMxn: 282 },
      { fromLevel: 5, toLevel: 7, fragments: 1000, priceMxn: 700 },
    ]);
  });

  it("solo ofrece nivel 8 para MP40 Cromasónica", () => {
    expect(evoMaxPackagesForWeapon("MP40 Cromasónica")).toHaveLength(4);
    expect(evoMaxOfferForLevels("MP40 Cromasónica", 5, 8)).toMatchObject({ fragments: 1700, priceMxn: 1190 });
    expect(evoMaxOfferForLevels("MP40 Cobra", 5, 8)).toBeNull();
  });
});
