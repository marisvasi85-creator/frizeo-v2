import { isStaging } from "@/lib/app/environment";
import { OFFER } from "./catalog";

const STAGING_SUPABASE_ORIGIN = "https://fanxxytfuhnakfdzwssd.supabase.co";
const PRODUCTION_SUPABASE_ORIGIN = "https://shsompeyazrvswnjmlmw.supabase.co";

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

// Production stays on the current catalog until the owner sets the release
// flag after approving launch. The flag alone is not enough: the database
// must be Production, and a staging database never qualifies.
export function isProductionRelease(): boolean {
  if (process.env.FRIZEO_3_RELEASE?.trim() !== "true") return false;
  if (isStaging() || isIsolatedStaging()) return false;
  return supabaseOrigin() === PRODUCTION_SUPABASE_ORIGIN;
}

export function phase1Enabled(): boolean {
  return (
    (isIsolatedStaging() || isProductionRelease()) &&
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
