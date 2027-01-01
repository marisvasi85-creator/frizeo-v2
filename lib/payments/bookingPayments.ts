import "server-only";
import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { connectConfigured, connectEntitled, connectOrigin, connectStripe } from "./testMode";

export type BookingPayment = {
  id: string;
  public_token: string;
  request_id: string | null;
  booking_id: string | null;
  tenant_id: string;
  account_id: string;
  checkout_id: string | null;
  intent_id: string | null;
  charge_id: string | null;
  refund_id: string | null;
  refund_status: string | null;
  amount_minor: number;
  service_total_minor: number;
  refunded_minor: number;
  service_name: string;
  barber_id: string;
  service_id: string;
  currency: "ron";
  accepted_at: string;
  hold_expires_at: string;
  paid_at: string | null;
  disputed: boolean;
  failure_code: string | null;
  status: "pending" | "expired" | "paid" | "refund_required" | "refund_pending" | "refund_failed" | "refunded";
};

export const isPaymentUuid = (input: unknown): input is string =>
  typeof input === "string" && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input);

export function paymentPath(token: string) {
  return `/booking/payment/${token}`;
}

export async function paymentForBooking(bookingId: string): Promise<BookingPayment | null> {
  const { data, error } = await supabaseAdmin.from("frizeo5_booking_payments").select("*").eq("booking_id", bookingId).maybeSingle();
  if (error) throw new Error("payment_lookup_failed");
  return data as BookingPayment | null;
}

export async function paymentByToken(token: string): Promise<BookingPayment | null> {
  if (!isPaymentUuid(token)) return null;
  const { data, error } = await supabaseAdmin.from("frizeo5_booking_payments").select("*").eq("public_token", token).maybeSingle();
  if (error) throw new Error("payment_lookup_failed");
  return data as BookingPayment | null;
}

export async function paymentForRetry(input: {
  requestId: string; barberId: string; serviceId: string; date: string; start: string; phone: string;
}) {
  const { data, error } = await supabaseAdmin.from("frizeo5_booking_payments")
    .select("*, bookings!inner(date,start_time,client_phone)").eq("request_id", input.requestId)
    .eq("barber_id", input.barberId).eq("service_id", input.serviceId).maybeSingle();
  if (error) throw new Error("payment_lookup_failed");
  const hold = data?.bookings as unknown as { date: string; start_time: string; client_phone: string } | null;
  if (!hold || hold.date !== input.date || hold.start_time.slice(0, 5) !== input.start.slice(0, 5) ||
      hold.client_phone !== input.phone) return null;
  return data as unknown as BookingPayment;
}

export async function beginBookingPayment(input: {
  bookingId: string; requestId: string | null; version: number; amount: number;
  clientName: string; phone: string; email: string | null; notes: string | null;
}) {
  const { data, error } = await supabaseAdmin.rpc("frizeo5_begin_payment", {
    p_booking: input.bookingId, p_request: input.requestId, p_policy: input.version, p_amount: input.amount,
    p_client_name: input.clientName, p_phone: input.phone, p_email: input.email, p_notes: input.notes,
  });
  if (error || !data) throw new Error(error?.message ?? "payment_start_failed");
  return data as BookingPayment;
}

