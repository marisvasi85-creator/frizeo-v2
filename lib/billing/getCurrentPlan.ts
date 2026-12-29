import { cache } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const getCurrentPlan = cache(async (tenantId: string) => {
  const { data: subscription } = await supabaseAdmin
    .from("subscriptions")
    .select(
      `
        *,
        plans (*)
      `,
    )
    .eq("tenant_id", tenantId)
    .single();

  if (!subscription) {
    return null;
  }

  // Financial status always mirrors Stripe. Gate only the premium entitlement
  // if more barbers became active between quote and settlement.
  let active_seats: number | null | undefined;
  if (subscription.commercial_seats) {
    const team=await supabaseAdmin.from("barbers").select("id",{count:"exact",head:true})
      .eq("tenant_id",tenantId).eq("active",true);
    active_seats=team.error ? null : team.count;
  }
  return {
    ...subscription.plans,
    active_seats,
    commercial_seats: subscription.commercial_seats as number | null,
    trial_ends_at: subscription.trial_ends_at,
    status: subscription.status,
    entitlement_catalog: subscription.entitlement_catalog as string | undefined,
    stripe_subscription_id: subscription.stripe_subscription_id as string | null,
  };
});
