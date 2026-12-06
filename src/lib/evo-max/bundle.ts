export const EVO_FRAGMENT_PACKAGES = [500, 100, 50, 10] as const;

/** Precios de venta MXN exclusivos para mejoras de armas Evo Max. */
export const EVO_MAX_FRAGMENT_PRICE_TIERS = [
  { fragments: 30, pricePerFragment: 0.95 },
  { fragments: 60, pricePerFragment: 0.95 },
  { fragments: 120, pricePerFragment: 0.95 },
  { fragments: 240, pricePerFragment: 0.7 },
  { fragments: 260, pricePerFragment: 0.7 },
  { fragments: 400, pricePerFragment: 0.7 },
  { fragments: 600, pricePerFragment: 0.7 },
  { fragments: 700, pricePerFragment: 0.7 },
] as const;

export function evoMaxPriceForFragments(fragments: number): number | null {
  const tier = EVO_MAX_FRAGMENT_PRICE_TIERS.find((item) => item.fragments === fragments);
  return tier ? Math.round(fragments * tier.pricePerFragment * 100) / 100 : null;
}

export type EvoFragmentBundle = {
  packageSize: number;
  quantity: number;
};

/**
 * Calcula una combinación suficiente de paquetes sin realizar compras.
 * Primero minimiza el excedente y, entre combinaciones equivalentes,
 * minimiza la cantidad total de paquetes.
 */
export function calculateEvoFragmentBundle(required: number): {
  required: number;
  supplied: number;
  surplus: number;
  packages: EvoFragmentBundle[];
} {
  if (!Number.isInteger(required) || required <= 0) {
    throw new Error("Los fragmentos requeridos deben ser un entero positivo");
  }

  const maxSupplied = required + Math.max(...EVO_FRAGMENT_PACKAGES) - 1;
  const best: Array<{ packages: number; count: number } | undefined> = Array(maxSupplied + 1);
  best[0] = { packages: 0, count: 0 };

  for (let total = 1; total <= maxSupplied; total += 1) {
    for (const size of EVO_FRAGMENT_PACKAGES) {
      const previous = total >= size ? best[total - size] : undefined;
      if (!previous) continue;
      const candidate = {
        packages: previous.packages + 1,
        count: previous.count + 1,
      };
      const current = best[total];
      if (!current || candidate.count < current.count) best[total] = candidate;
    }
  }

  let supplied = required;
  for (let total = required; total <= maxSupplied; total += 1) {
    const candidate = best[total];
    const current = best[supplied];
    if (candidate && (!current || total < supplied || (total === supplied && candidate.count < current.count))) supplied = total;
  }

  const counts = new Map<number, number>();
  let remaining = supplied;
  for (const size of EVO_FRAGMENT_PACKAGES) {
    const quantity = Math.floor(remaining / size);
    if (quantity > 0) counts.set(size, quantity);
    remaining %= size;
  }

  return {
    required,
    supplied,
    surplus: supplied - required,
    packages: EVO_FRAGMENT_PACKAGES.filter((size) => counts.has(size)).map((packageSize) => ({
      packageSize,
      quantity: counts.get(packageSize)!,
    })),
  };
}
