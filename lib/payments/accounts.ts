import "server-only";
import type Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { connectConfigured, connectEntitled, connectOrigin, connectStripe } from "./testMode";

export async function syncConnectAccount(tenantId: string, account: Stripe.Account) {
  if (account.metadata?.frizeo_tenant_id !== tenantId) throw new Error("account_tenant_mismatch");
  const { error } = await supabaseAdmin.from("frizeo5_connect_accounts").upsert({
    tenant_id: tenantId, account_id: account.id, charges_enabled: account.charges_enabled === true &&
      account.capabilities?.card_payments === "active",
    payouts_enabled: account.payouts_enabled === true, details_submitted: account.details_submitted === true,
    disabled_reason: account.requirements?.disabled_reason ?? null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "tenant_id" });
  if (error) throw new Error("account_projection_failed");
}

export async function connectOnboarding(tenantId: string, actor: string) {
  if (!connectConfigured() || !(await connectEntitled(tenantId))) throw new Error("connect_unavailable");
  const stripe = connectStripe();
  const { data: existing, error } = await supabaseAdmin.from("frizeo5_connect_accounts")
    .select("account_id,disconnected_at").eq("tenant_id", tenantId).maybeSingle();
  if (error || existing?.disconnected_at) throw new Error("account_unavailable");
  const account = existing
    ? await stripe.accounts.retrieve(existing.account_id)
    : await stripe.accounts.create({
        type: "standard", country: "RO",
        metadata: { frizeo_tenant_id: tenantId, frizeo_module: "booking_connect_test" },
      }, { idempotencyKey: `frizeo-connect-test:account:${tenantId}` });
  await syncConnectAccount(tenantId, account);
  if (!existing) {
    await supabaseAdmin.from("frizeo5_payment_audit").insert({ tenant_id: tenantId, actor_id: actor, action: "connect_account_created" });
  }
  const link = await stripe.accountLinks.create({
    account: account.id, type: "account_onboarding",
    refresh_url: `${connectOrigin}/admin/payments?connect=refresh`,
    return_url: `${connectOrigin}/admin/payments?connect=return`,
    collection_options: { fields: "currently_due" },
  });
  return link.url;
}

export async function refreshConnectAccount(tenantId: string) {
  const { data, error } = await supabaseAdmin.from("frizeo5_connect_accounts")
    .select("account_id,disconnected_at").eq("tenant_id", tenantId).maybeSingle();
  if (error) throw new Error("account_read_failed");
  if (!data || data.disconnected_at) return;
  await syncConnectAccount(tenantId, await connectStripe().accounts.retrieve(data.account_id));
}
