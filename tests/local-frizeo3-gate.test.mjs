import assert from "node:assert/strict";
import test from "node:test";

const phase1 = await import("../lib/billing/phase1.ts");

function resetEnv() {
  process.env.NODE_ENV = "development";
  delete process.env.VERCEL_ENV;
  delete process.env.NEXT_PUBLIC_VERCEL_ENV;
  delete process.env.VERCEL_GIT_COMMIT_REF;
  process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
  process.env.FRIZEO_3_RELEASE = "";
  process.env.FRIZEO_3_ENTITLEMENTS_V1 = "";
}

test("local Frizeo 3.0 requires the local flag and local Supabase", () => {
  resetEnv();
  process.env.FRIZEO_3_LOCAL = "true";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
  assert.equal(phase1.isIsolatedLocal(), true);
  assert.equal(phase1.phase1Enabled(), true);
  assert.equal(phase1.isProductionRelease(), false);
  assert.equal(phase1.expectedStripeLivemode(), false);

  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://shsompeyazrvswnjmlmw.supabase.co";
  assert.equal(phase1.isIsolatedLocal(), false);
  assert.equal(phase1.phase1Enabled(), false);

  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://fanxxytfuhnakfdzwssd.supabase.co";
  assert.equal(phase1.isIsolatedLocal(), false);
  assert.equal(phase1.phase1Enabled(), false);

  process.env.FRIZEO_3_LOCAL = "";
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost:54321";
  assert.equal(phase1.isIsolatedLocal(), false);
  assert.equal(phase1.phase1Enabled(), false);
});
