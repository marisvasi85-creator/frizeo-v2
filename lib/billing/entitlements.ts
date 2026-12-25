import { CURRENT_CATALOG, LEGACY_CATALOG, OFFER, isOfferSlug } from "./catalog";

const ENTITLED_STATUSES = new Set(["active", "trialing"]);

/**
 * Paid / trial features apply only while the subscription is active or trialing.
 * past_due / unpaid / canceled must not keep Pro entitlements.
 *
 * When status is omitted (slug-only callers), treat as entitled for backward
 * compatibility — prefer passing status from getCurrentPlan.
 */
export function subscriptionEntitlementsActive(
  status: string | null | undefined
): boolean {
  if (status == null || status === "") return true;
  return ENTITLED_STATUSES.has(status);
}

export function planHasActiveEntitlements(
  plan: { status?: string | null } | null | undefined
): boolean {
  if (!plan) return false;
  return subscriptionEntitlementsActive(plan.status);
}

export type EntitlementPlan = {
  slug?: string | null;
  status?: string | null;
  active_seats?: number | null;
  commercial_seats?: number | null;
  max_barbers?: number | null;
  entitlement_catalog?: string | null;
  trial_ends_at?: string | null;
};

export type DemoCapability = "marketing_ai" | "assistant_ai" | "frizeo_email" | "analytics" | "automations";
export type DemoGrant = {
  capability: DemoCapability;
  starts_at: string;
  expires_at: string;
  quota: number;
  revoked_at: string | null;
};

export type Capability = DemoCapability | "booking" | "seat" | "invite"
  | "sms_reminder" | "sms_extended" | "sms_addon" | "whatsapp_transactional"
  | "credit_purchase" | "online_payments";

export function resolveEntitlements(
  plan: EntitlementPlan | null | undefined,
  phase1: boolean,
  now = Date.now(),
) {
  const insufficientSeats = phase1 && plan?.slug==="pro" && !!plan.commercial_seats &&
    (plan.active_seats===null || (plan.active_seats??0)>plan.commercial_seats);
  const active = !insufficientSeats && planHasActiveEntitlements(plan) && (
    !phase1 || plan?.status !== "trialing" || !plan.trial_ends_at ||
    Date.parse(plan.trial_ends_at) > now
  );
  const slug = active && isOfferSlug(plan?.slug) ? plan.slug : "free";
  // Missing legacy metadata is treated conservatively during rolling deploys.
  const legacy = active && slug !== "free" && (!phase1 || plan?.entitlement_catalog !== CURRENT_CATALOG);
  const offer = OFFER[slug];
  const seatLimit = insufficientSeats ? plan.commercial_seats! : phase1 && !legacy && slug !== "custom"
    ? slug === "pro" && plan?.commercial_seats ? plan.commercial_seats : offer.seats
    : active && slug !== "free"
      ? plan?.max_barbers === null ? null : plan?.max_barbers ?? offer.seats
      : phase1 ? OFFER.free.seats : 1;
  return {
    slug,
    catalogVersion: !phase1 || legacy ? LEGACY_CATALOG : CURRENT_CATALOG,
    source: legacy ? "legacy" as const : slug === "free" ? "free" as const : "subscription" as const,
    seatLimit,
    invites: phase1 && !legacy ? offer.invites || (slug === "pro" && !!plan?.commercial_seats) : slug === "pro-plus" || slug === "custom",
    smsReminder: legacy && ["pro", "pro-plus", "custom"].includes(slug),
    smsExtended: legacy && slug === "custom",
  };
}

export function decideEntitlement(
  entitlement: ReturnType<typeof resolveEntitlements>,
  capability: Capability,
  options: { demo?: DemoGrant; now?: number; whatsappPilot?: boolean; onlinePaymentsPilot?: boolean } = {},
) {
  const base = {
    capability,
    catalogVersion: entitlement.catalogVersion,
    source: entitlement.source as typeof entitlement.source | "demo",
    expiresAt: null as string | null,
    limit: null as number | null,
  };
  switch (capability) {
    case "booking": return { ...base, allowed: true, reason: "unlimited_booking" };
    case "seat": return { ...base, allowed: true, limit: entitlement.seatLimit, reason: "plan_seats" };
    case "invite": return { ...base, allowed: entitlement.invites, limit: entitlement.seatLimit, reason: "plan_invites" };
    case "sms_reminder": return { ...base, allowed: entitlement.smsReminder, reason: "contracted_sms" };
    case "sms_extended": return { ...base, allowed: entitlement.smsExtended, reason: "contracted_sms" };
    case "whatsapp_transactional":
      return { ...base, allowed: options.whatsappPilot === true, reason: options.whatsappPilot ? "staging_whatsapp_pilot" : "module_pending" };
    case "sms_addon":
    case "credit_purchase":
      if (capability==="credit_purchase" && entitlement.catalogVersion === CURRENT_CATALOG) return {...base,allowed:true,reason:"wallet_required"};
      return { ...base, allowed: false, reason: "module_pending" };
    case "online_payments":
      return { ...base, allowed: options.onlinePaymentsPilot === true && entitlement.slug !== "free",
        reason: options.onlinePaymentsPilot ? "staging_payments_pilot" : "module_pending" };
    default: {
      if (entitlement.slug !== "free") return { ...base, allowed: true, reason: "premium_plan" };
      const { demo, now = Date.now() } = options;
      if (entitlement.catalogVersion === CURRENT_CATALOG && demo?.capability === capability &&
          !demo.revoked_at && demo.quota > 0 &&
          Date.parse(demo.starts_at) <= now && now < Date.parse(demo.expires_at)) {
        return { ...base, source: "demo" as const, allowed: true, limit: demo.quota, expiresAt: demo.expires_at, reason: "demo_grant" };
      }
      return { ...base, allowed: false, reason: "premium_required" };
    }
  }
}
