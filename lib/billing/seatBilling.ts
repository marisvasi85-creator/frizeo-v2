import "server-only";
import { getStripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBarberLimitState } from "@/lib/limits/checkBarberLimit";
import { getAppUrl } from "@/lib/app/getAppUrl";
import { subscriptionItems, commercial } from "./commercial";
import { matchesBillingCustomer, purchasedSeats, validPrice } from "./seatPolicy";
import { expectedStripeLivemode, isIsolatedStaging, isProductionRelease, phase1Enabled, usesSandboxBilling } from "./phase1";
import { stripeTestConfigured } from "./consumables/config";
import { resolveStripeCustomer } from "./stripeCheckout";
import { CURRENT_CATALOG } from "./catalog";

const TEST_BASE_PRICE = "price_1UqUMoCbCZEPbUud517FSduJ";
const TEST_EXTRA_PRICE = "price_1UqUMuCbCZEPbUuducXcPkmi";

function stripeLiveConfigured() {
  return /^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? "");
}

function livePriceId(name: "STRIPE_PRICE_PRO_BASE" | "STRIPE_PRICE_EXTRA_BARBER") {
  const value = process.env[name]?.trim() ?? "";
  if (!/^price_[A-Za-z0-9]+$/.test(value)) return null;
  if (value === TEST_BASE_PRICE || value === TEST_EXTRA_PRICE) return null;
  return value;
}

export function seatPrices() {
  if (usesSandboxBilling()) {
    const base = process.env.STRIPE_PRICE_PRO_BASE_TEST?.trim();
    const extra = process.env.STRIPE_PRICE_EXTRA_BARBER_TEST?.trim();
    if (!phase1Enabled() || !stripeTestConfigured() || base !== TEST_BASE_PRICE || extra !== TEST_EXTRA_PRICE)
      throw Error("Prețurile Stripe Test pentru Pro nu sunt configurate.");
    return { base, extra };
  }
  const base = livePriceId("STRIPE_PRICE_PRO_BASE");
  const extra = livePriceId("STRIPE_PRICE_EXTRA_BARBER");
  if (!isProductionRelease() || !phase1Enabled() || !stripeLiveConfigured() || !base || !extra || base === extra)
    throw Error("Prețurile Stripe Live pentru Pro nu sunt configurate.");
  return { base, extra };
}

export async function requireBillingSandbox() {
  if (usesSandboxBilling()) {
    if (!phase1Enabled() || !stripeTestConfigured()) throw Error("sandbox_required");
    const account = await getStripe().accounts.retrieveCurrent();
    if (account.id !== "acct_1TllXKCbCZEPbUud") throw Error("sandbox_mismatch");
    return;
  }
  if (!isProductionRelease() || !phase1Enabled() || !stripeLiveConfigured())
    throw Error("live_billing_required");
}

function billingReturnUrl() {
  if (isIsolatedStaging()) return "https://staging.frizeo.ro/admin/billing";
  return `${getAppUrl().replace(/\/$/, "")}/admin/billing`;
}

function billingModeAllowed(livemode: boolean) {
  return usesSandboxBilling() ? !livemode : isProductionRelease() && livemode;
}

