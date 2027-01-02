import type Stripe from "stripe";

export const CREDIT_PURPOSE = "frizeo3_credit_topup";

export function objectId(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id ?? null;
}

export function isCreditCheckout(session: Stripe.Checkout.Session) {
  return session.metadata?.purpose === CREDIT_PURPOSE;
}

export function matchesPaidTopup(session: Stripe.Checkout.Session, order: {
  id: string; amount_minor: number; stripe_session_id: string | null;
}) {
  return isCreditCheckout(session) && session.livemode === false && session.mode === "payment" &&
    session.payment_status === "paid" && session.status === "complete" &&
    session.metadata?.order_id === order.id && session.client_reference_id === order.id &&
    (!order.stripe_session_id || session.id === order.stripe_session_id) &&
    session.currency === "ron" && session.amount_total === order.amount_minor;
}

export function isPaidMonthlyInvoice(invoice: Stripe.Invoice, livemode = false) {
  return invoice.livemode === livemode && invoice.status === "paid" && invoice.amount_paid > 0 &&
    (invoice.billing_reason === "subscription_create" || invoice.billing_reason === "subscription_cycle");
}

export function monthlyWindow(line: Stripe.InvoiceLineItem, subscriptionId: string, livemode = false) {
  const item = line.parent?.subscription_item_details;
  const priceId = objectId(line.pricing?.price_details?.price);
  const { start, end } = line.period;
  if (line.livemode !== livemode || !item || item.proration ||
      objectId(item.subscription ?? line.subscription) !== subscriptionId ||
      line.amount <= 0 || !priceId || !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) || end - start < 27 * 86400 || end - start > 32 * 86400) {
    return null;
  }
  return { priceId, start, end };
}

// A paid proration is not proof of the recurring base for this period.
export function coversProPeriod(invoice: Stripe.Invoice, subscription: string, customer: string,
  base: string, start: number, end: number, livemode = false) {
  return isPaidMonthlyInvoice(invoice, livemode) && invoice.currency === "ron" &&
    objectId(invoice.customer) === customer &&
    objectId(invoice.parent?.subscription_details?.subscription) === subscription &&
    invoice.lines.data.some(line => {
      const window = monthlyWindow(line, subscription, livemode);
      return window?.priceId === base && window.start === start && window.end === end && line.quantity === 1;
    });
}
