import "server-only";
import Stripe from "stripe";
import { getCurrentPlan } from "@/lib/billing/getCurrentPlan";
import { decideEntitlement, resolveEntitlements } from "@/lib/billing/entitlements";
import { isIsolatedStaging, phase1Enabled } from "@/lib/billing/phase1";

export const connectOrigin = "https://staging.frizeo.ro";
export const connectEventTypes = [
  "account.updated", "account.application.deauthorized", "checkout.session.completed",
  "checkout.session.expired", "payment_intent.payment_failed", "charge.refunded",
  "refund.created", "refund.updated", "refund.failed", "charge.dispute.created",
] as const;

function connectKey() {
  const key = (process.env.FRIZEO_3_CONNECT_STRIPE_KEY ?? process.env.STRIPE_SECRET_KEY)?.trim();
  return key && /^(sk|rk)_test_/.test(key) ? key : null;
}

export function connectEnabled() {
  return (
    isIsolatedStaging() &&
    phase1Enabled() &&
    process.env.FRIZEO_3_CONNECT_PAYMENTS === "true"
  );
}

export function connectConfigured() {
  return Boolean(connectEnabled() && connectKey() && process.env.FRIZEO_3_CONNECT_WEBHOOK_SECRET?.startsWith("whsec_"));
}

export function connectStripe() {
  const key = connectKey();
  // Reconciliation and signed webhooks must still work when new checkout is disabled.
  if (!isIsolatedStaging() || !key) throw new Error("connect_test_mode_unavailable");
  return new Stripe(key, { apiVersion: "2026-04-22.dahlia", maxNetworkRetries: 1, timeout: 8000 });
}

export async function connectEntitled(tenantId: string) {
  if (!connectEnabled()) return false;
  const plan = resolveEntitlements(await getCurrentPlan(tenantId), true);
  return decideEntitlement(plan, "online_payments", { onlinePaymentsPilot: true }).allowed;
}
