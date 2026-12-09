import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  DEFAULT_REVIEW_SETTINGS,
  normalizeDelayMinutes,
  type ReviewSettingsSnapshot,
} from "@/lib/reviews/invitePolicy";

let settingsTableCached: boolean | null = null;

function missingTable(error: { code?: string | null; message?: string | null } | null) {
  if (!error) return false;
  const code = (error.code ?? "").toUpperCase();
  if (code === "42P01" || code === "PGRST205") return true;
  const message = (error.message ?? "").toLowerCase();
  return message.includes("does not exist") || message.includes("schema cache");
}

export async function hasReviewSettingsTable(): Promise<boolean> {
  if (settingsTableCached !== null) return settingsTableCached;
  const { error } = await supabaseAdmin
    .from("salon_review_settings")
    .select("tenant_id")
    .limit(1);
  settingsTableCached = !error || !missingTable(error);
  if (error && !missingTable(error)) {
    console.error("hasReviewSettingsTable:", error.code ?? "query_failed");
  }
  return settingsTableCached;
}

export async function getReviewSettings(
  tenantId: string,
): Promise<ReviewSettingsSnapshot | null> {
  if (!(await hasReviewSettingsTable())) return null;
  const { data, error } = await supabaseAdmin
    .from("salon_review_settings")
    .select(
      "auto_requests_enabled, delay_minutes, public_requests_enabled, notify_owner_on_review",
    )
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) {
    if (missingTable(error)) {
      settingsTableCached = false;
      return null;
    }
    console.error("getReviewSettings:", error.code ?? "query_failed");
    return { ...DEFAULT_REVIEW_SETTINGS };
  }

  if (!data) return { ...DEFAULT_REVIEW_SETTINGS };

  return {
    autoRequestsEnabled: data.auto_requests_enabled === true,
    delayMinutes: normalizeDelayMinutes(data.delay_minutes),
    publicRequestsEnabled: data.public_requests_enabled !== false,
    notifyOwnerOnReview: data.notify_owner_on_review !== false,
  };
}

export async function saveReviewSettings(
  tenantId: string,
  settings: ReviewSettingsSnapshot,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!(await hasReviewSettingsTable())) {
    return { ok: false, message: "Setările de recenzii nu sunt active încă." };
  }

  const { error } = await supabaseAdmin.from("salon_review_settings").upsert(
    {
      tenant_id: tenantId,
      auto_requests_enabled: settings.autoRequestsEnabled,
      delay_minutes: settings.delayMinutes,
      public_requests_enabled: settings.publicRequestsEnabled,
      notify_owner_on_review: settings.notifyOwnerOnReview,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );

  if (error) {
    console.error("saveReviewSettings:", error.code ?? "upsert_failed");
    return { ok: false, message: "Setările nu au putut fi salvate." };
  }
  return { ok: true };
}
