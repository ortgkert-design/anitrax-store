<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Imported website
- Keep captured page and overlay JSX in their route files and source CSS/assets separate, so repairs preserve the observed structure and cascade.
- Keep same-site destinations on the preview origin and preserve query parameters; account-only entry paths redirect to the captured public sign-in screen, not a fabricated private page.
- Imported account forms are presentation-only until real account services are connected; prevent native form submissions so passwords never reach URL query strings.

## Commerce architecture
- Enforce maintenance in global server-function middleware and restrictive database policies; only compiler-identified status reads bypass it so hiding navigation cannot bypass access control.
- Run database test files sequentially because maintenance security tests temporarily change the shared store state and must restore it before other commerce tests.
- Read public catalog through a publishable-key server function; scope private account reads through authenticated functions and owner RLS.
- Compute checkout totals and snapshot LD, product prices and payment instructions in a database transaction; never trust a client total.
- Keep administrator roles separate and assign the designated owner only after email confirmation; user metadata never grants privileges.
- Use private storage with public product-image read policies and owner/admin-only receipt policies; signed receipt links expire quickly.
- Keep FINANCE in its own read-only authenticated module with additive public.finance_* tables linked to profiles and orders; disabled database guards prevent premature financial activation.
- Financial writes must use future admin-validated transactional functions, scoped idempotency keys and append-only movements/audit; never grant browser writes or overwrite balances, because retries and mutable ledgers corrupt financial history.
- Finance integration tests create their own temporary auth profile and roll back all financial inserts; inspect inaccessible privileged triggers without widening test-role grants, to preserve immutable audit history and production permissions.
- Register the project-owned bearer attacher in start.ts because the generated attacher was absent after source restoration; preserve CSRF middleware and server token validation.
- Capture password recovery state before the auth SDK consumes URL fragments; keep the reset page public and use recovery-session password updates only.
- Database tests reuse the fixed account in src/test/qa-account.ts; accounts with finance history cannot be deleted because the ledger is immutable.
- Sign-up is email/password only with auto-confirm on; name, username, LD, phone and referral code travel in signUp metadata and create_customer copies them into profiles.
- A remix arrives with empty tables and no auth.users triggers: reseed settings, categories, payment methods and finance_modules, and reattach create_customer, points_signup_referral and assign_owner; the public catalog read must tolerate a missing settings row so an empty database never blanks the shop.
- Test database clients use prepare:false, because the pooled connection drops prepared statements between transactions.
