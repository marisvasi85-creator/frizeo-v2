import assert from "node:assert/strict";
import test from "node:test";

const phase1 = await import("../lib/billing/phase1.ts");
const consumables = await import("../lib/billing/consumables/config.ts");

function productionEnv() {
  process.env.NODE_ENV = "production";
  process.env.VERCEL_ENV = "production";
  process.env.NEXT_PUBLIC_APP_URL = "https://www.frizeo.ro";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://shsompeyazrvswnjmlmw.supabase.co";
  process.env.FRIZEO_3_RELEASE = "true";
  process.env.FRIZEO_3_LOCAL = "";
  delete process.env.VERCEL_GIT_COMMIT_REF;
  delete process.env.NEXT_PUBLIC_VERCEL_ENV;
}

test("production release requires the production runtime, host, and database", () => {
  productionEnv();
  assert.equal(phase1.isProductionRelease(), true);
  assert.equal(phase1.phase1Enabled(), true);

  process.env.VERCEL_ENV = "preview";
  assert.equal(phase1.isProductionRelease(), false);
  assert.equal(phase1.phase1Enabled(), false);

  productionEnv();
  process.env.NEXT_PUBLIC_APP_URL = "https://frizeo-vercel-git-cursor-release.vercel.app";
  assert.equal(phase1.isProductionRelease(), false);

  productionEnv();
  process.env.VERCEL_ENV = "";
  process.env.NODE_ENV = "production";
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://shsompeyazrvswnjmlmw.supabase.co";
  assert.equal(phase1.isProductionRelease(), false);

  productionEnv();
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://fanxxytfuhnakfdzwssd.supabase.co";
  assert.equal(phase1.isProductionRelease(), false);

  productionEnv();
  assert.equal(consumables.consumablesEnabled(), false);
  assert.equal(consumables.monthlyCreditsEnabled(), true);

  productionEnv();
  process.env.FRIZEO_3_RELEASE = "";
  assert.equal(phase1.isProductionRelease(), false);
  assert.equal(consumables.monthlyCreditsEnabled(), false);

  process.env.NODE_ENV = "development";
  delete process.env.VERCEL_ENV;
  process.env.FRIZEO_3_RELEASE = "";
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
});