export async function checkoutLocation(payment: BookingPayment): Promise<{ checkoutUrl: string; paymentPath: string }> {
  const path = paymentPath(payment.public_token);
  if (payment.status !== "pending" || Date.parse(payment.hold_expires_at) <= Date.now()) {
    return { checkoutUrl: path, paymentPath: path };
  }
  if (!connectConfigured() || !(await connectEntitled(payment.tenant_id))) throw new Error("checkout_unavailable");
  const stripe = connectStripe();
  const params = { stripeAccount: payment.account_id };
  if (payment.checkout_id) {
    const checkout = await stripe.checkout.sessions.retrieve(payment.checkout_id, {}, params);
    if (checkout.livemode) throw new Error("test_checkout_required");
    return { checkoutUrl: checkout.status === "open" && checkout.url ? checkout.url : path, paymentPath: path };
  }
  const returnUrl = `${connectOrigin}${path}`;
  const metadata = { frizeo_attempt: payment.id, frizeo_module: "booking_connect_test" };
  const checkout = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: ["card"],
    client_reference_id: payment.id,
    metadata,
    payment_intent_data: { metadata },
    line_items: [{ quantity: 1, price_data: {
      currency: payment.currency, unit_amount: payment.amount_minor,
      product_data: { name: `Programare de test · ${payment.service_name}` },
    } }],
    // Checkout has a minimum lifetime of 30 minutes. The existing slot is still held for ten.
    expires_at: Math.floor(Date.parse(payment.accepted_at) / 1000) + 32 * 60,
    success_url: returnUrl,
    cancel_url: returnUrl,
  }, { ...params, idempotencyKey: `frizeo5-checkout:${payment.id}` });
  if (checkout.livemode || !checkout.url) throw new Error("test_checkout_required");
  const { data, error } = await supabaseAdmin.from("frizeo5_booking_payments").update({
    checkout_id: checkout.id, updated_at: new Date().toISOString(),
  }).eq("id", payment.id).eq("account_id", payment.account_id)
    .or(`checkout_id.is.null,checkout_id.eq.${checkout.id}`).select("id").maybeSingle();
  if (error || !data) throw new Error("checkout_projection_failed");
  return { checkoutUrl: checkout.url, paymentPath: path };
}

async function expireUnpaid(payment: BookingPayment) {
  if (!payment.booking_id) return;
  const { error } = await supabaseAdmin.from("bookings").update({ status: "cancelled" })
    .eq("id", payment.booking_id).eq("tenant_id", payment.tenant_id)
    .eq("status", "pending").eq("frizeo5_payment_required", true);
  if (error) throw new Error("payment_expiry_failed");
}

function providerId<T extends { id: string }>(resource: T | string | null | undefined) {
  return typeof resource === "string" ? resource : resource?.id;
}

export async function reconcileCheckout(payment: BookingPayment) {
  const stripe = connectStripe();
  const params = { stripeAccount: payment.account_id };
  const expiredHold = Date.parse(payment.hold_expires_at) <= Date.now();
  if (!payment.checkout_id) {
    if (expiredHold && payment.status === "pending") await expireUnpaid(payment);
    return;
  }
  let checkout = await stripe.checkout.sessions.retrieve(payment.checkout_id, { expand: ["payment_intent.latest_charge"] }, params);
  if (checkout.livemode || checkout.id !== payment.checkout_id || checkout.mode !== "payment" ||
      checkout.client_reference_id !== payment.id || checkout.metadata?.frizeo_attempt !== payment.id ||
      checkout.currency !== payment.currency || checkout.amount_total !== payment.amount_minor) throw new Error("checkout_identity_mismatch");
  if (checkout.status === "open" && (expiredHold || payment.status === "expired")) {
    try {
      checkout = await stripe.checkout.sessions.expire(checkout.id, {}, params);
    } catch (error) {
      // Payment may have won the race with expiration.
      checkout = await stripe.checkout.sessions.retrieve(checkout.id, { expand: ["payment_intent.latest_charge"] }, params);
      if (checkout.status === "open") throw error;
    }
  }
  if (checkout.payment_status !== "paid") {
    if (payment.status === "pending" && (checkout.status === "expired" || expiredHold)) await expireUnpaid(payment);
    return;
  }
  if (checkout.status !== "complete") throw new Error("checkout_not_complete");
  const intent = typeof checkout.payment_intent === "object" ? checkout.payment_intent : null;
  const charge = typeof intent?.latest_charge === "object" ? intent.latest_charge : null;
  if (!intent || !charge || intent.livemode || charge.livemode || intent.status !== "succeeded" ||
      intent.metadata.frizeo_attempt !== payment.id || intent.amount_received !== payment.amount_minor ||
      intent.currency !== payment.currency || charge.currency !== payment.currency || !charge.paid || !charge.captured ||
      charge.amount_captured !== payment.amount_minor || providerId(charge.payment_intent) !== intent.id)
    throw new Error("payment_proof_invalid");
  const { data: status, error } = await supabaseAdmin.rpc("frizeo5_apply_paid", {
    p_payment: payment.id, p_account: payment.account_id, p_checkout: checkout.id,
    p_intent: intent.id, p_charge: charge.id, p_amount: intent.amount_received,
    p_received_at: new Date(charge.created * 1000).toISOString(),
    p_charge_clear: !charge.disputed && charge.amount_refunded === 0,
    p_disputed: charge.disputed,
  });
  if (error) throw new Error("payment_projection_failed");
  if (status === "refund_required") await reconcileRefund({
    ...payment, status, charge_id: charge.id, intent_id: intent.id, disputed: charge.disputed,
  });
  if (status === "refund_pending") await reconcileRefund({ ...payment, status, charge_id: charge.id, intent_id: intent.id });
}

