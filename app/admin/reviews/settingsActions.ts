"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { canManageSalonReviews } from "@/lib/reviews/moderation";
import {
  normalizeDelayMinutes,
  type ReviewSettingsSnapshot,
} from "@/lib/reviews/invitePolicy";
import { saveReviewSettings } from "@/lib/reviews/reviewSettings";
import type { SaveFormState } from "../components/saveFormState";

export async function saveSalonReviewSettings(
  _prev: SaveFormState,
  formData: FormData,
): Promise<SaveFormState> {
  const session = await getAdminSession();
  if (!session?.tenantId || !canManageSalonReviews(session.role)) {
    return { success: false, error: "Doar owner-ul sau managerul pot salva setările." };
  }

  const settings: ReviewSettingsSnapshot = {
    autoRequestsEnabled: formData.get("auto_requests_enabled") === "on",
    delayMinutes: normalizeDelayMinutes(formData.get("delay_minutes")),
    publicRequestsEnabled: formData.get("public_requests_enabled") === "on",
    notifyOwnerOnReview: formData.get("notify_owner_on_review") === "on",
  };

  const saved = await saveReviewSettings(session.tenantId, settings);
  if (!saved.ok) return { success: false, error: saved.message };

  revalidatePath("/admin/reviews");
  revalidatePath("/admin/settings");
  return { success: true };
}
