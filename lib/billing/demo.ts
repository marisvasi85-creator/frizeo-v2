import { supabaseAdmin } from "@/lib/supabase/admin";
import { getCurrentPlan } from "./getCurrentPlan";
import { phase1Enabled } from "./phase1";
import { decideEntitlement, resolveEntitlements, type DemoGrant } from "./entitlements";

export async function getActiveDemoEntitlements(tenantId: string) {
  if (!phase1Enabled()) return [];
  const plan = await getCurrentPlan(tenantId);
  if (!plan) return [];
  const now = Date.now();
  const resolved = resolveEntitlements(plan, true, now);
  if (resolved.slug !== "free") return [];

  const { data, error } = await supabaseAdmin.from("frizeo3_demo_grants")
    .select("capability, starts_at, expires_at, quota, revoked_at")
    .eq("tenant_id", tenantId)
    .order("starts_at", { ascending: false });
  if (error) {
    console.error("[entitlements] demo grants unavailable", error.code);
    return [];
  }
  const capabilities = new Set<string>();
  return ((data ?? []) as DemoGrant[]).flatMap((demo) => {
    if (demo.capability!=="analytics" && process.env.FRIZEO_3_FREE_PREMIUM_DEMO!=="true") return [];
    if (Date.parse(demo.starts_at) > now || capabilities.has(demo.capability)) return [];
    capabilities.add(demo.capability);
    const decision = decideEntitlement(resolved, demo.capability, { demo, now });
    return decision.source === "demo" ? [decision] : [];
  });
}