export async function reconcileRefund(payment: BookingPayment, retryFailed = false) {
  if (!payment.charge_id || payment.disputed) return;
  const stripe = connectStripe();
  const params = { stripeAccount: payment.account_id };
  const charge = await stripe.charges.retrieve(payment.charge_id, {}, params);
  if (charge.livemode || charge.disputed || providerId(charge.payment_intent) !== payment.intent_id)
    return;
  const refunds = await stripe.refunds.list({ charge: charge.id, limit: 100 }, params);
  if (refunds.has_more) throw new Error("refund_review_required");
  let all = refunds.data;
  const succeeded = () => all.filter((refund) => refund.status === "succeeded").reduce((sum, refund) => sum + refund.amount, 0);
  const inFlight = () => all.some((refund) => refund.status === "pending" || refund.status === "requires_action");
  const appRefund = () => all.find((refund) => refund.metadata?.frizeo_attempt === payment.id);
  const shouldRefund = payment.status === "refund_required" || (retryFailed && payment.status === "refund_failed");
  const latest = appRefund();
  if (shouldRefund && succeeded() < payment.amount_minor && !inFlight() && (!latest || retryFailed)) {
    const remaining = payment.amount_minor - succeeded();
    const refund = await stripe.refunds.create({
      charge: charge.id, amount: remaining,
      metadata: { frizeo_attempt: payment.id, frizeo_module: "booking_connect_test" },
    }, { ...params, idempotencyKey: `frizeo5-refund:${payment.id}:${remaining}:${latest?.id ?? "initial"}` });
    all = [refund, ...all.filter((old) => old.id !== refund.id)];
  }
  const reference = appRefund();
  const status = succeeded() >= payment.amount_minor ? "refunded" : inFlight() ? "refund_pending"
    : reference?.status === "failed" || reference?.status === "canceled" ? "refund_failed"
    : payment.status === "refund_pending" ? "refund_required" : payment.status;
  const { error } = await supabaseAdmin.rpc("frizeo5_apply_refund", {
    p_payment: payment.id, p_status: status, p_refunded: succeeded(),
    p_refund_id: reference?.id ?? null, p_provider_status: reference?.status ?? null,
  });
  if (error) throw new Error("refund_projection_failed");
}

export async function refundAfterCancellation(bookingId: string, tenantId: string) {
  const payment = await paymentForBooking(bookingId);
  if (!payment || payment.tenant_id !== tenantId) return;
  if (payment.status === "refund_required" || payment.status === "refund_pending") await reconcileRefund(payment);
  else if (payment.status === "expired") await reconcileCheckout(payment);
}

export async function reconcilePaymentQueue() {
  const { data, error } = await supabaseAdmin.from("frizeo5_booking_payments").select("*")
    .eq("disputed", false)
    .or(`and(status.eq.pending,hold_expires_at.lte.${new Date().toISOString()}),status.in.(refund_required,refund_pending)`)
    .order("hold_expires_at").limit(15);
  if (error) throw new Error("payment_queue_read_failed");
  const queue = (data ?? []) as BookingPayment[];
  return Promise.allSettled(queue.map((payment) => payment.status === "pending"
    ? reconcileCheckout(payment) : reconcileRefund(payment)));
}
