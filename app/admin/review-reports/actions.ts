"use server";

import { revalidatePath } from "next/cache";
import { getAuthUser } from "@/lib/auth/getAuthUser";
import { isPlatformCreatorEmail } from "@/lib/auth/requirePlatformCreator";
import type { ModerationResult } from "@/lib/reviews/moderation";
import { resolveReportedReview } from "@/lib/reviews/salonReviewModeration";
import { phase3Enabled } from "@/lib/marketplace/phase3";
import { supabaseAdmin } from "@/lib/supabase/admin";

async function creator(): Promise<
  { ok: true; userId: string } | { ok: false; message: string }
> {
  const user = await getAuthUser();
  if (!user || !isPlatformCreatorEmail(user.email)) {
    return { ok: false, message: "Doar Platform Creator poate analiza raportările." };
  }
  return { ok: true, userId: user.id };
}

export async function resolveProfessionalReport(formData: FormData) {
  const access = await creator();
  const action = String(formData.get("action") ?? "");
  const report = String(formData.get("reportId") ?? "");
  if (!access.ok || !phase3Enabled() || !report || !["hidden", "reactivated", "dismissed"].includes(action)) return;
  await supabaseAdmin.rpc("frizeo3_moderate_barber_report", {
    p_actor: access.userId, p_report: report, p_action: action,
  });
  revalidatePath("/admin/review-reports");
}

export async function hideReportedReview(
  _prev: ModerationResult | null,
  formData: FormData,
): Promise<ModerationResult> {
  const access = await creator();
  if (!access.ok) return access;
  return resolveReportedReview({
    reportId: String(formData.get("reportId") ?? ""),
    userId: access.userId,
    action: "hide",
  });
}

export async function reactivateReportedReview(
  _prev: ModerationResult | null,
  formData: FormData,
): Promise<ModerationResult> {
  const access = await creator();
  if (!access.ok) return access;
  return resolveReportedReview({
    reportId: String(formData.get("reportId") ?? ""),
    userId: access.userId,
    action: "reactivate",
  });
}
