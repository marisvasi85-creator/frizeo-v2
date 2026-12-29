"use server";

import { revalidatePath } from "next/cache";
import { getAdminSession } from "@/lib/auth/getAdminSession";
import { supabaseAdmin } from "@/lib/supabase/admin";

export async function reportOwnBarberReview(formData: FormData) {
  const session = await getAdminSession();
  const reviewId = String(formData.get("reviewId") || "");
  const reason = String(formData.get("reason") || "").trim();
  if (!session?.tenantId || !session.barber?.id || !reviewId || reason.length < 3) return;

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
