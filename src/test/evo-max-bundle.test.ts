import { describe, expect, it } from "vitest";
import { calculateEvoFragmentBundle } from "@/lib/evo-max/bundle";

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
