import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

test("production release stays gated and keeps unvalidated modules off", () => {
  const phase1 = read("lib/billing/phase1.ts");
  const connect = read("lib/payments/testMode.ts");
  const marketplace = read("lib/marketplace/phase3.ts");
  const consumables = read("lib/billing/consumables/config.ts");
  const seats = read("lib/billing/seatBilling.ts");
  const sync = read("lib/billing/syncStripeSubscription.ts");
  const meta = read("lib/integrations/meta/publish/flags.ts");

  assert.match(phase1, /FRIZEO_3_RELEASE/);
  assert.match(phase1, /shsompeyazrvswnjmlmw/);
  assert.match(phase1, /isProductionRelease/);
  assert.match(phase1, /vercelEnv !== "production"/);
  assert.match(phase1, /www\.frizeo\.ro/);
  assert.match(phase1, /FRIZEO_3_LOCAL/);
  assert.match(phase1, /127\.0\.0\.1:54321/);
  assert.match(phase1, /isIsolatedLocal/);
  const ignore = read("scripts/vercel-skip-review-branches.sh");
  assert.match(ignore, /only main deploys automatically/);
  assert.match(connect, /isIsolatedStaging\(\)/);
  assert.match(connect, /connectEnabled\(\)[\s\S]*isIsolatedStaging\(\)/);
  assert.match(connect, /sk\|rk\)_test_/);
  assert.match(marketplace, /phase1Enabled\(\)/);
  assert.match(marketplace, /FRIZEO_3_MARKETPLACE/);
  assert.match(consumables, /isIsolatedStaging\(\)/);
  assert.match(consumables, /monthlyCreditsEnabled/);
  assert.match(consumables, /isProductionRelease\(\)/);
  const ledger = read("lib/billing/consumables/ledger.ts");
  assert.match(ledger, /monthlyCreditsEnabled\(\)/);
  assert.match(ledger, /assertMonthlyLedger/);
  const generate = read("app/api/marketing-ai/generate/route.ts");
  assert.match(generate, /monthlyCreditsEnabled\(\)/);
  const pricing = read("app/(marketing)/pricing/page.tsx");
  assert.match(pricing, /consumablesEnabled\(\)/);
  const grant = read("lib/billing/consumables/stripe.ts");
  assert.match(grant, /monthlyCreditsEnabled\(\)/);
  assert.match(grant, /expectedStripeLivemode\(\)/);
  assert.match(grant, /p_whatsapp:0/);
  assert.match(grant, /entitlement_catalog !== CURRENT_CATALOG/);
  assert.match(seats, /STRIPE_PRICE_PRO_BASE/);
  assert.match(seats, /STRIPE_PRICE_EXTRA_BARBER/);
  assert.match(seats, /price_1UqUMoCbCZEPbUud517FSduJ/);
  assert.match(seats, /Oferta anterioară se păstrează/);
  assert.match(seats, /entitlement_catalog !== CURRENT_CATALOG/);
  assert.match(sync, /Evenimentele Stripe Test nu sunt acceptate pe producție/);
  assert.match(meta, /input\.production \|\| !input\.hostIsStaging/);
  const sentry = read("next.config.ts");
  assert.match(sentry, /SENTRY_UPLOAD/);
  assert.match(sentry, /create: sentrySourceMapsEnabled/);
  assert.match(sentry, /delete process\.env\.SENTRY_AUTH_TOKEN/);
  assert.match(sentry, /authToken: sentrySourceMapsEnabled \? sentryAuthToken : ""/);
});

test("legacy catalog backfill stays in the entitlements migration", () => {
  const sql = read("supabase/migrations/20261219051410_frizeo_3_entitlements.sql");
  assert.match(sql, /legacy_v1/);
  assert.match(sql, /p\.slug = 'free' then 'frizeo_3_v1' else 'legacy_v1'/);
});
