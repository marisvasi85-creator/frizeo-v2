import { getStripe } from "@/lib/stripe";
import { coversProPeriod } from "./consumables/stripePolicy";
import { seatPrices } from "./seatBilling";
import { purchasedSeats } from "./seatPolicy";
import { commercial } from "./commercial";
import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { recordPaidSubscriptionConversion } from "@/lib/frizeo-email/attribution";
import { enforcePlanSeatLimits } from "./enforcePlanSeatLimits";
import { getPlanIdBySlug } from "./getPlanIdBySlug";
import { isCanonicalPlanSlug, PLAN_SLUGS, type PlanSlug } from "./plans";
import { shouldApplyPlanFromStripeSubscription } from "./shouldApplyPlanFromStripe";
import { getPlanSlugFromStripePriceId } from "./stripePrices";
import { isIsolatedStaging, isProductionRelease, phase1Enabled, usesSandboxBilling } from "./phase1";
import { CURRENT_CATALOG, OFFER } from "./catalog";

async function disableSmsForTenant(tenantId: string) {
  await supabaseAdmin
    .from("notification_settings")
    .update({
      booking_sms_enabled: false,
      reminder_sms_enabled: false,
      reschedule_sms_enabled: false,
      cancel_sms_enabled: false,
    })
    .eq("tenant_id", tenantId);
}

export async function downgradeTenantToFree(tenantId: string, stripeSubscriptionId?: string) {
  const freePlanId = await getPlanIdBySlug(PLAN_SLUGS.FREE);

  if (!freePlanId) {
    throw new Error("Plan Free negăsit în baza de date.");
  }

  const downgrade = supabaseAdmin
    .from("subscriptions")
    .update({
      status: "active",
      plan_id: freePlanId,
      stripe_subscription_id: null,
      current_period_start: null,
      current_period_end: null,
      trial_ends_at: null,
      ...(phase1Enabled() ? { entitlement_catalog: CURRENT_CATALOG, commercial_seats:null, checkout_lock:null, checkout_until:null } : {}),
    })
    .eq("tenant_id", tenantId);

  const { error } = await (stripeSubscriptionId
    ? downgrade.eq("stripe_subscription_id", stripeSubscriptionId) : downgrade);
  if (error) throw error;
  if (!isIsolatedStaging()) {
    await disableSmsForTenant(tenantId);
    await enforcePlanSeatLimits(tenantId, phase1Enabled() ? OFFER.free.seats : 1, { clearPendingInvites: true });
  }
}

function mapStripeStatus(status: Stripe.Subscription.Status): string {
  switch (status) {
    case "active":
    case "trialing":
      return status;
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
      return "canceled";
    default:
      return status;
  }
}

