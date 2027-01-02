import "server-only";
import {getCurrentPlan} from "./getCurrentPlan";
import {resolveEntitlements} from "./entitlements";
import {phase1Enabled} from "./phase1";
import {supabaseAdmin} from "@/lib/supabase/admin";

export async function calendarAccess(tenantId:string) {
  if (!phase1Enabled()) return true;
  if (!tenantId) return false;
  if (resolveEntitlements(await getCurrentPlan(tenantId),true).slug!=="free") return true;
  const promo=await supabaseAdmin.from("phase6_promotions").select("request_id").eq("tenant_id",tenantId)
    .eq("kind","pro").is("revoked_at",null).gt("expires_at",new Date().toISOString()).limit(1);
  return !!promo.data?.length;
}
