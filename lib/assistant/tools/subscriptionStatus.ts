import { commercial } from "@/lib/billing/commercial";
import { getCurrentPlan } from "@/lib/billing/getCurrentPlan";
import { resolveEntitlements } from "@/lib/billing/entitlements";
import { phase1Enabled } from "@/lib/billing/phase1";
import { barberInviteValidSinceIso } from "@/lib/barbers/inviteExpiry";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { AssistantToolContext, AssistantToolResult } from "../types";

export async function subscriptionStatusTool(
  _args: Record<string, unknown>,
  ctx: AssistantToolContext,
): Promise<AssistantToolResult> {
  const [plan, subRes, activeRes, pendingRes] = await Promise.all([
    getCurrentPlan(ctx.tenantId),
    supabaseAdmin
      .from("subscriptions")
      .select("status, trial_ends_at, stripe_subscription_id")
      .eq("tenant_id", ctx.tenantId)
      .maybeSingle(),
    supabaseAdmin
      .from("barbers")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", ctx.tenantId)
      .eq("active", true),
    supabaseAdmin
      .from("barber_invitations")
      .select("*", { count: "exact", head: true })
      .eq("tenant_id", ctx.tenantId)
      .eq("accepted", false)
      .gte("created_at", barberInviteValidSinceIso()),
  ]);

  if (!plan && !subRes.data) {
    return {
      ok: true,
      summary: "Nu există abonament înregistrat.",
      data: { status: "unknown" },
    };
  }

  const status = subRes.data?.status ?? plan?.status ?? "unknown";
  const trialEndsAt =
    typeof (subRes.data?.trial_ends_at ?? plan?.trial_ends_at) === "string"
      ? ((subRes.data?.trial_ends_at ?? plan?.trial_ends_at) as string)
      : null;
  const isAppTrial =
    status === "trialing" && !subRes.data?.stripe_subscription_id;

  let trialDaysLeft: number | null = null;
  if (trialEndsAt) {
    trialDaysLeft = Math.max(
      0,
      Math.ceil(
        (new Date(trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      ),
    );
  }

  const phase1 = phase1Enabled();
  const { seatLimit: maxBarbers, slug: planSlug, invites: invitesAllowed, catalogVersion } =
    resolveEntitlements(plan, phase1);
  const planName = planSlug === plan?.slug ? plan.name : "Free";
  const activeBarbers = activeRes.count ?? 0;
  const pendingInvites = pendingRes.count ?? 0;
  const ownerActsAsBarber = ctx.actsAsBarber ?? Boolean(ctx.barberId);
  const slotsUsed = activeBarbers + pendingInvites;
  const invitesLeft = !invitesAllowed
    ? 0
    : maxBarbers === null
      ? null
      : Math.max(0, maxBarbers - slotsUsed);

  const guidance = {
    invites_allowed: invitesAllowed,
    invites_unlimited: invitesAllowed && maxBarbers === null,
    invites_note: !invitesAllowed
      ? `Planul ${planName} nu include invitații.`
      : maxBarbers === null
        ? "Plan Custom: locuri configurabile."
        : ownerActsAsBarber
          ? `Owner e și frizer (1 loc). Invitații rămase: ${invitesLeft}.`
          : `Owner e doar administrator (0 locuri). Invitații rămase: ${invitesLeft}.`,
    change_owner_role_path: "/admin/barbers#owner-role",
    change_owner_role_note:
      "Schimbarea rolului (frizer ↔ doar admin) se face DOAR în Frizeri, jos pe pagină: „Opțiune: apari și ca frizer”. Nu e pe Dashboard. Activarea ca frizer ocupă 1 loc; dezactivarea eliberează locul.",
    at_invite_limit_message:
      invitesAllowed && invitesLeft === 0 && maxBarbers !== null
        ? `Ai atins limita de ${maxBarbers} frizeri (activi + invitații). Dezactivează un frizer, retrage o invitație sau verifică locurile în Abonament.`
        : null,
    after_trial_choose_pro:
      phase1 ? `Pro costă ${commercial.base} lei pentru primul loc și ${commercial.extra} lei pentru fiecare loc suplimentar.`
      : activeBarbers <= 1
        ? "Poți alege Pro fără modificări (ai ≤1 frizer activ). Pro = 1 frizer, fără invitații."
        : `Ai ${activeBarbers} frizeri activi. Pentru Pro trebuie să dezactivezi până la 1 înainte de checkout. Pro = fără invitații.`,
    after_trial_choose_pro_plus:
      phase1 ? null
      : activeBarbers <= 3
        ? "Poți alege Pro+ fără modificări (ai ≤3 frizeri activi)."
        : `Ai ${activeBarbers} frizeri activi. Pentru Pro+ trebuie ≤3 activi.`,
    after_trial_if_unpaid: phase1
      ? "Fără plată trece pe Free (5 locuri, programări nelimitate). Frizerii existenți rămân activi."
      : "Fără plată trece pe Free.",
    trial_invite_warning: isAppTrial
      ? "Invitația ocupă un loc din abonamentul salonului."
      : null,
    owner_seat_note: !invitesAllowed
      ? "Planul curent exclude invitațiile."
      : ownerActsAsBarber
        ? "Ownerul este frizer activ și ocupă 1 loc."
        : "Ownerul este administrator și ocupă 0 locuri.",
  };

  const data = {
    plan_name: planName,
    plan_slug: planSlug,
    catalog_version: catalogVersion,
    booking_unlimited: phase1,
    status,
    is_app_trial: isAppTrial,
    trial_ends_at: trialEndsAt,
    trial_days_left: trialDaysLeft,
    max_active_barbers: maxBarbers,
    active_barbers: activeBarbers,
    pending_invites: pendingInvites,
    invites_allowed: invitesAllowed,
    slots_used_for_invites: slotsUsed,
    invites_left: invitesLeft,
    owner_acts_as_barber: ownerActsAsBarber,
    can_choose_pro_without_changes: phase1 || activeBarbers <= 1,
    guidance,
  };

  const seats = !invitesAllowed
    ? `${activeBarbers} / ${maxBarbers ?? 1} frizeri activi (fără invitații pe acest plan)`
    : maxBarbers === null
      ? `${activeBarbers} frizeri activi (nelimitat / custom)`
      : `${activeBarbers} / ${maxBarbers} frizeri activi; ${invitesLeft} invitații rămase (${pendingInvites} pending)`;

  const trialBit = isAppTrial
    ? planSlug === "pro"
      ? ` Trial Pro: ${trialDaysLeft ?? "?"} zile rămase (1 frizer, fără invitații).`
      : ` Trial Pro+: ${trialDaysLeft ?? "?"} zile rămase.`
    : "";

  return {
    ok: true,
    summary: `Plan: ${data.plan_name ?? "necunoscut"} (${status}). ${seats}.${trialBit}`,
    data,
  };
}
