import { describe, expect, it } from "vitest";
import { extractPlayerIdentity } from "@/lib/freefire/freefire.api";

describe("Identidad Free Fire", () => {
  it("conserva la región interna solicitada si el proveedor devuelve una etiqueta externa", () => {
    const player = extractPlayerIdentity(
      {
        data: {
          basicInfo: {
            accountId: "123456789",
            nickname: "Jugador LATAM",
            region: "na",
          },
        },
      },
      "123456789",
      "br",
    );

    expect(player).toMatchObject({
      uid: "123456789",
      nickname: "Jugador LATAM",
      region: "br",
    });
  });
});
