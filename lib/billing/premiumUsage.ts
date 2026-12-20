import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { phase4Enabled } from "./premium";
import type { DemoCapability } from "./entitlements";

export type ProviderUsage = {
  provider: string;
  model: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  outcome: "success" | "failed" | "uncertain" | "simulated";
  units?: number;
};

type UsageRate = { currency: string; inputPerMillionMinor?: number; outputPerMillionMinor?: number;
  unitMinor?: number; source: string; effectiveFrom: string };

function costFor(usage: ProviderUsage) {
  if (usage.provider === "local" || usage.outcome === "simulated") {
    return { minor: 0, currency: "RON", source: "local" };
  }
  let rate: UsageRate | undefined;
  try {
    const catalog = JSON.parse(process.env.FRIZEO_3_PREMIUM_RATES_JSON || "{}") as Record<string, UsageRate>;
    rate = catalog[usage.model ? `${usage.provider}/${usage.model}` : usage.provider];
  } catch {
    return null;
  }
  if (!rate || !/^[A-Z]{3}$/.test(rate.currency) || !/^https:\/\//.test(rate.source) ||
      !Number.isFinite(Date.parse(rate.effectiveFrom)) || Date.parse(rate.effectiveFrom) > Date.now()) return null;
  let amount = NaN;
  if (usage.inputTokens != null && usage.outputTokens != null &&
      Number.isFinite(rate.inputPerMillionMinor) && Number.isFinite(rate.outputPerMillionMinor) &&
      rate.inputPerMillionMinor! >= 0 && rate.outputPerMillionMinor! >= 0) {
    amount = (usage.inputTokens * rate.inputPerMillionMinor! + usage.outputTokens * rate.outputPerMillionMinor!) / 1_000_000;
  } else if (usage.outcome === "success" && Number.isFinite(rate.unitMinor) && rate.unitMinor! >= 0) {
    amount = (usage.units ?? 1) * rate.unitMinor!;
  }
  return Number.isFinite(amount) && amount >= 0 && amount <= 1_000_000_000
    ? { minor: Number(amount.toFixed(8)), currency: rate.currency, source: `${rate.effectiveFrom} ${rate.source}` }
    : null;
}

export async function recordPremiumUsage(input: ProviderUsage & {
  tenantId: string;
  userId?: string | null;
  capability: DemoCapability;
  key: string;
  credits?: number;
}) {
  if (!phase4Enabled()) return;
  const cost = costFor(input);
  const { error } = await supabaseAdmin.from("usage_ledger").upsert({
    tenant_id: input.tenantId, user_id: input.userId ?? null, feature: input.capability,
    provider: input.provider, model: input.model, units: input.units ?? 1,
    input_tokens: input.inputTokens ?? null, output_tokens: input.outputTokens ?? null,
    credits_used: input.credits ?? 0, estimated_cost_minor: Math.round(cost?.minor ?? 0),
    currency: cost?.currency ?? "UNK", phase4_cost_minor: cost?.minor ?? null, cost_source: cost?.source ?? null,
    phase4_key: `${input.capability}:${input.key}`, provider_outcome: input.outcome,
  }, { onConflict: "tenant_id,phase4_key", ignoreDuplicates: true });
  if (error) console.error("[premium] usage attribution failed", input.capability, error.code);
}
