"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { phase3Enabled } from "@/lib/marketplace/phase3";

export async function reportOwnBarberReview(formData: FormData) {
  const session = await getAdminSession();
  const reviewId = String(formData.get("reviewId") || "");
  const reason = String(formData.get("reason") || "").trim();
  if (!session?.tenantId || !session.barber?.id || !reviewId || reason.length < 3) return;

  if (phase3Enabled()) {
    await supabaseAdmin.rpc("frizeo3_act_on_own_review", {
      p_actor: session.user.id, p_review: reviewId, p_action: "report", p_text: reason.slice(0, 500),
    });
    revalidatePath("/admin/my-reviews");
    return;
  }

  const { data: review } = await supabaseAdmin
    .from("barber_reviews")
    .select("id")
    .eq("id", reviewId)
    .eq("tenant_id", session.tenantId)
    .eq("barber_id", session.barber.id)
    .maybeSingle();
  if (!review) return;

  await supabaseAdmin.from("barber_review_reports").upsert(
    {
      tenant_id: session.tenantId,
      review_id: reviewId,
      reporter_id: session.user.id,
      reason: reason.slice(0, 500),
      status: "open",
    },
    { onConflict: "review_id,reporter_id" },
  );
  revalidatePath("/admin/my-reviews");
}

export async function replyToOwnBarberReview(formData: FormData) {
  const session = await getAdminSession();
  if (!phase3Enabled() || !session?.barber?.id) return;
  const review = String(formData.get("reviewId") ?? "");
  const reply = String(formData.get("reply") ?? "").trim();
  if (!review || reply.length > 1000) return;
  await supabaseAdmin.rpc("frizeo3_act_on_own_review", {
    p_actor: session.user.id, p_review: review, p_action: "reply", p_text: reply,
  });
  revalidatePath("/admin/my-reviews");
}
