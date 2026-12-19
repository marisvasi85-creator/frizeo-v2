import { supabaseAdmin } from "@/lib/supabase/admin";
import { resolveEntitlements } from "@/lib/billing/entitlements";
import { getCurrentPlan } from "@/lib/billing/getCurrentPlan";
import { phase1Enabled } from "@/lib/billing/phase1";
import { barberInviteValidSinceIso } from "@/lib/barbers/inviteExpiry";

export type BarberLimitState = {
  limit: number | null;
  planSlug: string | null;
  planName: string | null;
  status: string | null;
  activeCount: number;
  pendingInviteCount: number;
  /**
   * Locuri ocupate pentru invitații noi = frizeri activi + invitații pending.
   * Owner frizer activ e inclus în activeCount (ocupă 1 loc).
   */
  slotsUsed: number;
  invitesLeft: number | null;
  invitesAllowed: boolean;
  unlimited: boolean;
};

export const BARBER_LIMIT_EXCEEDED_CODE = "BARBER_LIMIT_EXCEEDED" as const;
export const INVITE_LIMIT_EXCEEDED_CODE = "INVITE_LIMIT_EXCEEDED" as const;

export async function getBarberLimitState(
  tenantId: string
): Promise<BarberLimitState | null> {
  const plan = await getCurrentPlan(tenantId);
  if (!plan) return null;
  const { seatLimit: limit, invites: invitesAllowed, slug: planSlug } =
    resolveEntitlements(plan, phase1Enabled());
  const planName = planSlug === plan.slug ? plan.name : "Free";
  const status = plan.status ?? null;
  const unlimited = limit === null;

  const { count: activeCount, error: barberError } = await supabaseAdmin
    .from("barbers")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("active", true);

  const { count: pendingInviteCount, error: inviteError } = await supabaseAdmin
    .from("barber_invitations")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("accepted", false)
    .gte("created_at", barberInviteValidSinceIso());

  if (barberError || inviteError) return null;
  const active = activeCount ?? 0;
  const pending = pendingInviteCount ?? 0;
  const slotsUsed = active + pending;
  const invitesLeft = !invitesAllowed
    ? 0
    : unlimited || limit === null
      ? null
      : Math.max(0, limit - slotsUsed);

  return {
    limit,
    planSlug,
    planName,
    status,
    activeCount: active,
    pendingInviteCount: pending,
    slotsUsed,
    invitesLeft,
    invitesAllowed,
    unlimited,
  };
}

/** Frizer activ nou (create direct, accept invitație sau activare). */
export async function canCreateBarber(tenantId: string): Promise<boolean> {
  const state = await getBarberLimitState(tenantId);
  if (!state) return false;
  if (state.unlimited) return true;
  return state.activeCount < state.limit!;
}

/**
 * Invitație nouă:
 * Invitațiile în așteptare rezervă un loc până la expirare.
 */
export async function canInviteBarber(tenantId: string): Promise<boolean> {
  const state = await getBarberLimitState(tenantId);
  if (!state) return false;
  if (!state.invitesAllowed) return false;
  if (state.unlimited) return true;
  return (state.invitesLeft ?? 0) > 0;
}

export function isOverActiveBarberLimit(state: BarberLimitState): boolean {
  if (state.unlimited || state.limit === null) return false;
  return state.activeCount > state.limit;
}

/** Verifică dacă un plan țintă poate fi activat cu frizerii activi actuali. */
export async function planFitsActiveBarbers(
  tenantId: string,
  maxBarbers: number | null
): Promise<
  | { ok: true; activeCount: number; limit: number | null }
  | { ok: false; activeCount: number; limit: number }
> {
  const { count } = await supabaseAdmin
    .from("barbers")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId)
    .eq("active", true);

  const activeCount = count ?? 0;

  if (maxBarbers === null) {
    return { ok: true, activeCount, limit: null };
  }

  if (activeCount > maxBarbers) {
    return { ok: false, activeCount, limit: maxBarbers };
  }

  return { ok: true, activeCount, limit: maxBarbers };
}

export function barberLimitExceededMessage(activeCount: number, limit: number) {
  return `Ai ${activeCount} frizeri activi, dar planul permite maximum ${limit}. Dezactivează frizeri din Frizeri până la ${limit} înainte de a continua.`;
}

export function activeBarberLimitReachedMessage(limit: number) {
  return `Ai atins limita de ${limit} frizeri activi pentru planul curent. Dezactivează un frizer sau fă upgrade.`;
}

/** Free/Pro: invitațiile de echipă nu sunt incluse. */
export function invitesNotAvailableOnPlanMessage(planName?: string | null) {
  const name = planName?.trim() || "curent";
  return `Planul ${name} nu include invitații pentru echipă. Vezi locurile și opțiunile din Abonament.`;
}

/** Mesaj când Pro+/trial a atins locurile (activi + pending). */
export function inviteLimitReachedMessage(limit: number) {
  return `Ai atins limita de ${limit} frizeri pentru planul curent (frizeri activi + invitații în așteptare). Dezactivează un frizer din listă, șterge o invitație în așteptare, sau fă upgrade la Custom pentru mai mulți frizeri.`;
}
