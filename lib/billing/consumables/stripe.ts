import {commercial} from "../commercial";
import {requireBillingSandbox, seatPrices} from "../seatBilling";
import {purchasedSeats, recoverCheckout} from "../seatPolicy";
import {syncStripeSubscription} from "../syncStripeSubscription";
import "server-only";

import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getPlanSlugFromStripePriceId } from "../stripePrices";
import { CURRENT_CATALOG } from "../catalog";
import { consumablesEnabled, monthlyAllowances, monthlyCreditsEnabled, stripeTestConfigured, topupPacks, WALLET_LABELS } from "./config";
import { expectedStripeLivemode } from "../phase1";
import { grantMonthlyCredits } from "./ledger";
import { CREDIT_PURPOSE, isCreditCheckout, isPaidMonthlyInvoice, matchesPaidTopup, monthlyWindow, objectId } from "./stripePolicy";

const STAGING_ORIGIN = "https://staging.frizeo.ro";
const billingUrl = `${STAGING_ORIGIN}/admin/billing/consumables`;

export async function makeTopupSession(input: { tenantId: string; email: string; sku: string; requestId: string }) {
  if (!consumablesEnabled() || !stripeTestConfigured()) throw new Error("test_checkout_unavailable");
  await requireBillingSandbox();
  const pack = topupPacks().find((item) => item.sku === input.sku);
  if (!pack) throw new Error("unknown_credit_pack");
  const stripe = getStripe();

  const { error: insertError } = await supabaseAdmin.from("frizeo3_credit_topups")
    .upsert({
      tenant_id: input.tenantId, request_id: input.requestId, sku: pack.sku,
      wallet: pack.wallet, units: pack.units, amount_minor: pack.amountMinor,
      stripe_price_id: pack.testPrice,
    }, { onConflict: "tenant_id,request_id", ignoreDuplicates: true });
  if (insertError) throw insertError;

  const { data: order, error } = await supabaseAdmin.from("frizeo3_credit_topups").select("*")
    .eq("tenant_id", input.tenantId).eq("request_id", input.requestId).single();
  if (error || !order) throw error ?? new Error("credit_order_not_found");
  if (order.sku !== pack.sku || order.state !== "pending") throw new Error("credit_order_conflict");

  if (order.stripe_session_id) {
    const existing = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
    if (existing.livemode || existing.status !== "open" || !existing.url) throw new Error("checkout_not_open");
    return existing.url;
  }
  if (Date.now() - Date.parse(order.created_at) > 60 * 60 * 1000) throw new Error("credit_order_expired");
  const metadata = { purpose: CREDIT_PURPOSE, order_id: order.id };
  let line: NonNullable<Stripe.Checkout.SessionCreateParams["line_items"]>[number];
  if (order.stripe_price_id) {
    const price = await stripe.prices.retrieve(order.stripe_price_id);
    if (price.livemode || !price.active || price.type !== "one_time" ||
      price.unit_amount !== order.amount_minor || price.currency !== "ron") {
      throw new Error("credit_test_price_mismatch");
    }
    line = { price: price.id, quantity: 1 };
  } else {
    line = {
      quantity: 1,
      price_data: {
        currency: "ron", unit_amount: order.amount_minor,
        product_data: { name: `[TEST] ${order.units} credite ${WALLET_LABELS[pack.wallet]}` },
      },
    };
  }
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    success_url: `${billingUrl}?checkout=returned`,
    cancel_url: billingUrl,
    customer_email: input.email,
    client_reference_id: order.id,
    line_items: [line],
    metadata,
    payment_intent_data: { metadata },
  }, { idempotencyKey: `frizeo3-topup-${order.id}` });
  if (session.livemode || !session.url) throw new Error("invalid_credit_checkout_session");
  const { error: saveError } = await supabaseAdmin.from("frizeo3_credit_topups")
    .update({ stripe_session_id: session.id }).eq("tenant_id", input.tenantId).eq("id", order.id);
  if (saveError) throw saveError;
  return session.url;
}

async function applyTopup(orderId: string, paymentId: string, hold: boolean) {
  const { error } = await supabaseAdmin.rpc("frizeo3_credit_topup_apply", {
    p_order: orderId, p_payment: paymentId, p_hold: hold,
  });
  if (error) throw error;
}

