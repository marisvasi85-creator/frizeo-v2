import { commercial } from "../commercial";
import { isIsolatedStaging, isProductionRelease, phase1Enabled, usesSandboxBilling } from "../phase1";

export const WALLETS = ["whatsapp", "sms", "marketing_ai"] as const;
export type Wallet = (typeof WALLETS)[number];

export const WALLET_LABELS: Record<Wallet, string> = {
  whatsapp: "WhatsApp tranzacțional",
  sms: "SMS",
  marketing_ai: "Marketing AI",
};

export function isWallet(value: unknown): value is Wallet {
  return WALLETS.some((wallet) => wallet === value);
}

export function consumablesEnabled() {
  return isIsolatedStaging() && process.env.FRIZEO_3_CONSUMABLES !== "false";
}

// Monthly catalog quotas are separate from top-up packs and WhatsApp.
export function monthlyCreditsEnabled() {
  return phase1Enabled() && (usesSandboxBilling() || isProductionRelease()) &&
    process.env.FRIZEO_3_CONSUMABLES !== "false";
}

export function stripeTestConfigured() {
  return /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? "");
}

export function marketingAIUsesCredits() {
  return consumablesEnabled() && process.env.FRIZEO_3_MARKETING_AI_CREDITS === "true";
}

function configuredInt(key: string, fallback: number, min: number, max: number) {
  const raw = process.env[key]?.trim();
  const value = Number(raw);
  return raw && Number.isSafeInteger(value) && value >= min && value <= max ? value : fallback;
}

export function topupPacks() {
  return WALLETS.filter(wallet=>wallet!=="whatsapp").flatMap(wallet => commercial.packs[wallet].map(([units, lei]) => ({
    sku: commercial.version + "_" + wallet + "_" + units,
    wallet, units, amountMinor: lei * 100,
    testPrice: process.env["FRIZEO_3_TOPUP_" + wallet.toUpperCase() + "_" + units + "_STRIPE_PRICE"]?.trim() || null,
  })));
}

export function monthlyAllowances(slug: "pro" | "pro-plus" | "business") {
  const prefix = `FRIZEO_3_MONTHLY_${slug.toUpperCase().replace("-", "_")}`;
  return {
    whatsapp: 0,
    sms: 0,
    marketing_ai: configuredInt(`${prefix}_MARKETING_AI`, 0, 0, 100000),
  } satisfies Record<Wallet, number>;
}
