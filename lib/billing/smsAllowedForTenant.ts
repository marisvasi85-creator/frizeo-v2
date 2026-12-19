import { getCurrentPlan } from "./getCurrentPlan";
import { decideEntitlement, resolveEntitlements } from "./entitlements";
import { phase1Enabled } from "./phase1";

/** Reminder SMS (Pro / Pro+ / Custom / trial). */
export async function smsAllowedForTenant(
  tenantId: string
): Promise<boolean> {
  const plan = await getCurrentPlan(tenantId);
  return decideEntitlement(resolveEntitlements(plan, phase1Enabled()), "sms_reminder").allowed;
}

/** Confirmare / anulare / reprogramare SMS — doar Custom. */
export async function extendedSmsAllowedForTenant(
  tenantId: string
): Promise<boolean> {
  const plan = await getCurrentPlan(tenantId);
  return decideEntitlement(resolveEntitlements(plan, phase1Enabled()), "sms_extended").allowed;
}
