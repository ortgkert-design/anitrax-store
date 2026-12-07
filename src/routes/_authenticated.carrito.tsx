import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  ChevronDown,
  CircleUserRound,
  Globe2,
  Heart,
  Minus,
  Swords,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { accountOptions, catalogOptions } from "@/lib/store-queries";
import { changeCart, createOrder } from "@/lib/store.functions";
import { quoteCheckout } from "@/lib/wallet/wallet.functions";
import { saveFreeFireVerification } from "@/lib/freefire/freefire.functions";
import { checkoutSchema, money, priceFor, seo } from "@/lib/commerce";
import { useStore } from "@/components/StoreProvider";

export const Route = createFileRoute("/_authenticated/carrito")({
  head: () => seo("Carrito", "Revisa tus productos, tus LD guardados y completa tu compra."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(accountOptions),
      context.queryClient.ensureQueryData(catalogOptions),
    ]);
  },
  component: Cart,
});

type ReferralCheckout = {
  available: boolean;
  code: string | null;
  linked_code?: string | null;
  linked_owner?: { display_name?: string; username?: string; avatar_url?: string | null } | null;
  status: string | null;
  uses: number;
  purchases?: number;
  points_generated: number;
};
type Region = "br" | "sg" | "ind";
type SavedLd = {
  id: string;
  uid: string;
  region: string;
  nickname: string;
  details: unknown;
  avatarUrl?: string;
  context: string;
  created_at: string;
};
type LdIdentity = { uid: string; nickname: string; region: string; details?: unknown; avatarUrl?: string };
type PlayerResult = { uid: string; nickname: string; region: string; info?: unknown; details?: unknown; avatarUrl?: string };
type CartCache = {
  cart: Array<{ product_id: string; quantity: number; [key: string]: unknown }>;
  [key: string]: unknown;
};

function readSavedLdCache(storageKey: string): SavedLd[] {
  if (typeof window === "undefined" || !storageKey) return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as SavedLd[]) : [];
  } catch {
    return [];
  }
}

type DetailRecord = Record<string, unknown>;

function Step({ number, title, children }: { number?: string; title: string; children: ReactNode }) {
  return (
    <section className="cart-step">
      <div className="cart-step__heading">
        {number && <span className="cart-step__number">{number}</span>}
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function asRecord(value: unknown): DetailRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as DetailRecord)
    : {};
}

function identityFromPlayer(player: PlayerResult): LdIdentity {
  const identity: LdIdentity = {
    uid: player.uid,
    nickname: player.nickname,
    region: player.region,
    details: player.details ?? player.info,
  };
  if (player.avatarUrl) identity.avatarUrl = player.avatarUrl;
  return identity;
}

function displayValue(value: unknown) {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return null;
}

function hasDetails(value: unknown) {
  return Object.keys(asRecord(value)).length > 0;
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number) {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error("La consulta tardó demasiado. Inténtalo de nuevo.")), milliseconds);
    }),
  ]);
}

function firstDisplayValue(...values: unknown[]) {
  for (const value of values) {
    const formatted = displayValue(value);
    if (formatted && formatted.trim()) return formatted;
  }
  return null;
}

function nonZeroDisplayValue(...values: unknown[]) {
  const formatted = firstDisplayValue(...values);
  return formatted && formatted !== "0" ? formatted : null;
}

function regionLabel(region: string) {
  const labels: Record<string, string> = {
    br: "Brasil",
    sg: "Singapur",
    ind: "India",
    na: "Latinoamérica Norte",
    us: "Latinoamérica Norte",
    latam_north: "Latinoamérica Norte",
    "latam norte": "Latinoamérica Norte",
    sac: "Latinoamérica Sur",
    latam: "Latinoamérica",
  };
  return labels[region.toLowerCase()] ?? region.toUpperCase();
}

function playerRegion(identity: LdIdentity, details: DetailRecord) {
  const payload = asRecord(details["data"]);
  const source = Object.keys(asRecord(details["basicInfo"])).length > 0 ? details : payload;
  const basic = asRecord(source["basicInfo"] ?? source["basic_info"]);
  return firstDisplayValue(basic["region"]) ?? identity.region;
}

function customerError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : "";
  return /api|backend|servidor|proveedor|integraci[oó]n|clave/i.test(message) ? fallback : message || fallback;
}