export async function seatCheckout(tenantId:string, name:string, email:string, planId:string) {
  const { base, extra } = seatPrices();
  await requireBillingSandbox();
  const stripe = getStripe();
  const [a,b, team, local] = await Promise.all([stripe.prices.retrieve(base),stripe.prices.retrieve(extra),
    getBarberLimitState(tenantId),supabaseAdmin.from("subscriptions").select("*").eq("tenant_id",tenantId).single()]);
  const livemode = expectedStripeLivemode() === true;
  if (!validPrice(a,"base",livemode) || !validPrice(b,"extra",livemode) || !team || !local.data || local.error)
    throw Error("Configurația sau echipa nu poate fi verificată.");
  if (local.data.entitlement_catalog !== CURRENT_CATALOG)
    throw Error("Oferta anterioară se păstrează.");
  if (local.data.stripe_subscription_id) throw Error("Gestionează abonamentul existent.");
  const seats = Math.max(1, team.slotsUsed);
  if (seats>99999) throw Error("invalid_team_size");
  const items = subscriptionItems(team.activeCount,seats,base,extra);
  const lock = crypto.randomUUID();
  const now = Date.now();
  // Check before replacing an expired lease. A paid Checkout may still be awaiting its webhook.
  if (local.data.checkout_lock && local.data.stripe_customer_id) {
    const prior = await stripe.subscriptions.list({
      customer: local.data.stripe_customer_id, status: "all", limit: 100,
    });
    if (prior.has_more || prior.data.some(s => !["canceled","incomplete_expired"].includes(s.status)))
      throw Error("Abonamentul existent necesită reconciliere.");
  }
  const claim = supabaseAdmin.from("subscriptions").update({checkout_lock:lock,
    checkout_until:new Date(now+35*60000).toISOString()}).eq("tenant_id",tenantId)
    .is("stripe_subscription_id",null).or("checkout_until.is.null,checkout_until.lt."+new Date(now).toISOString());
  const lease = await (local.data.checkout_lock
    ? claim.eq("checkout_lock",local.data.checkout_lock)
    : claim.is("checkout_lock",null)).select("tenant_id").maybeSingle();
  if (!lease.data || lease.error) throw Error("Există deja o plată în curs sau accesul este indisponibil.");
  const { customerId } = await resolveStripeCustomer({customerId:local.data.stripe_customer_id,email,name,tenantId});
  const owner=await stripe.customers.retrieve(customerId);
  if (!matchesBillingCustomer(owner, tenantId, livemode)) throw Error("customer_mismatch");
  const existing = await stripe.subscriptions.list({customer:customerId,status:"all",limit:100});
  if (existing.has_more || existing.data.some(s=>!["canceled","incomplete_expired"].includes(s.status)))
    throw Error("Abonamentul existent necesită reconciliere.");
  const saved = await supabaseAdmin.from("subscriptions").update({stripe_customer_id:customerId})
    .eq("tenant_id",tenantId).eq("checkout_lock",lock).select("tenant_id").single();
  if (saved.error) throw Error("checkout_conflict");
  const metadata={tenant_id:tenantId,plan_id:planId,plan_slug:"pro",entitlement_catalog:CURRENT_CATALOG,
    commercial:commercial.version,checkout_lock:lock};
  const url=billingReturnUrl();
  const session=await stripe.checkout.sessions.create({customer:customerId,mode:"subscription",locale:"ro",
    line_items:items,metadata,subscription_data:{metadata},billing_address_collection:"required",
    customer_update:{name:"auto",address:"auto"},tax_id_collection:{enabled:true},
    success_url:url+"?checkout=success&session_id={CHECKOUT_SESSION_ID}",cancel_url:url+"?checkout=canceled",
    expires_at:Math.floor(now/1000)+32*60},{idempotencyKey:"p6-"+lock});
  if (!billingModeAllowed(session.livemode) || !session.url) throw Error("checkout_unavailable");
  return {url:session.url};
}

export async function adjustSeats(tenantId:string, action:"add"|"reduce"|"cancel") {
  const {base,extra}=seatPrices();
  const db=await supabaseAdmin.from("subscriptions").select("*").eq("tenant_id",tenantId).single();
  if (!db.data?.stripe_subscription_id || !db.data.commercial_seats) throw Error("subscription_missing");
  await requireBillingSandbox();
  const stripe=getStripe();
  const sub=await stripe.subscriptions.retrieve(db.data.stripe_subscription_id);
  if (!billingModeAllowed(sub.livemode) || sub.metadata.tenant_id!==tenantId || sub.metadata.commercial!==commercial.version ||
    sub.customer!==db.data.stripe_customer_id || sub.status!=="active" || sub.pending_update || sub.schedule ||
    sub.cancel_at_period_end || sub.items.has_more) throw Error("subscription_unavailable");
  const current=purchasedSeats(sub.items.data,base,extra);
  const team=await getBarberLimitState(tenantId);
  if (!team) throw Error("team_unavailable");
  const item=sub.items.data.find(i=>i.price.id===extra);
  const primary=sub.items.data.find(i=>i.price.id===base)!;
  const key=[sub.id,primary.current_period_start,current.seats,action].join("-");
  if (action==="cancel") {
    await stripe.subscriptions.update(sub.id,{cancel_at_period_end:true},{idempotencyKey:key});
  } else if (action==="add") {
    if (current.seats>=99999) throw Error("seat_limit");
    const price=await stripe.prices.retrieve(extra);
    if (!validPrice(price,"extra", expectedStripeLivemode() === true)) throw Error("invalid_price");
    const updated=await stripe.subscriptions.update(sub.id,{payment_behavior:"pending_if_incomplete",
      proration_behavior:"always_invoice",items:[{...(item?{id:item.id}:{price:extra}),quantity:current.seats}]},
      {idempotencyKey:key});
    return updated.pending_update ? "Plată în așteptare. Locul devine disponibil după plată." : "Modificare trimisă la Stripe.";
  } else {
    if (!item || current.seats<=Math.max(1,team.slotsUsed)) throw Error("seat_in_use");
    const schedule=await stripe.subscriptionSchedules.create({from_subscription:sub.id},{idempotencyKey:key+"-init"});
    await stripe.subscriptionSchedules.update(schedule.id,{end_behavior:"release",phases:[
      {start_date:schedule.phases[0].start_date,end_date:primary.current_period_end,
        items:subscriptionItems(team.activeCount,current.seats,base,extra),proration_behavior:"none"},
      {start_date:primary.current_period_end,duration:{interval:"month",interval_count:1},
        items:subscriptionItems(team.activeCount,current.seats-1,base,extra),proration_behavior:"none"},
    ]},{idempotencyKey:key});
  }
  return "Schimbarea se aplică la finalul perioadei.";
}