async function eventProcessed(eventId: string) {
  const { data, error } = await supabaseAdmin.from("frizeo3_credit_stripe_events")
    .select("event_id").eq("event_id", eventId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function markEvent(event: Stripe.Event) {
  const { error } = await supabaseAdmin.from("frizeo3_credit_stripe_events")
    .upsert({ event_id: event.id, event_type: event.type }, { onConflict: "event_id", ignoreDuplicates: true });
  if (error) throw error;
}

async function fulfillCheckout(session: Stripe.Checkout.Session): Promise<boolean> {
  if (session.payment_status !== "paid") return false;
  const orderId = session.metadata?.order_id;
  const paymentId = objectId(session.payment_intent);
  if (!orderId || !paymentId) throw new Error("credit_checkout_missing_reference");
  const { data: order, error } = await supabaseAdmin.from("frizeo3_credit_topups").select("*").eq("id", orderId).single();
  if (error || !order) throw error ?? new Error("credit_order_not_found");
  if (!matchesPaidTopup(session, order)) throw new Error("credit_checkout_mismatch");
  const payment = await getStripe().paymentIntents.retrieve(paymentId, { expand: ["latest_charge"] });
  const charge = payment.latest_charge;
  if (payment.livemode || payment.status !== "succeeded" || payment.amount_received !== order.amount_minor ||
      payment.metadata.purpose !== CREDIT_PURPOSE || payment.metadata.order_id !== orderId ||
      !charge || typeof charge === "string") {
    throw new Error("credit_payment_mismatch");
  }
  await applyTopup(order.id, paymentId, charge.amount_refunded > 0 || charge.disputed);
  return true;
}

// Return true only for top-up events, keeping the existing subscription
// refund workflow independent.
export async function handleTopupEvent(event: Stripe.Event): Promise<boolean> {
  if (!consumablesEnabled() || event.livemode) return false;
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const incoming = event.data.object;
    if (!isCreditCheckout(incoming)) return false;
    if (await eventProcessed(event.id)) return true;
    const session = await getStripe().checkout.sessions.retrieve(incoming.id);
    if (await fulfillCheckout(session)) await markEvent(event);
    return true;
  }

  if (event.type !== "charge.refunded" && event.type !== "charge.dispute.created" &&
      event.type !== "refund.created" && event.type !== "refund.updated" && event.type !== "refund.failed") return false;
  if (await eventProcessed(event.id)) return true;
  const object = event.data.object;
  const paymentId = objectId(object.payment_intent);
  if (!paymentId) return false;
  const payment = await getStripe().paymentIntents.retrieve(paymentId, { expand: ["latest_charge"] });
  const orderId = payment.metadata.order_id;
  if (payment.livemode || payment.metadata.purpose !== CREDIT_PURPOSE || !orderId) return false;
  const charge = payment.latest_charge;
  if (event.type === "charge.dispute.created" ||
      (typeof charge === "object" && charge && charge.amount_refunded > 0)) {
    await applyTopup(orderId, paymentId, true);
    await markEvent(event);
  }
  return true;
}

export async function grantPaidInvoiceCredits(
  eventId: string, invoice: Stripe.Invoice, subscription: Stripe.Subscription,
) {
  const livemode = expectedStripeLivemode();
  if (!monthlyCreditsEnabled() || livemode === null || subscription.livemode !== livemode ||
    invoice.livemode !== livemode ||
    !isPaidMonthlyInvoice(invoice, livemode) || subscription.status !== "active" ||
    objectId(invoice.customer) !== objectId(subscription.customer) ||
    await eventProcessed(eventId)) return;

  const { data: local, error } = await supabaseAdmin.from("subscriptions")
    .select("tenant_id,status,entitlement_catalog,stripe_customer_id")
    .eq("stripe_subscription_id", subscription.id).maybeSingle();
  if (error) throw error;
  if (!local || local.status !== "active" || local.entitlement_catalog !== CURRENT_CATALOG ||
    local.stripe_customer_id !== objectId(invoice.customer)) return;

  if (subscription.metadata.commercial === commercial.version) {
    const {base,extra}=seatPrices();
    const lines=invoice.lines.has_more ? getStripe().invoices.listLineItems(invoice.id) : invoice.lines.data;
    const items=[];
    for await (const line of lines) {
      const window=monthlyWindow(line,subscription.id,livemode);
      if (window) items.push({...window,price:{id:window.priceId},quantity:line.quantity});
    }
    const quote=purchasedSeats(items,base,extra);
    const {start,end}=items[0];
    if (items.some(i=>i.start!==start || i.end!==end) || start*1000>Date.now() || end*1000<=Date.now()) return;
    const grant=await supabaseAdmin.rpc("phase6_monthly",{p_tenant:local.tenant_id,
      p_ref:subscription.id+":"+start,p_expiry:new Date(end*1000).toISOString(),p_event:eventId,
      p_whatsapp:0,p_ai:quote.marketing_ai,p_assistant:quote.assistant,p_email:quote.email});
    if (grant.error) throw grant.error;
    return;
  }
  const windows: Array<{ start: number; end: number; slug: "pro" | "pro-plus" | "business" }> = [];
  const lines = invoice.lines.has_more ? getStripe().invoices.listLineItems(invoice.id) : invoice.lines.data;
  for await (const line of lines) {
    const window = monthlyWindow(line, subscription.id, livemode);
    if (!window) continue;
    const basePlan = getPlanSlugFromStripePriceId(window.priceId);
    const slug = basePlan ?? (window.priceId === process.env.FRIZEO_3_BUSINESS_STRIPE_TEST_PRICE?.trim() ? "business" : null);
    if (slug === "pro" || slug === "pro-plus" || slug === "business") windows.push({ ...window, slug });
  }
  // The recurring allowance belongs to one paid Frizeo plan line.
  if (windows.length !== 1) return;
  const [{ start, end, slug }] = windows;
  if (end * 1000 <= Date.now()) return;
  const allowance = monthlyAllowances(slug);
  const expiresAt = new Date(end * 1000).toISOString();
  await grantMonthlyCredits({ tenantId: local.tenant_id, ref: `${subscription.id}:${start}`,
    eventId, expiresAt, whatsApp: allowance.whatsapp, ai: allowance.marketing_ai });
}

export async function reconcileTestCredits(tenantId: string) {
  if (!consumablesEnabled() || !stripeTestConfigured()) throw new Error("credit_reconciliation_disabled");
  const stripe = getStripe();
  await requireBillingSandbox();
  const [orders, subscriptionRow] = await Promise.all([
    supabaseAdmin.from("frizeo3_credit_topups").select("id,stripe_session_id")
      .eq("tenant_id", tenantId).in("state", ["pending", "paid"])
      .not("stripe_session_id", "is", null).order("created_at", { ascending: false }).limit(10),
    supabaseAdmin.from("subscriptions").select("stripe_subscription_id, entitlement_catalog, stripe_customer_id, checkout_lock")
      .eq("tenant_id", tenantId).maybeSingle(),
  ]);
  if (orders.error || subscriptionRow.error) throw orders.error ?? subscriptionRow.error;
  for (const order of orders.data ?? []) {
    const session = await stripe.checkout.sessions.retrieve(order.stripe_session_id);
    if (session.metadata?.order_id !== order.id) throw new Error("credit_order_reconciliation_mismatch");
    await fulfillCheckout(session);
  }
  const localSubscription = subscriptionRow.data;
  if (!localSubscription?.stripe_customer_id) return;
  const customer = localSubscription.stripe_customer_id;
  let id = localSubscription.stripe_subscription_id;
  if (!id && localSubscription.checkout_lock) {
    const page = await stripe.subscriptions.list({ customer, status: "all", limit: 100 });
    id = recoverCheckout(page, tenantId, customer, localSubscription.checkout_lock)?.id;
  }
  if (!id) return;
  const subscription = await stripe.subscriptions.retrieve(id);
  if (subscription.livemode || subscription.customer !== customer ||
      (subscription.metadata.tenant_id && subscription.metadata.tenant_id !== tenantId))
    throw Error("subscription_conflict");
  if (subscription.metadata.commercial===commercial.version) {
    if (subscription.metadata.tenant_id!==tenantId) throw Error("tenant_mismatch");
    await syncStripeSubscription(subscription,tenantId);
  }
  if (subscription.status !== "active" || (subscription.metadata.commercial!==commercial.version && localSubscription.entitlement_catalog!==CURRENT_CATALOG)) return;
  const invoices = stripe.invoices.list({ subscription: subscription.id, status: "paid", limit: 25 });
  // Prorations may fill several pages before the actual renewal.
  for await (const invoice of invoices) {
    if (invoice.created < subscription.items.data[0].current_period_start - 86400) break;
    await grantPaidInvoiceCredits(`reconcile:${invoice.id}`, invoice, subscription);
  }
}
