import { isDevelopment, isPreview, isProduction, isStaging } from "@/lib/app/environment";
import { OFFER } from "./catalog";

const STAGING_SUPABASE_ORIGIN = "https://fanxxytfuhnakfdzwssd.supabase.co";
const PRODUCTION_SUPABASE_ORIGIN = "https://shsompeyazrvswnjmlmw.supabase.co";
const LOCAL_SUPABASE_ORIGINS = new Set([
  "http://127.0.0.1:54321",
  "http://localhost:54321",
]);

function supabaseOrigin(): string | null {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return null;
  }
}

// Require the staging database as well as a staging deployment. This is the
// same project used by the existing isolated staging integrations.
export function isIsolatedStaging(): boolean {
  if (!isStaging()) return false;
  return supabaseOrigin() === STAGING_SUPABASE_ORIGIN;
}

// Local Frizeo 3.0 runs only on a developer machine, against local Supabase,
// and only when FRIZEO_3_LOCAL=true. Production and staging databases never qualify.
export function isIsolatedLocal(): boolean {
  if (process.env.FRIZEO_3_LOCAL?.trim() !== "true") return false;
  if (!isDevelopment() || isStaging() || isPreview() || isProduction()) return false;
  const origin = supabaseOrigin();
  return origin !== null && LOCAL_SUPABASE_ORIGINS.has(origin);
}

export function usesSandboxBilling(): boolean {
  return isIsolatedStaging() || isIsolatedLocal();
}

// Sandbox accepts only Test Mode. Production release accepts only Live.
// Any other runtime returns null so billing stays fail-closed.
export function expectedStripeLivemode(): boolean | null {
  if (usesSandboxBilling()) return false;
  if (isProductionRelease()) return true;
  return null;
}

function productionHostnameConfigured(): boolean {
  const raw = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.VERCEL_URL ||
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    ""
  ).trim();
  if (!raw) return false;
  try {
    const host = new URL(raw.includes("://") ? raw : `https://${raw}`).hostname.toLowerCase();
    return host === "www.frizeo.ro" || host === "frizeo.ro";
  } catch {
    return false;
  }
}

// Launch is possible only on the real Production runtime: Vercel production,
// the production hostname, and the Production database. Preview, staging,
// and every local process stay on the current catalog even if the flag is set.
export function isProductionRelease(): boolean {
  if (process.env.FRIZEO_3_RELEASE?.trim() !== "true") return false;
  const vercelEnv = (process.env.VERCEL_ENV || process.env.NEXT_PUBLIC_VERCEL_ENV || "").trim();
  if (vercelEnv !== "production") return false;
  if (!isProduction() || isStaging() || isPreview() || isDevelopment()) return false;
  if (isIsolatedStaging() || isIsolatedLocal()) return false;
  if (!productionHostnameConfigured()) return false;
  return supabaseOrigin() === PRODUCTION_SUPABASE_ORIGIN;
}

export function phase1Enabled(): boolean {
  return (
    (isIsolatedStaging() || isIsolatedLocal() || isProductionRelease()) &&
    process.env.FRIZEO_3_ENTITLEMENTS_V1 !== "false"
  );
}

export function freeBookingEnabled(): boolean {
  return phase1Enabled() && process.env.FRIZEO_3_FREE_BOOKING !== "false";
}

export function showProvisionalBusiness(): boolean {
  return phase1Enabled() && process.env.FRIZEO_3_PREVIEW_BUSINESS !== "false";
}

export function provisionalBusinessPrice(): number {
  const amount = Number(process.env.FRIZEO_3_BUSINESS_PRICE_LEI);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : OFFER.business.price;
}
