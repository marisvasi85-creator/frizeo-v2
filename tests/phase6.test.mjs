import test from "node:test";
import assert from "node:assert/strict";
import {purchasedSeats, validPrice} from "../lib/billing/seatPolicy.ts";
import {resolveEntitlements,decideEntitlement} from "../lib/billing/entitlements.ts";
import {CURRENT_CATALOG} from "../lib/billing/catalog.ts";
import {subscriptionItems} from "../lib/billing/commercial.ts";
const line=(id,quantity)=>({price:{id},quantity});
test("checkout and paid lines agree in either order",()=>{
  for (const n of [1,2,3,5,10]) {
    const items=subscriptionItems(n,n,"base","extra").reverse().map(i=>line(i.price,i.quantity));
    assert.equal(purchasedSeats(items,"base","extra").seats,n);
  }
});
test("wrong prices, duplicate bases and invalid quantities fail closed",()=>{
  const base=line("base",1);
  for (const items of [[],[base,base],[line("base",2)],[line("extra",1)],[base,line("old",2)],
    [base,line("extra",0)],[base,line("extra",-1)],[base,line("extra",1.3)]])
    assert.throws(()=>purchasedSeats(items,"base","extra"));
  const p={active:true,livemode:false,currency:"ron",unit_amount:6900,recurring:{interval:"month",interval_count:1,usage_type:"licensed"}};
  assert.ok(validPrice(p,"base"));
  assert.ok(validPrice({...p,unit_amount:3900},"extra"));
  for (const bad of [{livemode:true},{active:false},{currency:"eur"},{recurring:null},{unit_amount:7900}])
    assert.equal(validPrice({...p,...bad},"base"),false);
});
test("paid team seats and overdue downgrade preserve booking",()=>{
  const plan={slug:"pro",status:"active",commercial_seats:10,entitlement_catalog:CURRENT_CATALOG};
  assert.equal(resolveEntitlements(plan,true).seatLimit,10);
  assert.equal(resolveEntitlements(plan,true).invites,true);
  for (const status of ["past_due","unpaid","canceled"]) {
    const free=resolveEntitlements({...plan,status},true);
    assert.equal(free.seatLimit,5);
    assert.ok(decideEntitlement(free,"booking").allowed);
    assert.ok(decideEntitlement(free,"credit_purchase").allowed);
    assert.equal(decideEntitlement(free,"assistant_ai").allowed,false);
  }
});
test("team growth during checkout suspends premium independently from payment",()=>{
  const plan={slug:"pro",status:"active",commercial_seats:2,entitlement_catalog:CURRENT_CATALOG};
  for (const active_seats of [3,null]){
    const choice=resolveEntitlements({...plan,active_seats},true);
    assert.equal(choice.seatLimit,2);
    assert.equal(decideEntitlement(choice,"analytics").allowed,false);
    assert.ok(decideEntitlement(choice,"booking").allowed);
  }
  assert.equal(resolveEntitlements({...plan,active_seats:2},true).slug,"pro");
});

import Stripe from "stripe";
test("Stripe SDK authenticates raw payloads and rejects changed or stale test events",()=>{
  const stripe=new Stripe("sk_test_fixture");
  const secret=crypto.randomUUID();
  const payload=JSON.stringify({id:"evt_fixture",type:"invoice.paid",livemode:false});
  const header=stripe.webhooks.generateTestHeaderString({payload,secret});
  assert.equal(stripe.webhooks.constructEvent(payload,header,secret).id,"evt_fixture");
  assert.throws(()=>stripe.webhooks.constructEvent(payload+" ",header,secret));
  assert.throws(()=>stripe.webhooks.constructEvent(payload,header,crypto.randomUUID()));
  const stale=stripe.webhooks.generateTestHeaderString({payload,secret,timestamp:Math.floor(Date.now()/1000)-600});
  assert.throws(()=>stripe.webhooks.constructEvent(payload,stale,secret));
});

import { recoverCheckout, matchesBillingCustomer } from "../lib/billing/seatPolicy.ts";
import { commercial, quotePro } from "../lib/billing/commercial.ts";
import { isPaidMonthlyInvoice } from "../lib/billing/consumables/stripePolicy.ts";

test("commercial amounts, pooled allowances and invoice eligibility", () => {
  for (const [n,amount,ai,assistant,email] of [[1,69,100,50,500],[2,108,150,75,750],[3,147,200,100,1000],[5,225,300,150,1500]]) {
    const q=quotePro(n);
    assert.deepEqual([q.amount,q.marketing_ai,q.assistant,q.email],[amount,ai,assistant,email]);
  }
  const paid={livemode:false,status:"paid",amount_paid:6900,billing_reason:"subscription_create"};
  assert.ok(isPaidMonthlyInvoice(paid));
  assert.ok(isPaidMonthlyInvoice({...paid,billing_reason:"subscription_cycle"}));
  for (const bad of [{livemode:true},{status:"open"},{amount_paid:0},{billing_reason:"subscription_update"}])
    assert.equal(isPaidMonthlyInvoice({...paid,...bad}),false);
  assert.ok(isPaidMonthlyInvoice({...paid,livemode:true}, true));
});

test("recovery requires one sandbox subscription bound to the exact checkout", () => {
  const metadata={commercial:commercial.version,tenant_id:"t",checkout_lock:"lock"};
  const sub={status:"active",livemode:false,customer:"cus",metadata};
  const find=(data,has_more=false)=>recoverCheckout({data,has_more},"t","cus","lock");
  const old={...sub,status:"canceled"};
  assert.equal(find([old]),null);
  assert.equal(find([old,sub]),sub);
  assert.throws(()=>find([sub],true));
  assert.throws(()=>find([sub,sub]));
  for (const bad of [{customer:"other"},{livemode:true},{metadata:{}},
      {metadata:{...metadata,tenant_id:"other"}},{metadata:{...metadata,checkout_lock:"expired"}}])
    assert.throws(()=>find([{...sub,...bad}]));
  assert.ok(matchesBillingCustomer(sub,"t"));
  assert.equal(matchesBillingCustomer(sub,"other"),false);
  assert.equal(matchesBillingCustomer({...sub,deleted:true},"t"),false);
  assert.equal(matchesBillingCustomer({...sub,livemode:true},"t"),false);
});

import { coversProPeriod } from "../lib/billing/consumables/stripePolicy.ts";
test("commercial activation needs the paid base for this customer and current period",()=>{
  const start=10, end=start+30*86400;
  const line={livemode:false,amount:6900,quantity:1,period:{start,end},
    parent:{subscription_item_details:{subscription:"sub",proration:false}},
    pricing:{price_details:{price:"base"}}};
  const invoice={livemode:false,currency:"ron",customer:"cus",status:"paid",amount_paid:6900,
    billing_reason:"subscription_cycle",parent:{subscription_details:{subscription:"sub"}},lines:{data:[line]}};
  const valid=i=>coversProPeriod(i,"sub","cus","base",start,end);
  assert.ok(valid(invoice));
  for (const bad of [{customer:"other"},{currency:"eur"},{parent:null},{status:"open"},
      {billing_reason:"subscription_update"},{lines:{data:[{...line,period:{start:0,end}}]}}])
    assert.equal(valid({...invoice,...bad}),false);
});
