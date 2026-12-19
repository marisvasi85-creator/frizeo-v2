import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getAppUrl } from "@/lib/app/getAppUrl";
import { ensureBarberSlug } from "@/lib/barbers/ensureBarberSlug";
import { getCurrentPlan } from "@/lib/billing/getCurrentPlan";
import { resolveEntitlements } from "@/lib/billing/entitlements";
import { phase1Enabled } from "@/lib/billing/phase1";
import { barberInviteValidSinceIso } from "@/lib/barbers/inviteExpiry";
import BarbersClient from "./BarbersClient";

export default async function BarbersPage() {
  const session = await getAdminSession();

  if (!session?.tenantId) {
    redirect("/login");
  }

  if (session.role !== "owner") {
    redirect("/admin/dashboard");
  }

  const tenantId = session.tenantId;

  const [barbersRes, invitesRes, plan, tenantRes] =
    await Promise.all([
      supabaseAdmin
        .from("barbers")
        .select("id, display_name, phone, active, slug, tenant_id, user_id")
        .eq("tenant_id", tenantId)
        .order("display_name"),
      supabaseAdmin
        .from("barber_invitations")
        .select("id, full_name, email, phone, accepted, created_at")
        .eq("tenant_id", tenantId)
        .eq("accepted", false)
        .gte("created_at", barberInviteValidSinceIso())
        .order("created_at", { ascending: false }),
      getCurrentPlan(tenantId),
      supabaseAdmin.from("tenants").select("slug").eq("id", tenantId).single(),
    ]);

  const invitations = invitesRes.data || [];
  const tenant = tenantRes.data;

  const barbers = await Promise.all(
    (barbersRes.data || []).map(async (row) => {
      if (row.slug) return row;
      try {
        const slug = await ensureBarberSlug({
          id: row.id,
          tenant_id: row.tenant_id,
          display_name: row.display_name,
          slug: row.slug,
        });
        return { ...row, slug };
      } catch {
        return row;
      }
    }),
  );

  const activeBarbers = barbers.filter((b) => b.active).length;
  const pendingInvites = invitations.length;
  const { seatLimit: maxBarbers, slug: planSlug, invites: invitesAllowed } =
    resolveEntitlements(plan, phase1Enabled());
  const ownerBarber = barbers.find((b) => b.user_id === session.user.id);
  const ownerActsAsBarber = Boolean(ownerBarber?.active);
  const isOverLimit =
    maxBarbers !== null && activeBarbers > maxBarbers;

  const isTrial =
    plan?.status === "trialing" && planSlug !== "free" &&
    !plan?.stripe_subscription_id;
  const trialEnds = plan?.trial_ends_at
    ? new Date(plan.trial_ends_at)
    : null;
  // Server request time — countdown for admin display
  // eslint-disable-next-line react-hooks/purity -- intentional per-request clock
  const nowMs = Date.now();
  const trialDaysLeft = trialEnds
    ? Math.max(0, Math.ceil((trialEnds.getTime() - nowMs) / (1000 * 60 * 60 * 24)))
    : 0;

  return (
    <BarbersClient
      currentPlan={
        isTrial
          ? `Trial ${planSlug === "pro" ? "Pro" : "Pro+"} (${trialDaysLeft} zile)`
          : (planSlug === plan?.slug ? plan.name : "Free")
      }
      invitesAllowed={invitesAllowed}
      isTrial={isTrial}
      activeBarbers={activeBarbers}
      pendingInvites={pendingInvites}
      maxBarbers={maxBarbers}
      isOverLimit={isOverLimit}
      ownerUserId={session.user.id}
      ownerActsAsBarber={ownerActsAsBarber}
      tenantSlug={tenant?.slug ?? ""}
      appUrl={getAppUrl()}
      initialBarbers={barbers}
      initialInvitations={invitations}
    />
  );
}
