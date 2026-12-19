import assert from "node:assert/strict";
import test from "node:test";
import {
  CREDIT_PURPOSE, matchesPaidTopup, isPaidMonthlyInvoice, monthlyWindow,
} from "../lib/billing/consumables/stripePolicy.ts";
import { isWallet, monthlyAllowances, topupPacks } from "../lib/billing/consumables/config.ts";

const order = { id: "order-a", amount_minor: 1000, stripe_session_id: "cs_test_a" };
const paid = {
  livemode: false, id: "cs_test_a", mode: "payment", status: "complete", payment_status: "paid",
  metadata: { purpose: CREDIT_PURPOSE, order_id: order.id }, client_reference_id: order.id,
  currency: "ron", amount_total: 1000,
};

test("top-ups accept only the tracked paid Test session, exact amount and currency", () => {
  assert.equal(matchesPaidTopup(paid, order), true);
  for (const change of [
    { livemode: true }, { mode: "subscription" }, { status: "open" },
    { payment_status: "unpaid" }, { payment_status: "no_payment_required" },
    { id: "cs_test_b" }, { amount_total: 999 }, { currency: "eur" },
    { client_reference_id: "order-b" }, { metadata: { purpose: CREDIT_PURPOSE, order_id: "order-b" } },
  ]) {
    assert.equal(matchesPaidTopup({ ...paid, ...change }, order), false);
  }
});

test("monthly allowance eligibility excludes zero, unpaid, live and proration invoices", () => {
  const invoice = { livemode: false, status: "paid", amount_paid: 7900, billing_reason: "subscription_cycle" };
  assert.equal(isPaidMonthlyInvoice(invoice), true);
  assert.equal(isPaidMonthlyInvoice({ ...invoice, billing_reason: "subscription_create" }), true);
  for (const change of [
    { livemode: true }, { status: "open" }, { amount_paid: 0 }, { billing_reason: "subscription_update" },
  ]) assert.equal(isPaidMonthlyInvoice({ ...invoice, ...change }), false);
});

test("monthly windows identify the paid recurring line instead of the current plan", () => {
  const item = { proration: false, subscription: "sub_fixture_a" };
  const line = {
    livemode: false, amount: 7900, period: { start: 100, end: 100 + 31 * 86400 },
    parent: { subscription_item_details: item },
    pricing: { price_details: { price: "price_fixture_a" } },
  };
  assert.deepEqual(monthlyWindow(line, "sub_fixture_a"), { priceId: "price_fixture_a", start: 100, end: line.period.end });
  assert.equal(monthlyWindow(line, "sub_fixture_b"), null);
  assert.equal(monthlyWindow({ ...line, parent: { subscription_item_details: { ...item, proration: true } } }, "sub_fixture_a"), null);
  assert.equal(monthlyWindow({ ...line, period: { start: 100, end: 100 + 365 * 86400 } }, "sub_fixture_a"), null);
});

test("every top-up maps to one wallet, and SMS is excluded from monthly grants", () => {
  const packs = topupPacks();
  assert.deepEqual(packs.map((pack) => pack.wallet), ["whatsapp", "sms", "marketing_ai"]);
  assert.equal(new Set(packs.map((pack) => pack.sku)).size, 3);
  assert.equal(isWallet("__proto__"), false);
  assert.equal(monthlyAllowances("pro").sms, 0);
  assert.equal(monthlyAllowances("pro-plus").sms, 0);
  assert.equal(monthlyAllowances("business").sms, 0);
});
