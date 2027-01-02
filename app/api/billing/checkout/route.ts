import { seatCheckout } from "@/lib/billing/seatBilling";
import { NextResponse } from "next/server";
import { getCurrentRole } from "@/lib/auth/getCurrentRole";
import {
  createSubscriptionCheckout,
  resolveStripeCustomer,
} from "@/lib/billing/stripeCheckout";
import {
  changeSubscriptionPlan,
  getOpenInvoicePayUrl,
  retrieveActiveStripeSubscription,
} from "@/lib/billing/changeSubscriptionPlan";
import { PLAN_SLUGS, isPlanDowngrade, type PlanSlug } from "@/lib/billing/plans";
import { getAppUrl, getStripePriceId } from "@/lib/billing/stripePrices";
import { stripeErrorMessage } from "@/lib/stripe";
import { getActiveTenant } from "@/lib/tenant/getActiveTenant";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { phase1Enabled } from "@/lib/billing/phase1";
import { CURRENT_CATALOG } from "@/lib/billing/catalog";
import {
  BARBER_LIMIT_EXCEEDED_CODE,
  barberLimitExceededMessage,
  planFitsActiveBarbers,
} from "@/lib/limits/checkBarberLimit";

export const runtime = "nodejs";

const CHECKOUT_PLANS: PlanSlug[] = [PLAN_SLUGS.PRO, PLAN_SLUGS.PRO_PLUS];

const ACTIVE_STRIPE_STATUSES = new Set(["active", "trialing"]);

