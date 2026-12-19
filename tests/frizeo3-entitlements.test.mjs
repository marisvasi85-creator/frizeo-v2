import test from "node:test";
import assert from "node:assert/strict";
import { CURRENT_CATALOG, LEGACY_CATALOG, OFFER } from "../lib/billing/catalog.ts";
import { decideEntitlement, resolveEntitlements } from "../lib/billing/entitlements.ts";

test("the new offer resolves every plan, including Business preview and Custom", () => {
  for (const [slug, seats] of [["free", 5], ["pro", 1], ["pro-plus", 3], ["business", 5], ["custom", null]]) {
    const resolved = resolveEntitlements({ slug, status: "active", entitlement_catalog: CURRENT_CATALOG }, true);
    assert.equal(resolved.seatLimit, seats);
    assert.equal(resolved.smsReminder, false);
    assert.equal(resolved.invites, slug !== "pro");
    assert.equal(decideEntitlement(resolved, "booking").allowed, true);
    assert.equal(decideEntitlement(resolved, "booking").limit, null);
  }
  assert.equal(OFFER.business.price, 329);
});

test("contracted SMS and custom seats survive renewals, with suspended access on past_due", () => {
  const plan = { slug: "custom", status: "active", max_barbers: 9, entitlement_catalog: LEGACY_CATALOG };
  const active = resolveEntitlements(plan, true);
  assert.equal(active.smsReminder, true);
  assert.equal(active.smsExtended, true);
  assert.equal(active.seatLimit, 9);
  const overdue = resolveEntitlements({ ...plan, status: "past_due" }, true);
  assert.equal(overdue.smsReminder, false);
  assert.equal(overdue.seatLimit, 5);
  assert.equal(resolveEntitlements(plan, true).smsReminder, true);
});

test("a legacy trial stops granting SMS at expiry even with cleanup disabled", () => {
  const plan = { slug: "pro-plus", status: "trialing", entitlement_catalog: LEGACY_CATALOG, trial_ends_at: "2026-12-19T10:00:00Z" };
  const expires = Date.parse(plan.trial_ends_at);
  assert.equal(resolveEntitlements(plan, true, expires - 1).smsReminder, true);
  const expired = resolveEntitlements(plan, true, expires);
  assert.equal(expired.smsReminder, false);
  assert.equal(expired.seatLimit, 5);
});

test("demo grants are scoped by capability, time, revocation and quota", () => {
  const free = resolveEntitlements({ slug: "free", status: "active" }, true);
  const now = Date.parse("2026-12-19T10:00:00Z");
  const demo = { capability: "marketing_ai", starts_at: "2026-12-19T09:00:00Z",
    expires_at: "2026-12-19T11:00:00Z", quota: 4, revoked_at: null };
  const decision = decideEntitlement(free, "marketing_ai", { demo, now });
  assert.equal(decision.source, "demo");
  assert.equal(decision.limit, 4);
  assert.equal(decideEntitlement(free, "assistant_ai", { demo, now }).allowed, false);
  assert.equal(decideEntitlement(free, "marketing_ai", { demo, now: Date.parse(demo.expires_at) }).allowed, false);
  assert.equal(decideEntitlement(free, "marketing_ai", { demo: { ...demo, revoked_at: demo.starts_at }, now }).allowed, false);
  assert.equal(decideEntitlement(free, "sms_addon", { demo, now }).allowed, false);
  assert.equal(decideEntitlement(free, "online_payments", { demo, now }).allowed, false);
});

test("the resolver preserves legacy Free limits outside Phase 1", () => {
  const free = resolveEntitlements({ slug: "free", max_barbers: 1, status: "active" }, false);
  assert.equal(free.seatLimit, 1);
  assert.equal(free.invites, false);
});
