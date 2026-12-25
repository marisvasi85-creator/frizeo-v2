import "server-only";
import { cache } from "react";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getCurrentPlan } from "./getCurrentPlan";
import { phase1Enabled } from "./phase1";
import { decideEntitlement, resolveEntitlements, type DemoCapability, type DemoGrant } from "./entitlements";

export function phase4Enabled() {
  return phase1Enabled() && process.env.FRIZEO_3_PREMIUM_SUITE !== "false";
}

export const PREMIUM_LABELS: Record<DemoCapability, string> = {
  marketing_ai: "Marketing AI",
  assistant_ai: "Asistent AI",
  frizeo_email: "Frizeo Email",
  analytics: "Statistici avansate",
  automations: "Automatizări",
};

const QA_DAILY_LIMITS: Record<DemoCapability, number> = {
  marketing_ai: 50, assistant_ai: 25, frizeo_email: 100, analytics: 50, automations: 20,
};

export function premiumDailyLimit(capability: DemoCapability) {
  const configured = Number(process.env[`FRIZEO_3_PREMIUM_DAILY_${capability.toUpperCase()}`]);
  return Number.isInteger(configured) && configured > 0 && configured <= 10000
    ? configured : QA_DAILY_LIMITS[capability];
}

export const getPremiumAccess = cache(async (tenantId: string, capability: DemoCapability) => {
  const enabled = phase4Enabled();
  const now = Date.now();
  const plan = enabled ? await getCurrentPlan(tenantId) : null;
  const entitlement = resolveEntitlements(plan, enabled, now);
  let grant: DemoGrant | undefined;
  const wallet = ({assistant_ai:"assistant",frizeo_email:"email",marketing_ai:"marketing_ai"} as const)[capability as "assistant_ai"|"frizeo_email"|"marketing_ai"];
  let funded=false,temporary=false;
  if (enabled && entitlement.slug==="free") {
    const {data}=await supabaseAdmin.from("phase6_promotions").select("request_id").eq("tenant_id",tenantId)
      .eq("kind","pro").is("revoked_at",null).gt("expires_at",new Date(now).toISOString()).limit(1);
    temporary=!!data?.length;
    if (wallet) {
      const balances=await supabaseAdmin.rpc("frizeo3_credit_balance",{p_tenant:tenantId});
      funded=!!balances.data?.some((b:{wallet:string;available:number})=>b.wallet===wallet && b.available>0);
    }
  }
  if (enabled && plan && entitlement.slug === "free" && (capability==="analytics" || process.env.FRIZEO_3_FREE_PREMIUM_DEMO === "true")) {
    const { data } = await supabaseAdmin.from("frizeo3_demo_grants")
      .select("capability, starts_at, expires_at, quota, revoked_at").eq("tenant_id", tenantId)
      .eq("capability", capability).lte("starts_at", new Date(now).toISOString())
      .order("starts_at", { ascending: false }).limit(1).maybeSingle();
    grant = (data as DemoGrant | null) ?? undefined;
  }
  const decision = decideEntitlement(entitlement, capability, { demo: grant, now });
  return {
    ...decision,
    capability,
    enabled,
    metered: enabled && !!wallet && (funded || temporary || (decision.source==="subscription" && !!plan?.commercial_seats)),
    allowed: !enabled || decision.allowed || funded || temporary,
    demoStart: decision.source === "demo" ? grant?.starts_at ?? null : null,
  };
});

export type PremiumAccess = Awaited<ReturnType<typeof getPremiumAccess>>;
export type PremiumDenial = "premium_required" | "daily_limit" | "demo_exhausted" | "demo_inactive" | "duplicate" | "unavailable";

export async function consumePremiumAccess(tenantId: string, access: PremiumAccess, operationKey: string): Promise<
  { ok: true; recorded: boolean } | { ok: false; reason: PremiumDenial }
> {
  if (!access.allowed) return { ok: false, reason: "premium_required" };
  if (!access.enabled) return { ok: true, recorded: false };
  const key = access.demoStart ? `${access.demoStart}:${operationKey}` : operationKey;
  const { data, error } = await supabaseAdmin.rpc("frizeo3_premium_consume", {
    p_tenant: tenantId, p_capability: access.capability, p_key: key,
    p_daily_limit: premiumDailyLimit(access.capability), p_demo_start: access.demoStart,
  });
  if (error) console.error("[premium] consume failed", access.capability, error.code);
  if (!error && data === "allowed") return { ok: true, recorded: true };
  if (!error && ["daily_limit", "demo_exhausted", "demo_inactive", "duplicate"].includes(data)) {
    return { ok: false, reason: data as PremiumDenial };
  }
  return { ok: false, reason: "unavailable" };
}

export function premiumDenialMessage(capability: DemoCapability, reason: PremiumDenial) {
  if (reason === "premium_required") return `${PREMIUM_LABELS[capability]} necesită un plan premium sau un demo activ.`;
  if (reason === "demo_exhausted") return "Ai folosit toate operațiunile din accesul demonstrativ.";
  if (reason === "demo_inactive") return "Accesul demonstrativ a expirat sau a fost retras.";
  if (reason === "daily_limit") return "Ai atins limita zilnică de utilizare. Încearcă mâine.";
  if (reason === "duplicate") return "Operațiunea a fost deja preluată.";
  return "Accesul premium nu poate fi verificat momentan. Încearcă din nou.";
}

export function premiumDenialResponse(capability: DemoCapability, reason: PremiumDenial = "premium_required") {
  const status = reason === "premium_required" || reason === "demo_inactive" ? 403
    : reason === "duplicate" ? 409 : reason === "unavailable" ? 503 : 429;
  return NextResponse.json({ error: premiumDenialMessage(capability, reason), code: reason }, { status });
}