function PlayerIdentityCard({
  identity,
  alternate = false,
  compact = false,
}: {
  identity: LdIdentity;
  alternate?: boolean;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <article className="player-identity-card player-identity-card--compact">
        <div className="player-identity-card__top">
          <div className="player-identity-card__avatar">
            {identity.avatarUrl ? <img src={identity.avatarUrl} alt="" /> : <CircleUserRound aria-hidden="true" />}
          </div>
          <h3>{identity.nickname}</h3>
        </div>
      </article>
    );
  }
  const root = asRecord(identity.details);
  const payload = asRecord(root["data"]);
  const source = Object.keys(asRecord(root["basicInfo"])).length > 0 ? root : payload;
  const basic = asRecord(source["basicInfo"] ?? source["basic_info"]);
  const clan = asRecord(source["clanBasicInfo"] ?? source["clanInfo"] ?? source["clan_basic_info"] ?? source["clan"]);
  const clanName = firstDisplayValue(clan["clanName"], clan["name"], clan["clan_name"]);
  const level = nonZeroDisplayValue(basic["level"], basic["levelId"]);
  const likes = firstDisplayValue(basic["liked"], basic["likes"]);
  const members = nonZeroDisplayValue(clan["memberNum"], clan["members"], clan["member_count"]);
  const capacity = nonZeroDisplayValue(clan["capacity"], clan["maxMembers"], clan["max_members"]);
  const actualRegion = playerRegion(identity, root);
  const stats: Array<[string, string, ReactNode]> = [];
  if (level) stats.push(["Nivel", level, <BadgeCheck aria-hidden="true" />]);
  if (likes) stats.push(["Me gusta", likes, <Heart aria-hidden="true" />]);
  if (clanName) stats.push(["Clan", clanName, <Swords aria-hidden="true" />]);
  const profileDetails: Array<[string, string, ReactNode]> = [[
    "Región de cuenta",
    regionLabel(actualRegion),
    <Globe2 aria-hidden="true" />,
  ]];
  if (clanName) profileDetails.push(["Clan", clanName, <Swords aria-hidden="true" />]);
  if (level) profileDetails.push(["Nivel", level, <BadgeCheck aria-hidden="true" />]);
  if (likes) profileDetails.push(["Me gusta", likes, <Heart aria-hidden="true" />]);
  if (members) {
    profileDetails.push(["Miembros del clan", capacity ? `${members} / ${capacity}` : members, <Users aria-hidden="true" />]);
  }

  return (
    <article className={`player-identity-card ${alternate ? "player-identity-card--alternate" : ""}`}>
      <div className="player-identity-card__top">
        <div className="player-identity-card__avatar">
          {identity.avatarUrl ? <img src={identity.avatarUrl} alt="" /> : <CircleUserRound aria-hidden="true" />}
        </div>
        <div className="min-w-0">
          <span className="player-identity-card__eyebrow">
            <CheckCircle2 aria-hidden="true" /> Cuenta verificada
          </span>
          <h3>{identity.nickname}</h3>
          <p className="font-mono">LD {identity.uid}</p>
        </div>
        <span className="player-identity-card__region">{regionLabel(actualRegion)}</span>
      </div>
      <div className="player-identity-card__summary">
        <span><ShieldCheck aria-hidden="true" /> Jugador identificado</span>
        <small>Información lista para la entrega</small>
      </div>
      {stats.length > 0 && (
        <div className="player-identity-card__stats">
          {stats.map(([label, value, icon]) => (
            <div key={label}>
              <span>{icon}{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}
      <div className="player-identity-card__facts">
        {profileDetails.map(([label, value, icon]) => (
          <div key={label}>
            <span>{icon}{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <details className="player-identity-card__details">
        <summary>
          Ver datos adicionales <ChevronDown aria-hidden="true" />
        </summary>
        <pre>{JSON.stringify(identity.details ?? {}, null, 2)}</pre>
      </details>
    </article>
  );
}

function Cart() {
  const { data: accountData } = useSuspenseQuery(accountOptions);
  const { data: catalog } = useSuspenseQuery(catalogOptions);
  const { currency } = useStore();
  const qc = useQueryClient();
  const nav = useNavigate();
  const change = useServerFn(changeCart);
  const create = useServerFn(createOrder);
  const quote = useServerFn(quoteCheckout);
  const saveLd = useServerFn(saveFreeFireVerification);
  const referral = (accountData.referral ?? {}) as ReferralCheckout;
  const savedLdStorageKey = accountData.profile?.id ? `anitrax:saved-lds:${accountData.profile.id}` : "";
  const [localSavedLds, setLocalSavedLds] = useState<SavedLd[]>([]);
  useEffect(() => {
    if (!savedLdStorageKey) return;
    setLocalSavedLds(readSavedLdCache(savedLdStorageKey));
  }, [savedLdStorageKey]);
  const savedLds = useMemo(
    () =>
      Array.from(
        [...localSavedLds, ...((accountData.savedLds ?? []) as SavedLd[])].reduce((map, item) => {
          if (!map.has(item.uid)) map.set(item.uid, item);
          return map;
        }, new Map<string, SavedLd>()).values(),
      ),
    [accountData.savedLds, localSavedLds],
  );
  const profileVerification = savedLds.find(
    (item) => item.uid === accountData.profile?.free_fire_id,
  );
  const defaultIdentity = useMemo<LdIdentity | undefined>(() => {
    if (accountData.profile?.free_fire_id) {
      return {
        uid: accountData.profile.free_fire_id,
        nickname:
          accountData.profile.free_fire_nickname ||
          profileVerification?.nickname ||
          "Cuenta vinculada",
        region: accountData.profile.free_fire_region || profileVerification?.region || "br",
        details: profileVerification?.details,
        ...(profileVerification?.avatarUrl ? { avatarUrl: profileVerification.avatarUrl } : {}),
      };
    }
    return savedLds[0];
  }, [accountData.profile, profileVerification, savedLds]);
  const [useReferral, setUseReferral] = useState(Boolean(referral.available && referral.linked_code));
  const useWallet = true;
  const useReal = true;
  const usePromo = true;
  const [ld, setLd] = useState(defaultIdentity?.uid ?? "");
  const [identity, setIdentity] = useState<LdIdentity | undefined>(defaultIdentity);
  const [checkingLd, setCheckingLd] = useState(false);
  const [usingOtherLd, setUsingOtherLd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key] = useState(() => crypto.randomUUID());
  const verifiedDefault = useRef("");
  const defaultIdentityCache = useRef<LdIdentity | undefined>(defaultIdentity);

  const cartKey = accountData.cart.map((item) => `${item.product_id}:${item.quantity}`).join(",");
  const {
    data: quoteData,
    error: quoteError,
  } = useQuery({
    queryKey: ["wallet-quote", currency, cartKey],
    queryFn: () => quote({ data: { currency, points: 0, useReal: true, usePromo: true } }),
    enabled: accountData.cart.length > 0,
    staleTime: 0,
    refetchInterval: 3000,
    refetchOnWindowFocus: true,
  });
  const wallet = quoteData?.wallet;
  const walletUsed = Boolean(wallet?.active && wallet.recharged + wallet.promotional > 0);
  const walletCoversOrder = Boolean(wallet?.active && wallet?.due === 0 && walletUsed);
  const nativeWallet = wallet?.native;
  const prices = accountData.cart.map((item) =>
    item.products ? priceFor(item.products, currency, catalog.settings?.mxn_per_usd ?? null) : null,
  );
  const total = prices.some((value) => value === null)
    ? null
    : prices.reduce<number>(
        (sum, value, index) => sum + (value ?? 0) * (accountData.cart[index]?.quantity ?? 0),
        0,
      );
  const region = (
    identity?.region === "sg" || identity?.region === "ind" || identity?.region === "br"
      ? identity.region
      : accountData.profile?.free_fire_region === "sg" ||
          accountData.profile?.free_fire_region === "ind" ||
          accountData.profile?.free_fire_region === "br"
        ? accountData.profile.free_fire_region
        : "br"
  ) as Region;

  useEffect(() => {
    if (defaultIdentity && defaultIdentity.nickname !== "Cuenta vinculada") {
      defaultIdentityCache.current = defaultIdentity;
    }
  }, [defaultIdentity]);

  useEffect(() => {
    if (!usingOtherLd && defaultIdentity?.uid) {
      setLd(defaultIdentity.uid);
      setIdentity(
        defaultIdentityCache.current?.uid === defaultIdentity.uid
          ? defaultIdentityCache.current
          : defaultIdentity,
      );
    }
  }, [defaultIdentity, usingOtherLd]);

  useEffect(() => {
    if (
      usingOtherLd ||
      !defaultIdentity?.uid ||
      (hasDetails(defaultIdentity.details) && defaultIdentity.avatarUrl) ||
      verifiedDefault.current === defaultIdentity.uid
    ) {
      return;
    }
    let active = true;
    void withTimeout(saveLd({ data: { uid: defaultIdentity.uid } }), 2800)
      .then((result) => {
        if (active && !usingOtherLd) {
          verifiedDefault.current = defaultIdentity.uid;
          const verifiedIdentity = identityFromPlayer(result.player);
          defaultIdentityCache.current = verifiedIdentity;
          setIdentity(verifiedIdentity);
        }
        void qc.invalidateQueries({ queryKey: ["account"] });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [defaultIdentity, qc, saveLd, usingOtherLd]);

  useEffect(() => {
    if (!usingOtherLd) return;
    const clean = ld.replace(/\D/g, "");
    if (!/^\d{5,15}$/.test(clean)) {
      setIdentity(undefined);
      setCheckingLd(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      setCheckingLd(true);
      try {
        const result = await withTimeout(saveLd({ data: { uid: clean } }), 12000);
        if (active) {
          const verified = identityFromPlayer(result.player);
          setIdentity(verified);
          const saved: SavedLd = {
            id: verified.uid,
            uid: verified.uid,
            region: verified.region,
            nickname: verified.nickname,
            details: verified.details ?? {},
            ...(verified.avatarUrl ? { avatarUrl: verified.avatarUrl } : {}),
            context: "local",
            created_at: new Date().toISOString(),
          };
          setLocalSavedLds((current) => {
            const next = [saved, ...current.filter((item) => item.uid !== saved.uid)].slice(0, 12);
            if (savedLdStorageKey) window.localStorage.setItem(savedLdStorageKey, JSON.stringify(next));
            return next;
          });
          void qc.invalidateQueries({ queryKey: ["account"] });
        }
      } catch (error) {
        if (active) {
          setIdentity(undefined);
          toast.error(customerError(error, "No pudimos cargar ese jugador. Revisa el LD e inténtalo de nuevo."));
        }
      } finally {
        if (active) setCheckingLd(false);
      }
    }, 420);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [ld, qc, saveLd, savedLdStorageKey, usingOtherLd]);

  async function qty(productId: string, quantity: number) {
    const previous = qc.getQueryData<CartCache>(["account"]);
    qc.setQueryData<CartCache | undefined>(["account"], (current) => {
      if (!current) return current;
      return {
        ...current,
        cart:
          quantity === 0
            ? current.cart.filter((item) => item.product_id !== productId)
            : current.cart.map((item) =>
                item.product_id === productId ? { ...item, quantity } : item,
              ),
      };
    });
    setBusy(true);
    try {
      await change({ data: { product_id: productId, quantity } });
      void qc.invalidateQueries({ queryKey: ["account"] });
    } catch (error) {
      qc.setQueryData(["account"], previous);
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar el carrito");
    } finally {
      setBusy(false);
    }
  }

  async function checkout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!walletCoversOrder) {
      toast.error("Necesitas saldo suficiente en WALLET para cubrir el pedido completo.");
      return;
    }
    const parsed = checkoutSchema.safeParse({
      currency,
      ld,
      method: null,
      points: 0,
      key,
      use_real: true,
      use_promo: true,
      region,
      referral_code: useReferral ? (referral.linked_code ?? null) : null,
      use_referral: useReferral,
    });
    if (!identity || identity.uid !== ld.replace(/\D/g, "")) {
      toast.error("Espera a que aparezca la información verificada del jugador");
      return;
    }
    if (!parsed.success) {
      toast.error("Escribe un LD válido y revisa los datos del pedido");
      return;
    }
    setBusy(true);
    try {
      await create({ data: parsed.data });
      await nav({ to: "/compras" });
      toast.success("Pedido pagado con WALLET");
      await Promise.all(
        ["account", "points", "points-quote", "wallet", "finance"].map((keyName) =>
          qc.invalidateQueries({ queryKey: [keyName] }),
        ),
      );
    } catch (error) {
      toast.error(customerError(error, "No se pudo crear el pedido. Revisa tus datos e inténtalo de nuevo."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="store-page cart-page pb-28">
      <header className="cart-hero">
        <div className="cart-hero__status">
          <ShieldCheck aria-hidden="true" />
          <span>
            <strong>Compra segura</strong>
            <small>Validamos tu LD y tu comprobante antes de entregar.</small>
          </span>
        </div>
      </header>

      {!accountData.cart.length ? (
        <div className="cart-empty">
          <p>Tu carrito está vacío.</p>
          <Button asChild>
            <Link to="/">
              Volver al inicio
            </Link>
          </Button>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-main-column">
            <Step number="2" title="Tus productos">
              <div className="cart-items">
                {accountData.cart.map((item, index) => (
                  <article key={item.id} className="cart-item">
                    <img
                      src={item.products?.image_url || "/site-assets/f891988db8690dfd.png"}
                      alt=""
                      width="88"
                      height="88"
                    />
                    <div className="cart-item__content">
                      <div className="cart-item__headline">
                        <div>
                          <span className="cart-item__label">Producto digital</span>
                          <h3>{item.products?.name ?? "Producto no disponible"}</h3>
                        </div>
                        <strong>{money((prices[index] ?? 0) * item.quantity, currency)}</strong>
                      </div>
                      <p>{money(prices[index] ?? null, currency)} cada uno · Entrega rápida</p>
                      <div className="cart-quantity">
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          aria-label="Reducir cantidad"
                          disabled={busy}
                          onClick={() => void qty(item.product_id, item.quantity - 1)}
                        >
                          <Minus />
                        </Button>
                        <span>{item.quantity}</span>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          aria-label="Aumentar cantidad"
                          disabled={busy || item.quantity >= 99}
                          onClick={() => void qty(item.product_id, item.quantity + 1)}
                        >
                          <Plus />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label="Eliminar producto"
                          disabled={busy}
                          onClick={() => void qty(item.product_id, 0)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <div className="cart-subtotal">
                <span>Subtotal</span>
                <strong>{money(total, currency)}</strong>
              </div>
            </Step>

            <Step number="1" title="Datos de entrega">
              <div className="cart-delivery-switcher">
                <div>
                  <strong>{usingOtherLd ? "Usar otro LD" : "LD predeterminado"}</strong>
                  <span>
                    {usingOtherLd
                      ? "Consulta otro jugador y guárdalo para futuras compras."
                      : "Tu cuenta vinculada se selecciona automáticamente."}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (usingOtherLd) {
                      const linkedIdentity =
                        defaultIdentityCache.current?.uid === defaultIdentity?.uid
                          ? defaultIdentityCache.current
                          : defaultIdentity;
                      setUsingOtherLd(false);
                      setLd(linkedIdentity?.uid ?? "");
                      setIdentity(linkedIdentity);
                    } else {
                      setUsingOtherLd(true);
                      setLd("");
                      setIdentity(undefined);
                    }
                  }}
                >
                  {usingOtherLd ? "Volver al predeterminado" : "Usar otro LD"}
                </Button>
              </div>

              {!usingOtherLd && identity ? (
                <PlayerIdentityCard identity={identity} compact />
              ) : (
                <div className="cart-ld-lookup">
                  <label className="field-label">
                    LD / UID de Free Fire
                    <Input
                      aria-label="LD de Free Fire"
                      value={ld}
                      onChange={(event) => setLd(event.target.value.replace(/\D/g, ""))}
                      placeholder="Ej. 123456789"
                      required
                      inputMode="numeric"
                      pattern="[0-9]{5,15}"
                      maxLength={15}
                    />
                    <span className="field-help">
                      {checkingLd
                        ? "Consultando la información del jugador…"
                        : "La consulta empieza automáticamente al escribir un LD válido."}
                    </span>
                  </label>
                  {identity && <PlayerIdentityCard identity={identity} alternate compact />}
                </div>
              )}

              {savedLds.length > 0 && (
                <div className="saved-lds">
                  <div className="saved-lds__heading">
                    <div>
                      <span className="cart-item__label">Acceso rápido</span>
                      <h3>LDs guardados</h3>
                    </div>
                    <span>
                      {savedLds.length} guardado{savedLds.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="saved-lds__grid">
                    {savedLds.slice(0, 6).map((item) => (
                      <button
                        type="button"
                        key={item.uid}
                        className={`saved-ld ${identity?.uid === item.uid ? "saved-ld--active" : ""}`}
                        onClick={() => {
                          setUsingOtherLd(item.uid !== accountData.profile?.free_fire_id);
                          setLd(item.uid);
                          setIdentity({
                            uid: item.uid,
                            nickname: item.nickname,
                            region: item.region,
                            details: item.details,
                            ...(item.avatarUrl ? { avatarUrl: item.avatarUrl } : {}),
                          });
                        }}
                      >
                        <CircleUserRound aria-hidden="true" />
                        <span>
                          <strong>{item.nickname}</strong>
                          <small>
                            LD {item.uid} · {item.region.toUpperCase()}
                          </small>
                        </span>
                        <CheckCircle2 aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Step>

            <Step number="3" title="Descuentos y saldo">
              <div className="cart-options-grid">
                <div className="cart-option-card">
                  <div className="cart-option-card__title">
                    <Wallet aria-hidden="true" />
                    <h3>ANITRAX WALLET</h3>
                  </div>
                  {wallet ? (
                    <div className="space-y-2">
                      <p>Saldo aplicable a esta compra ({currency}): <strong>{money(wallet.recharged_balance + wallet.promotional_balance, currency)}</strong></p>
                      {nativeWallet && (
                        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                          <span>Saldo real MXN: <strong>{money(nativeWallet.MXN.recharged, "MXN")}</strong></span>
                          <span>Saldo real USD: <strong>{money(nativeWallet.USD.recharged, "USD")}</strong></span>
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground">Promocional en {currency}: {money(wallet.promotional_balance, currency)} · La moneda seleccionada define el precio del carrito.</p>
                      {quoteData && !walletCoversOrder && (
                        <p className="rounded-md border border-amber-300/60 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900" role="alert">
                          Saldo insuficiente en Wallet para cubrir este pedido en {currency}. Te faltan <strong>{money(wallet.due, currency)}</strong>. Recarga tu Wallet con Zelle para continuar.
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">Se aplicará automáticamente al confirmar la compra.</p>
                    </div>
                  ) : (
                    <p>Saldo disponible en Wallet ({currency}): pendiente de actualizar.</p>
                  )}
                  <Button asChild variant="link" size="sm" className="px-0">
                    <Link to="/wallet">Ver cartera</Link>
                  </Button>
                </div>
              </div>
              {referral.available && referral.linked_code && (
                <label className="cart-referral">
                  <input
                    type="checkbox"
                    checked={useReferral}
                    onChange={(event) => setUseReferral(event.target.checked)}
                  />
                  <span>
                    <strong>
                      <Users aria-hidden="true" /> Aplicar automáticamente el código {referral.linked_code}
                    </strong>
                    <small>{referral.linked_owner?.display_name ? `Dueño: ${referral.linked_owner.display_name}. ` : ""}Puedes quitarlo antes de crear el pedido.</small>
                  </span>
                </label>
              )}
            </Step>
          </div>

          <form className="cart-summary-column" onSubmit={checkout}>
            <Step title="Instrucciones de pago">
              <p className="cart-summary-intro">
                El carrito se paga únicamente con tu saldo disponible en ANITRAX WALLET.
              </p>
              {walletCoversOrder ? (
                <p className="cart-paid-message">
                  <CheckCircle2 aria-hidden="true" /> Tu saldo WALLET cubre el pedido completo.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Tu saldo WALLET no alcanza para cubrir este pedido. Recarga tu Wallet con Zelle y vuelve a intentarlo.</p>
              )}
            </Step>
            <section className="cart-total-card">
              <div>
                <span>Total estimado</span>
                <strong>{money(quoteData?.total ?? total, currency)}</strong>
              </div>
              {wallet && (
                <div className="cart-total-card__due">
                  <span>Saldo faltante en Wallet</span>
                  <strong>{money(wallet.due, currency)}</strong>
                </div>
              )}
              <p>
                Antes de confirmar revisamos el LD, los productos, el descuento y el saldo para que
                tu pedido llegue a la cuenta correcta.
              </p>
              <Button
                type="submit"
                className="w-full"
                size="lg"
                  disabled={
                    busy ||
                    !walletCoversOrder ||
                    total === null ||
                    !quoteData ||
                    Boolean(quoteError) ||
                    !identity
                  }
              >
                {busy
                  ? "Enviando…"
                  : "Pagar con WALLET"}
              </Button>
            </section>
          </form>
        </div>
      )}
    </main>
  );
}