export async function syncStripeSubscription(
  stripeSub: Stripe.Subscription,
  fallbackTenantId?: string
) {
  let tenantId =
    stripeSub.metadata?.tenant_id || fallbackTenantId || null;

  if (!tenantId) {
    const { data } = await supabaseAdmin
      .from("subscriptions")
      .select("tenant_id")
      .eq("stripe_subscription_id", stripeSub.id)
      .maybeSingle();

    tenantId = data?.tenant_id ?? null;
  }

  if (!tenantId) {
    console.error("syncStripeSubscription: tenant_id lipsă", stripeSub.id);
    return;
  }

  const phase1 = phase1Enabled();
  const dynamic = phase1 && stripeSub.metadata.commercial === commercial.version;
  if (phase1 && fallbackTenantId && fallbackTenantId !== tenantId) throw Error("tenant_mismatch");
  const priceId = stripeSub.items.data[0]?.price.id;
  let slug: PlanSlug | null = dynamic ? PLAN_SLUGS.PRO : priceId
    ? getPlanSlugFromStripePriceId(priceId)
    : null;

  if (
    !slug &&
    stripeSub.metadata?.plan_slug &&
    isCanonicalPlanSlug(stripeSub.metadata.plan_slug)
  ) {
    slug = stripeSub.metadata.plan_slug;
  }

  const planIdFromSlug = slug ? await getPlanIdBySlug(slug) : null;
  let planId = planIdFromSlug;

  if (!dynamic && !planId && stripeSub.metadata?.plan_id) {
    const { data: plan } = await supabaseAdmin
      .from("plans")
      .select("id")
      .eq("id", stripeSub.metadata.plan_id)
      .maybeSingle();

    planId = plan?.id ?? null;
  }

  if (!planId) {
    console.error(
      "syncStripeSubscription: plan_id nerezolvat",
      { priceId, slug, subscriptionId: stripeSub.id, tenantId }
    );
  }

  const mappedStatus = mapStripeStatus(stripeSub.status);
  if (phase1 && usesSandboxBilling() && stripeSub.livemode) {
    throw new Error("Evenimentele Stripe Live nu sunt acceptate pe staging.");
  }
  if (phase1 && isProductionRelease() && !stripeSub.livemode) {
    throw new Error("Evenimentele Stripe Test nu sunt acceptate pe producție.");
  }

  if (
    mappedStatus === "canceled" ||
    stripeSub.status === "incomplete_expired"
  ) {
    await downgradeTenantToFree(tenantId, phase1 ? stripeSub.id : undefined);
    return;
  }

  let seats: number | null = null;
  let periodItem = stripeSub.items.data[0];
  if (dynamic) {
    const {base,extra}=seatPrices();
    if (!planId || !stripeSub.metadata.checkout_lock || stripeSub.metadata.tenant_id !== tenantId ||
        stripeSub.items.has_more || stripeSub.metadata.plan_slug!=="pro") throw Error("invalid_catalog");
    seats=purchasedSeats(stripeSub.items.data,base,extra).seats;
    periodItem = stripeSub.items.data.find(item => item.price.id === base)!;
    const local=await supabaseAdmin.from("subscriptions").select("*").eq("tenant_id",tenantId).single();
    if (local.error || local.data.stripe_customer_id!==stripeSub.customer ||
      (local.data.stripe_subscription_id ? local.data.stripe_subscription_id!==stripeSub.id :
       !local.data.checkout_lock || local.data.checkout_lock!==stripeSub.metadata.checkout_lock)) throw Error("subscription_conflict");

    if (mappedStatus === "trialing") throw Error("unexpected_commercial_trial");
    if (mappedStatus === "active") {
      const { current_period_start: start, current_period_end: end } = periodItem;
      const invoices = getStripe().invoices.list({
        subscription: stripeSub.id, status: "paid", created: { gte: start - 86400 }, limit: 25,
      });
      let paid = false;
      for await (const invoice of invoices) {
        if (coversProPeriod(invoice, stripeSub.id, local.data.stripe_customer_id, base, start, end, stripeSub.livemode)) {
          paid = true;
          break;
        }
      }
      if (!paid) throw Error("paid_period_unverified");
    }
  }
  const item = periodItem;
  const periodStart = item?.current_period_start;
  const periodEnd = item?.current_period_end;

  const update: Record<string, unknown> = {
    stripe_customer_id: String(stripeSub.customer),
    stripe_subscription_id: stripeSub.id,
    status: mappedStatus,
  };

  if (periodStart) {
    update.current_period_start = new Date(periodStart * 1000).toISOString();
  }

  if (periodEnd) {
    update.current_period_end = new Date(periodEnd * 1000).toISOString();
  }

  const applyPlan = await shouldApplyPlanFromStripeSubscription(stripeSub);

  if (planId && applyPlan) {
    update.plan_id = planId;
    if (dynamic) Object.assign(update,{commercial_seats:seats,checkout_until:null});
  }

  if (mappedStatus === "active" && applyPlan) {
    update.trial_ends_at = null;
    if (phase1 && stripeSub.metadata.entitlement_catalog === CURRENT_CATALOG) {
      update.entitlement_catalog = CURRENT_CATALOG;
    }
  }

  const write = supabaseAdmin.from("subscriptions").update(update).eq("tenant_id",tenantId);
  if (dynamic) write.eq("checkout_lock",stripeSub.metadata.checkout_lock).eq("stripe_customer_id",String(stripeSub.customer));
  // Legacy deliveries must not replace a newer checkout or an unrelated subscription.
  if (phase1 && !dynamic) {
    if (typeof stripeSub.customer !== "string") throw Error("customer_mismatch");
    write.eq("stripe_customer_id",stripeSub.customer).eq("stripe_subscription_id",stripeSub.id)
      .is("checkout_lock",null).is("commercial_seats",null);
  }
  const {error}=await write.select("tenant_id").single();

  if (error) {
    console.error("syncStripeSubscription update:", error);
    throw error;
  }

  // Non-blocking paid conversion attribution (idempotent).
  if (mappedStatus === "active" && applyPlan) {
    void recordPaidSubscriptionConversion({
      tenantId,
      planId: (update.plan_id as string | undefined) ?? planId,
      stripePrice: stripeSub.items.data[0]?.price ?? null,
    });
  }
}
