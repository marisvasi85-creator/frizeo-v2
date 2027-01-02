import { requireBillingSandbox } from "@/lib/billing/seatBilling";
import { commercial } from "@/lib/billing/commercial";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { handleStripeRefundWebhookEvent } from "@/lib/billing/refundWebhook";
import { syncStripeSubscription } from "@/lib/billing/syncStripeSubscription";
import { syncTenantBillingFromStripeCustomer } from "@/lib/billing/syncTenantBillingFromStripeCustomer";
import { emitStripeSubscriptionInvoice } from "@/lib/fgo/emitStripeSubscriptionInvoice";
import { getStripe } from "@/lib/stripe";
import { usesSandboxBilling } from "@/lib/billing/phase1";
import { grantPaidInvoiceCredits, handleTopupEvent } from "@/lib/billing/consumables/stripe";

export const runtime = "nodejs";

function getInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const subscription = invoice.parent?.subscription_details?.subscription;

  if (typeof subscription === "string") {
    return subscription;
  }

  if (subscription && typeof subscription === "object" && "id" in subscription) {
    return subscription.id;
  }

  return null;
}

export async function POST(req: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET lipsește");
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 500 }
    );
  }

  const body = await req.text();
  const signature = req.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err) {
    console.error("Stripe webhook signature:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (usesSandboxBilling() && event.livemode) {
    return NextResponse.json({ error: "Test Mode required" }, { status: 400 });
  }

  try {
    if (usesSandboxBilling()) {
      await requireBillingSandbox();
      // A test signature alone cannot establish which account emitted the event.
      const verified=await getStripe().events.retrieve(event.id);
      if (verified.livemode || verified.type!==event.type || verified.account)
        return NextResponse.json({error:"sandbox_event_mismatch"},{status:400});
      event=verified;
    }
    if (await handleTopupEvent(event)) return NextResponse.json({ received: true });

    switch (event.type) {
      case "checkout.session.expired": {
        const session=event.data.object;
        const meta=session.metadata;
        if (usesSandboxBilling() && session.mode==="subscription" && session.status==="expired" &&
          meta?.commercial===commercial.version && meta.tenant_id && meta.checkout_lock && typeof session.customer==="string") {
          const release=await supabaseAdmin.from("subscriptions").update({checkout_lock:null,checkout_until:null})
            .eq("tenant_id",meta.tenant_id).eq("stripe_customer_id",session.customer)
            .eq("checkout_lock",meta.checkout_lock).is("stripe_subscription_id",null);
          if (release.error) throw release.error;
        }
        break;
      }
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        if (
          session.mode === "subscription" &&
          typeof session.subscription === "string"
        ) {
          const subscription = await getStripe().subscriptions.retrieve(
            session.subscription
          );

          if (usesSandboxBilling() && (session.customer !== subscription.customer ||
              session.metadata?.tenant_id !== subscription.metadata.tenant_id))
            throw Error("checkout_binding_mismatch");
          await syncStripeSubscription(
            subscription,
            session.metadata?.tenant_id
          );

          const customerId =
            typeof session.customer === "string" ? session.customer : null;
          const tenantId = session.metadata?.tenant_id;

          if (customerId && tenantId) {
            await syncTenantBillingFromStripeCustomer(tenantId, customerId);
          }
        }
        break;
      }

      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        await syncStripeSubscription(usesSandboxBilling()
          ? await getStripe().subscriptions.retrieve(subscription.id) : subscription);
        break;
      }

      case "invoice.payment_failed":
      case "invoice.payment_action_required": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = getInvoiceSubscriptionId(invoice);

        if (subscriptionId) {
          const subscription = await getStripe().subscriptions.retrieve(
            subscriptionId
          );
          await syncStripeSubscription(subscription);
        }
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = getInvoiceSubscriptionId(invoice);

        if (subscriptionId) {
          const subscription = await getStripe().subscriptions.retrieve(
            subscriptionId
          );
          await syncStripeSubscription(subscription);
          await grantPaidInvoiceCredits(event.id, invoice, subscription);

          const customerId =
            typeof subscription.customer === "string"
              ? subscription.customer
              : null;
          const tenantId = subscription.metadata?.tenant_id;

          if (customerId && tenantId) {
            await syncTenantBillingFromStripeCustomer(tenantId, customerId);
          }

          if (tenantId) {
            if (!usesSandboxBilling()) await emitStripeSubscriptionInvoice(invoice, tenantId);
          }
        }
        break;
      }

      case "refund.created":
      case "refund.updated":
      case "refund.failed":
      case "charge.refunded": {
        await handleStripeRefundWebhookEvent(event);
        break;
      }

      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Stripe webhook handler:", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
