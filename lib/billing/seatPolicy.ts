import { commercial, quotePro } from "./commercial";

type Item = { price: { id: string }; quantity?: number | null };
export function purchasedSeats(items: Item[], base: string, extra: string) {
  if (!base || !extra || base === extra || items.length < 1 || items.length > 2) throw Error("invalid_catalog");
  const primary = items.filter(i => i.price.id === base);
  const added = items.filter(i => i.price.id === extra);
  if (primary.length !== 1 || primary[0].quantity !== 1 || added.length !== items.length - 1)
    throw Error("unexpected_subscription_items");
  const count = added.length ? added[0].quantity : 0;
  if (count == null || !Number.isSafeInteger(count) || count < added.length || count >= 99999)
    throw Error("invalid_seats");
  return quotePro(1 + count);
}

export function validPrice(p: { active:boolean; livemode:boolean; currency:string; unit_amount:number|null;
  recurring: {interval:string; interval_count:number; usage_type:string} | null }, kind: "base"|"extra",
  livemode = false) {
  return p.active && p.livemode === livemode && p.currency === "ron" && p.unit_amount === commercial[kind]*100 &&
    p.recurring?.interval === "month" && p.recurring.interval_count === 1 && p.recurring.usage_type === "licensed";
}

type Candidate = {
  status: string;
  customer: unknown;
  livemode: boolean;
  metadata: Record<string, string>;
};

// Never adopt an unrelated subscription just because it has the same customer.
export function recoverCheckout<T extends Candidate>(
  page: { has_more: boolean; data: T[] },
  tenant: string, customer: string, lock: string, livemode = false
): T | null {
  const open = page.data.filter(s => !["canceled", "incomplete_expired"].includes(s.status));
  if (page.has_more || open.length > 1) throw Error("ambiguous_subscription");
  const sub = open[0];
  if (!sub) return null;
  if (!lock || sub.livemode !== livemode || sub.customer !== customer || sub.metadata.tenant_id !== tenant ||
      sub.metadata.commercial !== commercial.version || sub.metadata.checkout_lock !== lock)
    throw Error("subscription_conflict");
  return sub;
}

export function matchesBillingCustomer(
  customer: { deleted?: boolean | void; livemode?: boolean; metadata?: Record<string, string> },
  tenant: string, livemode = false
) {
  return !!tenant && !customer.deleted && customer.livemode === livemode && customer.metadata?.tenant_id === tenant;
}
