// @vitest-environment node
import postgres from "postgres";
import { adminClient, qaAccount, qaSession } from "./qa-account";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const url = process.env["SUPABASE_DB_URL"];
const db = url ? postgres(url, { max: 1, prepare: false, onnotice: () => {} }) : null;
const admin = adminClient();
type Sql = postgres.TransactionSql;
type Client = Awaited<ReturnType<typeof qaSession>>;
let uid = "";
let client: Client;
let cid = "";
let config = {
  recharge_min: 50,
  recharge_max: 5000,
  promo_max_percent: 50,
  promo_first: true,
  max_pending_requests: 3,
};
let seq = 0;
const newKey = () => `prueba-wallet-${Date.now()}-${++seq}`;
const rollback = new Error("rollback");

/*
 * sandbox_exec no tiene EXECUTE sobre funciones públicas ni UPDATE sobre tablas.
 * Las funciones expuestas se ejercitan con una sesión real de cliente; las reglas
 * internas se comprueban con filas temporales y ROLLBACK, sin ampliar permisos ni
 * dejar movimientos financieros permanentes.
 */
async function inRollback(run: (sql: Sql) => Promise<void>) {
  try {
    await db!.begin(async (sql) => {
      await sql`SELECT set_config('request.jwt.claims', ${JSON.stringify({ sub: uid, role: "authenticated" })}, true)`;
      await sql`INSERT INTO public.user_roles(user_id,role) VALUES(${uid},'admin') ON CONFLICT DO NOTHING`;
      await run(sql);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  }
}

const fails = (sql: Sql, run: (s: Sql) => Promise<unknown>) =>
  expect(sql.savepoint((s) => run(s as unknown as Sql)));

async function balance(sql: Sql, bucket: string) {
  const [row] = await sql`SELECT coalesce(sum(m.amount_delta),0) AS value
    FROM public.finance_wallet_movements m
    JOIN public.finance_wallet_accounts a ON a.id=m.account_id
    WHERE a.customer_id=${cid} AND a.currency='MXN' AND a.bucket=${bucket}`;
  return Number(row!["value"]);
}

async function entry(
  sql: Sql,
  bucket: string,
  amount: number,
  operationType = "manual_adjustment",
  orderId: string | null = null,
  key = newKey(),
) {
  await sql`INSERT INTO public.finance_wallet_accounts(customer_id,currency,bucket)
    VALUES(${cid},'MXN',${bucket}) ON CONFLICT (customer_id,currency,bucket) DO NOTHING`;
  const [account] = await sql`SELECT id FROM public.finance_wallet_accounts
    WHERE customer_id=${cid} AND currency='MXN' AND bucket=${bucket}`;
  const [operation] = await sql`INSERT INTO public.finance_operations
      (customer_id,module,idempotency_key,operation_type,status,actor_id,reason,order_id)
    VALUES(${cid},'wallet',${key},${operationType},'completed',${uid},'Movimiento temporal de prueba',${orderId}) RETURNING id`;
  const operationId = String(operation!["id"]);
  const [movement] =
    await sql`INSERT INTO public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta)
    VALUES(${cid},${String(account!["id"])},${operationId},${amount}) RETURNING id`;
  return { accountId: String(account!["id"]), operationId, movementId: String(movement!["id"]) };
}

async function order(sql: Sql) {
  const [row] = await sql`INSERT INTO public.orders
      (user_id,total,currency,payment_method,free_fire_id,payment_instructions,status)
    VALUES(${uid},100,'MXN','ANITRAX WALLET','123456789','','Pago confirmado') RETURNING id`;
  return String(row!["id"]);
}

afterAll(async () => {
  if (db) await db.end();
});

describe.skipIf(!db || !admin)("WALLET — reglas y seguridad sin permisos adicionales", () => {
  beforeAll(async () => {
    uid = await qaAccount();
    client = await qaSession();
    const [customer] = await db!`SELECT id FROM public.finance_customers WHERE profile_id=${uid}`;
    cid = String(customer!["id"]);
    const [module] =
      await db!`SELECT config FROM public.finance_modules WHERE code='wallet' AND enabled`;
    config = module!["config"] as typeof config;
  }, 30000);

  it("mantiene las reglas confirmadas: recargas de 50 a 5,000 MXN, promocional hasta 50 % y primero", async () => {
    expect(config).toEqual({
      recharge_min: 50,
      recharge_max: 5000,
      promo_max_percent: 50,
      promo_first: true,
      max_pending_requests: 3,
    });
  });

  it("mantiene los cuatro métodos desactivados mientras no tengan datos reales", async () => {
    const methods = await db!`SELECT active FROM public.payment_methods ORDER BY slug`;
    expect(methods).toHaveLength(4);
    expect(methods.every((method) => method["active"] === false)).toBe(true);
  });

  it("rechaza recargas por debajo de 50 y por encima de 5,000 MXN sin crear solicitudes", async () => {
    for (const amount of [49.99, 5000.01]) {
      const result = await client.rpc("wallet_request_recharge", {
        _amount: amount,
        _method: crypto.randomUUID(),
        _reference: "REF-PRUEBA",
        _receipt: `${uid}/wallet/${newKey()}/comprobante.png`,
        _key: newKey(),
      });
      expect(result.error?.message).toMatch(/entre 50 y 5000/);
      expect(result.data).toBeNull();
    }
  });

  it("rechaza un método inactivo incluso con importe y referencia válidos", async () => {
    const suffix = crypto.randomUUID();
    const inserted = await admin!
      .from("payment_methods")
      .insert({
        name: "Método temporal de prueba",
        slug: `prueba-${suffix}`,
        active: false,
        instructions: "Instrucciones temporales",
        receiving_details: "Datos temporales",
        message: "",
      })
      .select("id")
      .single();
    expect(inserted.error).toBeNull();
    if (!inserted.data) throw new Error("No se pudo crear el método temporal");
    try {
      const result = await client.rpc("wallet_request_recharge", {
        _amount: 200,
        _method: inserted.data.id,
        _reference: "REF-PRUEBA",
        _receipt: `${uid}/wallet/${newKey()}/comprobante.png`,
        _key: newKey(),
      });
      expect(result.error?.message).toMatch(/Método de pago no disponible/);
      expect(result.data).toBeNull();
    } finally {
      await admin!.from("payment_methods").delete().eq("id", inserted.data.id);
    }
  });

  it("separa el saldo real del promocional y calcula sus importes exactos", () =>
    inRollback(async (sql) => {
      await entry(sql, "recharged", 200);
      await entry(sql, "promotional", 50, "reward");
      expect(await balance(sql, "recharged")).toBe(200);
      expect(await balance(sql, "promotional")).toBe(50);
    }));

  it("nunca permite que un movimiento deje el saldo en negativo", () =>
    inRollback(async (sql) => {
      await entry(sql, "recharged", 40);
      await fails(sql, (s) => entry(s, "recharged", -40.01)).rejects.toMatchObject({
        code: "23514",
      });
      expect(await balance(sql, "recharged")).toBe(40);
    }));

  it("rechaza importes con más de dos decimales antes de crear una solicitud", async () => {
    const key = newKey();
    const result = await client.rpc("wallet_request_recharge", {
      _amount: 50.001,
      _method: crypto.randomUUID(),
      _reference: "REF-PRUEBA",
      _receipt: `${uid}/wallet/${key}/comprobante.png`,
      _key: key,
    });
    expect(result.error?.message).toMatch(/entre 50 y 5000/);
    expect(result.data).toBeNull();
  });

  it("impide duplicar una operación y un movimiento con la misma clave", () =>
    inRollback(async (sql) => {
      const key = newKey();
      const first = await entry(sql, "recharged", 100, "manual_adjustment", null, key);
      await fails(sql, (s) =>
        entry(s, "recharged", 100, "manual_adjustment", null, key),
      ).rejects.toMatchObject({ code: "23505" });
      await fails(
        sql,
        (
          s,
        ) => s`INSERT INTO public.finance_wallet_movements(customer_id,account_id,operation_id,amount_delta)
      VALUES(${cid},${first.accountId},${first.operationId},1)`,
      ).rejects.toMatchObject({ code: "23505" });
      expect(await balance(sql, "recharged")).toBe(100);
    }));

  it("impide duplicar la clave de una solicitud de recarga", () =>
    inRollback(async (sql) => {
      const key = `recharge:${newKey()}`;
      const request =
        () => sql`INSERT INTO public.finance_requests(customer_id,module,request_type,idempotency_key,status,details)
      VALUES(${cid},'wallet','recharge',${key},'pending',${sql.json({ amount: 200, currency: "MXN", method_name: "Prueba", reference: "REF-PRUEBA", receipt_path: `${uid}/wallet/prueba/comprobante.png` })})`;
      await request();
      await fails(sql, request).rejects.toMatchObject({ code: "23505" });
      const rows =
        await sql`SELECT id FROM public.finance_requests WHERE customer_id=${cid} AND idempotency_key=${key}`;
      expect(rows).toHaveLength(1);
    }));

  it("al cancelar devuelve cada importe a su mismo saldo y una repetición no duplica la devolución", () =>
    inRollback(async (sql) => {
      const orderId = await order(sql);
      await entry(sql, "promotional", 30, "reward");
      await entry(sql, "recharged", 200);
      await entry(sql, "promotional", -30, "purchase", orderId);
      await entry(sql, "recharged", -70, "purchase", orderId);
      const cancel = () =>
        sql`INSERT INTO public.order_events(order_id,actor_id,status) VALUES(${orderId},${uid},'Cancelado')`;
      await cancel();
      await cancel();
      expect(await balance(sql, "promotional")).toBe(30);
      expect(await balance(sql, "recharged")).toBe(200);
      const refunds =
        await sql`SELECT amount_delta FROM public.finance_wallet_movements WHERE customer_id=${cid} AND operation_id IN
      (SELECT id FROM public.finance_operations WHERE customer_id=${cid} AND operation_type='purchase_refund' AND order_id=${orderId})`;
      expect(refunds.map((row) => Number(row["amount_delta"])).sort((a, b) => a - b)).toEqual([
        30, 70,
      ]);
    }));

  it("impide continuar un pedido cuyo saldo ya fue devuelto", () =>
    inRollback(async (sql) => {
      const orderId = await order(sql);
      await entry(sql, "recharged", 100);
      await entry(sql, "recharged", -100, "purchase", orderId);
      await sql`INSERT INTO public.order_events(order_id,actor_id,status) VALUES(${orderId},${uid},'Cancelado')`;
      await fails(
        sql,
        (s) =>
          s`INSERT INTO public.order_events(order_id,actor_id,status) VALUES(${orderId},${uid},'Pago confirmado')`,
      ).rejects.toThrow(/ya fue devuelto/);
    }));

  it("registra auditoría de los movimientos y conserva el bloqueo contra modificaciones y borrados", () =>
    inRollback(async (sql) => {
      const movement = await entry(sql, "recharged", 200, "recharge");
      const [audit] = await sql`SELECT action,record_id FROM public.finance_audit_log
      WHERE table_name='finance_wallet_movements' AND record_id=${movement.movementId}`;
      expect(audit).toMatchObject({ action: "INSERT", record_id: movement.movementId });
      const [trigger] = await sql`SELECT pg_get_triggerdef(oid) AS definition FROM pg_trigger
      WHERE tgrelid='public.finance_wallet_movements'::regclass AND tgname='finance_immutable' AND NOT tgisinternal`;
      expect(String(trigger!["definition"])).toContain("BEFORE DELETE OR UPDATE");
      expect(String(trigger!["definition"])).toContain("finance_prevent_rewrite()");
    }));

  it("mantiene PAY y TRUST bloqueados por la regla de módulos", async () => {
    const [constraint] = await db!`SELECT pg_get_constraintdef(oid) AS definition FROM pg_constraint
      WHERE conrelid='public.finance_modules'::regclass AND conname='finance_inactive_others'`;
    expect(String(constraint!["definition"])).toContain("ARRAY['points'::text, 'wallet'::text]");
    expect(String(constraint!["definition"])).toContain("(enabled = false)");
    const modules =
      await db!`SELECT code,enabled FROM public.finance_modules WHERE code IN ('pay','trust') ORDER BY code`;
    expect(modules.map((module) => [module["code"], module["enabled"]])).toEqual([
      ["pay", false],
      ["trust", false],
    ]);
  });

  it("un cliente no puede ajustar saldos, revisar recargas, guardar reglas ni ver el panel administrativo", async () => {
    const adjust = await client.rpc("wallet_adjust", {
      _customer: cid,
      _bucket: "recharged",
      _delta: 100,
      _kind: "manual_adjustment",
      _reason: "regalo",
      _key: newKey(),
    });
    const review = await client.rpc("wallet_review_recharge", {
      _request: crypto.randomUUID(),
      _approve: true,
      _resolution: "",
    });
    const save = await client.rpc("wallet_save_config", { _config: config });
    const panel = await client.rpc("wallet_admin_overview");
    for (const result of [adjust, review, save, panel])
      expect(result.error?.message).toMatch(/administrativo/);
  });

  it("no expone la escritura interna ni permite insertar carteras desde el navegador", async () => {
    const internal = await client.rpc(
      "wallet_write" as never,
      {
        _customer: cid,
        _currency: "MXN",
        _bucket: "recharged",
        _delta: 100,
        _type: "recharge",
        _key: newKey(),
        _reason: "intento",
        _actor: uid,
      } as never,
    );
    expect(internal.error).not.toBeNull();
    const account = await client
      .from("finance_wallet_accounts")
      .insert({ customer_id: cid, currency: "MXN", bucket: "recharged" });
    expect(account.error).not.toBeNull();
  });

  it("la cotización usa primero el promocional, respeta el 50 % y deja el resto por pagar", async () => {
    await client.from("cart_items").delete().eq("user_id", uid);
    const product = await client
      .from("products")
      .select("id")
      .eq("active", true)
      .eq("available", true)
      .limit(1)
      .single();
    expect(product.error).toBeNull();
    if (!product.data) throw new Error("Falta producto de prueba");
    const added = await client
      .from("cart_items")
      .insert({ user_id: uid, product_id: product.data.id, quantity: 1 });
    expect(added.error).toBeNull();
    try {
      const result = await client.rpc("wallet_quote", {
        _currency: "MXN",
        _points: 0,
        _use_real: true,
        _use_promo: true,
      });
      expect(result.error).toBeNull();
      const quote = result.data as {
        total: number;
        wallet: {
          active: boolean;
          recharged_balance: number;
          promotional_balance: number;
          recharged: number;
          promotional: number;
          due: number;
          promo_max_percent: number;
        };
      };
      const wallet = quote.wallet;
      const expectedPromo = Math.min(
        wallet.promotional_balance,
        Math.round(quote.total * 0.5 * 100) / 100,
        quote.total,
      );
      const expectedReal = Math.min(wallet.recharged_balance, quote.total - expectedPromo);
      expect(quote.total).toBeGreaterThan(0);
      expect(wallet.active).toBe(true);
      expect(wallet.promo_max_percent).toBe(50);
      expect(wallet.promotional).toBeCloseTo(expectedPromo, 2);
      expect(wallet.recharged).toBeCloseTo(expectedReal, 2);
      expect(wallet.due).toBeCloseTo(quote.total - expectedPromo - expectedReal, 2);
    } finally {
      await client.from("cart_items").delete().eq("user_id", uid);
    }
  });

  it("el cliente solo recibe su propia cartera, solicitudes y movimientos", async () => {
    const result = await client.rpc("wallet_overview");
    expect(result.error).toBeNull();
    const overview = result.data as {
      customer_id: string;
      enabled: boolean;
      recharged: number;
      promotional: number;
      requests: unknown[];
      movements: unknown[];
    };
    expect(overview.customer_id).toBe(cid);
    expect(overview.enabled).toBe(true);
    expect(overview.recharged).toBeGreaterThanOrEqual(0);
    expect(overview.promotional).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(overview.requests)).toBe(true);
    expect(Array.isArray(overview.movements)).toBe(true);
  });
});
