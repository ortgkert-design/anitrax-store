import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual, createHash } from "node:crypto";
import { syncProviderStock } from "@/lib/provider-stock.server";

function isAuthorized(request: Request) {
  const secret = process.env["CRON_SECRET"]?.trim() || process.env["LOVABLE_CRON_SECRET"]?.trim();
  if (!secret) return false;
  const match = /^Bearer ([^\s,]+)$/.exec(request.headers.get("authorization") ?? "");
  if (!match?.[1]) return false;
  return timingSafeEqual(createHash("sha256").update(match[1]).digest(), createHash("sha256").update(secret).digest());
}

export const Route = createFileRoute("/api/cron/provider-stock")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthorized(request)) return new Response("Unauthorized", { status: 401 });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const summary = await syncProviderStock(supabaseAdmin, { force: true });
          return Response.json({ ok: true, summary, synced_at: new Date().toISOString() });
        } catch (error) {
          console.error("[PROVIDER STOCK] sync failed", error);
          return Response.json({ ok: false, error: "provider_stock_sync_failed" }, { status: 500 });
        }
      },
      POST: async ({ request }) => {
        if (!isAuthorized(request)) return new Response("Unauthorized", { status: 401 });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const summary = await syncProviderStock(supabaseAdmin, { force: true });
          return Response.json({ ok: true, summary, synced_at: new Date().toISOString() });
        } catch (error) {
          console.error("[PROVIDER STOCK] sync failed", error);
          return Response.json({ ok: false, error: "provider_stock_sync_failed" }, { status: 500 });
        }
      },
    },
  },
});
