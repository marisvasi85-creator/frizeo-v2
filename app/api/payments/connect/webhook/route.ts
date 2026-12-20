import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { isIsolatedStaging } from "@/lib/billing/phase1";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { connectEventTypes, connectStripe } from "@/lib/payments/testMode";
import { syncConnectAccount } from "@/lib/payments/accounts";
import { reconcileCheckout, reconcileRefund, type BookingPayment } from "@/lib/payments/bookingPayments";

export const runtime = "nodejs";
export const maxDuration = 40;
const allowedTypes = new Set<string>(connectEventTypes);

function objectId(resource: string | { id: string } | null) {
  return typeof resource === "string" ? resource : resource?.id;
}

export async function POST(request: Request) {
  if (!isIsolatedStaging()) return new NextResponse(null, { status: 404 });
  const secret = process.env.FRIZEO_3_CONNECT_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret?.startsWith("whsec_")) return new NextResponse(null, { status: 503 });
  if (!signature) return new NextResponse(null, { status: 400 });
  let event: Stripe.Event;
  try {
    event = connectStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (event.livemode || !event.account || !allowedTypes.has(event.type)) return NextResponse.json({ ignored: true });

  const accountId = event.account;
  try {
    const [account, previous] = await Promise.all([
      supabaseAdmin.from("frizeo5_connect_accounts").select("tenant_id,disconnected_at").eq("account_id", accountId).maybeSingle(),
      supabaseAdmin.from("frizeo5_connect_events").select("event_id").eq("event_id", event.id).maybeSingle(),
    ]);
    if (account.error || previous.error) throw new Error("event_lookup_failed");
    if (!account.data || previous.data) return NextResponse.json({ ignored: true });

    switch (event.type) {
      case "account.updated":
        if (!account.data.disconnected_at) {
          await syncConnectAccount(account.data.tenant_id, await connectStripe().accounts.retrieve(accountId));
        }
        break;
      case "account.application.deauthorized": {
        const { error } = await supabaseAdmin.from("frizeo5_connect_accounts")
          .update({ charges_enabled: false, payouts_enabled: false, disconnected_at: new Date().toISOString(), disabled_reason: "deauthorized" })
          .eq("tenant_id", account.data.tenant_id).eq("account_id", accountId);
        if (error) throw new Error("account_disconnect_failed");
        break;
      }
      case "checkout.session.completed":
      case "checkout.session.expired": {
        const checkout = event.data.object;
        const { data: payment, error } = await supabaseAdmin.from("frizeo5_booking_payments").select("*")
          .eq("account_id", accountId).eq("tenant_id", account.data.tenant_id).eq("checkout_id", checkout.id).maybeSingle();
        if (error) throw new Error("checkout_lookup_failed");
        if (payment) {
          await reconcileCheckout(payment as BookingPayment);
        } else if (checkout.metadata?.frizeo_module === "booking_connect_test") {
          // A fast event can beat the Checkout ID projection. Ask Stripe to retry.
          return new NextResponse(null, { status: 503 });
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const intent = event.data.object;
        if (intent.metadata.frizeo_module !== "booking_connect_test" || !intent.metadata.frizeo_attempt) break;
        const { error } = await supabaseAdmin.from("frizeo5_booking_payments").update({
          failure_code: intent.last_payment_error?.code?.slice(0, 80) ?? "payment_failed",
        }).eq("tenant_id", account.data.tenant_id).eq("account_id", accountId)
          .eq("id", intent.metadata.frizeo_attempt).eq("status", "pending");
        if (error) throw new Error("failure_projection_failed");
        break;
      }
      case "charge.dispute.created":
      case "charge.refunded":
      case "refund.created":
      case "refund.updated":
      case "refund.failed": {
        const chargeId = event.type === "charge.refunded" ? event.data.object.id : objectId(event.data.object.charge);
        if (!chargeId) break;
        const { data: payment, error } = await supabaseAdmin.from("frizeo5_booking_payments").select("*")
          .eq("tenant_id", account.data.tenant_id).eq("account_id", accountId).eq("charge_id", chargeId).maybeSingle();
        if (error) throw new Error("charge_lookup_failed");
        if (!payment) break;
        if (event.type === "charge.dispute.created") {
          const { error: disputeError } = await supabaseAdmin.from("frizeo5_booking_payments")
            .update({ disputed: true, updated_at: new Date().toISOString() })
            .eq("tenant_id", account.data.tenant_id).eq("id", payment.id);
          if (disputeError) throw new Error("dispute_projection_failed");
        } else {
          await reconcileRefund(payment as BookingPayment);
        }
        break;
      }
    }

    const { error } = await supabaseAdmin.from("frizeo5_connect_events").upsert({
      event_id: event.id, account_id: accountId, event_type: event.type,
    }, { onConflict: "event_id", ignoreDuplicates: true });
    if (error) throw new Error("event_receipt_failed");
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[booking-connect]", event.type, error instanceof Error ? error.name : "error");
    return new NextResponse(null, { status: 503 });
  }
}
