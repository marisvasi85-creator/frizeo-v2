import TeamControls from "./TeamControls";
import {quotePro} from "@/lib/billing/commercial";
import {getBarberLimitState} from "@/lib/limits/checkBarberLimit";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import BillingPlansSection from "./BillingPlansSection";
import PayInvoiceButton from "./PayInvoiceButton";
import ManageSubscriptionButton from "./ManageSubscriptionButton";
import { BillingInvoicesSection } from "./BillingProfileSection";
import { syncAfterCheckoutSession } from "@/lib/billing/syncAfterCheckoutSession";
import { CANONICAL_PLAN_SLUGS, sortPlansByCanonicalOrder } from "@/lib/billing/plans";
import { supabaseAdmin } from "@/lib/supabase/admin";
import AdminPageHeader from "../components/AdminPageHeader";
import AdminCard from "../components/AdminCard";
import BillingConversionTracker from "./BillingConversionTracker";
import { getTrialDays } from "@/lib/billing/getTrialDays";
import { resolveEntitlements } from "@/lib/billing/entitlements";
import { CURRENT_CATALOG, OFFER, isOfferSlug } from "@/lib/billing/catalog";
import { freeBookingEnabled, phase1Enabled } from "@/lib/billing/phase1";
import { getActiveDemoEntitlements } from "@/lib/billing/demo";
import { consumablesEnabled } from "@/lib/billing/consumables/config";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{
    checkout?: string;
    session_id?: string;
    updated?: string;
  }>;
}) {
  const {
    checkout: checkoutStatus,
    session_id: sessionId,
    updated: planUpdated,
  } = await searchParams;

  const adminSession = await getAdminSession();

  if (!adminSession?.tenantId) {
    redirect("/login");
  }

  if (adminSession.role !== "owner") {
    redirect("/admin/dashboard");
  }

  const tenantId = adminSession.tenantId;

  if (checkoutStatus === "success" && sessionId) {
    await syncAfterCheckoutSession(sessionId, tenantId);
  }

  const supabase = await createSupabaseServerClient();

  const phase1 = phase1Enabled();
  const [subscriptionRes, plansRawRes, activeBarbersRes, demo] = await Promise.all([
    supabaseAdmin
      .from("subscriptions")
      .select(
        `
      *,
      plans (*)
    `,
      )
      .eq("tenant_id", tenantId)
      .single(),
    supabase.from("plans").select("*").in("slug", CANONICAL_PLAN_SLUGS),
    supabase
      .from("barbers")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("active", true),
    getActiveDemoEntitlements(tenantId),
  ]);

  const subscription = subscriptionRes.data;
  const team=phase1 ? await getBarberLimitState(tenantId) : null;
  const seats=Math.max(1,subscription?.commercial_seats ?? team?.slotsUsed ?? 1);
  const currentPlan = subscription?.plans;
  const entitlements = resolveEntitlements({
    ...currentPlan,
    active_seats: team?.activeCount ?? null,
    commercial_seats: subscription?.commercial_seats,
    status: subscription?.status,
    entitlement_catalog: subscription?.entitlement_catalog,
    trial_ends_at: subscription?.trial_ends_at,
  }, phase1);
  const legacyOffer = phase1 && entitlements.catalogVersion !== CURRENT_CATALOG;
  const plans = sortPlansByCanonicalOrder(plansRawRes.data ?? []).filter(plan=>!phase1 || ["free","pro"].includes(plan.slug)).map((plan) => {
    const slug: unknown = plan.slug;
    if (!phase1 || !isOfferSlug(slug)) return plan;
    if (legacyOffer && plan.id === currentPlan?.id) {
      return {
        ...plan,
        max_barbers: entitlements.seatLimit,
        price: currentPlan?.price ?? plan.price,
        max_bookings_per_month: freeBookingEnabled() ? null : plan.max_bookings_per_month,
      };
    }
    if (slug==="pro") return {...plan,max_barbers:seats,price:quotePro(seats).amount,max_bookings_per_month:null};
    return { ...plan, max_barbers: OFFER[slug].seats, price: OFFER[slug].price ?? 0,
      max_bookings_per_month: freeBookingEnabled() ? null : plan.max_bookings_per_month };
  });
  const activeBarbers = activeBarbersRes.count;

  const isTrial =
    subscription?.status === "trialing" && !subscription?.stripe_subscription_id;

  const trialEnds = subscription?.trial_ends_at
    ? new Date(subscription.trial_ends_at)
    : null;

  // Server request time — countdown for admin display
  // eslint-disable-next-line react-hooks/purity -- intentional per-request clock
  const nowMs = Date.now();
  const trialDaysLeft = trialEnds
    ? Math.max(0, Math.ceil((trialEnds.getTime() - nowMs) / (1000 * 60 * 60 * 24)))
    : 0;

  const isPastDue = subscription?.status === "past_due";
  const canManageStripe = Boolean(subscription?.stripe_customer_id);
  const isPaidStripeSub = Boolean(subscription?.stripe_subscription_id);
  const freeBookingLimit =
    !freeBookingEnabled() && typeof currentPlan?.max_bookings_per_month === "number"
      ? currentPlan.max_bookings_per_month
      : null;
  const trialDaysConfigured = getTrialDays();
  const maxBarbers = entitlements.seatLimit;
  const activeBarberCount = activeBarbers ?? 0;
  const isOverBarberLimit =
    maxBarbers !== null && activeBarberCount > maxBarbers;

  return (
    <div className="space-y-8">
      <BillingConversionTracker
        checkoutStatus={checkoutStatus}
        sessionId={sessionId}
        planName={currentPlan?.name}
        planPrice={phase1 && !legacyOffer && subscription?.commercial_seats ? quotePro(seats).amount : currentPlan?.price}
      />

      <AdminPageHeader title="Abonament" />
      {consumablesEnabled() && <Link className="underline" href="/admin/billing/consumables">Solduri și consumabile</Link>}

      {checkoutStatus === "success" && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-700 text-sm">
          {planUpdated
            ? "Planul a fost actualizat."
            : "Mulțumim! Plata a fost înregistrată."}
        </div>
      )}

      {checkoutStatus === "canceled" && (
        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-yellow-700 text-sm">
          Plata a fost anulată. Poți încerca din nou când dorești.
        </div>
      )}

      {isPastDue && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700 text-sm space-y-3">
          <p>
            Ultima plată nu a reușit. Până la finalizarea plății, beneficiile
            planului plătit (SMS, limite Pro, invitații echipă) sunt suspendate.
            Finalizează plata ca să le reactivezi.
          </p>
          <PayInvoiceButton />
        </div>
      )}

      {isOverBarberLimit && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-700 text-sm">
          Ai {activeBarberCount} frizeri activi, dar planul permite maximum{" "}
          {maxBarbers}.{" "}
          Frizerii existenți rămân activi. Poți adăuga frizeri când ai locuri
          disponibile. <Link href="/admin/barbers" className="underline">Gestionează echipa</Link>
        </div>
      )}

      <AdminCard>
        <div className="space-y-3">
          <p className="text-frz-ink/60 text-sm">Plan curent</p>

          <h2 className="text-3xl font-bold">
            {isTrial
              ? "🚀 Trial Gratuit"
              : `💎 ${currentPlan?.name || "Free"}`}
          </h2>

          <p className="text-frz-ink/60">
            Status:{" "}
            {isTrial
              ? `Trial (${trialDaysLeft} zile rămase)`
              : isPastDue
                ? "Plată restantă"
                : subscription?.status === "active"
                  ? "Activ"
                  : subscription?.status || "Activ"}
          </p>

          {phase1 && entitlements.catalogVersion !== CURRENT_CATALOG && (
            <p className="text-sm">Ofertă anterioară · beneficiile contractate se păstrează.</p>
          )}
          {freeBookingEnabled() && <p className="text-sm">Programări gratuite și nelimitate</p>}
          {demo.length > 0 && (
            <p className="text-sm">Acces demonstrativ configurat pentru {demo.length} funcționalități.</p>
          )}
          <p className="text-frz-ink/60">
            Frizeri activi: {activeBarberCount}
            {" / "}
            {maxBarbers ?? "∞"}
          </p>

          {freeBookingLimit != null && (
            <p className="text-frz-ink/60">
              Limită programări: {freeBookingLimit} / lună
            </p>
          )}

          {isTrial && (
            <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
              <p className="font-medium text-blue-600">
                🚀 Perioadă de probă activă
              </p>
              <p className="text-sm text-frz-ink/70 mt-1">
                {currentPlan?.slug === "pro"
                  ? `Ai acces Pro încă ${trialDaysLeft} zile`
                  : `Ai acces Pro+ încă ${trialDaysLeft} zile`}
                {trialDaysConfigured
                  ? ` (trial ${trialDaysConfigured} zile)`
                  : ""}
                . După expirare treci automat pe Free
                {freeBookingLimit != null
                  ? ` (${freeBookingLimit} programări / lună)`
                  : ""}
                .
              </p>
            </div>
          )}

          {canManageStripe && isPaidStripeSub && !isTrial && (
            <div className="mt-4 pt-4 border-t border-frz-line">
              <ManageSubscriptionButton />
            </div>
          )}
        </div>
      </AdminCard>

      {phase1 && subscription?.commercial_seats && <>
        {team && team.activeCount>subscription.commercial_seats && <p role="alert">
          Echipa are {team.activeCount} frizeri activi și {subscription.commercial_seats} locuri facturate.
          Accesul Pro este suspendat până la acoperirea tuturor locurilor. Programările rămân disponibile.
        </p>}
        <TeamControls />
      </>}
      {phase1 && !team ? <p>Echipa nu a putut fi verificată.</p> : <BillingPlansSection
        phase1={phase1}
        plans={plans ?? []}
        currentPlanId={currentPlan?.id}
        currentPlanSlug={currentPlan?.slug}
        isTrial={isTrial}
        activeBarbers={activeBarberCount}
        contractedSms={entitlements.smsReminder}
      />}

      <BillingInvoicesSection tenantId={tenantId} />
    </div>
  );
}