export async function POST(req: Request) {
  try {
    if (!process.env.STRIPE_SECRET_KEY?.trim()) {
      return NextResponse.json(
        { error: "Plățile online nu sunt configurate." },
        { status: 503 }
      );
    }

    const role = await getCurrentRole();
    if (role !== "owner") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const tenant = await getActiveTenant();
    if (!tenant) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { planId } = body as { planId?: string };

    if (!planId) {
      return NextResponse.json({ error: "Missing planId" }, { status: 400 });
    }

    const { data: targetPlan, error: planError } = await supabaseAdmin
      .from("plans")
      .select("id, slug, name, max_barbers")
      .eq("id", planId)
      .single();

    if (planError || !targetPlan) {
      return NextResponse.json({ error: "Plan invalid" }, { status: 400 });
    }

    const planSlug = targetPlan.slug as PlanSlug;

    if (!CHECKOUT_PLANS.includes(planSlug)) {
      return NextResponse.json(
        { error: "Acest plan nu poate fi achiziționat online." },
        { status: 400 }
      );
    }

    const phase1 = phase1Enabled();
    if (phase1) {
      if (planSlug !== PLAN_SLUGS.PRO) return NextResponse.json({error:"Oferta nu este disponibilă."},{status:400});
      const owner=await supabaseAdmin.from("tenant_users").select("tenant_id").eq("tenant_id",tenant.tenant_id)
        .eq("user_id",user.id).eq("role","owner").maybeSingle();
      if (!owner.data || owner.error) return NextResponse.json({error:"Acces restricționat."},{status:403});
      try {
        return NextResponse.json(await seatCheckout(tenant.tenant_id, tenant.name, user.email, targetPlan.id));
      } catch (err) {
        if (err instanceof Error && err.message === "Oferta anterioară se păstrează.")
          return NextResponse.json({error: err.message},{status:409});
        throw err;
      }
    }
    const fit = phase1 ? { ok: true as const } : await planFitsActiveBarbers(
      tenant.tenant_id,
      targetPlan.max_barbers ?? null
    );

    if (!fit.ok) {
      return NextResponse.json(
        {
          error: barberLimitExceededMessage(fit.activeCount, fit.limit),
          code: BARBER_LIMIT_EXCEEDED_CODE,
          activeCount: fit.activeCount,
          limit: fit.limit,
        },
        { status: 403 }
      );
    }

    const stripePriceId = getStripePriceId(planSlug);
    if (!stripePriceId) {
      return NextResponse.json(
        {
          error:
            "Price ID Stripe lipsă. Adaugă STRIPE_PRICE_PRO și STRIPE_PRICE_PRO_PLUS în Vercel.",
        },
        { status: 500 }
      );
    }

    const { data: subscription, error: subError } = await supabaseAdmin
      .from("subscriptions")
      .select("*, plans(slug)")
      .eq("tenant_id", tenant.tenant_id)
      .single();

    if (subError || !subscription) {
      return NextResponse.json(
        { error: "Abonament negăsit." },
        { status: 404 }
      );
    }

    const currentPlanSlug = (
      subscription.plans as { slug?: string } | null
    )?.slug;

    const isAppTrial =
      subscription.status === "trialing" && !subscription.stripe_subscription_id;

    if (!isAppTrial && isPlanDowngrade(currentPlanSlug, planSlug)) {
      return NextResponse.json(
        { error: "Beneficiezi deja de un plan mai mare." },
        { status: 400 }
      );
    }

    const appUrl = getAppUrl();
    const successUrl = `${appUrl}/admin/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${appUrl}/admin/billing?checkout=canceled`;
    const metadata = {
      tenant_id: tenant.tenant_id,
      plan_id: targetPlan.id,
      plan_slug: planSlug,
    };

    const existingStripeSub = subscription.stripe_subscription_id
      ? await retrieveActiveStripeSubscription(subscription.stripe_subscription_id)
      : null;

    if (existingStripeSub?.status === "past_due") {
      const payUrl = await getOpenInvoicePayUrl(existingStripeSub.id);
      if (payUrl) {
        return NextResponse.json({ url: payUrl });
      }

      return NextResponse.json(
        { error: "Există o plată restantă. Contactează-ne dacă ai nevoie de ajutor." },
        { status: 402 }
      );
    }

    if (
      existingStripeSub &&
      ACTIVE_STRIPE_STATUSES.has(existingStripeSub.status) &&
      !isAppTrial
    ) {
      const currentPriceId = existingStripeSub.items.data[0]?.price.id;

      if (currentPriceId === stripePriceId) {
        return NextResponse.json(
          { error: "Ești deja pe acest plan." },
          { status: 400 }
        );
      }

      const itemId = existingStripeSub.items.data[0]?.id;
      if (!itemId) {
        return NextResponse.json(
          { error: "Abonament Stripe invalid." },
          { status: 500 }
        );
      }

      const result = await changeSubscriptionPlan({
        subscriptionId: existingStripeSub.id,
        itemId,
        stripePriceId,
        metadata,
        tenantId: tenant.tenant_id,
      });

      if (!result.ok) {
        return NextResponse.json(
          {
            error: result.error,
            ...(result.payUrl ? { url: result.payUrl } : {}),
          },
          { status: 402 }
        );
      }

      return NextResponse.json({ success: true });
    }

    if (subscription.stripe_subscription_id && !existingStripeSub) {
      await supabaseAdmin
        .from("subscriptions")
        .update({ stripe_subscription_id: null })
        .eq("tenant_id", tenant.tenant_id);
    }

    const { customerId, clearedStaleId } = await resolveStripeCustomer({
      customerId: subscription.stripe_customer_id as string | null,
      email: user.email,
      name: tenant.name,
      tenantId: tenant.tenant_id,
    });

    if (customerId !== subscription.stripe_customer_id || clearedStaleId) {
      const { error: customerSaveError } = await supabaseAdmin
        .from("subscriptions")
        .update({
          stripe_customer_id: customerId,
          ...(clearedStaleId ? { stripe_subscription_id: null } : {}),
        })
        .eq("tenant_id", tenant.tenant_id);

      if (customerSaveError) {
        console.error("stripe_customer_id save:", customerSaveError);
        return NextResponse.json(
          {
            error:
              "Nu s-a putut salva clientul Stripe. Verifică migrarea SQL din Supabase.",
          },
          { status: 500 }
        );
      }
    }

    const session = await createSubscriptionCheckout({
      stripePriceId,
      customerId,
      customerEmail: user.email,
      successUrl,
      cancelUrl,
      metadata: phase1 ? { ...metadata, entitlement_catalog: CURRENT_CATALOG } : metadata,
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "Nu s-a putut deschide plata." },
        { status: 500 }
      );
    }

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("billing/checkout:", err);
    return NextResponse.json(
      { error: stripeErrorMessage(err) },
      { status: 500 }
    );
  }
}
