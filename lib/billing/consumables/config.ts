import { isIsolatedStaging } from "../phase1";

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

// Explicit test fixtures. Each pack can be replaced by a configured Test Price.
export function topupPacks() {
  return WALLETS.map((wallet) => {
    const prefix = `FRIZEO_3_TOPUP_${wallet.toUpperCase()}`;
    return {
      sku: `${wallet}_test`,
      wallet,
      units: configuredInt(`${prefix}_UNITS`, 100, 1, 100000),
      amountMinor: configuredInt(`${prefix}_AMOUNT_MINOR`, 1000, 250, 1000000),
      testPrice: process.env[`${prefix}_STRIPE_PRICE`]?.trim() || null,
    };
  });
}

export function monthlyAllowances(slug: "pro" | "pro-plus" | "business") {
  const prefix = `FRIZEO_3_MONTHLY_${slug.toUpperCase().replace("-", "_")}`;
  const whatsAppTestQuota = { pro: 300, "pro-plus": 900, business: 1500 }[slug];
  return {
    whatsapp: configuredInt(`${prefix}_WHATSAPP`, whatsAppTestQuota, 0, 100000),
    sms: 0,
    marketing_ai: configuredInt(`${prefix}_MARKETING_AI`, 0, 0, 100000),
  } satisfies Record<Wallet, number>;
}
