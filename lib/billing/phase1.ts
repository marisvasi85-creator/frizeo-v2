import { isStaging } from "@/lib/app/environment";
import { OFFER } from "./catalog";

// Require the staging database as well as a staging deployment. This is the
// same project used by the existing isolated staging integrations.
export function isIsolatedStaging(): boolean {
  if (!isStaging()) return false;
  try {
    const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    return url.origin === "https://fanxxytfuhnakfdzwssd.supabase.co";
  } catch {
    return false;
  }
}

export function phase1Enabled(): boolean {
  return isIsolatedStaging() && process.env.FRIZEO_3_ENTITLEMENTS_V1 !== "false";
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
